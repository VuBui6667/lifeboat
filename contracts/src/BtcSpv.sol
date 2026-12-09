// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title BtcSpv
/// @notice Pure Bitcoin checks: block headers, proof-of-work, difficulty rules, Merkle proofs and
///         transaction parsing. No state, so any contract can use it to check Bitcoin data without
///         trusting anyone.
/// @dev Hashes are kept in Bitcoin's internal byte order: the raw output of double SHA-256, as
///      they appear inside headers. Block explorers show them reversed.
library BtcSpv {
    uint256 internal constant HEADER_SIZE = 80;
    /// @dev Proof-of-work limit for mainnet and testnet4: 2^224 - 1, compact 0x1d00ffff.
    uint256 internal constant POW_LIMIT = (1 << 224) - 1;
    uint32 internal constant POW_LIMIT_BITS = 0x1d00ffff;
    uint32 internal constant TARGET_TIMESPAN = 14 days;
    uint32 internal constant TARGET_SPACING = 10 minutes;
    uint256 internal constant INTERVAL = 2016;
    /// @dev BIP94: a period's first block may be dated at most this far before its parent.
    uint32 internal constant MAX_TIMEWARP = 600;
    uint256 internal constant MAX_TX_SIZE = 400_000;

    error BadBits();
    error AboveLimit();
    error InsufficientWork();
    error Timewarp();
    error TxTruncated();
    error TxTrailing();
    error TxEmpty();
    error TxTooLarge();
    error Tx64();

    struct Header {
        bytes32 hash;
        bytes32 prevHash;
        bytes32 merkleRoot;
        uint32 time;
        uint32 bits;
    }

    /// @notice Bitcoin's hash function, double SHA-256.
    function dsha256(bytes memory b) internal pure returns (bytes32) {
        return sha256(abi.encodePacked(sha256(b)));
    }

    /// @notice Parses the 80-byte header at `offset` in `raw` and computes its hash.
    function parseHeader(bytes calldata raw, uint256 offset) internal pure returns (Header memory h) {
        bytes calldata b = raw[offset:offset + HEADER_SIZE];
        h.hash = dsha256(b);
        h.prevHash = bytes32(b[4:36]);
        h.merkleRoot = bytes32(b[36:68]);
        h.time = le32(b, 68);
        h.bits = le32(b, 72);
    }

    /// @notice `parseHeader` for a header held in memory (the relay's checkpoint).
    function parseHeaderMemory(bytes memory b) internal pure returns (Header memory h) {
        h.hash = dsha256(b);
        bytes32 prev;
        bytes32 root;
        assembly {
            prev := mload(add(b, 36))
            root := mload(add(b, 68))
        }
        h.prevHash = prev;
        h.merkleRoot = root;
        h.time = uint32(uint8(b[68])) | uint32(uint8(b[69])) << 8 | uint32(uint8(b[70])) << 16
            | uint32(uint8(b[71])) << 24;
        h.bits = uint32(uint8(b[72])) | uint32(uint8(b[73])) << 8 | uint32(uint8(b[74])) << 16
            | uint32(uint8(b[75])) << 24;
    }

    /// @notice A hash in internal order, read as the little-endian number Bitcoin compares to a target.
    function hashToUint(bytes32 h) internal pure returns (uint256) {
        return uint256(reverse(h));
    }

    /// @notice Reverses the 32 bytes of `h` (internal order <-> display order).
    function reverse(bytes32 h) internal pure returns (bytes32) {
        uint256 v = uint256(h);
        v = ((v & 0xFF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00) >> 8)
            | ((v & 0x00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF00FF) << 8);
        v = ((v & 0xFFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000) >> 16)
            | ((v & 0x0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF0000FFFF) << 16);
        v = ((v & 0xFFFFFFFF00000000FFFFFFFF00000000FFFFFFFF00000000FFFFFFFF00000000) >> 32)
            | ((v & 0x00000000FFFFFFFF00000000FFFFFFFF00000000FFFFFFFF00000000FFFFFFFF) << 32);
        v = ((v & 0xFFFFFFFFFFFFFFFF0000000000000000FFFFFFFFFFFFFFFF0000000000000000) >> 64)
            | ((v & 0x0000000000000000FFFFFFFFFFFFFFFF0000000000000000FFFFFFFFFFFFFFFF) << 64);
        v = (v >> 128) | (v << 128);
        return bytes32(v);
    }

    /// @notice Checks that the header's hash meets the target it claims, and that the target is within
    ///         the proof-of-work limit. Whether the claimed target is the right one for its height is
    ///         the caller's job (see `requiredBits`).
    function checkProofOfWork(Header memory h) internal pure {
        uint256 target = compactToTarget(h.bits);
        if (target == 0 || target > POW_LIMIT) revert AboveLimit();
        if (hashToUint(h.hash) > target) revert InsufficientWork();
    }

    /// @notice Expands Bitcoin's compact "nBits" into a 256-bit target. Negative and overflowing
    ///         encodings are rejected, as Bitcoin Core's `arith_uint256::SetCompact` reports them.
    function compactToTarget(uint32 bits) internal pure returns (uint256) {
        uint256 size = bits >> 24;
        uint256 word = bits & 0x007fffff;
        if (word != 0 && bits & 0x00800000 != 0) revert BadBits();
        if (word != 0 && (size > 34 || (word > 0xff && size > 33) || (word > 0xffff && size > 32))) {
            revert BadBits();
        }
        return size <= 3 ? word >> (8 * (3 - size)) : word << (8 * (size - 3));
    }

    /// @notice The inverse of `compactToTarget` (`arith_uint256::GetCompact`).
    function targetToCompact(uint256 t) internal pure returns (uint32) {
        uint256 size = (bitLength(t) + 7) / 8;
        uint256 compact = size <= 3 ? t << (8 * (3 - size)) : t >> (8 * (size - 3));
        if (compact & 0x00800000 != 0) {
            compact >>= 8;
            size++;
        }
        return uint32(compact | (size << 24));
    }

    /// @notice Expected hashes to find a block at `target`: 2^256 / (target + 1), as Bitcoin Core computes it.
    function workForTarget(uint256 target) internal pure returns (uint256) {
        return ~target / (target + 1) + 1;
    }

    function workForBits(uint32 bits) internal pure returns (uint256) {
        return workForTarget(compactToTarget(bits));
    }

    /// @notice Target for the first block of a new difficulty period (`CalculateNextWorkRequired`).
    /// @param baseBits the previous block's bits (mainnet) or the period's first block's bits (BIP94)
    /// @param firstTime timestamp of the first block of the period that just ended
    /// @param lastTime timestamp of its last block
    function nextBits(uint32 baseBits, uint32 firstTime, uint32 lastTime) internal pure returns (uint32) {
        int256 span = int256(uint256(lastTime)) - int256(uint256(firstTime));
        int256 lo = int256(uint256(TARGET_TIMESPAN / 4));
        int256 hi = int256(uint256(TARGET_TIMESPAN) * 4);
        if (span < lo) span = lo;
        if (span > hi) span = hi;
        uint256 t = compactToTarget(baseBits) * uint256(span) / TARGET_TIMESPAN;
        if (t > POW_LIMIT) t = POW_LIMIT;
        return targetToCompact(t);
    }

    /// @notice The bits a header at `height` must carry (`GetNextWorkRequired`), and the difficulty
    ///         period state to store with it.
    /// @dev `periodBits` and `periodStart` describe the parent's period: the bits and timestamp of its
    ///      first block. Every block in a period that is not a min-difficulty block carries `periodBits`,
    ///      so this is all the history the rules need.
    /// @param testnet testnet4 rules: the min-difficulty exception and BIP94
    function requiredBits(
        bool testnet,
        uint256 height,
        uint32 parentTime,
        uint32 parentBits,
        uint32 periodBits,
        uint32 periodStart,
        uint32 headerTime
    ) internal pure returns (uint32 want, uint32 newPeriodBits, uint32 newPeriodStart) {
        if (height % INTERVAL == 0) {
            if (testnet && uint256(headerTime) + MAX_TIMEWARP < uint256(parentTime)) revert Timewarp();
            uint32 next = nextBits(testnet ? periodBits : parentBits, periodStart, parentTime);
            return (next, next, headerTime);
        }
        if (testnet && uint256(headerTime) > uint256(parentTime) + 2 * TARGET_SPACING) {
            return (POW_LIMIT_BITS, periodBits, periodStart);
        }
        return (periodBits, periodBits, periodStart);
    }

    /// @notice Checks that `txid` sits at position `index` in a block whose Merkle root is `root`.
    /// @dev `siblings` go from leaf to root, internal byte order. The txid must come from `parseTx`,
    ///      which rejects 64-byte transactions: those can pass as an inner node (CVE-2017-12842).
    function verifyMerkle(bytes32 txid, bytes32 root, bytes32[] calldata siblings, uint256 index)
        internal
        pure
        returns (bool)
    {
        uint256 n = siblings.length;
        if (n > 32 || (n < 32 && index >> n != 0)) return false;
        bytes32 cur = txid;
        for (uint256 i = 0; i < n; i++) {
            bytes32 s = siblings[i];
            if (index & 1 == 0) {
                cur = dsha256(abi.encodePacked(cur, s));
            } else {
                // A right node is never a duplicate of its left sibling (CVE-2012-2459).
                if (s == cur) return false;
                cur = dsha256(abi.encodePacked(s, cur));
            }
            index >>= 1;
        }
        return cur == root;
    }

    /// @notice Parses a raw transaction (with or without witness data). Returns its txid and the total
    ///         value of the outputs whose locking script equals `script`.
    function parseTx(bytes calldata raw, bytes memory script) internal pure returns (bytes32 txid, uint64 paid) {
        if (raw.length > MAX_TX_SIZE) revert TxTooLarge();
        if (raw.length < 10) revert TxTruncated();
        uint256 pos = 4;
        bool segwit = raw[4] == 0x00 && raw[5] == 0x01;
        if (segwit) pos = 6;
        uint256 ioStart = pos;

        uint256 inputs;
        (inputs, pos) = varint(raw, pos);
        if (inputs == 0) revert TxEmpty();
        for (uint256 i = 0; i < inputs; i++) {
            pos = need(raw, pos, 36); // previous output
            uint256 len;
            (len, pos) = varint(raw, pos);
            pos = need(raw, pos, len + 4); // scriptSig, sequence
        }

        uint256 outputs;
        (outputs, pos) = varint(raw, pos);
        if (outputs == 0) revert TxEmpty();
        bytes32 want = keccak256(script);
        for (uint256 i = 0; i < outputs; i++) {
            uint256 at = need(raw, pos, 8);
            uint64 value = le64(raw, pos);
            uint256 len;
            (len, pos) = varint(raw, at);
            uint256 end = need(raw, pos, len);
            if (len == script.length && keccak256(raw[pos:end]) == want) paid += value;
            pos = end;
        }
        uint256 ioEnd = pos;

        if (segwit) {
            for (uint256 i = 0; i < inputs; i++) {
                uint256 items;
                (items, pos) = varint(raw, pos);
                for (uint256 j = 0; j < items; j++) {
                    uint256 len;
                    (len, pos) = varint(raw, pos);
                    pos = need(raw, pos, len);
                }
            }
        }
        pos = need(raw, pos, 4); // lock time
        if (pos != raw.length) revert TxTrailing();

        bytes memory stripped = abi.encodePacked(raw[0:4], raw[ioStart:ioEnd], raw[raw.length - 4:]);
        if (stripped.length == 64) revert Tx64();
        txid = dsha256(stripped);
    }

    /// @dev Advances past `n` bytes at `pos`, reverting if they are not all there.
    function need(bytes calldata b, uint256 pos, uint256 n) private pure returns (uint256) {
        if (n > b.length || pos > b.length - n) revert TxTruncated();
        return pos + n;
    }

    /// @dev Bitcoin's CompactSize integer, bounded by the bytes left so a hostile count can't make the
    ///      parser loop without end.
    function varint(bytes calldata b, uint256 pos) private pure returns (uint256 v, uint256 next) {
        need(b, pos, 1);
        uint8 tag = uint8(b[pos]);
        if (tag < 0xfd) {
            v = tag;
            next = pos + 1;
        } else if (tag == 0xfd) {
            next = need(b, pos + 1, 2);
            v = uint256(uint8(b[pos + 1])) | uint256(uint8(b[pos + 2])) << 8;
        } else if (tag == 0xfe) {
            next = need(b, pos + 1, 4);
            v = le32(b, pos + 1);
        } else {
            next = need(b, pos + 1, 8);
            v = le64(b, pos + 1);
        }
        if (v > b.length - next) revert TxTooLarge();
    }

    function le32(bytes calldata b, uint256 o) internal pure returns (uint32) {
        return uint32(uint8(b[o])) | uint32(uint8(b[o + 1])) << 8 | uint32(uint8(b[o + 2])) << 16
            | uint32(uint8(b[o + 3])) << 24;
    }

    function le64(bytes calldata b, uint256 o) internal pure returns (uint64) {
        return uint64(le32(b, o)) | uint64(le32(b, o + 4)) << 32;
    }

    function bitLength(uint256 x) internal pure returns (uint256 n) {
        if (x >> 128 != 0) { x >>= 128; n += 128; }
        if (x >> 64 != 0) { x >>= 64; n += 64; }
        if (x >> 32 != 0) { x >>= 32; n += 32; }
        if (x >> 16 != 0) { x >>= 16; n += 16; }
        if (x >> 8 != 0) { x >>= 8; n += 8; }
        if (x >> 4 != 0) { x >>= 4; n += 4; }
        if (x >> 2 != 0) { x >>= 2; n += 2; }
        if (x >> 1 != 0) { x >>= 1; n += 1; }
        return n + x;
    }
}
