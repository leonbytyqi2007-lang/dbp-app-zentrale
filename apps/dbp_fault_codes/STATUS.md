# DBPerformance Fault Codes — development status

Target: BMW iDrive 7, OEM+ black/silver with subtle BMW M accents.

## Stage 1 — implemented
- Read-only SAE OBD-II Mode 03 DTC decoding module (`src/dtc.js`).
- Offline tests (`tests/dtc.test.js`).
- No diagnostic-clear requests and no ECU writes.

## Offline integration progress
- Renderer navigation and guarded RHMI host adapter (mock-tested only).
- Strict intake for supplied UDS 0x19/0x02 and OBD-II Mode 03 responses; rejects unknown commands and malformed byte payloads.
- No diagnostic requests are initiated; results must be provided by a separate verified read-only transport.
- Atomic reply batches: invalid input cannot overwrite a valid snapshot; disconnect explicitly clears stale ECU results.
- Decoded snapshot validation and defensive copies prevent malformed or later-mutated input from changing the screen.

## Not implemented yet
- MGU Store source package (`mgu-app.json`, complete package tree and actual OnlineApp bootstrap).
- TASU/diagnostic transport for actual vehicle DTC reads.
- Per-control-unit BMW fault scanning and fault descriptions.
- Actual on-car validation.

**This folder is still a prototype, not an installable app.**
Do not infer compatibility with the S58 or any BMW control module from the offline tests.
