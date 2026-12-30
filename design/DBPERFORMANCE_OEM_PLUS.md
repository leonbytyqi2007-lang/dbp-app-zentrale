# DBPerformance OEM+ — shared design standard (iDrive 7)

All DBPerformance applications must look and behave like one product family.

## Brand
- **Single brand:** DBPerformance (exact spelling).
- **Shared original logo asset:** use the same approved original artwork in the app tile and app header across every app. Do not substitute unrelated icons or invent new logo variants.
- Until the original binary logo is committed, the logo integration remains **pending**. The existing `engineGear` icons are temporary placeholders, not the final brand identity.

## Shared palette
- Background: `#050607` (near black); optional true-black `#000000` surfaces.
- Panels: `#14171B` / `#1D2228` (anthracite).
- Primary text: `#E2E5E9` (silver-white).
- Secondary text: `#A5AAB2` (muted silver).
- Hairline/dividers: `#9EA4AD` (brushed-silver impression, use sparingly).
- M-color accents only in small areas: light blue `#54A9DE`, dark blue `#193B81`, red `#C43C4B`.
- Avoid neon borders, colorful cards, and large saturated backgrounds.

## Approved visual concept (2026-11-22)
- User approved the four-app black/silver OEM+ visual concept as the target design direction, **not** as a claim that the screens already render this way.
- Common DBPerformance wordmark/logo area, restrained M tri-color mark, consistent left-side navigation and content cards across apps.
- The concept image uses stronger colored highlights than the production palette: implement accents sparingly, preserving the premium OEM+ appearance.
- MHD+ retains the agreed **two-page** interaction: Live Adjustments (MapSwitch, Valves, Max Cooling) and separate MHD Connect. Do not copy the concept illustration\'s fictional Stage buttons as implemented features.
- Fault Codes includes a future fault-clearing action with explicit confirmation and safety gating; no ECU-write operation should be enabled until transport, supported ECUs, permissions and on-car tests are validated.
- Live Data retains real measured values, with no hard-coded demo readings presented as vehicle data.
- Ambient Light retains existing zones, presets, brightness and drive-mode controls.
- Treat all visual mockup values, connectivity indicators and vehicle imagery as illustrative only.
- **No fixed vehicle or tuning profile in the UI:** do not display illustrative labels such as `X3M F97`, `Stage 2`, `E50`, `102 Oktan`, or an assumed engine, map or fuel blend. This product must remain vehicle-neutral. Only show verified values actually reported by a connected supported vehicle/ECU, and otherwise show a clear unavailable/not-connected state.

## Layout
- Reference design: 2880 x 960. Validate actual iDrive 7 scaling and controller focus on hardware.
- Consistent shell: common header region `x=0, y=76, w=2880, h=172`; content begins below `y=248`.
- Header: original DBPerformance logo at left, app title, status at right. Consistent navigation style.
- Shared card margins, text hierarchy, action feedback and disabled/error states.
- Prefer legible, uncluttered layouts over decorative effects.
- For diagnostic apps, default to read-only and display explicit unconnected/not-tested states.

## Applications
- `dbp_mhd_plus`: Live Adjustments and MHD Connect.
- Fault Codes: `dbp-idrive/apps/dtc_scanner` (own build).
- Live Data: `dbp-idrive/apps/live_data` (own build).
- Ambient Lighting: `dbp-idrive/apps/ambient_config` (own build).

## Implementation status
- This file is the source-of-truth design specification.
- Existing screen definitions are **not yet fully standardized**.
- The original logo must be supplied/located and integrated as a shared image asset.
- A static CI layout check does **not** establish vehicle compatibility.
