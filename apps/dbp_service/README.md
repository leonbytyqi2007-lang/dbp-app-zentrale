# DBPerformance Service — iDrive 7 prototype

Read-only service overview based on verified input data. Supports engine oil, brake fluid, front/rear brakes, vehicle check and inspection, with due/soon/ok states.

**Current scope:** Offline model and tests only. No BMW CBS transport, service reset, installable package or vehicle validation. An empty source displays unavailable instead of invented service values. No upstream code has been copied.

Run tests: `node --test apps/dbp_service/tests/*.test.js`
