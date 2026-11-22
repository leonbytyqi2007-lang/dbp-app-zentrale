# DBPerformance Fault Codes — development status

Target: BMW iDrive 7, OEM+ black/silver with subtle BMW M accents.

## Stage 1 — implemented
- Read-only SAE OBD-II Mode 03 DTC decoding module (`src/dtc.js`).
- Offline tests (`tests/dtc.test.js`).
- No diagnostic-clear requests and no ECU writes.

## Not implemented yet
- MGU Store source package (`mgu-app.json`, RHMI host and renderer).
- TASU/diagnostic transport for actual vehicle DTC reads.
- Per-control-unit BMW fault scanning and fault descriptions.
- Actual on-car validation.

**This folder is still a prototype, not an installable app.**
Do not infer compatibility with the S58 or any BMW control module from the offline tests.
