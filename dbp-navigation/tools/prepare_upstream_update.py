#!/usr/bin/env python3
"""Stage an upstream Navigation update in a CI checkout, never deploy it.

Use release tags and GitHub's published asset digests, preserve original
sources/licenses, reapply DBP branding, and let the CI workflow test the result.
Only a human-reviewed PR merge may change dbp-adjustments.
"""
import hashlib
import importlib.util
import json
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
NAV = ROOT / "dbp-navigation"
IMPORTER = NAV / "tools/import_native_releases.py"
UPSTREAM = "robertnisipeanu/idrive-apps"
APP = "robertn_waze_cluster"
TOOLS = ("cluster-render", "waze-on-cluster")
IDS = (*TOOLS, APP)
SEMVER = re.compile(r"^([0-9]+)\.([0-9]+)\.([0-9]+)$")

def version_key(v):
    m = SEMVER.fullmatch(v)
    if not m:
        raise ValueError(f"Invalid release version: {v}")
    return tuple(map(int, m.groups()))

def run(*args, cwd=ROOT):
    subprocess.run(args, cwd=cwd, check=True)

def read_json(p):
    return json.loads(p.read_text(encoding="utf-8"))

def github_page(page):
    url = f"https://api.github.com/repos/{UPSTREAM}/releases?per_page=100&page={page}"
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "DBP-navigation-update-check"}
    token = os.environ.get("GH_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as response:
        return json.load(response)

def releases():
    found = {}
    # Upstream publishes individual semver tags per component. Ignore prereleases.
    for page in range(1, 11):
        rows = github_page(page)
        for release in rows:
            if release.get("draft") or release.get("prerelease"):
                continue
            tag = release.get("tag_name", "")
            component, sep, version = tag.partition("@")
            if not sep or component not in IDS or not SEMVER.fullmatch(version):
                continue
            name = f"{tag}.tgz"
            assets = [a for a in release.get("assets", []) if a.get("name") == name]
            if len(assets) != 1:
                raise ValueError(f"Missing unique published asset for {tag}")
            asset = assets[0]
            if not re.fullmatch(r"sha256:[0-9a-f]{64}", asset.get("digest", "")):
                raise ValueError(f"Missing trusted digest for {tag}")
            current = found.get(component)
            if current is None or version_key(version) > version_key(current["version"]):
                found[component] = {
                    "version": version, "tag": tag,
                    "digest": asset["digest"].split(":", 1)[1],
                    "url": asset["browser_download_url"],
                }
        if len(found) == len(IDS) or len(rows) < 100:
            break
    if set(found) != set(IDS):
        raise ValueError("No stable release for every navigation component")
    return found

def load_pins():
    # This is our tracked importer, not downloaded source.
    spec = importlib.util.spec_from_file_location("dbp_importer", IMPORTER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    pins = {name: version for name, (version, _) in mod.RELEASES.items()}
    pins[APP] = read_json(NAV / "apps" / APP / "mgu-app.json")["version"]
    return pins

def set_output(name, value):
    dest = os.environ.get("GITHUB_OUTPUT")
    if dest:
        with open(dest, "a", encoding="utf-8") as f:
            f.write(f"{name}={value}\n")

def verified_download(release, target):
    # Prevent arbitrary URLs even if API metadata changes.
    expected_prefix = f"https://github.com/{UPSTREAM}/releases/download/"
    if not release["url"].startswith(expected_prefix):
        raise ValueError("Unexpected release asset URL")
    run("curl", "--fail", "--location", "--retry", "3", "--silent", "--show-error", release["url"], "-o", str(target))
    if hashlib.sha256(target.read_bytes()).hexdigest() != release["digest"]:
        raise ValueError(f"Asset digest mismatch: {release['tag']}")

def replace_dir(source, target):
    if not source.is_dir():
        raise ValueError(f"Missing upstream source: {source}")
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(source, target, symlinks=True)

def update():
    pins = load_pins()
    upstream = releases()
    changes = [i for i in IDS if version_key(upstream[i]["version"]) > version_key(pins[i])]
    for i in IDS:
        print(f"{i}: installed catalog {pins[i]} / upstream {upstream[i]['version']}")
        if version_key(upstream[i]["version"]) < version_key(pins[i]):
            raise ValueError(f"Unexpected upstream downgrade for {i}")
    set_output("changed", "true" if changes else "false")
    if not changes:
        print("All DBP Navigation components already match upstream stable releases.")
        return
    versions = "-".join(upstream[i]["version"] for i in IDS)
    set_output("versions", versions)
    with tempfile.TemporaryDirectory() as td:
        work = pathlib.Path(td)
        for i in changes:
            release = upstream[i]
            verified_download(release, work / f"{i}.tgz")
            source = work / i
            run("git", "clone", "--quiet", "--depth", "1", "--single-branch", "--branch", release["tag"],
                f"https://github.com/{UPSTREAM}.git", str(source))
            folder = "apps" if i == APP else "native"
            upstream_dir = source / folder / i
            metadata = read_json(upstream_dir / ("mgu-app.json" if i == APP else "component.json"))
            if metadata["id"] != i or metadata["version"] != release["version"]:
                raise ValueError(f"Release tag source manifest does not match {release['tag']}")
            replace_dir(upstream_dir, NAV / folder / i)
            # Retain full upstream license directories from each exact release.
            notice_dir = NAV / "upstream-licenses" / release["tag"]
            notice_dir.mkdir(parents=True, exist_ok=True)
            if (source / "LICENSE").is_file():
                shutil.copy2(source / "LICENSE", notice_dir / "LICENSE")
            if (source / "LICENSES").is_dir():
                replace_dir(source / "LICENSES", notice_dir / "LICENSES")
            (notice_dir / "UPSTREAM.txt").write_text(
                f"{UPSTREAM}\n{release['tag']}\nAsset SHA-256: {release['digest']}\n", encoding="utf-8")
            if i == APP:
                # App tests/build can use shared upstream scripts. Overlay them
                # without removing our own importer/update scripts.
                shutil.copytree(source / "tools", NAV / "tools", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("import_native_releases.py", "prepare_upstream_update.py"))
                run("node", "apps/dbp_navigation/tools/apply-branding.js", str(NAV))
    # Update the pin block only; preserve the reviewed importer implementation.
    content = IMPORTER.read_text(encoding="utf-8")
    lines = ["RELEASES = {"]
    for i in TOOLS:
        r = upstream[i]
        lines.append(f'    "{i}": ("{r["version"]}", "{r["digest"]}"),')
    lines.append("}")
    content, n = re.subn(r"(?ms)^RELEASES = \{.*?^\}", "\n".join(lines), content, count=1)
    if n != 1:
        raise ValueError("Importer pin format changed; manual review required")
    IMPORTER.write_text(content, encoding="utf-8")
    run("python3", str(IMPORTER))
    print("Candidate generated locally. Tests and explicit approval are required before any release.")

if __name__ == "__main__":
    update()
