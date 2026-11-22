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
invocation_dir="$(pwd)"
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
# Resolve caller-supplied relative paths against the original working directory,
# not the temporary upstream checkout (which is deleted on exit).
output="${DBP_NOAH_OUTPUT:-noah-bridge-build}"
if [[ "$output" = /* ]]; then
  dest="$output"
else
  dest="$invocation_dir/$output"
fi
# Reject a non-empty destination rather than mixing artifacts from different revisions.
if [[ -e "$dest" ]] && [[ -n "$(ls -A "$dest")" ]]; then
  echo "Destination must be empty: $dest" >&2
  exit 2
fi
mkdir -p "$dest"
cp -a native/hu-obd-adapter/prebuilt/. "$dest/"
# Validate every file declared by the component manifest, not just the outer archive.
python3 - "$dest" <<'PY'
import hashlib, json, pathlib, sys
root = pathlib.Path(sys.argv[1]).resolve()
manifest = json.loads((root / "component.json").read_text())
assert manifest["id"] == "mgu-obd-adapter", "Unexpected component"
assert "ID7" in manifest.get("mguHmi", []), "Not an ID7 build"
for entry in manifest["files"]:
    target = (root / entry["path"]).resolve()
    assert target.is_relative_to(root) and target.is_file(), f"Missing/unsafe artifact: {entry['path']}"
    actual = hashlib.sha256(target.read_bytes()).hexdigest()
    assert actual == entry["sha256"], f"Checksum mismatch: {entry['path']}"
# The service unit is not in manifest["files"], but it is required for
# Store-managed installation. Reject incomplete build artifacts early.
for unit in manifest.get("units", []):
    source = (root / unit["from"]).resolve()
    assert source.is_relative_to(root) and source.is_file(), f"Missing service unit: {unit['from']}"
    assert unit["name"] == source.name, f"Service unit name mismatch: {unit['name']}"
for item in manifest.get("enable", []):
    assert any(unit["name"] == item["unit"] for unit in manifest.get("units", [])), f"Unknown unit to enable: {item['unit']}"
for entry in manifest["files"]:
    target = root / entry["path"]
    expected_mode = int(entry["mode"], 8)
    actual_mode = target.stat().st_mode & 0o777
    assert actual_mode == expected_mode, f"Wrong permissions: {entry['path']}"
binary = root / "hu-obd-adapter"
header = binary.read_bytes()[:20]
assert header[:4] == bytes([0x7f]) + b"ELF", "Not an ELF binary"
assert header[4] == 2 and header[5] == 1, "Expected 64-bit little-endian ELF"
assert int.from_bytes(header[18:20], "little") == 62, "Expected x86-64 AMD64 binary"
print("PASS: checksums, service units, permissions, ID7 and Linux AMD64 binary")
PY
printf '%s\n' "$actual" > "$dest/UPSTREAM_COMMIT"
# Include the provenance marker in the artifact checksum inventory.
( cd "$dest" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS && sha256sum -c SHA256SUMS )
echo "Validated upstream artifacts copied to: $dest"
echo "BM3-only: not MHD compatible, not installed, no flashing enabled."
