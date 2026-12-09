// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {BtcRelay} from "../src/BtcRelay.sol";
import {Lifeboat} from "../src/Lifeboat.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";

/// @notice Deploys BtcRelay (Bitcoin testnet4, from deploy/checkpoint-testnet4.json) and Lifeboat.
/// @dev Env: TOKEN (tUSD8 address; omitted on a local chain, where a MockUSD8 is deployed),
///      MIN_CONF (default 1), CLAIM_GRACE (default 6).
///      Write the checkpoint first: `python3 scripts/checkpoint.py`.
contract Deploy is Script {
    function run() external {
        string memory json = vm.readFile("deploy/checkpoint-testnet4.json");
        uint256[] memory prev = vm.parseJsonUintArray(json, ".prevTimes");
        uint32[10] memory prevTimes;
        for (uint256 i = 0; i < 10; i++) {
            prevTimes[i] = uint32(prev[i]);
        }
        BtcRelay.Checkpoint memory cp = BtcRelay.Checkpoint({
            height: vm.parseJsonUint(json, ".height"),
            header: vm.parseJsonBytes(json, ".header"),
            periodStart: uint32(vm.parseJsonUint(json, ".periodStart")),
            periodBits: uint32(vm.parseJsonUint(json, ".periodBits")),
            prevTimes: prevTimes
        });
        address token = vm.envOr("TOKEN", address(0));
        uint64 minConf = uint64(vm.envOr("MIN_CONF", uint256(1)));
        uint64 grace = uint64(vm.envOr("CLAIM_GRACE", uint256(6)));

        vm.startBroadcast();
        if (token == address(0)) token = address(new MockUSD8());
        BtcRelay relay = new BtcRelay(true, cp);
        Lifeboat boat = new Lifeboat(IERC20(token), relay, minConf, grace);
        vm.stopBroadcast();

        console.log("token    ", token);
        console.log("BtcRelay ", address(relay));
        console.log("Lifeboat ", address(boat));
        console.log("checkpoint", cp.height);
        console.log("deploy block", block.number);
    }
}
