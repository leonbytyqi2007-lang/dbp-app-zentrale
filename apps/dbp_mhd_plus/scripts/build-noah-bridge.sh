#!/usr/bin/env bash
# Reproducible, isolated build of Noahbg's unmodified OBD Bridge.
# Usage: bash apps/dbp_mhd_plus/scripts/build-noah-bridge.sh <full-upstream-commit-sha>
# This does NOT install, enable, patch, or make the bridge MHD compatible.
set -euo pipefail

if [[ $# -ne 1 || ! "$1" =~ ^[0-9a-fA-F]{40}$ ]]; then
  echo "Usage: bash $0 <40-character Noahbg/mgu-apps commit SHA>" >&2
  exit 2
fi
for tool in git npm go python3 sha256sum; do
  command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }
done
sha="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --no-checkout https://github.com/Noahbg/mgu-apps.git "$work/upstream"
cd "$work/upstream"
git fetch --depth=1 origin "$sha"
git checkout --detach "$sha"
actual="$(git rev-parse HEAD)"
[[ "$actual" == "$sha" ]] || { echo "Upstream SHA mismatch" >&2; exit 1; }
echo "Building unmodified Noahbg/mgu-apps at $actual"
npm run test:obd
npm run build:obd
npm test
# Keep only a copy of the validated native service and its metadata.
# The source repository remains untouched and nothing is deployed to a vehicle.
dest="${DBP_NOAH_OUTPUT:-$OLDPWD/noah-bridge-build}"
mkdir -p "$dest"
if [[ -f native/hu-obd-adapter/prebuilt/component.json ]]; then
  cp native/hu-obd-adapter/prebuilt/component.json "$dest/component.json"
fi
find native/hu-obd-adapter/prebuilt -maxdepth 1 -type f -exec cp {} "$dest/" \;
( cd "$dest" && sha256sum ./* > SHA256SUMS )
printf '%s\n' "$actual" > "$dest/UPSTREAM_COMMIT"
echo "Validated upstream artifacts copied to: $dest"
echo "BM3-only: not MHD compatible, not installed, no flashing enabled."
