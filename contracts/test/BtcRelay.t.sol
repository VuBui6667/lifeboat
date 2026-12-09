// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BtcRelay} from "../src/BtcRelay.sol";
import {BtcSpv} from "../src/BtcSpv.sol";
import {Fixtures} from "./Fixtures.sol";

contract BtcSpvCaller {
    function parseTx(bytes calldata raw, bytes calldata script) external pure returns (bytes32, uint64) {
        return BtcSpv.parseTx(raw, script);
    }

    function verifyMerkle(bytes32 txid, bytes32 root, bytes32[] calldata siblings, uint256 index)
        external
        pure
        returns (bool)
    {
        return BtcSpv.verifyMerkle(txid, root, siblings, index);
    }
}

contract BtcRelayTest is Fixtures {
    // Testnet4 difficulty periods in the fixture start at 161280 and 163296.
    uint256 constant PERIOD_A = 161280;
    uint256 constant RETARGET = 163296;

    BtcSpvCaller spv;

    function setUp() public {
        loadFixtures();
        spv = new BtcSpvCaller();
    }

    // ---------- BtcSpv ----------

    function test_compactRoundTrip() public pure {
        uint32[4] memory samples = [uint32(0x1d00ffff), 0x1901ccd7, 0x17034219, 0x1b0404cb];
        for (uint256 i = 0; i < samples.length; i++) {
            assertEq(BtcSpv.targetToCompact(BtcSpv.compactToTarget(samples[i])), samples[i]);
        }
        assertEq(BtcSpv.compactToTarget(0x1d00ffff), uint256(0xffff) << 208);
    }

    function test_compactRejectsNegative() public {
        vm.expectRevert(BtcSpv.BadBits.selector);
        this.expand(0x1d80ffff);
    }

    function expand(uint32 bits) external pure returns (uint256) {
        return BtcSpv.compactToTarget(bits);
    }

    function test_parseTx_realPayment() public view {
        (bytes32 txid, uint64 paid) = spv.parseTx(payRaw, PAY_SCRIPT);
        assertEq(txid, payTxid);
        assertEq(paid, PAY_SATS);
        (, uint64 none) = spv.parseTx(payRaw, hex"0014000000000000000000000000000000000000beef");
        assertEq(none, 0);
    }

    function test_parseTx_rejectsTruncatedAndTrailing() public {
        vm.expectRevert(BtcSpv.TxTruncated.selector);
        spv.parseTx(slice(payRaw, 0, payRaw.length - 1), PAY_SCRIPT);
        vm.expectRevert(BtcSpv.TxTrailing.selector);
        spv.parseTx(bytes.concat(payRaw, hex"00"), PAY_SCRIPT);
    }

    function test_merkle_realProof() public view {
        bytes32 root = _merkleRootOf(payHeight);
        assertTrue(spv.verifyMerkle(payTxid, root, paySiblings, payIndex));
        assertFalse(spv.verifyMerkle(payTxid, root, paySiblings, payIndex + 1));
        assertFalse(spv.verifyMerkle(bytes32(uint256(payTxid) ^ 1), root, paySiblings, payIndex));
    }

    function test_requiredBits_matchesRealChain() public view {
        // Walk a full period and the retarget: every header's bits must be what the rules demand.
        uint32 periodBits = bitsOf(PERIOD_A);
        uint32 periodStart = timeOf(PERIOD_A);
        for (uint256 h = PERIOD_A + 1; h <= RETARGET + 50; h++) {
            (uint32 want, uint32 pb, uint32 ps) = BtcSpv.requiredBits(
                true, h, timeOf(h - 1), bitsOf(h - 1), periodBits, periodStart, timeOf(h)
            );
            assertEq(want, bitsOf(h), "bits");
            (periodBits, periodStart) = (pb, ps);
        }
    }

    // ---------- BtcRelay ----------

    function test_syncAcrossRetarget() public {
        BtcRelay relay = deployRelay(PERIOD_A + 10, PERIOD_A);
        sync(relay, last);
        (uint256 height, bytes32 hash,) = relay.tip();
        assertEq(height, last);
        assertEq(hash, BtcSpv.dsha256(header(last)));
    }

    function test_checkpointMidPeriod_thenPayment() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        sync(relay, last);
        assertTrue(relay.verifyTx(payTxid, payHeight, paySiblings, payIndex, 1));
        uint256 conf = relay.confirmations(payHeight, BtcSpv.dsha256(header(payHeight)));
        assertGt(conf, 0);
        assertLt(conf, last - payHeight + 1, "testnet4 confirmations count work, not blocks");
        assertFalse(relay.verifyTx(payTxid, payHeight, paySiblings, payIndex, conf + 1));
    }

    function test_resubmittingStoredHeadersWritesNothing() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        sync(relay, payHeight);
        assertEq(relay.submitHeaders(payHeight - 10, headers(payHeight - 9, payHeight)), 0);
    }

    function test_rejectsWrongParent() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        vm.warp(timeOf(last));
        vm.expectRevert(BtcRelay.UnknownParent.selector);
        relay.submitHeaders(payHeight - 20, header(payHeight - 18));
    }

    function test_rejectsBrokenLink() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        vm.warp(timeOf(last));
        bytes memory batch = bytes.concat(header(payHeight - 19), header(payHeight - 17));
        vm.expectRevert(abi.encodeWithSelector(BtcRelay.BrokenLink.selector, 1));
        relay.submitHeaders(payHeight - 20, batch);
    }

    function test_rejectsTamperedHeader() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        vm.warp(timeOf(last));
        bytes memory h = header(payHeight - 19);
        h[76] = bytes1(uint8(h[76]) ^ 1); // nonce: the hash no longer meets the target
        vm.expectRevert();
        relay.submitHeaders(payHeight - 20, h);
    }

    function test_rejectsHeaderFromTheFuture() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        vm.warp(timeOf(payHeight - 19) - 3 hours);
        vm.expectRevert(abi.encodeWithSelector(BtcRelay.TimeInFuture.selector, 0));
        relay.submitHeaders(payHeight - 20, header(payHeight - 19));
    }

    function test_rejectsBadBatchSize() public {
        BtcRelay relay = deployRelay(payHeight - 20, RETARGET);
        vm.expectRevert(BtcRelay.BadBatch.selector);
        relay.submitHeaders(payHeight - 20, hex"00");
    }

    function _merkleRootOf(uint256 h) private view returns (bytes32 root) {
        bytes memory b = header(h);
        assembly {
            root := mload(add(b, 68))
        }
    }
}
