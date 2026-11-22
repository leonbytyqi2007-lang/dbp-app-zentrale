# DBPerformance MHD+ — installation readiness (iDrive 7)

**Status: NOT INSTALLABLE from this repository checkout.** The `package/package.json` declares `main: javascript/runner.js`, but that generated runner is absent from source control. GitHub's source checks do not produce or validate an installable vehicle package.

## Build chain that still needs verification

1. Source: `package/src/main.js`, GPU renderer and `rhmiData` are present.
2. The generated `package/javascript/runner.js` must be created by the correct pinned BMW MGU/OAP build tooling. Never substitute a hand-written stub.
3. Verify `oap-sdk@24.10.2`, `mgu-deploy@0.7.5`, build-tool licensing/access, and Node runtime compatibility in an isolated build environment.
4. Validate that the resulting archive includes `javascript/runner.js`, `icon.png`, `manifest.json`, `permissions.json`, `renderer/`, `rhmiData/`, and required dependencies.
5. Independently check app registration, permissions, signatures, and supported deployment procedure on a non-production test unit before any vehicle installation.

## Current blockers

- **BUILD BLOCKED:** no validated generated runner or installable archive from CI.
- **VEHICLE BLOCKED:** no physical iDrive 7 install/startup test.
- **MHD BLOCKED:** iOS MHD protocol compatibility and real DME read not verified.
- **FLASH DISABLED:** no programming support; Noah bridge read-only limits remain unchanged.

**Do not install or advertise this as a functioning release.** Next deliverable is a reproducible build in CI with archive inspection, not another offline ENET-only test.
