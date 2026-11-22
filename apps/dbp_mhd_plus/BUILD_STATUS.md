# DBPerformance MHD+ — build readiness (ID7)

Status: **SOURCE ONLY — do not deploy to a vehicle.**

## Verified in the repository

- `mgu-app.json` points to `package/` and declares the six source modules.
- `package/src/` contains the application source.
- `package/rhmiData/` and `package/renderer/` contain the ID7 UI source.
- `package/package.json` declares `main: javascript/runner.js`, but the `javascript/` directory is absent.
- `package/npm-shrinkwrap.json` still identifies `iteriodev_liveadjust`, not `dbp_mhd_plus`.
- `package/rhmiData/application.json` still refers to an upstream icon filename; confirm the resource is present and update branding deliberately before publishing.
- BMW `oap-sdk@24.10.2` is declared but a working build toolchain is not included here.

## Run source checks

From the repository root:

```sh
node apps/dbp_mhd_plus/tests/check_id7.js
node apps/dbp_mhd_plus/tests/test_bridge_status.js
node apps/dbp_mhd_plus/tests/check_package_ready.js
```

The first two are source-only checks. The last is an **intentionally strict packaging gate** and is expected to fail until the runtime entry and declared package files are generated. A green generic JavaScript syntax check does not mean this app is installable.

## Required before an installable .tgz

1. Establish the supported upstream IterioDev/MGU build procedure and exact compatible SDK/toolchain.
2. Generate the runtime `javascript/runner.js` through that build, rather than fabricating a launcher.
3. Ensure every `package.json` files entry exists and the final metadata and brand assets match.
4. Pass the packaging gate on the generated package.
5. Build a .tgz with the correct MGU deployment tooling and validate it in a safe environment before any in-car use.

The app includes diagnostic-control paths. Do not test write commands on a moving vehicle or assume ECU compatibility without independent verification.
