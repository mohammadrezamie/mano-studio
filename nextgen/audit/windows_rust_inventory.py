"""Generate a read-only Windows x64 Rust normal-dependency license inventory.

Run with Python 3.11+ and Cargo from the release checkout:
    python nextgen/audit/windows_rust_inventory.py > windows-rust-inventory.json

This is Cargo's Windows-filtered declared dependency graph for the desktop
default features plus tauri/custom-protocol, not a linker map or an SBOM of
the installer. It excludes build/dev and proc-macro edges, and cannot prove
which declarations require delivery, generate notices, validate licensing,
or attest to any binary. Audit bundled WebView2, NSIS, npm, and installed
files separately. Cargo may populate its local cache; lockfiles stay fixed.
"""

import hashlib
import json
from pathlib import Path
import subprocess
import tomllib

TARGET = "x86_64-pc-windows-msvc"
FEATURE = "tauri/custom-protocol"
ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "nextgen/desktop/src-tauri/Cargo.toml"
REGISTRY = "registry+https://github.com/rust-lang/crates.io-index"


def generate(metadata, lock_bytes):
    lock = {
        (p["name"], p["version"], p.get("source")): p
        for p in tomllib.loads(lock_bytes.decode())["package"]
    }
    resolve = metadata["resolve"]
    root_id = resolve["root"]
    packages = {p["id"]: p for p in metadata["packages"]}
    nodes = {p["id"]: p for p in resolve["nodes"]}
    if packages[root_id]["name"] != "mano-studio-gen2":
        raise ValueError("metadata root must be the Mano Studio Gen 2 desktop crate")

    def runtime_library(package):
        kinds = {kind for target in package["targets"] for kind in target["kind"]}
        return bool(kinds & {"lib", "rlib", "dylib", "cdylib", "staticlib"})

    result = []
    visited = set()
    queue = [root_id]
    while queue:
        pid = queue.pop()
        if pid in visited:
            continue
        visited.add(pid)
        package = packages[pid]
        node = nodes[pid]
        name, version, source = package["name"], package["version"], package["source"]
        entry = lock.get((name, version, source))
        if entry is None:
            raise ValueError(f"{name} {version} does not match Cargo.lock")
        checksum = entry.get("checksum")
        if source is not None and (source != REGISTRY or not checksum):
            raise ValueError(f"{name} {version} is not a checksummed crates.io package")
        license_file = package.get("license_file")
        result.append({
            "name": name, "version": version,
            "source": source, "checksum": checksum,
            "license_expression": package.get("license"),
            "license_file_declared": bool(license_file),
            "features": sorted(node["features"]),
        })
        for edge in node["deps"]:
            if any(k["kind"] is None for k in edge["dep_kinds"]):
                dep = edge["pkg"]
                if runtime_library(packages[dep]):
                    queue.append(dep)

    if not any(p["name"] == "tauri" and "custom-protocol" in p["features"] for p in result):
        raise ValueError("the resolved desktop graph lacks tauri/custom-protocol")

    return {
        "target": TARGET, "feature_profile": f"default + {FEATURE}",
        "cargo_lock_sha256_lf": hashlib.sha256(lock_bytes.replace(b"\r\n", b"\n")).hexdigest(),
        "scope": "Cargo target-filtered normal library dependencies; not binary or license approval",
        "packages": sorted(result, key=lambda p: (p["name"], p["version"], p["source"] or "")),
    }


def main():
    lock = MANIFEST.with_name("Cargo.lock")
    lock_before = lock.read_bytes()
    cargo = [
        "cargo", "metadata", "--locked", "--format-version", "1",
        "--manifest-path", str(MANIFEST), "--filter-platform", TARGET,
        "--features", FEATURE,
    ]
    metadata = json.loads(subprocess.check_output(cargo, cwd=MANIFEST.parent))
    if lock_before != lock.read_bytes():
        raise ValueError("Cargo.lock changed during the audit")
    report = generate(metadata, lock_before)
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
