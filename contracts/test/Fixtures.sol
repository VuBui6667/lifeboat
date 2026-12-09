// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {BtcRelay} from "../src/BtcRelay.sol";

/// @dev Real Bitcoin testnet4 data from test/fixtures/testnet4.json (scripts/gen_fixtures.py):
///      every header from 161280 to 164420, and one real payment in block 164394.
abstract contract Fixtures is Test {
    uint256 internal first;
    uint256 internal last;
    bytes[] internal hdrs; // hdrs[h - first] is the header at height h

    bytes internal payRaw;
    bytes32 internal payTxid; // internal byte order
    uint256 internal payHeight;
    uint256 internal payIndex;
    bytes32[] internal paySiblings;
    /// @dev The payment's first output: 3,001 sats to tb1q3ksrf3dsxkdf48sqfsxzhxwumsd3lv6h0jmxz9.
    bytes internal constant PAY_SCRIPT = hex"00148da034c5b0359a9a9e004c0c2b99dcdc1b1fb357";
    uint64 internal constant PAY_SATS = 3001;

    function loadFixtures() internal {
        string memory json = vm.readFile("test/fixtures/testnet4.json");
        first = vm.parseJsonUint(json, ".first");
        bytes memory chain = vm.parseJsonBytes(json, ".headers");
        last = first + chain.length / 80 - 1;
        for (uint256 i = 0; i < chain.length / 80; i++) {
            hdrs.push(slice(chain, i * 80, 80));
        }
        payRaw = vm.parseJsonBytes(json, ".payment.raw");
        payTxid = reverse32(vm.parseJsonBytes32(json, ".payment.txid"));
        payHeight = vm.parseJsonUint(json, ".payment.height");
        payIndex = vm.parseJsonUint(json, ".payment.index");
        paySiblings = vm.parseJsonBytes32Array(json, ".payment.siblings");
    }

    /// @dev Headers `from`..`to` (inclusive), concatenated.
    function headers(uint256 from, uint256 to) internal view returns (bytes memory out) {
        for (uint256 h = from; h <= to; h++) {
            out = bytes.concat(out, hdrs[h - first]);
        }
    }

    function header(uint256 h) internal view returns (bytes memory) {
        return hdrs[h - first];
    }

    function timeOf(uint256 h) internal view returns (uint32) {
        bytes memory b = header(h);
        return uint32(uint8(b[68])) | uint32(uint8(b[69])) << 8 | uint32(uint8(b[70])) << 16
            | uint32(uint8(b[71])) << 24;
    }

    function bitsOf(uint256 h) internal view returns (uint32) {
        bytes memory b = header(h);
        return uint32(uint8(b[72])) | uint32(uint8(b[73])) << 8 | uint32(uint8(b[74])) << 16
            | uint32(uint8(b[75])) << 24;
    }

    /// @dev A testnet4 relay whose checkpoint is block `cp`, in the difficulty period that starts at `periodFirst`.
    function deployRelay(uint256 cp, uint256 periodFirst) internal returns (BtcRelay) {
        uint32[10] memory prev;
        for (uint256 j = 0; j < 10; j++) {
            prev[j] = timeOf(cp - 10 + j);
        }
        return new BtcRelay(
            true,
            BtcRelay.Checkpoint({
                height: cp,
                header: header(cp),
                periodStart: timeOf(periodFirst),
                periodBits: bitsOf(periodFirst),
                prevTimes: prev
            })
        );
    }

    /// @dev Submits every header from the relay's tip + 1 to `to`, in full batches.
    function sync(BtcRelay relay, uint256 to) internal {
        vm.warp(timeOf(to) + 1);
        uint256 h = relay.tipHeight();
        while (h < to) {
            uint256 end = h + relay.MAX_BATCH();
            if (end > to) end = to;
            relay.submitHeaders(h, headers(h + 1, end));
            h = end;
        }
    }

    function slice(bytes memory b, uint256 start, uint256 len) internal pure returns (bytes memory out) {
        out = new bytes(len);
        // Word-by-word copy (no MCOPY on Shanghai). The last word may write past `len` into `out`'s
        // padding, which is then cut back to `len`.
        assembly {
            let src := add(add(b, 32), start)
            let dst := add(out, 32)
            for { let i := 0 } lt(i, len) { i := add(i, 32) } { mstore(add(dst, i), mload(add(src, i))) }
        }
    }

    function reverse32(bytes32 x) internal pure returns (bytes32 r) {
        for (uint256 i = 0; i < 32; i++) {
            r |= bytes32(uint256(uint8(x[i])) << (8 * i));
        }
    }
}
