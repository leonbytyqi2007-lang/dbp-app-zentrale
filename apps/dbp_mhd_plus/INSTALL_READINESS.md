# DBPerformance MHD+ — installation readiness (iDrive 7)

**Status: SOURCE UNIT PACKAGE READY FOR BUILD ATTEMPT / NOT VEHICLE-VALIDATED.** Previous IterioDrive installation on an iDrive 8 head unit does not validate this ID7 target. The ID7 build, HMI resources, and installation must be tested separately. The repository already contains an offline OAP linker at `apps/dbp_mhd_plus/scripts/link-oap.js` and its implementation at `tools/upstream-oap/oap_link.js`. This was overlooked in the earlier readiness note. No compiled archive or on-car installation has been verified.

## Actual available build path

1. The repository already contains `apps/dbp_mhd_plus/mgu-app.json` and the `package/` source tree. `mgu-repo.json` declares `build: "unit"`, so MGU Store can attempt the unit build on the head unit using its locally available SDK donor. Run `node apps/dbp_mhd_plus/tests/check_package_ready.js` before packaging.
2. **Alternative private offline link:** supply a locally held, authorized OAP SDK donor bundle. The local linker refuses to compile without one. Do not commit, upload, or publish the donor.
3. Run offline, replacing the placeholders with real local paths:

   ```sh
   node apps/dbp_mhd_plus/scripts/link-oap.js --source /private/path/dbp-oap-source --donor /private/path/authorized-oap.tgz --out /private/path/dbp-mhd-plus.tgz
   ```

4. The linker checks the output archive is nonempty and refuses to overwrite the donor or an existing output. The underlying linker may reuse a donor entry point or its loader, so **do not assume the generated entry point must be `javascript/runner.js`**.
5. Run the offline archive structural preflight: `python3 apps/dbp_mhd_plus/scripts/validate_oap_archive.py /private/path/dbp-mhd-plus.tgz`. This refuses missing entrypoints, unexpected app IDs, unsafe paths, and missing runtime assets. It does not run or install the archive.\n6. Before any installation, inspect the built archive's `package.json` `main` path, ensure that referenced entry exists, verify required renderer/RHMI resources, permissions and SDK dependencies, and run an isolated launch test. CI source checks are not a substitute for this.

## Blockers and gates

- **BUILD:** unit-build source is staged, but no generated installable archive is verified. The optional private offline linker needs an authorized donor.
- **HARDWARE:** no iDrive 7 installation, startup, HMI navigation or permissions validated.
- **MHD iOS:** no real iPhone discovery or DME read confirmed.
- **FLASH:** disabled; Noah's read-only bridge protections must not be bypassed.

**Do not install or describe this as a working release.** Next engineering milestone: source-package preflight plus offline archive validation using an authorized donor in a private build environment; never publish proprietary donor contents or vehicle identifiers.

## Existing setup clarification (2026-11-23)

The operator reports having installed MGU Store and IterioDrive on an **iDrive 8** system previously. The target for DBPerformance is **iDrive 7**. Do not assume matching RHMI/HMI versions, SDK donor compatibility, permissions, or deployment mechanics. No ID7 package has been deployed. The next user-side prerequisite is a verified ID7-compatible app package and an installation/launch smoke test; do not repeat MGU Store flashing or root enrollment without evidence it is needed.

The isolated ENET loopback bridge is a synthetic transport prototype only, not an installable MHD phone-to-ECU bridge. The test now correctly expects the safety guard to throw synchronously when non-loopback configuration is requested.
