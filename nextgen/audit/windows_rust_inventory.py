"""Generate a read-only Windows x64 Rust normal-dependency license inventory.

Run with Python 3.11+ and Cargo from the release checkout:
    python nextgen/audit/windows_rust_inventory.py > windows-rust-inventory.json

The package selection comes from Cargo tree for the desktop
default features plus tauri/custom-protocol, not a linker map or an SBOM of
the installer. Cargo metadata supplies license fields only, because its
resolved graph can include host-only features. The selection excludes
build/dev and proc-macro edges, and cannot prove
which declarations require delivery, generate notices, validate licensing,
or attest to any binary. Audit bundled WebView2, NSIS, npm, and installed
files separately. Cargo may populate its local cache; lockfiles stay fixed.
"""

import hashlib
import json
from pathlib import Path
import re
import subprocess
import tomllib

TARGET = "x86_64-pc-windows-msvc"
FEATURE = "tauri/custom-protocol"
ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "nextgen/desktop/src-tauri/Cargo.toml"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"


TREE_ENTRY = re.compile(r"^([A-Za-z0-9_-]+) v(\S+)(?: \(.*\))?(?: \(\*\))?$")


def selected_packages(tree):
    selected = set()
    for line in tree.strip().splitlines():
        match = TREE_ENTRY.fullmatch(line)
        if not match:
            raise ValueError(f"unrecognized Cargo tree package line: {line!r}")
        selected.add(match.groups())
    if not selected:
        raise ValueError("Cargo tree contains no packages")
    return selected


def generate(metadata, lock_bytes, tree):
    lock = {
        (p["name"], p["version"], p.get("source")): p
        for p in tomllib.loads(lock_bytes.decode())["package"]
    }
    resolve = metadata["resolve"]
    package_id = {p["id"]: p for p in metadata["packages"]}
    root = package_id[resolve["root"]]
    selected = selected_packages(tree)
    if root["name"] != "mano-studio-gen2" or (root["name"], root["version"]) not in selected:
        raise ValueError("metadata and tree must include the Mano Studio Gen 2 desktop crate")

    metadata_features = {
        n["id"]: n["features"] for n in resolve["nodes"]
    }
    index = {}
    for package in package_id.values():
        key = (package["name"], package["version"])
        index.setdefault(key, []).append(package)

    result = []
    for key in selected:
        matches = index.get(key, [])
        if len(matches) != 1:
            raise ValueError(f"Cargo tree package must match exactly one metadata record: {key}")
        package = matches[0]
        name, version, source = package["name"], package["version"], package["source"]
        entry = lock.get((name, version, source))
        if entry is None:
            raise ValueError(f"{name} {version} does not match Cargo.lock")
        checksum = entry.get("checksum")
        if source is not None and (source != REGISTRY or not checksum):
            raise ValueError(f"{name} {version} is not a checksummed crates.io package")
        if name == "tauri" and "custom-protocol" not in metadata_features[package["id"]]:
            raise ValueError("the resolved desktop graph lacks tauri/custom-protocol")
        result.append({
            "name": name, "version": version,
            "source": source, "checksum": checksum,
            "license_expression": package.get("license"),
            "license_file_declared": bool(package.get("license_file")),
        })
    if not any(p["name"] == "tauri" for p in result):
        raise ValueError("the desktop tree does not include Tauri")

    return {
        "target": TARGET, "feature_profile": f"default + {FEATURE}",
        "cargo_lock_sha256_lf": hashlib.sha256(lock_bytes.replace(b"\r\n", b"\n")).hexdigest(),
        "scope": "Cargo target-filtered normal library dependencies; not binary or license approval",
        "packages": sorted(result, key=lambda p: (p["name"], p["version"], p["source"] or "")),
    }


def main():
    lock = MANIFEST.with_name("Cargo.lock")
    lock_before = lock.read_bytes()
    common = [
        "--locked", "--manifest-path", str(MANIFEST), "--features", FEATURE,
    ]
    tree_command = [
        "cargo", "tree", *common, "--target", TARGET,
        "--edges", "normal,no-proc-macro", "--prefix", "none", "--format", "{p}",
    ]
    metadata_command = [
        "cargo", "metadata", *common, "--format-version", "1",
        "--filter-platform", TARGET,
    ]
    tree = subprocess.check_output(tree_command, cwd=MANIFEST.parent, text=True)
    metadata = json.loads(subprocess.check_output(metadata_command, cwd=MANIFEST.parent))
    if lock_before != lock.read_bytes():
        raise ValueError("Cargo.lock changed during the audit")
    report = generate(metadata, lock_before, tree)
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
