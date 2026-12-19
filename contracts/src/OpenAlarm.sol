// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title OpenAlarm
/// @notice Public record layer for safety sensor alarms. An incident opened by a
///         threshold breach or a data outage stays open until the data is fresh,
///         the recent readings are back in the safe range, and both the operator
///         and an independent representative approve closing it.
/// @dev    No owner, no admin function, not upgradeable. This contract records
///         what was reported and who approved what; it does not prove that a
///         sensor measured correctly and it does not replace a local alarm.
contract OpenAlarm {
    struct Sensor {
        address operator; // registers the sensor, first approver
        address representative; // independent second approver
        address reporter; // key that submits readings
        int64 minValue; // lower bound of the safe range (inclusive)
        int64 maxValue; // upper bound of the safe range (inclusive)
        uint32 silenceAfter; // seconds without data before the sensor counts as silent
        uint32 cleanReadingsToClose; // consecutive safe readings required to close
        int64 lastValue;
        uint64 lastReadingAt; // block.timestamp; registration time until the first reading
        uint32 cleanStreak; // consecutive safe readings so far
        uint64 readingCount;
        uint64 activeIncidentId; // 0 = no open incident
        bool silenceOpen; // an outage was reported and no reading has arrived since
        string name;
        string unit;
    }

    struct Incident {
        uint64 sensorId;
        uint64 openedAt;
        uint64 closedAt; // 0 = still open
        int64 triggerValue; // value that opened the incident (last known value for an outage)
        int64 worstValue; // value farthest outside the safe range
        bool thresholdBreached;
        bool silenceReported;
        bool operatorApproved;
        bool representativeApproved;
        uint32 rejectedCloseAttempts;
    }

    /// @notice `CloseRejected` reason: the last reading is older than `silenceAfter`.
    uint8 public constant REASON_DATA_STALE = 1;
    /// @notice `CloseRejected` reason: fewer than `cleanReadingsToClose` safe readings in a row.
    uint8 public constant REASON_NOT_ENOUGH_CLEAN_READINGS = 2;

    Sensor[] private _sensors; // sensorId = index + 1
    Incident[] private _incidents; // incidentId = index + 1
    mapping(uint64 sensorId => uint64[] incidentIds) private _incidentIdsOf;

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

    error InvalidConfig();
    error UnknownSensor();
    error NotReporter();
    error NotApprover();
    error NoActiveIncident();
    error NotSilent();
    error SilenceAlreadyReported();

    // ---------------------------------------------------------------- writes

    /// @notice Register a sensor. The caller becomes its operator.
    function registerSensor(
        string calldata name,
        string calldata unit,
        int64 minValue,
        int64 maxValue,
        uint32 silenceAfter,
        uint32 cleanReadingsToClose,
        address representative,
        address reporter
    ) external returns (uint64 sensorId) {
        if (
            minValue >= maxValue || silenceAfter == 0 || cleanReadingsToClose == 0 || representative == address(0)
                || representative == msg.sender || reporter == address(0)
        ) revert InvalidConfig();

        Sensor storage s = _sensors.push();
        s.operator = msg.sender;
        s.representative = representative;
        s.reporter = reporter;
        s.minValue = minValue;
        s.maxValue = maxValue;
        s.silenceAfter = silenceAfter;
        s.cleanReadingsToClose = cleanReadingsToClose;
        s.lastReadingAt = uint64(block.timestamp);
        s.name = name;
        s.unit = unit;

        sensorId = uint64(_sensors.length);
        emit SensorRegistered(sensorId, msg.sender, representative, reporter);
    }

    /// @notice Submit one reading. Only the sensor's reporter may call this.
    ///         A value outside the safe range opens an incident, or, if one is
    ///         already open, clears any close approvals given so far.
    function submitReading(uint64 sensorId, int64 value) external {
        Sensor storage s = _sensor(sensorId);
        if (msg.sender != s.reporter) revert NotReporter();

        s.lastValue = value;
        s.lastReadingAt = uint64(block.timestamp);
        s.readingCount += 1;
        s.silenceOpen = false;
        emit ReadingSubmitted(sensorId, value, uint64(block.timestamp));

        if (value < s.minValue || value > s.maxValue) {
            s.cleanStreak = 0;
            uint64 incidentId = s.activeIncidentId;
            if (incidentId == 0) {
                incidentId = _openIncident(sensorId, s, true, value);
            } else {
                Incident storage inc = _incidents[incidentId - 1];
                inc.thresholdBreached = true;
                if (_distance(s, value) > _distance(s, inc.worstValue)) inc.worstValue = value;
                _resetApprovals(incidentId, inc);
            }
            emit ThresholdBreached(incidentId, sensorId, value);
        } else {
            s.cleanStreak += 1;
        }
    }

    /// @notice Record that a sensor has gone silent. Anyone may call this; the
    ///         contract itself checks that `silenceAfter` has really elapsed.
    function reportSilence(uint64 sensorId) external {
        Sensor storage s = _sensor(sensorId);
        uint64 silentFor = uint64(block.timestamp) - s.lastReadingAt;
        if (silentFor <= s.silenceAfter) revert NotSilent();
        if (s.silenceOpen) revert SilenceAlreadyReported();

        s.silenceOpen = true;
        s.cleanStreak = 0;

        uint64 incidentId = s.activeIncidentId;
        if (incidentId == 0) {
            incidentId = _openIncident(sensorId, s, false, s.lastValue);
        } else {
            Incident storage inc = _incidents[incidentId - 1];
            inc.silenceReported = true;
            _resetApprovals(incidentId, inc);
        }
        emit SilenceReported(incidentId, sensorId, msg.sender, silentFor);
    }

    /// @notice Approve closing the open incident. Callable by the operator or the
    ///         representative. If the data is stale or there are not enough safe
    ///         readings, the attempt is NOT reverted: it is counted and logged, so
    ///         an attempt to close while the hazard persists stays on record.
    /// @return closed True only when this call closed the incident.
    function approveClose(uint64 sensorId) external returns (bool closed) {
        Sensor storage s = _sensor(sensorId);
        bool isOperator = msg.sender == s.operator;
        if (!isOperator && msg.sender != s.representative) revert NotApprover();

        uint64 incidentId = s.activeIncidentId;
        if (incidentId == 0) revert NoActiveIncident();
        Incident storage inc = _incidents[incidentId - 1];

        uint8 reason = _closeBlocker(s);
        if (reason != 0) {
            inc.rejectedCloseAttempts += 1;
            emit CloseRejected(incidentId, msg.sender, reason);
            return false;
        }

        if (isOperator) inc.operatorApproved = true;
        else inc.representativeApproved = true;
        emit CloseApproved(incidentId, msg.sender);

        if (inc.operatorApproved && inc.representativeApproved) {
            inc.closedAt = uint64(block.timestamp);
            s.activeIncidentId = 0;
            emit IncidentClosed(incidentId, sensorId);
            return true;
        }
        return false;
    }

    // ----------------------------------------------------------------- reads

    function getSensor(uint64 sensorId) external view returns (Sensor memory) {
        return _sensor(sensorId);
    }

    function getIncident(uint64 incidentId) external view returns (Incident memory) {
        if (incidentId == 0 || incidentId > _incidents.length) revert NoActiveIncident();
        return _incidents[incidentId - 1];
    }

    function sensorCount() external view returns (uint64) {
        return uint64(_sensors.length);
    }

    function incidentCount() external view returns (uint64) {
        return uint64(_incidents.length);
    }

    function incidentIdsOf(uint64 sensorId) external view returns (uint64[] memory) {
        return _incidentIdsOf[sensorId];
    }

    /// @notice Current status computed at read time. `dataStale` becomes true the
    ///         moment `silenceAfter` elapses, with no transaction needed.
    function liveStatus(uint64 sensorId)
        external
        view
        returns (bool incidentOpen, bool dataStale, uint64 secondsSinceLastReading, bool canClose)
    {
        Sensor storage s = _sensor(sensorId);
        secondsSinceLastReading = uint64(block.timestamp) - s.lastReadingAt;
        dataStale = secondsSinceLastReading > s.silenceAfter;
        incidentOpen = s.activeIncidentId != 0;
        canClose = incidentOpen && _closeBlocker(s) == 0;
    }

    // -------------------------------------------------------------- internal

    function _sensor(uint64 sensorId) private view returns (Sensor storage) {
        if (sensorId == 0 || sensorId > _sensors.length) revert UnknownSensor();
        return _sensors[sensorId - 1];
    }

    function _openIncident(uint64 sensorId, Sensor storage s, bool byThreshold, int64 value)
        private
        returns (uint64 incidentId)
    {
        _incidents.push(
            Incident({
                sensorId: sensorId,
                openedAt: uint64(block.timestamp),
                closedAt: 0,
                triggerValue: value,
                worstValue: value,
                thresholdBreached: byThreshold,
                silenceReported: !byThreshold,
                operatorApproved: false,
                representativeApproved: false,
                rejectedCloseAttempts: 0
            })
        );
        incidentId = uint64(_incidents.length);
        s.activeIncidentId = incidentId;
        _incidentIdsOf[sensorId].push(incidentId);
        emit IncidentOpened(incidentId, sensorId, byThreshold, value);
    }

    function _resetApprovals(uint64 incidentId, Incident storage inc) private {
        if (inc.operatorApproved || inc.representativeApproved) {
            inc.operatorApproved = false;
            inc.representativeApproved = false;
            emit ApprovalsReset(incidentId);
        }
    }

    /// @dev 0 = closing is allowed, otherwise a `REASON_*` code.
    function _closeBlocker(Sensor storage s) private view returns (uint8) {
        if (uint64(block.timestamp) - s.lastReadingAt > s.silenceAfter) return REASON_DATA_STALE;
        if (s.cleanStreak < s.cleanReadingsToClose) return REASON_NOT_ENOUGH_CLEAN_READINGS;
        return 0;
    }

    /// @dev How far `value` lies outside the safe range; 0 when inside it.
    function _distance(Sensor storage s, int64 value) private view returns (int256) {
        if (value > s.maxValue) return int256(value) - int256(s.maxValue);
        if (value < s.minValue) return int256(s.minValue) - int256(value);
        return 0;
    }
}
