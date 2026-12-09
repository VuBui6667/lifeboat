// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {BtcRelay} from "./BtcRelay.sol";
import {BtcSpv} from "./BtcSpv.sol";

/// @notice EIP-3009 (USDC-style) signed transfers. tUSD8 on Aevum implements this.
interface IERC3009 {
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}

/// @title Lifeboat
/// @notice Sell bitcoin for tUSD8 with no desk, bridge or oracle in between.
/// @dev A maker locks tUSD8 in an offer and names a Bitcoin address. A taker reserves the offer with a
///      small tUSD8 bond and is told an exact number of satoshis to pay. The taker pays that amount on
///      Bitcoin. Once the payment is confirmed, anyone submits the raw transaction and its Merkle
///      proof: this contract parses the transaction, checks that it pays the maker's address exactly
///      that amount, and asks the BtcRelay light client (which checks Bitcoin's proof-of-work itself)
///      whether the transaction is in the best chain. If so, the tUSD8 and the bond go to the taker.
///
///      Both sides can act without gas: a maker funds an offer and a taker reserves one with an
///      EIP-3009 signature that anyone may submit. Each signature's nonce is derived from what it
///      authorizes, so a relayer cannot change the terms.
///
///      Windows are measured in Bitcoin blocks of work read from the relay, so a run of cheap
///      testnet4 min-difficulty blocks cannot use one up.
contract Lifeboat {
    using SafeERC20 for IERC20;

    enum Status {
        None,
        Open,
        Reserved,
        Filled,
        Cancelled
    }

    struct Offer {
        address maker;
        Status status;
        uint32 reservations; // times reserved so far: makes every reservation's amount unique
        uint64 priceSats;
        uint256 amount; // tUSD8 locked (6 decimals)
        bytes script; // Bitcoin locking script (scriptPubKey) the payment must go to
        bytes32 filledTx; // txid of the payment that filled it, display order
    }

    struct Reservation {
        address taker;
        uint64 sats; // exact satoshis to pay: priceSats + reservations
        uint64 afterHeight; // relay tip when reserved: the payment must be in a later block
        uint64 window; // blocks of work after afterHeight in which the payment must be mined
        uint256 bond;
        bytes32 afterHash; // hash of block afterHeight, where the window opens
    }

    /// @notice Blocks of work after reserving in which the payment must be mined (about two hours).
    uint64 public constant PAY_WINDOW = 12;
    uint256 public constant MIN_OFFER = 1e6; // 1 tUSD8
    /// @notice Caps what one light-client proof secures.
    uint256 public constant MAX_OFFER = 1_000e6;
    /// @notice Caps what one fake Bitcoin chain could claim across all offers at once.
    uint256 public constant MAX_RESERVED = 5_000e6;
    uint64 public constant MIN_PRICE_SATS = 1_000; // well above Bitcoin's dust limit
    uint64 public constant MAX_PRICE_SATS = 2_100_000_000_000_000; // all bitcoin there will ever be
    uint256 public constant BOND_BPS = 100; // 1% of the offer
    uint256 public constant MIN_BOND = 1e5; // 0.1 tUSD8
    /// @notice Reservations are refused while the relay's tip is older than this.
    uint256 public constant MAX_RELAY_LAG = 3 hours;
    uint256 private constant BLOCK_SPACING = 10 minutes;

    IERC20 public immutable token;
    BtcRelay public immutable relay;
    /// @notice Confirmations a payment needs before it can be claimed.
    uint64 public immutable minConfirmations;
    /// @notice Extra blocks of work a taker has to claim before a reservation can be expired.
    uint64 public immutable claimGrace;

    uint256 public offerCount;
    uint256 public reserved; // tUSD8 in reserved offers
    mapping(uint256 id => Offer) private _offers;
    mapping(uint256 id => Reservation) private _reservations;
    mapping(bytes32 scriptHash => uint256 id) public offerByScript;
    mapping(bytes32 txidAndOffer => bool) public usedPayments;

    event OfferCreated(uint256 indexed id, address indexed maker, uint256 amount, uint64 priceSats, bytes script);
    event OfferCancelled(uint256 indexed id);
    event OfferReserved(
        uint256 indexed id, address indexed taker, uint64 sats, uint64 afterHeight, uint64 window, uint256 bond
    );
    event OfferFilled(uint256 indexed id, address indexed taker, bytes32 btcTxid, uint256 amount);
    event ReservationExpired(uint256 indexed id, address indexed taker);

    error ZeroAddress();
    error OfferTooSmall();
    error OfferTooLarge();
    error PriceTooSmall();
    error PriceTooLarge();
    error BadScript();
    error ScriptUsed();
    error NoOffer();
    error NotOpen();
    error NotReserved();
    error NotMaker();
    error OwnOffer();
    error BookFull();
    error RelayStale();
    error OutsideWindow();
    error WrongAmount();
    error PaymentUsed();
    error NotConfirmed();
    error TooEarly();

    constructor(IERC20 token_, BtcRelay relay_, uint64 minConfirmations_, uint64 claimGrace_) {
        if (address(token_) == address(0) || address(relay_) == address(0)) revert ZeroAddress();
        token = token_;
        relay = relay_;
        minConfirmations = minConfirmations_ == 0 ? 1 : minConfirmations_;
        claimGrace = claimGrace_;
    }

    // ---------------------------------------------------------------------------------------------
    // Maker
    // ---------------------------------------------------------------------------------------------

    /// @notice Locks `amount` tUSD8 (approved to this contract) as an offer paid with `priceSats`
    ///         satoshis to the Bitcoin output `script`, which no other offer has used.
    function createOffer(uint256 amount, uint64 priceSats, bytes calldata script) external returns (uint256 id) {
        id = _create(msg.sender, amount, priceSats, script);
        token.safeTransferFrom(msg.sender, address(this), amount);
    }

    /// @notice `createOffer` funded by an EIP-3009 `ReceiveWithAuthorization` signed by `maker`, whose
    ///         nonce is `offerNonce(maker, amount, priceSats, script)`. Anyone may submit it.
    function createOfferWithAuthorization(
        address maker,
        uint256 amount,
        uint64 priceSats,
        bytes calldata script,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external returns (uint256 id) {
        id = _create(maker, amount, priceSats, script);
        IERC3009(address(token)).receiveWithAuthorization(
            maker, address(this), amount, validAfter, validBefore, offerNonce(maker, amount, priceSats, script), v, r, s
        );
    }

    /// @notice Returns an open offer's tUSD8 to its maker.
    function cancelOffer(uint256 id) external {
        Offer storage o = _offer(id);
        if (msg.sender != o.maker) revert NotMaker();
        if (o.status != Status.Open) revert NotOpen();
        o.status = Status.Cancelled;
        emit OfferCancelled(id);
        token.safeTransfer(o.maker, o.amount);
    }

    // ---------------------------------------------------------------------------------------------
    // Taker
    // ---------------------------------------------------------------------------------------------

    /// @notice Reserves an open offer for the caller, who has approved `bondFor(id)` tUSD8.
    /// @return sats the exact satoshis to pay to the offer's script, in a Bitcoin block above the
    ///         relay's current tip and within the window
    function reserve(uint256 id) external returns (uint64 sats) {
        uint256 bond;
        (sats, bond) = _reserve(id, msg.sender);
        token.safeTransferFrom(msg.sender, address(this), bond);
    }

    /// @notice `reserve` with the bond paid by an EIP-3009 `ReceiveWithAuthorization` signed by
    ///         `taker`, whose nonce is `reserveNonce(id)`. Anyone may submit it.
    function reserveWithAuthorization(
        uint256 id,
        address taker,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external returns (uint64 sats) {
        bytes32 nonce = reserveNonce(id);
        uint256 bond;
        (sats, bond) = _reserve(id, taker);
        IERC3009(address(token)).receiveWithAuthorization(
            taker, address(this), bond, validAfter, validBefore, nonce, v, r, s
        );
    }

    /// @notice Settles a reserved offer. Anyone may call it: the tUSD8 always goes to the taker.
    /// @param rawTx the payment transaction (witness data allowed)
    /// @param height its Bitcoin block
    /// @param siblings its Merkle proof, leaf to root, internal byte order
    /// @param index its position in the block
    function claim(uint256 id, bytes calldata rawTx, uint256 height, bytes32[] calldata siblings, uint256 index)
        external
    {
        Offer storage o = _offer(id);
        if (o.status != Status.Reserved) revert NotReserved();
        Reservation memory res = _reservations[id];
        if (height <= res.afterHeight) revert OutsideWindow();

        (bytes32 txid, uint64 paid) = BtcSpv.parseTx(rawTx, o.script);
        // One transaction may pay several offers (each to its own script), so "used" is per offer.
        bytes32 key = keccak256(abi.encode(txid, id));
        if (usedPayments[key]) revert PaymentUsed();
        if (paid != res.sats) revert WrongAmount();
        (bool ok, bool late) = _checkPaid(txid, height, siblings, index, res);
        if (!ok) {
            if (late) revert OutsideWindow();
            revert NotConfirmed();
        }

        usedPayments[key] = true;
        reserved -= o.amount;
        o.status = Status.Filled;
        o.filledTx = BtcSpv.reverse(txid);
        delete _reservations[id];
        emit OfferFilled(id, res.taker, o.filledTx, o.amount);
        token.safeTransfer(res.taker, o.amount + res.bond);
    }

    /// @notice Ends a reservation whose window and claim grace have passed without a claim. The bond
    ///         goes to the maker and the offer reopens. Anyone may call it.
    function expire(uint256 id) external {
        Offer storage o = _offer(id);
        if (o.status != Status.Reserved) revert NotReserved();
        Reservation memory res = _reservations[id];
        if (_used(res.afterHeight, res.afterHash) < res.window + minConfirmations + claimGrace) revert TooEarly();
        reserved -= o.amount;
        o.status = Status.Open;
        delete _reservations[id];
        emit ReservationExpired(id, res.taker);
        token.safeTransfer(o.maker, res.bond);
    }

    // ---------------------------------------------------------------------------------------------
    // Reading
    // ---------------------------------------------------------------------------------------------

    function offer(uint256 id) external view returns (Offer memory) {
        return _offers[id];
    }

    function reservation(uint256 id) external view returns (Reservation memory) {
        return _reservations[id];
    }

    /// @notice Blocks of work left in a reservation's payment window, and whether it can be expired.
    function windowOf(uint256 id) external view returns (uint64 left, bool expirable) {
        Reservation memory res = _reservations[id];
        if (res.taker == address(0)) return (0, false);
        uint256 used = _used(res.afterHeight, res.afterHash);
        left = used < res.window ? uint64(res.window - used) : 0;
        expirable = used >= res.window + minConfirmations + claimGrace;
    }

    /// @notice The tUSD8 bond a taker locks to reserve offer `id`.
    function bondFor(uint256 id) public view returns (uint256 bond) {
        bond = _offers[id].amount * BOND_BPS / 10_000;
        if (bond < MIN_BOND) bond = MIN_BOND;
    }

    /// @notice The EIP-3009 nonce a maker signs to fund an offer with these terms.
    function offerNonce(address maker, uint256 amount, uint64 priceSats, bytes calldata script)
        public
        view
        returns (bytes32)
    {
        return keccak256(abi.encode(block.chainid, address(this), "offer", maker, amount, priceSats, keccak256(script)));
    }

    /// @notice The EIP-3009 nonce a taker signs to reserve offer `id` now. It changes with every
    ///         reservation, so a signature reserves the offer at most once.
    function reserveNonce(uint256 id) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), "reserve", id, _offers[id].reservations));
    }

    // ---------------------------------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------------------------------

    function _create(address maker, uint256 amount, uint64 priceSats, bytes calldata script)
        private
        returns (uint256 id)
    {
        if (maker == address(0)) revert ZeroAddress();
        if (amount < MIN_OFFER) revert OfferTooSmall();
        if (amount > MAX_OFFER) revert OfferTooLarge();
        if (priceSats < MIN_PRICE_SATS) revert PriceTooSmall();
        if (priceSats > MAX_PRICE_SATS) revert PriceTooLarge();
        if (!_isWitnessScript(script)) revert BadScript();
        bytes32 sh = keccak256(script);
        if (offerByScript[sh] != 0) revert ScriptUsed();
        id = ++offerCount;
        offerByScript[sh] = id;
        _offers[id] = Offer({
            maker: maker,
            status: Status.Open,
            reservations: 0,
            priceSats: priceSats,
            amount: amount,
            script: script,
            filledTx: bytes32(0)
        });
        emit OfferCreated(id, maker, amount, priceSats, script);
    }

    function _reserve(uint256 id, address taker) private returns (uint64 sats, uint256 bond) {
        Offer storage o = _offer(id);
        if (o.status != Status.Open) revert NotOpen();
        if (taker == o.maker) revert OwnOffer();
        if (reserved + o.amount > MAX_RESERVED) revert BookFull();
        (uint256 tipHeight, bytes32 tipHash, uint32 tipTime) = relay.tip();
        // A lagging relay would put the deadline in the real chain's past: refuse when it is far
        // behind, and otherwise widen the window by the lag.
        uint256 lag = block.timestamp > tipTime ? block.timestamp - tipTime : 0;
        if (lag > MAX_RELAY_LAG) revert RelayStale();
        bond = bondFor(id);
        o.reservations++;
        sats = o.priceSats + o.reservations;
        uint64 window = PAY_WINDOW + uint64(lag / BLOCK_SPACING);
        _reservations[id] = Reservation({
            taker: taker,
            sats: sats,
            afterHeight: uint64(tipHeight),
            window: window,
            bond: bond,
            afterHash: tipHash
        });
        reserved += o.amount;
        o.status = Status.Reserved;
        emit OfferReserved(id, taker, sats, uint64(tipHeight), window, bond);
    }

    /// @dev How much of the window opened at block (height, hash) has gone by, in blocks of work:
    ///      the work mined on top of that block. If that block left the best chain (a reorg, cheap on
    ///      testnet4 for a min-difficulty block), heights are counted instead, which never lengthens
    ///      a window.
    function _used(uint256 height, bytes32 hash) private view returns (uint256) {
        uint256 tipHeight = relay.tipHeight();
        if (tipHeight <= height) return 0;
        uint256 d = relay.confirmations(height, hash);
        if (d > 0) return d - 1;
        return tipHeight - height;
    }

    /// @dev Whether the payment is proven with `minConfirmations` and was mined within the window.
    ///      `late` is true when it is proven and confirmed but was mined after the window.
    function _checkPaid(
        bytes32 txid,
        uint256 height,
        bytes32[] calldata siblings,
        uint256 index,
        Reservation memory res
    ) private view returns (bool ok, bool late) {
        uint256 minConf = minConfirmations;
        uint256 d = relay.confirmations(res.afterHeight, res.afterHash);
        if (d == 0) {
            // The window's first block left the best chain: count heights instead.
            if (!relay.verifyTx(txid, height, siblings, index, minConf)) return (false, false);
            if (height - res.afterHeight > res.window) return (false, true);
            return (true, false);
        }
        // The payment's block is within the window when the work on top of it is at least the work
        // on top of the window's first block, minus the window.
        uint256 need = minConf;
        if (d > res.window && d - res.window > need) need = d - res.window;
        if (relay.verifyTx(txid, height, siblings, index, need)) return (true, false);
        return (false, need > minConf && relay.verifyTx(txid, height, siblings, index, minConf));
    }

    /// @dev Native segwit outputs only: P2WPKH, P2WSH and P2TR, the ones wallets hand out today.
    function _isWitnessScript(bytes calldata s) private pure returns (bool) {
        if (s.length == 22) return s[0] == 0x00 && s[1] == 0x14;
        if (s.length == 34) return (s[0] == 0x00 || s[0] == 0x51) && s[1] == 0x20;
        return false;
    }

    function _offer(uint256 id) private view returns (Offer storage o) {
        o = _offers[id];
        if (o.status == Status.None) revert NoOffer();
    }
}
