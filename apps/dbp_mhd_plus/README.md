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

## Verified Noahbg v1.0.0 protocol constraints

Source review: `Noahbg/mgu-apps/apps/noahg_obdbridge/README.md` and `Noahbg/mgu-apps/native/hu-obd-adapter/README.md` (upstream default branch, reviewed 2026-11-22).

- Noahbg exposes ENET discovery over UDP 6811 and diagnostics over TCP 6801 on the vehicle hotspot. It supports the **observed BM3 protocol only**; it does not implement DoIP, DCAN or vendor-adapter emulation.
- The bridge's diagnostic allowlist permits read-oriented UDS services `01`, `09`, `19`, `1A`, `21`, `22`, plus restricted session/tester-present and exact metadata operations. **Actuator-control / `0x2F` is denied** by the bridge's policy.
- The inherited Live Adjustments implementation sends MHD MapSwitch, flap and cooling writes via BMW TASU using `0x2F`. These requests **cannot pass through Noahbg v1.0.0's default bridge policy**. Do not bypass or weaken that safety boundary just to make the UI appear connected.
- The MHD Connect page's local `GET /status` is only a service health observation; it cannot demonstrate an MHD-compatible ENET client, nor does it carry those `0x2F` writes.
- **Decision:** retain the upstream TASU-backed Live Adjustments functions as the existing vehicle-control path; keep Noahbg status separately labelled BM3-only. Before implementing a true phone-to-MHD bridge, obtain an authorized, documented MHD transport handshake/adapter specification and confirm supported BMW hardware. Then design and test an explicitly scoped adapter without silently broadening Noahbg's vehicle-write permissions.

Upstream references: https://github.com/Noahbg/mgu-apps/blob/main/apps/noahg_obdbridge/README.md and https://github.com/Noahbg/mgu-apps/blob/main/native/hu-obd-adapter/README.md.

## Phone platform compatibility (iOS and Android)

The intended connection is **phone MHD app → BMW Wi-Fi hotspot → head-unit bridge → vehicle**. The bridge should not depend on whether the phone runs iOS or Android: it should expose a documented network endpoint and protocol that the official MHD client on each platform can actually use.

**Important distinction:** an OS-neutral TCP/UDP endpoint is not proof of MHD compatibility. Verify each official MHD client's supported adapter/transport discovery and handshake separately; the two platforms may differ in network permissions, discovery and adapter support. Never infer MHD support from Noahbg's existing BM3 UDP 6811 / TCP 6801 listener.

**Acceptance gates before any programming attempt:**
1. Obtain authorized MHD adapter/transport specifications or a documented, supported MHD network interface for the target vehicle/ECU.
2. Verify iOS and Android discovery/handshake independently on a bench or simulator, without sending ECU writes.
3. Validate safe read-only ECU identification and robust connection-loss handling on supported hardware.
4. Review programming-session permissions and failure/recovery requirements separately; Noahbg v1.0.0 explicitly denies programming, and its read-only policy must not be bypassed.
5. Only after documented compatibility and controlled vehicle testing may the UI claim MHD connection or flashing support.

Current status: **neither iOS nor Android MHD flashing is implemented or validated**. The existing bridge status screen is a read-only observer.

## Official MHD connectivity evidence (reviewed 2026-11-22)

