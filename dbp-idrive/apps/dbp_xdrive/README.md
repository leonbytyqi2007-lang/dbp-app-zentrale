# DBP xDrive 0.1.0

Standalone DBPerformance app for the existing ID7/ID8 kit, detected by
dbp-idrive/mgu-repo.json. Shared renderer, input gate and DBP icon.

- Real read-only DSC/LMV SGBD identification and transfer-case torque/status.
- German UI, 4WD/2WD reported-state cards, actual/target front-axle torque.
- No simulated vehicle values. Unsupported, malformed or stale replies show unknown.
- No background polling when the screen is closed; Stop all cancels queued reads.
- The 4WD/2WD cards are indicators, not switch buttons. No writes are present.

## Compatibility and next stage
The upstream project documented a G01 X3 M40i reference pairing (DSC 0F2850,
LMV 0F29E0) and other vehicle observations. The F97 X3 M Competition has not
been validated by this project. Matching identifiers alone are not a vehicle
authorization. Collect the DSC/LMV indexes and status on a stationary vehicle,
then separately validate the exact model, DSC/ABS effects, safe actuation
conditions and recovery with appropriate vehicle test equipment before adding
any switching capability. No coding, flashing, bypass or resets.

The BMW SDK is required for actual app packaging. No vehicle test, build or
installation is claimed by this source commit. Use the existing licensed kit
and source catalog workflow. Tests: node tools/test_dbp_xdrive.js from dbp-idrive/.
