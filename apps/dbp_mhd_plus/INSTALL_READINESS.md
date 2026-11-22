# DBPerformance MHD+ — installation readiness (iDrive 7)

**Status: SOURCE-ONLY / NOT VEHICLE-VALIDATED.** The repository already contains an offline OAP linker at `apps/dbp_mhd_plus/scripts/link-oap.js` and its implementation at `tools/upstream-oap/oap_link.js`. This was overlooked in the earlier readiness note. No compiled archive or on-car installation has been verified.

## Actual available build path

1. Prepare the authorized MHD+ source bundle with `mgu-app.json` and entry module `src/main.js` (the linker validates these).
2. Supply a **locally held, authorized OAP SDK donor bundle**. The linker intentionally refuses to compile without one. Do not commit, upload, or publish the donor.
3. Run offline, replacing the placeholders with real local paths:

   ```sh
   node apps/dbp_mhd_plus/scripts/link-oap.js --source /private/path/dbp-oap-source --donor /private/path/authorized-oap.tgz --out /private/path/dbp-mhd-plus.tgz
   ```

4. The linker checks the output archive is nonempty and refuses to overwrite the donor or an existing output. The underlying linker may reuse a donor entry point or its loader, so **do not assume the generated entry point must be `javascript/runner.js`**.
5. Before any installation, inspect the built archive's `package.json` `main` path, ensure that referenced entry exists, verify required renderer/RHMI resources, permissions and SDK dependencies, and run an isolated launch test. CI source checks are not a substitute for this.

## Blockers and gates

- **DONOR / BUILD:** no authorized donor supplied or reproducible compiled artifact validated in CI.
- **HARDWARE:** no iDrive 7 installation, startup, HMI navigation or permissions validated.
- **MHD iOS:** no real iPhone discovery or DME read confirmed.
- **FLASH:** disabled; Noah's read-only bridge protections must not be bypassed.

**Do not install or describe this as a working release.** Next engineering milestone: source-package preflight plus offline archive validation using an authorized donor in a private build environment; never publish proprietary donor contents or vehicle identifiers.
