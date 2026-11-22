# DBPerformance MHD+ – iDrive 7 source v0.5

**Development/source-only, not an installable or vehicle-tested release.**

**Current packaged UI has two pages:** Live Adjustments (MapSwitch, Valves, Max Cooling controls together) and MHD Connect. The separate four-page design in `design/four-pages-DRAFT.json` is a **draft, not the shipped package**. `tests/check_id7.js` checks the actual two-page package. MHD functions use the existing IterioDev-origin code in `src/main.js`; those vehicle-control paths have not been validated on target hardware.

## What's new

MHD Connect now makes a real, non-invasive **GET /status** request to the local Unix control socket of Noahbg OBD Bridge v1.0.0 (`/run/mgu-obd-adapter/control.sock`). It displays whether the independently installed service responds, whether the hotspot listener is active and whether **some** diagnostic client is attached. Connection to Noahbg is not connection to MHD.

The upstream service is BM3-only and blocks ECU programming. This module does not copy, install, enable, probe or modify that service. It sends **no diagnostic frames**, opens no ports and cannot flash an ECU. The app does not declare a Noahbg service dependency; the read-only observation is optional and will display NOT DETECTED if the service or permissions are unavailable.

## Integration approach (reuse upstream; do not reimplement controls)

**Live Adjustments** already reuses the IterioDev-origin MHD MapSwitch, valve and Max Cooling diagnostic paths over BMW TASU. Preserve these paths and their upstream attribution; focus on DBPerformance branding, two-page layout and source-to-package consistency.

**MHD Connect** currently observes Noahbg's bridge service through its local `GET /status` endpoint only. That endpoint does not transport MHD diagnostic commands, and the existing Noahbg bridge release is BM3-specific. The current app therefore has **two independent communication paths**, not an MHD-over-Noahbg connection.

Before implementing MHD support in the bridge:
1. Inspect the exact pinned Noahbg bridge source, especially its transport, client protocol and filtering rules, alongside the MHD client's documented transport requirements.
2. Establish whether MHD supports the required endpoint/protocol; do not infer compatibility from BM3 connectivity or a successful `/status` response.
3. If an adapter is feasible, implement it as a separate, tested transport layer, preserving the existing Live Adjustments logic and requiring explicit vehicle validation.
4. Until that work is proven, label the bridge BM3-only and avoid any MHD-connected or ECU-flash claim.

## Packaging and safety boundary

The deployed source tree is under `package/`, including `package/src/main.js` and `package/renderer/screens.json`. The sibling `src/` directory and `design/four-pages-DRAFT.json` are not evidence that those screens are packaged. A green GitHub Actions result validates offline structure and tests only, not a compiled MGU installation or real DME responses. MHD Connect reports the status of an optional BM3-only bridge; it does not establish an MHD connection.

## Offline verification

`node tests/check_id7.js`
`node tests/test_bridge_status.js`

No BMW SDK, real diagnostic sessions or hardware were used for these tests. The compiled MGU app build and car testing remain open work.

Attribution: existing IterioDev sources and their notices are retained. Noahbg bridge API/status semantics were consulted from `https://github.com/Noahbg/mgu-apps` (MIT), but no Noahbg files have been bundled.
