# DBPerformance MHD+ – offline OAP linking

The GitHub Actions build creates a **source** archive only. The MGU Store
upstream linker and packer are vendored under `tools/upstream-oap/`, pinned
to upstream commit `d878bed5ce5848d0c1ce852be23fac539e434a0b`.

A compiled OAP requires a legally obtained, compatible donor bundle that
contains the BMW OAP SDK modules. The repository and public CI deliberately
do **not** contain such a donor. Never commit or upload donor bundles.

After extracting the source archive into a private working directory:

```sh
node apps/dbp_mhd_plus/scripts/link-oap.js \\
  --source /private/work/dbp-oap-source \\
  --donor /private/authorized-donor.tgz \\
  --out /private/work/dbp-mhd-plus.tgz
```

The wrapper checks the source manifest and donor, refuses output overwrites,
then calls upstream `link.build()` with the donor. No donor means no compiled
package. It does not install anything, contact a car, or enable ECU flashing.

**Not vehicle-ready:** A successful offline build would still require
independent permission, compatibility, runtime, installer, and vehicle testing.
The Noah bridge is BM3 read-only and is not an MHD flashing bridge.
