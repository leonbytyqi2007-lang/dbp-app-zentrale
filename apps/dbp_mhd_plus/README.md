# DBPerformance MHD+ – iDrive 7 source v0.5

**Development/source-only, not an installable or vehicle-tested release.**

Four pages: MapSwitch, Valves Control, Max Cooling, MHD Connect. MHD functions use the existing IterioDev-origin code in `src/main.js`; those vehicle-control paths have not been validated on target hardware.

## What's new

MHD Connect now makes a real, non-invasive **GET /status** request to the local Unix control socket of Noahbg OBD Bridge v1.0.0 (`/run/mgu-obd-adapter/control.sock`). It displays whether the independently installed service responds, whether the hotspot listener is active and whether **some** diagnostic client is attached. Connection to Noahbg is not connection to MHD.

The upstream service is BM3-only and blocks ECU programming. This module does not copy, install, enable, probe or modify that service. It sends **no diagnostic frames**, opens no ports and cannot flash an ECU. The app does not declare a Noahbg service dependency; the read-only observation is optional and will display NOT DETECTED if the service or permissions are unavailable.

## Offline verification

`node tests/check_id7.js`
`node tests/test_bridge_status.js`

No BMW SDK, real diagnostic sessions or hardware were used for these tests. The compiled MGU app build and car testing remain open work.

Attribution: existing IterioDev sources and their notices are retained. Noahbg bridge API/status semantics were consulted from `https://github.com/Noahbg/mgu-apps` (MIT), but no Noahbg files have been bundled.
