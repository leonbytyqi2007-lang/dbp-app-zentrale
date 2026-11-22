# DBPerformance BMW iDrive app suite — development roadmap

This is the planning scope, not a claim that all apps are installed or vehicle-tested.

## Existing workstreams
| App | Intended scope | Current boundary |
| --- | --- | --- |
| DBP MHD+ | MapSwitch, exhaust valves, Max Cooling, MHD Connect | Source/prototype; ECU writes and MHD connectivity require vehicle validation |
| DBP Live Data | Live vehicle telemetry | Only display confirmed real readings; no fabricated data |
| DBP Ambient Light | Lighting zones, colours, brightness, presets | Verify supported hardware and vehicle protocol |
| DBP Fault Codes | Read DTCs, inspect details, optional clear | Clear requires explicit confirmation and supported diagnostic session |
| DBP Navigation | Phone map in cluster, experimental HUD | Pinned Robert Nisipeanu upstream, source-only packaging; on-car test pending |

## Verified upstream reuse and branding boundaries

| App | Upstream / status | DBPerformance changes allowed next |
| --- | --- | --- |
| MHD+ Live Adjustments | IterioDev / cauliflowermossgrape existing TASU controls | Labels, M-colour accents, logo; preserve diagnostic behavior |
| MHD Connect | Noahbg OBD Bridge 1.0.0: BM3-only, read-oriented diagnostic relay | Build separately verified MHD transport; never call BM3 status an MHD connection |
| Ambient Light | IterioDev Ambient Light 1.4.3 | Replace temporary header and entry-point icons using `design/assets/dbperformance-logo.png`; retain comfort-service dependency |
| Navigation | Robert Nisipeanu Maps on cluster; DBP prototype only | Branded frontend only after upstream interface/license review; no new native map streamer |
| Live Data / Fault Codes | Workstreams present; vehicle tests pending | Brand existing UI, show only confirmed vehicle values and diagnostic results |

**Branding checklist for every app:** retain original author/license notices, use the official DBPerformance logo source, OEM+ dark background, restrained silver labels and M blue/navy/red accents. Do not claim the asset is installed in a package until the actual icon file and entry-point reference are changed and tested.

## Next planned apps — research first
| App | Intended scope | Prerequisites |
| --- | --- | --- |
| DBP Drive Recorder | Camera/recording controls | Verify vehicle cameras, legal/privacy constraints, access and storage interfaces |
| DBP Service | Service and maintenance information | Verify readable OEM service data and safe supported operations |
| DBP Seats | Supported seat controls | Verify hardware, safety interlocks, and vehicle interfaces |

Further apps can be added as independent workstreams. Drag Timer is not in the current scope.

## Shared product rules
1. OEM+ appearance: dark neutral base, restrained silver labels and subtle BMW M accents; use `design/assets/dbperformance-logo.png` as the official brand source.
2. Preserve upstream licenses and attribution. Keep vehicle compatibility explicit; do not hardcode one model or tuning setup.
3. Distinguish **mock UI**, **read-only observation**, **connected**, **command sent**, and **ECU-confirmed** states.
4. Never present sample values as real telemetry, or a command request as a successful vehicle change.
5. Do not perform ECU programming, safety-critical changes, or invasive patches without verified hardware support and an explicit user action.
6. GitHub Actions passing means source checks passed, not that an app is installable or tested in a car.
7. All work stays on `develop/dbp-mhd-plus-id7` until the user explicitly approves a merge.

## Recommended build order
1. Harden DBP MHD+ screen states and the real transport/confirmation boundary.
2. Reuse the same status model in DBP Live Data and Fault Codes.
3. Finish Ambient Light compatibility checks and shared branding.
4. Research Drive Recorder, Service, and Seats individually before writing control code.
5. Validate each supported feature on a compatible test vehicle, then prepare installable MGU packages with the required SDK.
