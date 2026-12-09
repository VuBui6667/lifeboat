// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {BtcRelay} from "../src/BtcRelay.sol";
import {Lifeboat} from "../src/Lifeboat.sol";
import {Purser, IAgentIdentity} from "../src/Purser.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {Fixtures} from "./Fixtures.sol";

/// @dev Stands in for the ERC-8004 identity registry: an ERC-721 of agents.
contract MockIdentity is IAgentIdentity {
    mapping(uint256 => address) public ownerOf;

    function set(uint256 id, address who) external {
        ownerOf[id] = who;
    }
}

/// @dev An agent sells the owner's tUSD8 through Purser, and the real testnet4 payment from
///      LifeboatTest (3,001 sats to PAY_SCRIPT in block 164394) fills its offer.
contract PurserTest is Fixtures {
    MockUSD8 token;
    BtcRelay relay;
    Lifeboat boat;
    MockIdentity identity;
    Purser purser;

    address owner = makeAddr("owner");
    address agent = makeAddr("agent");
    address taker = makeAddr("taker");
    address stranger = makeAddr("stranger");

    uint256 constant AGENT_ID = 7;
    uint256 constant AMOUNT = 25e6; // 25 tUSD8
    uint64 constant PRICE = 3000; // 120 sats per tUSD8
    uint64 constant FLOOR = 100; // sats per tUSD8
    uint128 constant MAX_OFFER = 30e6;
    uint128 constant CAP = 60e6;
    bytes constant OTHER_SCRIPT = hex"0014000000000000000000000000000000000000beef";
    bytes constant THIEF_SCRIPT = hex"00140000000000000000000000000000000000000bad";

    function setUp() public {
        loadFixtures();
        token = new MockUSD8();
        relay = deployRelay(payHeight - 20, 163296);
        sync(relay, payHeight - 3);
        boat = new Lifeboat(IERC20(address(token)), relay, 1, 6);
        identity = new MockIdentity();
        identity.set(AGENT_ID, agent);
        purser = new Purser(owner, boat, identity);
        token.mint(address(purser), 200e6);
        token.mint(taker, 10e6);

        bytes[] memory payouts = new bytes[](2);
        payouts[0] = PAY_SCRIPT;
        payouts[1] = OTHER_SCRIPT;
        vm.startPrank(owner);
        purser.addPayouts(payouts);
        purser.grant(agent, AGENT_ID, uint64(block.timestamp + 1 days), FLOOR, MAX_OFFER, CAP);
        vm.stopPrank();
    }

    function _agentPost(uint256 amount, uint64 price, bytes memory script) internal returns (uint256) {
        vm.prank(agent);
        return purser.postAsAgent(amount, price, script);
    }

    // ---------- the happy path, with a real Bitcoin payment ----------

    function test_agentOfferFilledByRealPayment() public {
        uint256 id = _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
        assertEq(boat.offer(id).maker, address(purser));
        assertEq(purser.mandate(agent).committed, AMOUNT);

        vm.startPrank(taker);
        token.approve(address(boat), boat.bondFor(id));
        assertEq(boat.reserve(id), 3001);
        vm.stopPrank();

        sync(relay, last);
        boat.claim(id, payRaw, payHeight, paySiblings, payIndex);
        assertEq(uint8(boat.offer(id).status), uint8(Lifeboat.Status.Filled));
        assertEq(token.balanceOf(address(purser)), 200e6 - AMOUNT);
        // A fill still counts against the cap.
        assertEq(purser.mandate(agent).committed, AMOUNT);
    }

    // ---------- every limit in the mandate ----------

    function test_payoutMustBeApprovedByOwner() public {
        vm.expectRevert(Purser.PayoutNotAllowed.selector);
        _agentPost(AMOUNT, PRICE, THIEF_SCRIPT);
    }

    function test_payoutUsedOnce() public {
        _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
        vm.expectRevert(Purser.PayoutNotAllowed.selector);
        _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
    }

    function test_priceFloor() public {
        // 25 tUSD8 at 100 sats each is 2,500 sats; one sat less is refused.
        vm.expectRevert(Purser.BelowPriceFloor.selector);
        _agentPost(AMOUNT, 2499, PAY_SCRIPT);
        _agentPost(AMOUNT, 2500, PAY_SCRIPT);
    }

    function test_perOfferLimit() public {
        vm.expectRevert(Purser.OverOfferLimit.selector);
        _agentPost(MAX_OFFER + 1, 1e6, PAY_SCRIPT);
    }

    function test_capCountsEveryOfferAndCancelGivesBack() public {
        _agentPost(MAX_OFFER, 1e6, PAY_SCRIPT);
        _agentPost(MAX_OFFER, 1e6, OTHER_SCRIPT);
        bytes[] memory more = new bytes[](1);
        more[0] = hex"0014000000000000000000000000000000000000cafe";
        vm.prank(owner);
        purser.addPayouts(more);
        vm.expectRevert(Purser.OverCap.selector);
        _agentPost(1e6, 1e6, more[0]);

        vm.prank(agent);
        purser.cancel(1);
        assertEq(purser.mandate(agent).committed, MAX_OFFER);
        _agentPost(1e6, 1e6, more[0]);
    }

    function test_mandateExpires() public {
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(Purser.MandateExpired.selector);
        _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
    }

    function test_revokeIsImmediate() public {
        uint256 id = _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
        vm.prank(owner);
        purser.revoke(agent);
        vm.expectRevert(Purser.NoMandate.selector);
        _agentPost(AMOUNT, PRICE, OTHER_SCRIPT);
        // A revoked agent cannot touch its old offers either; the owner can.
        vm.prank(agent);
        vm.expectRevert(Purser.NoMandate.selector);
        purser.cancel(id);
        vm.prank(owner);
        purser.cancel(id);
        assertEq(token.balanceOf(address(purser)), 200e6);
    }

    function test_identityMovedAwayEndsMandate() public {
        identity.set(AGENT_ID, stranger);
        vm.expectRevert(Purser.NotIdentityOwner.selector);
        _agentPost(AMOUNT, PRICE, PAY_SCRIPT);
        (bool live,) = purser.room(agent);
        assertFalse(live);
    }

    function test_grantNeedsTheIdentityOwner() public {
        vm.prank(owner);
        vm.expectRevert(Purser.NotIdentityOwner.selector);
        purser.grant(stranger, AGENT_ID, uint64(block.timestamp + 1 days), FLOOR, MAX_OFFER, CAP);
    }

    function test_badMandatesRefused() public {
        vm.startPrank(owner);
        vm.expectRevert(Purser.BadMandate.selector);
        purser.grant(agent, AGENT_ID, uint64(block.timestamp), FLOOR, MAX_OFFER, CAP);
        vm.expectRevert(Purser.BadMandate.selector);
        purser.grant(agent, AGENT_ID, uint64(block.timestamp + 1), 0, MAX_OFFER, CAP);
        vm.expectRevert(Purser.BadMandate.selector);
        purser.grant(agent, AGENT_ID, uint64(block.timestamp + 1), FLOOR, MAX_OFFER, MAX_OFFER - 1);
        vm.stopPrank();
    }

    // ---------- who may do what ----------

    function test_strangerHasNoPower() public {
        vm.startPrank(stranger);
        vm.expectRevert(Purser.NoMandate.selector);
        purser.postAsAgent(AMOUNT, PRICE, PAY_SCRIPT);
        vm.expectRevert(Purser.NotOwner.selector);
        purser.withdraw(stranger, 1);
        vm.expectRevert(Purser.NotOwner.selector);
        purser.grant(stranger, 0, uint64(block.timestamp + 1 days), FLOOR, MAX_OFFER, CAP);
        bytes[] memory s = new bytes[](1);
        s[0] = THIEF_SCRIPT;
        vm.expectRevert(Purser.NotOwner.selector);
        purser.addPayouts(s);
        vm.stopPrank();
    }

    function test_agentCannotCancelOwnersOffer() public {
        vm.prank(owner);
        uint256 id = purser.post(AMOUNT, PRICE, OTHER_SCRIPT);
        vm.prank(agent);
        vm.expectRevert(Purser.NotYours.selector);
        purser.cancel(id);
    }

    function test_ownerPostsFreelyAndWithdraws() public {
        vm.startPrank(owner);
        uint256 id = purser.post(AMOUNT, 1000, THIEF_SCRIPT); // the owner's own call: no floor, any script
        purser.cancel(id);
        purser.withdraw(owner, 200e6);
        vm.stopPrank();
        assertEq(token.balanceOf(owner), 200e6);
    }

    function test_ownerPostConsumesApprovedPayout() public {
        vm.prank(owner);
        purser.post(AMOUNT, PRICE, OTHER_SCRIPT);
        assertFalse(purser.payoutAllowed(keccak256(OTHER_SCRIPT)));
    }
}
