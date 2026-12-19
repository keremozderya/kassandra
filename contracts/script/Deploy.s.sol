// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {OpenAlarm} from "../src/OpenAlarm.sol";

/// @notice Deploys OpenAlarm. The contract takes no constructor arguments.
contract Deploy is Script {
    function run() external returns (OpenAlarm alarm) {
        vm.startBroadcast();
        alarm = new OpenAlarm();
        vm.stopBroadcast();
        console.log("OpenAlarm:", address(alarm));
    }
}
