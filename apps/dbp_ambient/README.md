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
The renderer's Color and Drive modes pages use the shared DBPerformance OEM+ shell, dark background and silver text. The existing `flash` header icon and `iteriodev_ambient_icon.png` entry-point icon are **temporary**; replace both with the approved shared DBPerformance logo asset when available.

## Status and limitations
- Existing application source, not independently vehicle-tested by this project.
- UI branding has static CI tests, not a verified on-car rendering test.
- Original app and technical basis: IterioDev; DBPerformance is the custom branding/integration.
- Do not claim all BMW ambient-light hardware is supported.
