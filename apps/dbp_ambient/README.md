# DBPerformance Ambient Light

BMW iDrive 7 / MGU ambient-lighting app, based on IterioDev Ambient Light 1.4.3.

## Features in the existing source
- RGB ambient color selection, per-zone settings and brightness
- Six presets
- Drive-mode-specific ambient colors
- iDrive controller support through FrontCCU

## Dependencies
- iteriodev-comfort 0.6.3 (separate required service)
- mgu-deploy 0.7.5
- BMW iDrive 7 compatible head unit and supported vehicle ambient-light modules

## Design
The renderer's Color and Drive modes pages use the shared DBPerformance OEM+ shell, dark background and silver text. Both Color and Drive modes pages now use the existing `engineGear` header icon shared with DBPerformance MHD+. This is an interim shared icon, **not** the final DBPerformance logo. Verified against Git blob SHA: packaged `package/icon.png` is **byte-identical** to `design/assets/dbperformance-logo.png` (`be2767f1b696fdd0ee0691bc85df24f2154bfc1a`). The package manifest includes `icon.png` in its files list. The header's `engineGear` remains an interim shared symbol. Confirm the entry-point icon rendering on a real iDrive 7 unit before claiming vehicle validation.

## Status and limitations
- Existing application source, not independently vehicle-tested by this project.
- UI branding has static CI tests, not a verified on-car rendering test.
- Original app and technical basis: IterioDev; DBPerformance is the custom branding/integration.
- Do not claim all BMW ambient-light hardware is supported.
