// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {BtcRelay} from "../src/BtcRelay.sol";
import {Lifeboat} from "../src/Lifeboat.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {Fixtures} from "./Fixtures.sol";
import {Signing} from "./Signing.sol";

/// @dev Settles an offer with a real Bitcoin testnet4 payment: transaction 4f72bf…c65c paid 3,001 sats
///      to tb1q3ksr…np9x in block 164394. An offer priced at 3,000 sats asks its first taker for
///      3,000 + 1 = 3,001 sats, so that payment fills it.
contract LifeboatTest is Fixtures {
    MockUSD8 token;
    BtcRelay relay;
    Lifeboat boat;

    address maker;
    uint256 makerKey;
    address taker;
    uint256 takerKey;
    address keeper = makeAddr("keeper");

    uint256 constant AMOUNT = 25e6; // 25 tUSD8
    uint64 constant PRICE = 3000;
    uint256 reservedAt; // relay tip when the taker reserves

    function setUp() public {
        loadFixtures();
        (maker, makerKey) = makeAddrAndKey("maker");
        (taker, takerKey) = makeAddrAndKey("taker");
        token = new MockUSD8();
        reservedAt = payHeight - 3;
        relay = deployRelay(payHeight - 20, 163296);
        sync(relay, reservedAt);
        boat = new Lifeboat(IERC20(address(token)), relay, 1, 6);
        token.mint(maker, 1_000e6);
        token.mint(taker, 10e6);
    }

    function _open() internal returns (uint256 id) {
        vm.startPrank(maker);
        token.approve(address(boat), AMOUNT);
        id = boat.createOffer(AMOUNT, PRICE, PAY_SCRIPT);
        vm.stopPrank();
    }

    function _reserve(uint256 id) internal returns (uint64 sats) {
        vm.startPrank(taker);
        token.approve(address(boat), boat.bondFor(id));
        sats = boat.reserve(id);
        vm.stopPrank();
    }

    // ---------- the whole trade, with a real Bitcoin payment ----------

    function test_realPaymentFillsOffer() public {
        uint256 id = _open();
        assertEq(token.balanceOf(address(boat)), AMOUNT);
        uint64 sats = _reserve(id);
        assertEq(sats, 3001);

        sync(relay, last); // Bitcoin moves on; the payment gets buried
        uint256 takerBefore = token.balanceOf(taker);
        vm.prank(keeper); // anyone can settle; the money still goes to the taker
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);

        Lifeboat.Offer memory o = boat.offer(id);
        assertEq(uint8(o.status), uint8(Lifeboat.Status.Filled));
        assertEq(o.filledTx, reverse32(payTxid));
        assertEq(token.balanceOf(taker), takerBefore + AMOUNT + boat.bondFor(id));
        assertEq(token.balanceOf(address(boat)), 0);
        assertEq(boat.reserved(), 0);
    }

    function test_claimTwiceFails() public {
        uint256 id = _open();
        _reserve(id);
        sync(relay, last);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
        vm.expectRevert(Lifeboat.NotReserved.selector);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
    }

    function test_paymentBeforeReservationDoesNotCount() public {
        // Reserve only after the payment's block is already in the relay.
        sync(relay, payHeight + 1);
        uint256 id = _open();
        _reserve(id);
        sync(relay, last);
        vm.expectRevert(Lifeboat.OutsideWindow.selector);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
    }

    function test_wrongAmountFails() public {
        // Priced at 3,005 sats, the first reservation asks for 3,006: the real 3,001-sat payment does not fit.
        vm.startPrank(maker);
        token.approve(address(boat), AMOUNT);
        uint256 id = boat.createOffer(AMOUNT, PRICE + 5, PAY_SCRIPT);
        vm.stopPrank();
        assertEq(_reserve(id), 3006);
        sync(relay, last);
        vm.expectRevert(Lifeboat.WrongAmount.selector);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
    }

    function test_notConfirmedYet() public {
        uint256 id = _open();
        _reserve(id);
        sync(relay, payHeight - 1); // the payment's block is not in the relay yet
        vm.expectRevert(Lifeboat.NotConfirmed.selector);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
    }

    function test_badProofFails() public {
        uint256 id = _open();
        _reserve(id);
        sync(relay, last);
        vm.expectRevert(Lifeboat.NotConfirmed.selector);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex + 1);
    }

    // ---------- offers ----------

    function test_cancelReturnsFunds() public {
        uint256 id = _open();
        vm.prank(maker);
        boat.cancelOffer(id);
        assertEq(token.balanceOf(maker), 1_000e6);
        vm.startPrank(taker);
        token.approve(address(boat), 1e6);
        vm.expectRevert(Lifeboat.NotOpen.selector);
        boat.reserve(id);
        vm.stopPrank();
    }

    function test_onlyMakerCancels() public {
        uint256 id = _open();
        vm.prank(taker);
        vm.expectRevert(Lifeboat.NotMaker.selector);
        boat.cancelOffer(id);
    }

    function test_cannotCancelReserved() public {
        uint256 id = _open();
        _reserve(id);
        vm.prank(maker);
        vm.expectRevert(Lifeboat.NotOpen.selector);
        boat.cancelOffer(id);
    }

    function test_scriptCanOnlyBeUsedOnce() public {
        _open();
        vm.startPrank(maker);
        token.approve(address(boat), AMOUNT);
        vm.expectRevert(Lifeboat.ScriptUsed.selector);
        boat.createOffer(AMOUNT, PRICE, PAY_SCRIPT);
        vm.stopPrank();
    }

    function test_rejectsLegacyScriptAndBadSizes() public {
        vm.startPrank(maker);
        token.approve(address(boat), type(uint256).max);
        vm.expectRevert(Lifeboat.BadScript.selector);
        boat.createOffer(AMOUNT, PRICE, hex"76a914000000000000000000000000000000000000000088ac");
        vm.expectRevert(Lifeboat.OfferTooSmall.selector);
        boat.createOffer(0.5e6, PRICE, PAY_SCRIPT);
        vm.expectRevert(Lifeboat.OfferTooLarge.selector);
        boat.createOffer(1_001e6, PRICE, PAY_SCRIPT);
        vm.expectRevert(Lifeboat.PriceTooSmall.selector);
        boat.createOffer(AMOUNT, 999, PAY_SCRIPT);
        vm.stopPrank();
    }

    function test_makerCannotReserveOwnOffer() public {
        uint256 id = _open();
        vm.startPrank(maker);
        token.approve(address(boat), 1e6);
        vm.expectRevert(Lifeboat.OwnOffer.selector);
        boat.reserve(id);
        vm.stopPrank();
    }

    function test_staleRelayRefusesReservations() public {
        uint256 id = _open();
        vm.warp(block.timestamp + 4 hours);
        vm.startPrank(taker);
        token.approve(address(boat), 1e6);
        vm.expectRevert(Lifeboat.RelayStale.selector);
        boat.reserve(id);
        vm.stopPrank();
    }

    function test_expireOnlyAfterWindowAndGrace() public {
        uint256 id = _open();
        _reserve(id);
        vm.expectRevert(Lifeboat.TooEarly.selector);
        boat.expire(id);
        (uint64 left, bool expirable) = boat.windowOf(id);
        assertEq(left, boat.PAY_WINDOW());
        assertFalse(expirable);
    }

    // ---------- gasless: signatures anyone can submit ----------

    function _sign(uint256 key, address from, uint256 value, bytes32 nonce)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        Signing.Auth memory a = Signing.Auth({
            from: from,
            to: address(boat),
            value: value,
            validAfter: 0,
            validBefore: block.timestamp + 1 hours,
            nonce: nonce
        });
        return Signing.signReceive(vm, key, token.DOMAIN_SEPARATOR(), a);
    }

    function test_gaslessOfferCannotBeAltered() public {
        uint256 deadline = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) =
            _sign(makerKey, maker, AMOUNT, boat.offerNonce(maker, AMOUNT, PRICE, PAY_SCRIPT));
        // A relayer cannot change the terms: a different price means a different nonce.
        vm.prank(keeper);
        vm.expectRevert();
        boat.createOfferWithAuthorization(maker, AMOUNT, PRICE + 1, PAY_SCRIPT, 0, deadline, v, r, s);
    }

    function test_gaslessOfferAndReservation() public {
        uint256 deadline = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) =
            _sign(makerKey, maker, AMOUNT, boat.offerNonce(maker, AMOUNT, PRICE, PAY_SCRIPT));
        vm.prank(keeper);
        uint256 id = boat.createOfferWithAuthorization(maker, AMOUNT, PRICE, PAY_SCRIPT, 0, deadline, v, r, s);
        assertEq(token.balanceOf(address(boat)), AMOUNT);

        (v, r, s) = _sign(takerKey, taker, boat.bondFor(id), boat.reserveNonce(id));
        vm.prank(keeper);
        assertEq(boat.reserveWithAuthorization(id, taker, 0, deadline, v, r, s), 3001);
        assertEq(boat.reservation(id).taker, taker);

        sync(relay, last);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
        assertEq(token.balanceOf(taker), 10e6 + AMOUNT);
    }
}
