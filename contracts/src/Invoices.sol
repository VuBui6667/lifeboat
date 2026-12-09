// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC3009, Lifeboat} from "./Lifeboat.sol";

/// @title Invoices
/// @notice Get paid in tUSD8 by someone who only holds bitcoin.
/// @dev A merchant opens an invoice on an open Lifeboat offer: this contract reserves the offer as
///      the taker, with the merchant's bond. The customer pays the reservation's exact satoshis on
///      Bitcoin, from any wallet, and never touches Aevum. Once the payment is proven (Lifeboat
///      `claim`, which anyone may call), the offer's tUSD8 and the bond come here, and `settle` hands
///      them to the merchant. If the customer never pays, the reservation expires, the bond goes to
///      the offer's maker as Lifeboat's rules say, and the invoice lapses.
///
///      An invoice is tied to one reservation by its number: Lifeboat counts every reservation of an
///      offer, so a fill under a later reservation (someone else's) can never be taken for this one.
contract Invoices {
    using SafeERC20 for IERC20;

    enum State {
        None,
        Waiting, // reserved, waiting for the Bitcoin payment
        Paid, // proven on Aevum and handed to the merchant
        Lapsed // the reservation expired unpaid
    }

    struct Invoice {
        address merchant;
        State state;
        uint32 reservation; // which of the offer's reservations is this invoice's
        uint256 offerId;
        uint256 payout; // tUSD8 the merchant gets once paid: the offer's amount plus the bond back
        string memo;
    }

    uint256 public constant MAX_MEMO = 120;

    Lifeboat public immutable boat;
    IERC20 public immutable token;
    uint256 public invoiceCount;
    mapping(uint256 id => Invoice) private _invoices;

    event InvoiceCreated(
        uint256 indexed id, address indexed merchant, uint256 indexed offerId, uint256 amount, uint64 sats, string memo
    );
    event InvoicePaid(uint256 indexed id, address indexed merchant, uint256 payout, bytes32 btcTxid);
    event InvoiceLapsed(uint256 indexed id, address indexed merchant);

    error MemoTooLong();
    error NoInvoice();
    error NotWaiting();
    error NotPaidYet();

    constructor(Lifeboat boat_) {
        boat = boat_;
        token = boat_.token();
    }

    /// @notice Opens an invoice for one open offer's amount. The caller approved `boat.bondFor(offerId)`.
    /// @return id the invoice; @return sats what the customer pays on Bitcoin
    function create(uint256 offerId, string calldata memo) external returns (uint256 id, uint64 sats) {
        uint256 bond = boat.bondFor(offerId);
        token.safeTransferFrom(msg.sender, address(this), bond);
        return _open(msg.sender, offerId, memo, bond);
    }

    /// @notice `create` with the bond paid by an EIP-3009 `ReceiveWithAuthorization` signed by
    ///         `merchant` to this contract, whose nonce is `createNonce(...)`. Anyone may submit it.
    function createWithAuthorization(
        address merchant,
        uint256 offerId,
        string calldata memo,
        uint256 validAfter,
        uint256 validBefore,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external returns (uint256 id, uint64 sats) {
        uint256 bond = boat.bondFor(offerId);
        IERC3009(address(token)).receiveWithAuthorization(
            merchant, address(this), bond, validAfter, validBefore, createNonce(merchant, offerId, memo), v, r, s
        );
        return _open(merchant, offerId, memo, bond);
    }

    /// @notice Hands a paid invoice's tUSD8 to its merchant, or marks it lapsed. Anyone may call it.
    function settle(uint256 id) public {
        Invoice storage inv = _invoice(id);
        if (inv.state != State.Waiting) revert NotWaiting();
        Lifeboat.Offer memory o = boat.offer(inv.offerId);
        bool ours = o.reservations == inv.reservation;
        if (ours && o.status == Lifeboat.Status.Reserved) revert NotPaidYet();
        if (ours && o.status == Lifeboat.Status.Filled) {
            inv.state = State.Paid;
            emit InvoicePaid(id, inv.merchant, inv.payout, o.filledTx);
            token.safeTransfer(inv.merchant, inv.payout);
        } else {
            inv.state = State.Lapsed;
            emit InvoiceLapsed(id, inv.merchant);
        }
    }

    /// @notice Proves the customer's payment on Lifeboat and settles the invoice in one call.
    function claimAndSettle(uint256 id, bytes calldata rawTx, uint256 height, bytes32[] calldata siblings, uint256 index)
        external
    {
        boat.claim(_invoice(id).offerId, rawTx, height, siblings, index);
        settle(id);
    }

    // ---------------------------------------------------------------------------------------------

    function invoice(uint256 id) external view returns (Invoice memory) {
        return _invoices[id];
    }

    /// @notice The nonce a merchant signs for `createWithAuthorization`. It binds the offer, the
    ///         offer's next reservation and the memo, so a submitter can change none of them.
    function createNonce(address merchant, uint256 offerId, string calldata memo) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                address(this), block.chainid, merchant, offerId, boat.offer(offerId).reservations, keccak256(bytes(memo))
            )
        );
    }

    function _open(address merchant, uint256 offerId, string calldata memo, uint256 bond)
        private
        returns (uint256 id, uint64 sats)
    {
        if (bytes(memo).length > MAX_MEMO) revert MemoTooLong();
        token.forceApprove(address(boat), bond);
        sats = boat.reserve(offerId);
        Lifeboat.Offer memory o = boat.offer(offerId);
        id = ++invoiceCount;
        _invoices[id] = Invoice({
            merchant: merchant,
            state: State.Waiting,
            reservation: o.reservations,
            offerId: offerId,
            payout: o.amount + bond,
            memo: memo
        });
        emit InvoiceCreated(id, merchant, offerId, o.amount, sats, memo);
    }

    function _invoice(uint256 id) private view returns (Invoice storage inv) {
        inv = _invoices[id];
        if (inv.state == State.None) revert NoInvoice();
    }
}
