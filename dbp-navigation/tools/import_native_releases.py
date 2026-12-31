#!/usr/bin/env python3
"""Import exact upstream native navigation releases into DBP's branch catalog.

The upstream files remain unchanged; only their packaging layout for the
MGU Store's repository-tree channel changes. Source and licenses are retained
under dbp-navigation/native. Run from the repository root.
"""
import hashlib
import json
import pathlib
import shutil
import subprocess
import tarfile
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
NAV = ROOT / "dbp-navigation"
RELEASES = {
    "cluster-render": ("0.11.8", "4d95e0bb3ab99484125a48a2a26bc2c3d69b6b5550221427707f3a75bebe5afd"),
    "waze-on-cluster": ("0.21.8", "10a1602fbb2dbd86ace2b19205177281055bc2737b290665a240ce48bd6fad27"),
}
APP = "robertn_waze_cluster"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def read_member(tf, name):
    if name.startswith("/") or ".." in pathlib.PurePosixPath(name).parts:
        raise ValueError(f"Unsafe member {name}")
    member = tf.getmember(name)
    if not member.isfile() or member.size > 50 * 1024 * 1024:
        raise ValueError(f"Unexpected member {name}")
    with tf.extractfile(member) as f:
        return f.read()

def write_file(dst, name, data, mode=0o644):
    p = dst / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)
    p.chmod(mode)

def import_tool(tool, version, expected, workspace):
    src = NAV / "native" / tool
    original = json.loads((src / "component.json").read_text())
    assert original["id"] == tool and original["version"] == version
    url = f"https://github.com/robertnisipeanu/idrive-apps/releases/download/{tool}%40{version}/{tool}%40{version}.tgz"
    archive = workspace / f"{tool}.tgz"
    subprocess.run(["curl", "--fail", "--location", "--retry", "3", "--silent", "--show-error", url, "-o", str(archive)], check=True)
    assert sha(archive.read_bytes()) == expected, f"Release hash mismatch: {tool}"
    dst = workspace / tool
    dst.mkdir()
    with tarfile.open(archive, "r:gz") as tf:
        packed = json.loads(read_member(tf, "component.json"))
        assert (packed["kind"], packed["id"], packed["version"]) == ("tool", tool, version)
        assert {f["path"] for f in packed["files"]} == {f["path"] for f in original["files"]}
        assert {u["name"] for u in packed.get("units", [])} == {u["name"] for u in original.get("units", [])}
        assert {(d["unit"], d["name"]) for d in packed.get("dropins", [])} == {(d["unit"], d["name"]) for d in original.get("dropins", [])}
        for item in packed["files"]:
            name = "files/" + item["path"]
            data = read_member(tf, name)
            assert sha(data) == item["sha256"], f"File hash mismatch: {name}"
            write_file(dst, name, data, int(item["mode"], 8))
            item["from"] = name
        for item in packed.get("units", []):
            name = "units/" + item["name"]
            write_file(dst, name, read_member(tf, name))
            item["from"] = name
        for item in packed.get("dropins", []):
            name = "dropins/" + item["unit"] + ".d/" + item["name"]
            write_file(dst, name, read_member(tf, name))
            item["from"] = name
        packed["requires"] = original.get("requires", {})
        if tool == "waze-on-cluster":
            packed["requires"]["cluster-render"] = RELEASES["cluster-render"][0]
        packed["uninstallable"] = original.get("uninstallable", True)
        packed["mguHmi"] = ["ID7"]
        packed["license"] = original.get("license", "GPL-3.0-or-later")
        packed.pop("build", None)
        write_file(dst, "component.json", (json.dumps(packed, indent=2) + "\n").encode())
        write_file(dst, "UPSTREAM.txt", (f"Robert Nisipeanu / idrive-apps\n{url}\nSHA256 {expected}\nSource and license: dbp-navigation/native/{tool}\n").encode())
        if (src / "LICENSE").is_file():
            shutil.copy2(src / "LICENSE", dst / "LICENSE")
    print(f"Verified {tool}@{version} and every artifact file")
    return dst

def main():
    app = NAV / "apps" / APP
    metadata = json.loads((app / "mgu-app.json").read_text())
    assert metadata["id"] == APP
    for mod in metadata["modules"]:
        assert (app / mod).is_file(), f"App module missing: {mod}"
    assert (app / metadata["tree"] / "package.json").is_file()
    catalog_path = ROOT / "mgu-repo.json"
    catalog = json.loads(catalog_path.read_text())
    assert catalog["schema"] == 1 and catalog["apps"]["path"] == "dbp-idrive/apps/*"
    with tempfile.TemporaryDirectory() as td:
        work = pathlib.Path(td)
        generated = {tool: import_tool(tool, *release, work) for tool, release in RELEASES.items()}
        for tool, source in generated.items():
            target = NAV / "prebuilt" / tool
            if target.exists():
                shutil.rmtree(target)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(source, target)
    catalog["tools"] = [t for t in catalog.get("tools", []) if t["id"] not in RELEASES]
    catalog["tools"] += [{"id": t, "path": f"dbp-navigation/prebuilt/{t}", "mguHmi": ["ID7"]} for t in RELEASES]
    catalog["components"] = [c for c in catalog.get("components", []) if c["id"] not in [APP, "dbp_navigation"]]
    catalog["components"].append({
        "id": APP, "kind": "app", "path": f"dbp-navigation/apps/{APP}", "build": "unit",
        "title": "DBPerformance Navigation",
        "description": "CarPlay-Karte im Kombiinstrument; HUD experimentell. Basierend auf Maps on cluster von Robert Nisipeanu.",
        "requires": {"waze-on-cluster": RELEASES["waze-on-cluster"][0]}, "uninstallable": True, "mguHmi": ["ID7"]
    })
    catalog_path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
    print("Catalog now includes navigation and both verified native components.")
if __name__ == "__main__":
    main()
