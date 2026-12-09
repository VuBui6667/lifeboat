// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {BtcRelay} from "../src/BtcRelay.sol";
import {Lifeboat} from "../src/Lifeboat.sol";
import {Invoices} from "../src/Invoices.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {Fixtures} from "./Fixtures.sol";
import {Signing} from "./Signing.sol";

/// @dev The same real testnet4 payment as LifeboatTest (3,001 sats to tb1q3ksr…np9x in block 164394)
///      pays a merchant's invoice: the customer only ever touched Bitcoin.
contract InvoicesTest is Fixtures {
    MockUSD8 token;
    BtcRelay relay;
    Lifeboat boat;
    Invoices invoices;

    address maker = makeAddr("maker");
    address merchant;
    uint256 merchantKey;
    address keeper = makeAddr("keeper");

    uint256 constant AMOUNT = 25e6;
    uint64 constant PRICE = 3000;
    uint256 bond;

    function setUp() public {
        loadFixtures();
        (merchant, merchantKey) = makeAddrAndKey("merchant");
        token = new MockUSD8();
        relay = deployRelay(payHeight - 20, 163296);
        sync(relay, payHeight - 3);
        boat = new Lifeboat(IERC20(address(token)), relay, 1, 6);
        invoices = new Invoices(boat);
        token.mint(maker, 1_000e6);
        token.mint(merchant, 1e6);
        bond = boat.bondFor(_offer());
    }

    function _offer() internal returns (uint256 id) {
        vm.startPrank(maker);
        token.approve(address(boat), AMOUNT);
        id = boat.createOffer(AMOUNT, PRICE, PAY_SCRIPT);
        vm.stopPrank();
    }

    function _invoice(uint256 offerId) internal returns (uint256 id, uint64 sats) {
        vm.startPrank(merchant);
        token.approve(address(invoices), bond);
        (id, sats) = invoices.create(offerId, "Order 42: two coffees");
        vm.stopPrank();
    }

    function test_customerPaysInBitcoinMerchantGetsTusd8() public {
        (uint256 id, uint64 sats) = _invoice(1);
        assertEq(sats, 3001);
        assertEq(boat.reservation(1).taker, address(invoices));
        assertEq(token.balanceOf(merchant), 1e6 - bond);

        vm.expectRevert(Invoices.NotPaidYet.selector);
        invoices.settle(id);

        sync(relay, last);
        vm.prank(keeper); // the keeper settles Lifeboat as usual; the tUSD8 lands here
        boat.claim(1, payRaw, payHeight, paySiblings, payIndex);
        invoices.settle(id);

        assertEq(uint8(invoices.invoice(id).state), uint8(Invoices.State.Paid));
        assertEq(token.balanceOf(merchant), 1e6 + AMOUNT);
        assertEq(token.balanceOf(address(invoices)), 0);
        vm.expectRevert(Invoices.NotWaiting.selector);
        invoices.settle(id);
    }

    function test_claimAndSettleInOneCall() public {
        (uint256 id,) = _invoice(1);
        sync(relay, last);
        vm.prank(keeper);
        invoices.claimAndSettle(id, payRaw, payHeight, paySiblings, payIndex);
        assertEq(token.balanceOf(merchant), 1e6 + AMOUNT);
    }

    function test_unpaidInvoiceLapsesAndCannotTakeALaterFill() public {
        // Reserve long before the fixture's end, so the window and the grace can go by.
        relay = deployRelay(payHeight - 400, 163296);
        sync(relay, payHeight - 397);
        boat = new Lifeboat(IERC20(address(token)), relay, 1, 6);
        invoices = new Invoices(boat);
        _offer();
        (uint256 id,) = _invoice(1);
        sync(relay, last); // the customer never pays
        boat.expire(1);
        // Someone else reserves the reopened offer; its fill must never count for this invoice.
        address other = makeAddr("other");
        token.mint(other, 1e6);
        vm.startPrank(other);
        token.approve(address(boat), bond);
        boat.reserve(1);
        vm.stopPrank();

        invoices.settle(id);
        assertEq(uint8(invoices.invoice(id).state), uint8(Invoices.State.Lapsed));
        assertEq(token.balanceOf(merchant), 1e6 - bond);
    }

    function test_gaslessInvoiceCannotBeAltered() public {
        string memory memo = "Order 7";
        bytes32 nonce = invoices.createNonce(merchant, 1, memo);
        Signing.Auth memory a = Signing.Auth({
            from: merchant,
            to: address(invoices),
            value: bond,
            validAfter: 0,
            validBefore: block.timestamp + 1 hours,
            nonce: nonce
        });
        (uint8 v, bytes32 r, bytes32 s) = Signing.signReceive(vm, merchantKey, token.DOMAIN_SEPARATOR(), a);

        vm.prank(keeper); // a relayer can't swap the memo (or the offer): the nonce no longer matches
        vm.expectRevert();
        invoices.createWithAuthorization(merchant, 1, "Order 8", 0, a.validBefore, v, r, s);

        vm.prank(keeper);
        (uint256 id, uint64 sats) = invoices.createWithAuthorization(merchant, 1, memo, 0, a.validBefore, v, r, s);
        assertEq(sats, 3001);
        assertEq(invoices.invoice(id).merchant, merchant);
        assertEq(invoices.invoice(id).payout, AMOUNT + bond);
    }

    function test_memoIsCapped() public {
        vm.startPrank(merchant);
        token.approve(address(invoices), bond);
        vm.expectRevert(Invoices.MemoTooLong.selector);
        invoices.create(1, string(new bytes(121)));
        vm.stopPrank();
    }
}
