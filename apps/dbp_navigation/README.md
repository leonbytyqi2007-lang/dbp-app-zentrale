# DBPerformance Navigation — Maps on cluster integration

## Upstream
- Source: https://github.com/robertnisipeanu/idrive-apps
- App: https://github.com/robertnisipeanu/idrive-apps/tree/main/apps/robertn_waze_cluster
- Native services: `native/cluster-render`, `native/waze-on-cluster`
- License: GPL-3.0-or-later overall; some renderer interfaces MPL-2.0 and bundled third-party code under their own licenses. Preserve upstream notices and source availability when distributing a derivative.

## What the upstream project actually provides
- CarPlay map (Waze, Apple Maps, Google Maps) or Android Auto Google Maps on the instrument cluster.
- Experimental map on the HUD; adjustable placement and size.
- Settings to choose cluster, HUD, both or off.
- Store install resolves `mgu-deploy`, `cluster-render`, and `waze-on-cluster` dependencies.
- Upstream instructions: install **Maps on cluster** from `robertnisipeanu/idrive-apps` in the mgu Store, restart head unit when requested, set Instrument cluster > Central display area > Map view.

## DBPerformance integration approach
1. **Do not reimplement the map stream or patching.** Use the original Store source and its maintained native dependencies.
2. Verify compatibility, licenses and safety on a supported iDrive 7 / MGU test vehicle.
3. Only after validation, create a separately branded configuration frontend, if the upstream interfaces and license permit it.
4. Preserve original attribution; avoid replacing upstream native components with untested copies.
5. No fixed vehicle model or tuning stage in UI. Follow the DBPerformance OEM+ design standard.

## Current status
The upstream source is included in `dbp-navigation/` (GPL-3.0-or-later with the exceptions named in its README; keep all licence files and notices). Branded with the DBPerformance title and icon by `tools/apply-branding.js`. The upstream app ID and native services are unchanged. No DBPerformance package has been built and nothing is vehicle-tested.
