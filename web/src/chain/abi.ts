// BU DOSYA ÜRETİLİR, ELLE DEĞİŞTİRME. Kaynak: contracts/src/OpenAlarm.sol
// Yenilemek için: contracts/ içinde `forge build`, sonra web/ içinde `pnpm abi`.
export const openAlarmAbi = [
  {
    "type": "function",
    "name": "REASON_DATA_STALE",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "REASON_NOT_ENOUGH_CLEAN_READINGS",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint8",
        "internalType": "uint8"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "approveClose",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "closed",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "getIncident",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct OpenAlarm.Incident",
        "components": [
          {
            "name": "sensorId",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "openedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "closedAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "triggerValue",
            "type": "int64",
            "internalType": "int64"
          },
          {
            "name": "worstValue",
            "type": "int64",
            "internalType": "int64"
          },
          {
            "name": "thresholdBreached",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "silenceReported",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "operatorApproved",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "representativeApproved",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "rejectedCloseAttempts",
            "type": "uint32",
            "internalType": "uint32"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "getSensor",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "tuple",
        "internalType": "struct OpenAlarm.Sensor",
        "components": [
          {
            "name": "operator",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "representative",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "reporter",
            "type": "address",
            "internalType": "address"
          },
          {
            "name": "minValue",
            "type": "int64",
            "internalType": "int64"
          },
          {
            "name": "maxValue",
            "type": "int64",
            "internalType": "int64"
          },
          {
            "name": "silenceAfter",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "cleanReadingsToClose",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "lastValue",
            "type": "int64",
            "internalType": "int64"
          },
          {
            "name": "lastReadingAt",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "cleanStreak",
            "type": "uint32",
            "internalType": "uint32"
          },
          {
            "name": "readingCount",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "activeIncidentId",
            "type": "uint64",
            "internalType": "uint64"
          },
          {
            "name": "silenceOpen",
            "type": "bool",
            "internalType": "bool"
          },
          {
            "name": "name",
            "type": "string",
            "internalType": "string"
          },
          {
            "name": "unit",
            "type": "string",
            "internalType": "string"
          }
        ]
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "incidentCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "incidentIdsOf",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "",
        "type": "uint64[]",
        "internalType": "uint64[]"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "liveStatus",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [
      {
        "name": "incidentOpen",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "dataStale",
        "type": "bool",
        "internalType": "bool"
      },
      {
        "name": "secondsSinceLastReading",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "canClose",
        "type": "bool",
        "internalType": "bool"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "registerSensor",
    "inputs": [
      {
        "name": "name",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "unit",
        "type": "string",
        "internalType": "string"
      },
      {
        "name": "minValue",
        "type": "int64",
        "internalType": "int64"
      },
      {
        "name": "maxValue",
        "type": "int64",
        "internalType": "int64"
      },
      {
        "name": "silenceAfter",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "cleanReadingsToClose",
        "type": "uint32",
        "internalType": "uint32"
      },
      {
        "name": "representative",
        "type": "address",
        "internalType": "address"
      },
      {
        "name": "reporter",
        "type": "address",
        "internalType": "address"
      }
    ],
    "outputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "reportSilence",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "function",
    "name": "sensorCount",
    "inputs": [],
    "outputs": [
      {
        "name": "",
        "type": "uint64",
        "internalType": "uint64"
      }
    ],
    "stateMutability": "view"
  },
  {
    "type": "function",
    "name": "submitReading",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "internalType": "uint64"
      },
      {
        "name": "value",
        "type": "int64",
        "internalType": "int64"
      }
    ],
    "outputs": [],
    "stateMutability": "nonpayable"
  },
  {
    "type": "event",
    "name": "ApprovalsReset",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CloseApproved",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "approver",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "CloseRejected",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "approver",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "reason",
        "type": "uint8",
        "indexed": false,
        "internalType": "uint8"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "IncidentClosed",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "IncidentOpened",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "byThreshold",
        "type": "bool",
        "indexed": false,
        "internalType": "bool"
      },
      {
        "name": "value",
        "type": "int64",
        "indexed": false,
        "internalType": "int64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ReadingSubmitted",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "value",
        "type": "int64",
        "indexed": false,
        "internalType": "int64"
      },
      {
        "name": "timestamp",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SensorRegistered",
    "inputs": [
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "operator",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "representative",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      },
      {
        "name": "reporter",
        "type": "address",
        "indexed": false,
        "internalType": "address"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "SilenceReported",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "reportedBy",
        "type": "address",
        "indexed": true,
        "internalType": "address"
      },
      {
        "name": "secondsSilent",
        "type": "uint64",
        "indexed": false,
        "internalType": "uint64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "event",
    "name": "ThresholdBreached",
    "inputs": [
      {
        "name": "incidentId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "sensorId",
        "type": "uint64",
        "indexed": true,
        "internalType": "uint64"
      },
      {
        "name": "value",
        "type": "int64",
        "indexed": false,
        "internalType": "int64"
      }
    ],
    "anonymous": false
  },
  {
    "type": "error",
    "name": "InvalidConfig",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NoActiveIncident",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotApprover",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotReporter",
    "inputs": []
  },
  {
    "type": "error",
    "name": "NotSilent",
    "inputs": []
  },
  {
    "type": "error",
    "name": "SilenceAlreadyReported",
    "inputs": []
  },
  {
    "type": "error",
    "name": "UnknownSensor",
    "inputs": []
  }
] as const
