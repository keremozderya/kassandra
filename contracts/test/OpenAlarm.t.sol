// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {OpenAlarm} from "../src/OpenAlarm.sol";

contract OpenAlarmTest is Test {
    OpenAlarm internal alarm;

    address internal operator = makeAddr("operator");
    address internal representative = makeAddr("representative");
    address internal reporter = makeAddr("reporter");
    address internal watcher = makeAddr("watcher");
    address internal stranger = makeAddr("stranger");

    int64 internal constant MIN = 0;
    int64 internal constant MAX = 100; // %1.00
    uint32 internal constant SILENCE_AFTER = 10;
    uint32 internal constant CLEAN_TO_CLOSE = 5;

    uint64 internal sensorId;

    event SensorRegistered(uint64 indexed sensorId, address indexed operator, address representative, address reporter);
    event ReadingSubmitted(uint64 indexed sensorId, int64 value, uint64 timestamp);
    event IncidentOpened(uint64 indexed incidentId, uint64 indexed sensorId, bool byThreshold, int64 value);
    event ThresholdBreached(uint64 indexed incidentId, uint64 indexed sensorId, int64 value);
    event SilenceReported(
        uint64 indexed incidentId, uint64 indexed sensorId, address indexed reportedBy, uint64 secondsSilent
    );
    event CloseApproved(uint64 indexed incidentId, address indexed approver);
    event CloseRejected(uint64 indexed incidentId, address indexed approver, uint8 reason);
    event ApprovalsReset(uint64 indexed incidentId);
    event IncidentClosed(uint64 indexed incidentId, uint64 indexed sensorId);

    function setUp() public {
        vm.warp(1_800_000_000);
        alarm = new OpenAlarm();
        vm.prank(operator);
        sensorId = alarm.registerSensor(
            "Metan (benzetim)", "% CH4", MIN, MAX, SILENCE_AFTER, CLEAN_TO_CLOSE, representative, reporter
        );
    }

    // ------------------------------------------------------------ helpers

    function _read(int64 value) internal {
        skip(1);
        vm.prank(reporter);
        alarm.submitReading(sensorId, value);
    }

    function _cleanReadings(uint256 count) internal {
        for (uint256 i = 0; i < count; i++) {
            _read(40);
        }
    }

    function _approve(address who) internal returns (bool closed) {
        vm.prank(who);
        closed = alarm.approveClose(sensorId);
    }

    // ----------------------------------------------------------- register

    function test_Register_StoresConfigAndStartsAtOne() public view {
        assertEq(sensorId, 1);
        assertEq(alarm.sensorCount(), 1);
        OpenAlarm.Sensor memory s = alarm.getSensor(sensorId);
        assertEq(s.operator, operator);
        assertEq(s.representative, representative);
        assertEq(s.reporter, reporter);
        assertEq(s.minValue, MIN);
        assertEq(s.maxValue, MAX);
        assertEq(s.silenceAfter, SILENCE_AFTER);
        assertEq(s.cleanReadingsToClose, CLEAN_TO_CLOSE);
        assertEq(s.lastReadingAt, block.timestamp);
        assertEq(s.activeIncidentId, 0);
        assertEq(s.name, "Metan (benzetim)");
        assertEq(s.unit, "% CH4");
    }

    function test_Register_EmitsEvent() public {
        vm.expectEmit();
        emit SensorRegistered(2, stranger, representative, reporter);
        vm.prank(stranger);
        alarm.registerSensor("CO", "ppm", 0, 3500, 30, 3, representative, reporter);
    }

    function test_Register_RevertsOnInvalidConfig() public {
        vm.startPrank(operator);
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 100, 100, 10, 5, representative, reporter);
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 0, 100, 0, 5, representative, reporter);
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 0, 100, 10, 0, representative, reporter);
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 0, 100, 10, 5, address(0), reporter);
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 0, 100, 10, 5, operator, reporter); // operator cannot be its own second approver
        vm.expectRevert(OpenAlarm.InvalidConfig.selector);
        alarm.registerSensor("x", "y", 0, 100, 10, 5, representative, address(0));
        vm.stopPrank();
    }

    function test_UnknownSensor_Reverts() public {
        vm.expectRevert(OpenAlarm.UnknownSensor.selector);
        alarm.getSensor(0);
        vm.expectRevert(OpenAlarm.UnknownSensor.selector);
        alarm.getSensor(2);
        vm.expectRevert(OpenAlarm.UnknownSensor.selector);
        alarm.liveStatus(99);
        vm.prank(reporter);
        vm.expectRevert(OpenAlarm.UnknownSensor.selector);
        alarm.submitReading(2, 10);
    }

    // ------------------------------------------------------------ readings

    function test_Reading_OnlyReporter() public {
        vm.prank(operator);
        vm.expectRevert(OpenAlarm.NotReporter.selector);
        alarm.submitReading(sensorId, 10);
    }

    function test_Reading_SafeValueUpdatesStateWithoutIncident() public {
        vm.expectEmit();
        emit ReadingSubmitted(sensorId, 40, uint64(block.timestamp + 1));
        _read(40);
        _read(100); // upper bound is inclusive
        _read(0); // lower bound is inclusive

        OpenAlarm.Sensor memory s = alarm.getSensor(sensorId);
        assertEq(s.lastValue, 0);
        assertEq(s.lastReadingAt, block.timestamp);
        assertEq(s.readingCount, 3);
        assertEq(s.cleanStreak, 3);
        assertEq(s.activeIncidentId, 0);
        assertEq(alarm.incidentCount(), 0);
    }

    function test_Reading_AboveMaxOpensIncident() public {
        _cleanReadings(2);
        skip(1);
        vm.expectEmit();
        emit IncidentOpened(1, sensorId, true, 155);
        vm.expectEmit();
        emit ThresholdBreached(1, sensorId, 155);
        vm.prank(reporter);
        alarm.submitReading(sensorId, 155);

        OpenAlarm.Sensor memory s = alarm.getSensor(sensorId);
        assertEq(s.activeIncidentId, 1);
        assertEq(s.cleanStreak, 0);

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertEq(inc.sensorId, sensorId);
        assertEq(inc.openedAt, block.timestamp);
        assertEq(inc.closedAt, 0);
        assertEq(inc.triggerValue, 155);
        assertEq(inc.worstValue, 155);
        assertTrue(inc.thresholdBreached);
        assertFalse(inc.silenceReported);

        uint64[] memory ids = alarm.incidentIdsOf(sensorId);
        assertEq(ids.length, 1);
        assertEq(ids[0], 1);
    }

    function test_Reading_BelowMinOpensIncident() public {
        _read(-5);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 1);
        assertEq(alarm.getIncident(1).worstValue, -5);
    }

    function test_Reading_WorstValueTracksFarthestFromRange() public {
        _read(155);
        _read(169);
        _read(120);
        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertEq(inc.triggerValue, 155);
        assertEq(inc.worstValue, 169);
        assertEq(alarm.incidentCount(), 1); // further breaches do not open a second incident
    }

    // ------------------------------------------------------------- silence

    function test_Silence_NotSilentBeforeDeadline() public {
        _read(40);
        skip(SILENCE_AFTER); // exactly at the limit is still not silent
        vm.prank(watcher);
        vm.expectRevert(OpenAlarm.NotSilent.selector);
        alarm.reportSilence(sensorId);
    }

    function test_Silence_AnyoneCanReportAfterDeadline() public {
        _read(40);
        skip(SILENCE_AFTER + 1);

        vm.expectEmit();
        emit IncidentOpened(1, sensorId, false, 40);
        vm.expectEmit();
        emit SilenceReported(1, sensorId, stranger, SILENCE_AFTER + 1);
        vm.prank(stranger);
        alarm.reportSilence(sensorId);

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertFalse(inc.thresholdBreached);
        assertTrue(inc.silenceReported);
        assertEq(inc.triggerValue, 40);
        assertTrue(alarm.getSensor(sensorId).silenceOpen);
    }

    function test_Silence_CannotBeReportedTwiceForSameOutage() public {
        skip(SILENCE_AFTER + 1);
        vm.prank(watcher);
        alarm.reportSilence(sensorId);
        skip(30);
        vm.prank(watcher);
        vm.expectRevert(OpenAlarm.SilenceAlreadyReported.selector);
        alarm.reportSilence(sensorId);
    }

    function test_Silence_NewOutageAfterDataResumesIsReportable() public {
        skip(SILENCE_AFTER + 1);
        vm.prank(watcher);
        alarm.reportSilence(sensorId);

        _read(40);
        assertFalse(alarm.getSensor(sensorId).silenceOpen);

        skip(SILENCE_AFTER + 1);
        vm.prank(watcher);
        alarm.reportSilence(sensorId);
        assertEq(alarm.incidentCount(), 1); // same incident is still open
    }

    function test_Silence_DuringOpenIncidentMarksItAndResetsApprovals() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);
        assertFalse(_approve(operator));
        assertTrue(alarm.getIncident(1).operatorApproved);

        skip(SILENCE_AFTER + 1);
        vm.expectEmit();
        emit ApprovalsReset(1);
        vm.prank(watcher);
        alarm.reportSilence(sensorId);

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertTrue(inc.thresholdBreached);
        assertTrue(inc.silenceReported);
        assertFalse(inc.operatorApproved);
        assertEq(alarm.getSensor(sensorId).cleanStreak, 0);
    }

    // --------------------------------------------------------------- close

    function test_Close_OnlyOperatorOrRepresentative() public {
        _read(155);
        vm.prank(stranger);
        vm.expectRevert(OpenAlarm.NotApprover.selector);
        alarm.approveClose(sensorId);
        vm.prank(reporter);
        vm.expectRevert(OpenAlarm.NotApprover.selector);
        alarm.approveClose(sensorId);
    }

    function test_Close_RevertsWithoutIncident() public {
        _read(40);
        vm.prank(operator);
        vm.expectRevert(OpenAlarm.NoActiveIncident.selector);
        alarm.approveClose(sensorId);
    }

    /// The headline claim: while the hazard persists the operator cannot close the
    /// incident, and the attempt itself stays on record.
    function test_Close_RejectedWhileValueStillHigh_AttemptIsRecorded() public {
        _read(155);

        vm.expectEmit();
        emit CloseRejected(1, operator, alarm.REASON_NOT_ENOUGH_CLEAN_READINGS());
        assertFalse(_approve(operator));
        assertFalse(_approve(operator));

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertEq(inc.rejectedCloseAttempts, 2);
        assertFalse(inc.operatorApproved);
        assertEq(inc.closedAt, 0);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 1);
    }

    function test_Close_RejectedUntilEnoughCleanReadings() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE - 1);
        assertFalse(_approve(representative));
        assertEq(alarm.getIncident(1).rejectedCloseAttempts, 1);

        _cleanReadings(1);
        assertFalse(_approve(representative));
        assertTrue(alarm.getIncident(1).representativeApproved);
    }

    function test_Close_RejectedWhenDataStale() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);
        skip(SILENCE_AFTER + 1);

        vm.expectEmit();
        emit CloseRejected(1, operator, alarm.REASON_DATA_STALE());
        assertFalse(_approve(operator));
        assertEq(alarm.getIncident(1).rejectedCloseAttempts, 1);
    }

    /// One approval is never enough, even when every other condition holds.
    function test_Close_OperatorAloneCannotClose() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);

        assertFalse(_approve(operator));
        assertFalse(_approve(operator)); // repeating the same approval changes nothing

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertTrue(inc.operatorApproved);
        assertFalse(inc.representativeApproved);
        assertEq(inc.closedAt, 0);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 1);
    }

    function test_Close_RepresentativeAloneCannotClose() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);
        assertFalse(_approve(representative));
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 1);
    }

    function test_Close_BothApprovalsCloseTheIncident() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);

        vm.expectEmit();
        emit CloseApproved(1, operator);
        assertFalse(_approve(operator));

        vm.expectEmit();
        emit CloseApproved(1, representative);
        vm.expectEmit();
        emit IncidentClosed(1, sensorId);
        assertTrue(_approve(representative));

        OpenAlarm.Incident memory inc = alarm.getIncident(1);
        assertEq(inc.closedAt, block.timestamp);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 0);
    }

    function test_Close_NewBreachResetsApprovals() public {
        _read(155);
        _cleanReadings(CLEAN_TO_CLOSE);
        assertFalse(_approve(operator));

        skip(1);
        vm.expectEmit();
        emit ApprovalsReset(1);
        vm.prank(reporter);
        alarm.submitReading(sensorId, 140);

        assertFalse(alarm.getIncident(1).operatorApproved);

        // The representative cannot finish a close that the new breach invalidated.
        assertFalse(_approve(representative));
        assertEq(alarm.getIncident(1).rejectedCloseAttempts, 1);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 1);
    }

    function test_Close_HistorySurvivesAndNextBreachOpensNewIncident() public {
        _read(155);
        _approve(operator); // rejected, recorded
        _cleanReadings(CLEAN_TO_CLOSE);
        _approve(operator);
        _approve(representative);

        _read(180);
        assertEq(alarm.incidentCount(), 2);
        assertEq(alarm.getSensor(sensorId).activeIncidentId, 2);

        OpenAlarm.Incident memory first = alarm.getIncident(1);
        assertGt(first.closedAt, 0);
        assertEq(first.rejectedCloseAttempts, 1);
        assertEq(first.worstValue, 155);

        uint64[] memory ids = alarm.incidentIdsOf(sensorId);
        assertEq(ids.length, 2);
        assertEq(ids[1], 2);
    }

    function test_GetIncident_RevertsForUnknownId() public {
        vm.expectRevert(OpenAlarm.NoActiveIncident.selector);
        alarm.getIncident(0);
        vm.expectRevert(OpenAlarm.NoActiveIncident.selector);
        alarm.getIncident(1);
    }

    // ---------------------------------------------------------- liveStatus

    function test_LiveStatus_StaleWithoutAnyTransaction() public {
        _read(40);
        (bool incidentOpen, bool dataStale, uint64 since, bool canClose) = alarm.liveStatus(sensorId);
        assertFalse(incidentOpen);
        assertFalse(dataStale);
        assertEq(since, 0);
        assertFalse(canClose);

        skip(SILENCE_AFTER + 1);
        (, dataStale, since,) = alarm.liveStatus(sensorId);
        assertTrue(dataStale);
        assertEq(since, SILENCE_AFTER + 1);
    }

    function test_LiveStatus_CanCloseFollowsConditions() public {
        _read(155);
        (bool incidentOpen,,, bool canClose) = alarm.liveStatus(sensorId);
        assertTrue(incidentOpen);
        assertFalse(canClose);

        _cleanReadings(CLEAN_TO_CLOSE);
        (,,, canClose) = alarm.liveStatus(sensorId);
        assertTrue(canClose);

        skip(SILENCE_AFTER + 1);
        (,,, canClose) = alarm.liveStatus(sensorId);
        assertFalse(canClose);
    }

    // ------------------------------------------------------------ isolation

    function test_Sensors_AreIndependent() public {
        vm.prank(stranger);
        uint64 other = alarm.registerSensor("CO", "ppm", 0, 3500, 30, 3, representative, watcher);

        _read(155);
        assertEq(alarm.getSensor(other).activeIncidentId, 0);

        vm.prank(reporter);
        vm.expectRevert(OpenAlarm.NotReporter.selector);
        alarm.submitReading(other, 10);

        vm.prank(operator);
        vm.expectRevert(OpenAlarm.NotApprover.selector);
        alarm.approveClose(other);
    }

    function testFuzz_Reading_IncidentIffOutOfRange(int64 value) public {
        _read(value);
        bool outOfRange = value < MIN || value > MAX;
        assertEq(alarm.getSensor(sensorId).activeIncidentId != 0, outOfRange);
    }
}
