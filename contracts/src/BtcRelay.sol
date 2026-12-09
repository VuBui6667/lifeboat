// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BtcSpv} from "./BtcSpv.sol";

/// @title BtcRelay
/// @notice A Bitcoin light client: keeps the best Bitcoin header chain on Aevum.
/// @dev Anyone may submit headers. A batch is accepted only if every header links to the previous
///      one, carries the difficulty Bitcoin requires at its height, meets it, and has a valid
///      timestamp, and only if the resulting chain has more accumulated work than the current one.
///      A heavier branch replaces the stored blocks from its fork point, as a Bitcoin reorg does.
///
///      The chain starts from a checkpoint fixed at deployment, so anyone can read which block it
///      trusts.
contract BtcRelay {
    /// @notice Headers per `submitHeaders` call, which is also the deepest reorg handled in one call.
    uint256 public constant MAX_BATCH = 100;
    /// @notice How far a header's timestamp may run ahead of Aevum's clock.
    uint256 public constant MAX_FUTURE_DRIFT = 2 hours;
    uint256 private constant MEDIAN_SPAN = 11;

    struct Block {
        bytes32 hash;
        bytes32 merkleRoot;
        uint32 time;
        uint32 bits;
        uint32 periodStart; // timestamp of the first block of this block's difficulty period
        uint32 periodBits; // bits of that first block (what non-min-difficulty blocks carry)
        uint256 work; // work accumulated since the checkpoint, the checkpoint's own included
    }

    struct Checkpoint {
        uint256 height;
        bytes header; // the 80-byte header
        uint32 periodStart; // timestamp of the first block of its difficulty period
        uint32 periodBits; // bits of that block
        uint32[10] prevTimes; // timestamps of the 10 blocks before it, oldest first
    }

    /// @notice True for testnet4 rules (min-difficulty blocks, BIP94), false for mainnet.
    bool public immutable testnet;
    uint256 public immutable checkpointHeight;
    bytes32 public immutable checkpointHash;

    uint256 public tipHeight;
    mapping(uint256 height => Block) private _blocks;
    uint32[10] private _prevTimes;

    event NewTip(uint256 indexed height, bytes32 hash, uint256 forkHeight);

    error BadBatch();
    error BadCheckpoint();
    error UnknownParent();
    error BrokenLink(uint256 index);
    error WrongBits(uint256 index);
    error TimeTooOld(uint256 index);
    error TimeInFuture(uint256 index);
    error NotHeavier();

    constructor(bool testnet_, Checkpoint memory cp) {
        if (cp.header.length != BtcSpv.HEADER_SIZE) revert BadCheckpoint();
        BtcSpv.Header memory h = BtcSpv.parseHeaderMemory(cp.header);
        BtcSpv.checkProofOfWork(h);
        bool startsPeriod = cp.height % BtcSpv.INTERVAL == 0;
        if (startsPeriod && (cp.periodStart != h.time || cp.periodBits != h.bits)) revert BadCheckpoint();
        if (!testnet_ && h.bits != cp.periodBits) revert BadCheckpoint();
        testnet = testnet_;
        checkpointHeight = cp.height;
        checkpointHash = h.hash;
        tipHeight = cp.height;
        _prevTimes = cp.prevTimes;
        _blocks[cp.height] = Block({
            hash: h.hash,
            merkleRoot: h.merkleRoot,
            time: h.time,
            bits: h.bits,
            periodStart: cp.periodStart,
            periodBits: cp.periodBits,
            work: BtcSpv.workForBits(h.bits)
        });
        emit NewTip(cp.height, h.hash, cp.height);
    }

    // ---------------------------------------------------------------------------------------------
    // Writing
    // ---------------------------------------------------------------------------------------------

    /// @notice Extends or reorganizes the best chain.
    /// @param parentHeight height of the stored block the first header builds on
    /// @param headers one or more 80-byte headers, concatenated, each building on the previous one.
    ///        Headers that repeat stored blocks are skipped.
    /// @return written how many blocks were written
    function submitHeaders(uint256 parentHeight, bytes calldata headers) external returns (uint256 written) {
        uint256 n = headers.length / BtcSpv.HEADER_SIZE;
        if (n == 0 || n > MAX_BATCH || headers.length % BtcSpv.HEADER_SIZE != 0) revert BadBatch();
        if (parentHeight < checkpointHeight || parentHeight > tipHeight) revert UnknownParent();

        // Skip a prefix that matches stored blocks.
        uint256 i;
        while (i < n && parentHeight < tipHeight) {
            BtcSpv.Header memory h = BtcSpv.parseHeader(headers, i * BtcSpv.HEADER_SIZE);
            if (h.hash != _blocks[parentHeight + 1].hash) break;
            parentHeight++;
            i++;
        }
        if (i == n) return 0;

        uint32[] memory times = _timesEndingAt(parentHeight);
        Block memory parent = _blocks[parentHeight];
        Block[] memory branch = new Block[](n - i);
        for (uint256 k = 0; i < n; (i++, k++)) {
            BtcSpv.Header memory h = BtcSpv.parseHeader(headers, i * BtcSpv.HEADER_SIZE);
            if (h.prevHash != parent.hash) {
                if (k == 0) revert UnknownParent();
                revert BrokenLink(i);
            }
            parent = _accept(h, parent, parentHeight + k + 1, times, k, i);
            branch[k] = parent;
        }
        if (parent.work <= _blocks[tipHeight].work) revert NotHeavier();

        uint256 start = parentHeight + 1;
        for (uint256 k = 0; k < branch.length; k++) {
            _blocks[start + k] = branch[k];
        }
        uint256 newTip = start + branch.length - 1;
        for (uint256 h = newTip + 1; h <= tipHeight; h++) {
            delete _blocks[h];
        }
        tipHeight = newTip;
        emit NewTip(newTip, parent.hash, parentHeight);
        return branch.length;
    }

    /// @dev Checks header `i` of the batch (the `k`th new block) against its parent and returns the
    ///      block to store. Records its timestamp in `times` for the next header's median.
    function _accept(
        BtcSpv.Header memory h,
        Block memory parent,
        uint256 height,
        uint32[] memory times,
        uint256 k,
        uint256 i
    ) private view returns (Block memory b) {
        (uint32 want, uint32 periodBits, uint32 periodStart) = BtcSpv.requiredBits(
            testnet, height, parent.time, parent.bits, parent.periodBits, parent.periodStart, h.time
        );
        if (h.bits != want) revert WrongBits(i);
        BtcSpv.checkProofOfWork(h);
        if (h.time > block.timestamp + MAX_FUTURE_DRIFT) revert TimeInFuture(i);
        if (h.time <= _median(times, k)) revert TimeTooOld(i);
        times[MEDIAN_SPAN + k] = h.time;
        b.hash = h.hash;
        b.merkleRoot = h.merkleRoot;
        b.time = h.time;
        b.bits = h.bits;
        b.periodStart = periodStart;
        b.periodBits = periodBits;
        b.work = parent.work + BtcSpv.workForBits(h.bits);
    }

    /// @dev Timestamps of the 11 blocks ending at `height`, oldest first, followed by room for one
    ///      timestamp per header of the batch. Before the checkpoint they come from `_prevTimes`.
    function _timesEndingAt(uint256 height) private view returns (uint32[] memory times) {
        times = new uint32[](MEDIAN_SPAN + MAX_BATCH);
        for (uint256 j = 0; j < MEDIAN_SPAN; j++) {
            uint256 h = height + j + 1 - MEDIAN_SPAN; // height - 10 .. height
            if (h < checkpointHeight) {
                times[j] = _prevTimes[10 - (checkpointHeight - h)];
            } else {
                times[j] = _blocks[h].time;
            }
        }
    }

    /// @dev Median of the 11 timestamps that end just before batch header `k` (median-time-past).
    function _median(uint32[] memory times, uint256 k) private pure returns (uint32) {
        uint32[MEDIAN_SPAN] memory s;
        for (uint256 j = 0; j < MEDIAN_SPAN; j++) {
            s[j] = times[k + j];
        }
        for (uint256 a = 1; a < MEDIAN_SPAN; a++) {
            for (uint256 b = a; b > 0 && s[b] < s[b - 1]; b--) {
                (s[b], s[b - 1]) = (s[b - 1], s[b]);
            }
        }
        return s[MEDIAN_SPAN / 2];
    }

    // ---------------------------------------------------------------------------------------------
    // Reading
    // ---------------------------------------------------------------------------------------------

    function tip() external view returns (uint256 height, bytes32 hash, uint32 time) {
        Block storage b = _blocks[tipHeight];
        return (tipHeight, b.hash, b.time);
    }

    function blockAt(uint256 height) external view returns (Block memory) {
        return _blocks[height];
    }

    /// @notice How many blocks confirm the block `hash` at `height` on the best chain (1 for the tip),
    ///         or 0 if that block is not on the best chain.
    /// @dev On testnet4 anyone can mine a min-difficulty block in minutes on a CPU, so counting blocks
    ///      would let anyone fake confirmations. There, confirmations are measured in work: the work
    ///      from this block to the tip, in units of one block at the period's difficulty.
    ///      Min-difficulty blocks add next to nothing.
    function confirmations(uint256 height, bytes32 hash) public view returns (uint256) {
        if (height < checkpointHeight || height > tipHeight || _blocks[height].hash != hash) return 0;
        return _confirmationsAt(height);
    }

    function _confirmationsAt(uint256 height) private view returns (uint256) {
        if (!testnet) return tipHeight - height + 1;
        Block storage b = _blocks[height];
        uint256 own = BtcSpv.workForBits(b.bits);
        uint256 unit = BtcSpv.workForBits(b.periodBits);
        return (_blocks[tipHeight].work - b.work + own) / unit;
    }

    /// @notice Whether `txid` is in the block at `height` of the best chain with at least `minConf`
    ///         confirmations (see `confirmations`).
    /// @dev The txid must come from `BtcSpv.parseTx` (which rejects 64-byte transactions): an inner
    ///      Merkle node with a shorter proof also verifies.
    /// @param siblings Merkle siblings from leaf to root, internal byte order
    function verifyTx(bytes32 txid, uint256 height, bytes32[] calldata siblings, uint256 index, uint256 minConf)
        external
        view
        returns (bool)
    {
        if (minConf == 0 || height < checkpointHeight || height > tipHeight) return false;
        if (_confirmationsAt(height) < minConf) return false;
        return BtcSpv.verifyMerkle(txid, _blocks[height].merkleRoot, siblings, index);
    }
}
