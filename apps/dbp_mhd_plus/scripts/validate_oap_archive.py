#!/usr/bin/env python3
"""Offline structural preflight of an OAP tar.gz. Never installs or executes it."""
import argparse
import json
import pathlib
import posixpath
import tarfile

REQUIRED = ("package.json", "manifest.json", "permissions.json",
            "icon.png", "npm-shrinkwrap.json")
PREFIXES = ("renderer/", "rhmiData/")


def inspect_archive(filename):
    errors = []
    try:
        with tarfile.open(filename, "r:gz") as archive:
            members = {}
            for item in archive:
                name = item.name.removeprefix("./")
                normalized = posixpath.normpath(name)
                if (not name or name.startswith("/") or normalized == ".."
                        or normalized.startswith("../") or "\\" in name):
                    errors.append("Unsafe archive path")
                    continue
                if not item.isfile() and not item.isdir():
                    errors.append("Archive contains links or special entries")
                    continue
                if item.isfile() and item.size > 20 * 1024 * 1024:
                    errors.append("Oversized archive member")
                    continue
                if name in members:
                    errors.append("Duplicate archive path")
                    continue
                members[name] = item
            for name in REQUIRED:
                if name not in members or not members[name].isfile():
                    errors.append("Missing required file: " + name)
            for prefix in PREFIXES:
                if not any(k.startswith(prefix) and v.isfile() for k, v in members.items()):
                    errors.append("Missing runtime assets: " + prefix)
            if "package.json" in members and members["package.json"].isfile():
                raw = archive.extractfile(members["package.json"]).read(1024 * 1024 + 1)
                if len(raw) > 1024 * 1024:
                    errors.append("Oversized package manifest")
                else:
                    pkg = json.loads(raw)
                    main = pkg.get("main")
                    if not isinstance(main, str) or not main.startswith("javascript/"):
                        errors.append("Invalid runtime entrypoint")
                    elif (main not in members or not members[main].isfile()):
                        errors.append("Runtime entrypoint missing: " + main)
                    if pkg.get("name") != "dbp_mhd_plus":
                        errors.append("Unexpected app ID")
                    if "ID7" not in pkg.get("mguHmi", []):
                        errors.append("ID7 target missing")
    except (OSError, tarfile.TarError, ValueError, json.JSONDecodeError, TypeError) as exc:
        errors.append("Archive unreadable or malformed: " + type(exc).__name__)
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=pathlib.Path)
    args = parser.parse_args()
    errors = inspect_archive(args.archive)
    if errors:
        for error in errors:
            print("FAIL:", error)
        raise SystemExit(1)
    print("PASS: archive structure only; runtime launch and vehicle validation NOT verified")


if __name__ == "__main__":
    main()
