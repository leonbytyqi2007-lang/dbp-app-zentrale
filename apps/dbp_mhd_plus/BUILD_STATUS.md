# DBPerformance MHD+ — ID7 source build status

Version: **0.5.0**. Status: **source package ready for MGU Store unit-build attempt; NOT vehicle-tested**.

## Build path confirmed from mgu-store documentation

The repo already uses `mgu-repo.json` with `build: "unit"`. This is the supported **repo-tree source package** path. The MGU Store fetches the source from the selected branch and **builds it on the head unit** using the stock BMW SDK donor.

- The source package contains `mgu-app.json` and the staged `package/` tree.
- `mgu-app.json` declares the six source modules and three required `oap-sdk` modules.
- `package/package.json` names `javascript/runner.js`. This is **generated/filled from the donor during the unit build**, so it is not expected in the GitHub source tree.
- The BMW SDK must **not** be redistributed in GitHub or a .tgz.
- The source version, package version and shrinkwrap version are now `0.5.0`.

Reference: https://github.com/robertnisipeanu/mgu-store/blob/main/docs/PUBLISHING.md#source-packages-mgu-appjson

## Verified offline

```sh
node apps/dbp_mhd_plus/tests/check_id7.js
node apps/dbp_mhd_plus/tests/test_bridge_status.js
node apps/dbp_mhd_plus/tests/check_package_ready.js
```

These are source-level tests only. GitHub Actions also uploads a source archive, explicitly marked SOURCE ONLY.

## Not yet verified

- On-head-unit SDK donor availability and unit-link/build success.
- Generated installable OAP package and MGU Store acceptance.
- ID7 runtime rendering and vehicle diagnostics.
- MHD compatibility, map switching, flap and cooling controls.

Do not deploy or activate diagnostic writes until a controlled parked-car validation is planned.