Official MHD documentation:
- [Hardware Requirements](https://mhd-tuning.atlassian.net/wiki/spaces/MFS2/pages/5603339/Hardware+Requirements): MHD Universal WiFi adapter supports **iOS and Android** and F/G-series BMWs. ENET cable is documented for iOS; K+DCan cable is documented for Android on supported older platforms. These are **adapter/cable compatibility claims**, not confirmation of an arbitrary head-unit bridge.
- [Connecting to Car](https://mhd-tuning.atlassian.net/wiki/spaces/MFS2/pages/11173892/Connecting+to+Car): MHD WiFi adapter connection procedure is shared across iOS and Android; on iOS 14+, local network permission is required. The documented read-only smoke test is **Codes → Read DME Codes**.
- [MHD Universal WiFi adapter](https://mhdtuning.com/pages/mhd-wireless-adapter/1000): the official adapter uses **ENET for F/G-series** and CAN for other supported applications. This does not document its discovery handshake, exact UDP/TCP implementation or any support for Noahbg's BM3 listener.

**Engineering implication:** aim for a platform-neutral phone-to-vehicle network transport, but separately validate official MHD app discovery on both OSes. **Do not** assume the BM3 ENET port numbers or the adapter WiFi SSID establish MHD compatibility. Do not impersonate MHD's adapter without an authorized specification. Prioritize a documented, read-only DME-code/identity connection test before any ECU programming design. There is **no verified adapterless MHD flashing path** in this repository.

## ENET network prerequisite and discovery checkpoint

Official MHD [Connecting to Car](https://mhd-tuning.atlassian.net/wiki/spaces/MFS2/pages/11173892/Connecting+to+Car) documents the MHD WiFi adapter connection separately from direct ENET cable connection. The ENET cable is documented for iOS with a physical Ethernet interface and automatic IP configuration; the official WiFi adapter works with both iOS and Android. Neither guide documents the **BMW MGU's built-in WiFi hotspot** as a supported replacement.

The [MHD Universal adapter](https://mhdtuning.com/pages/mhd-wireless-adapter/1000) uses ENET for F/G-series BMWs, but an ENET-capable car does **not** imply the MGU hotspot routes the required discovery or diagnostic traffic. Noahbg's BM3 listener is not a generic ENET router and must not be represented as one.

**Read-only engineering checkpoint, before writing a relay:**
1. Determine whether the target MGU hotspot isolates WiFi clients from the car Ethernet diagnostic network. Document routing and interface availability without changing network configuration.
2. With ignition on and a known-supported MHD app/vehicle, check whether the official app detects a supported adapter/vehicle using the documented MHD connection method; record OS, app version, IP addressing and whether discovery succeeds. Do not initiate programming.
3. If discovery fails, distinguish *WiFi reachability*, *MHD adapter discovery* and *ECU diagnostics* as separate failure stages. An HTTP status response from Noahbg proves none of the latter two.
4. Do not implement port-forwarding, spoofing or diagnostic write passthrough until the network topology and authorized MHD transport specification are confirmed.
5. A future connection smoke test should be read-only (MHD's documented **Codes → Read DME Codes**) and should run on a supported, controlled test setup before any programming discussion.

**Current blocker:** no verified MGU hotspot-to-vehicle ENET route or documented MHD-compatible adapter discovery on this setup. This is a transport compatibility research task, not a UI/CI failure.

## Observed vehicle test: MHD 5.44 on iPhone (2026-11-22)

User-supplied MHD Flasher screenshots show **Connected**, ENET transport, ECU software identifiers and a successful read of DME fault-code information on a BMW X3 M. The report identifies MHD 5.44 and `OBD: UNI 3.86_3.25 ENET`. **Crucially, the user confirmed that an external MHD OBD WiFi adapter was plugged in for this test.** This validates the existing supported MHD-adapter diagnostic path only; it does **not** validate a connection through the MGU's built-in hotspot or the DBPerformance/Noahbg bridge.

The user also reports that MHD does not connect without the OBD adapter. Treat that as a **reported negative adapterless test**, not a captured protocol trace or proof that a bridge is impossible. Never promote the screenshot's `Connected` label to a DBPerformance bridge success state.

**Implementation gate:** Before writing any adapterless relay, obtain a documented/authorized MHD-compatible ENET discovery and diagnostic transport specification, plus a verified route from MGU WiFi clients to the vehicle diagnostic network. Noahbg's BM3-only status socket cannot satisfy either requirement. Do not add flashing writes or relax its allowlist based on this evidence. The first meaningful validation after transport implementation is a read-only DME identity/code query, with the external adapter physically unplugged.

## Packaging and safety boundary

The deployed source tree is under `package/`, including `package/src/main.js` and `package/renderer/screens.json`. The sibling `src/` directory and `design/four-pages-DRAFT.json` are not evidence that those screens are packaged. A green GitHub Actions result validates offline structure and tests only, not a compiled MGU installation or real DME responses. MHD Connect reports the status of an optional BM3-only bridge; it does not establish an MHD connection.

## Offline verification

`node tests/check_id7.js`
`node tests/test_bridge_status.js`

No BMW SDK, real diagnostic sessions or hardware were used for these tests. The compiled MGU app build and car testing remain open work.

Attribution: existing IterioDev sources and their notices are retained. Noahbg bridge API/status semantics were consulted from `https://github.com/Noahbg/mgu-apps` (MIT), but no Noahbg files have been bundled.
