"""Generate a read-only Windows x64 Rust normal-dependency license inventory.

Run with Python 3.11+ and Cargo from the release checkout:
    python nextgen/audit/windows_rust_inventory.py > windows-rust-inventory.json

The package selection comes from Cargo tree for the desktop
default features plus tauri/custom-protocol, not a linker map or an SBOM of
the installer. Cargo metadata supplies license declarations only, because its
resolved graph can include host-only features. The selection excludes
build/dev and proc-macro edges. Every selected package must declare an SPDX
license expression or an existing license_file. This is not a license-text
bundle, SBOM, redistribution clearance, legal approval, or attestation of any
binary. Audit bundled WebView2, NSIS, npm, and installed files separately.
Cargo may populate its local cache; lockfiles stay fixed.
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


LICENSE_FILE = re.compile(r"^(?:LICENSE|LICENCE|COPYING|NOTICE|COPYRIGHT)(?:[._-].*)?$", re.IGNORECASE)
LOCAL_LICENSE_MANIFESTS = {
    "mano-core": "nextgen/core/Cargo.toml",
    "mano-studio-gen2": "nextgen/desktop/src-tauri/Cargo.toml",
}
LICENSE_OVERRIDES = {
    "webview2-com@0.39.1": {
        "path": "nextgen/desktop/third-party/rust-licenses/WebView2-RS-LICENSE.txt",
        "origin": "upstream", "license": "MIT",
    },
    "webview2-com-sys@0.39.1": {
        "path": "nextgen/desktop/third-party/rust-licenses/WebView2-RS-LICENSE.txt",
        "origin": "upstream", "license": "MIT",
    },
    "alloc-stdlib@0.3.0": {
        "path": "nextgen/desktop/third-party/rust-licenses/Dropbox-rust-alloc-no-stdlib-LICENSE.txt",
        "origin": "upstream", "license": "BSD-3-Clause",
    },
}


def license_text_inventory(package):
    manifest_path = package.get("manifest_path")
    package_root = Path(manifest_path).resolve().parent if manifest_path else None
    candidates = set()
    declared = package.get("license_file")
    if declared:
        if package_root is None:
            raise ValueError(f"{package['name']} {package['version']} declares license_file without a manifest path")
        declared_path = Path(declared)
        candidate = declared_path.resolve() if declared_path.is_absolute() else (package_root / declared_path).resolve()
        if not candidate.is_relative_to(package_root):
            raise ValueError(f"{package['name']} {package['version']} license_file escapes its package root")
        if not candidate.is_file():
            raise ValueError(f"{package['name']} {package['version']} declares a missing license file: {candidate}")
        candidates.add(candidate)
    if package_root is not None:
        for candidate in package_root.iterdir():
            if candidate.is_symlink() or not candidate.is_file():
                continue
            if LICENSE_FILE.fullmatch(candidate.name):
                candidates.add(candidate.resolve())
    records = []
    for candidate in sorted(candidates, key=lambda item: item.relative_to(package_root).as_posix().casefold()):
        payload = candidate.read_bytes()
        records.append({
            "path": candidate.relative_to(package_root).as_posix(),
            "origin": "crate",
            "size_bytes": len(payload),
            "sha256": hashlib.sha256(payload).hexdigest(),
        })
    if records:
        return records
    key = f"{package['name']}@{package['version']}"
    override = LICENSE_OVERRIDES.get(key)
    local_manifest = LOCAL_LICENSE_MANIFESTS.get(package["name"])
    # The repository license belongs to these local manifests, not to a
    # package name or release version from an arbitrary Cargo source.
    if (local_manifest and "source" in package and package["source"] is None
            and manifest_path and Path(manifest_path).is_absolute()
            and Path(manifest_path).resolve() == ROOT / local_manifest
            and (ROOT / local_manifest).is_file()):
        override = {"path": "LICENSE", "origin": "repository", "license": "MIT"}
    if override is None:
        return []
    if package.get("license") != override["license"]:
        raise ValueError(
            f"{key} license override expects {override['license']!r}, got {package.get('license')!r}"
        )
    source = ROOT / override["path"]
    if not source.is_file():
        raise ValueError(f"{key} license override file is missing: {source}")
    payload = source.read_bytes()
    return [{
        "path": override["path"],
        "origin": override["origin"],
        "size_bytes": len(payload),
        "sha256": hashlib.sha256(payload).hexdigest(),
    }]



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
    # A set's randomized iteration order must not leak into summary lists.
    for key in sorted(selected):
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
        license_expression = package.get("license")
        license_file = package.get("license_file")
        if not (isinstance(license_expression, str) and license_expression.strip()) and not license_file:
            raise ValueError(f"{name} {version} has no Cargo license or license_file declaration")
        if license_file:
            manifest_path = Path(package["manifest_path"])
            declared_license = Path(license_file)
            license_path = declared_license if declared_license.is_absolute() else manifest_path.parent / declared_license
            if not license_path.is_file():
                raise ValueError(f"{name} {version} declares a missing license file: {license_path}")
        if name == "tauri":
            features = set(metadata_features[package["id"]])
            missing = {"default", "custom-protocol"} - features
            if missing:
                raise ValueError(
                    "the resolved desktop graph lacks Tauri features: " + ", ".join(sorted(missing))
                )
        license_files = license_text_inventory(package)
        result.append({
            "name": name, "version": version,
            "source": source, "checksum": checksum,
            "license_expression": license_expression,
            "license_declaration": license_expression,
            "license_file_declared": bool(license_file),
            "license_text_files": license_files,
            "license_syntax_review_required": isinstance(license_expression, str) and "/" in license_expression,
        })
    if not any(p["name"] == "tauri" for p in result):
        raise ValueError("the desktop tree does not include Tauri")

    return {
        "target": TARGET, "feature_profile": f"default + {FEATURE}",
        "cargo_lock_sha256_lf": hashlib.sha256(lock_bytes.replace(b"\r\n", b"\n")).hexdigest(),
        "scope": "Cargo target-filtered normal library dependencies; license declarations and root license-file hashes only; not binary or license approval",
        "packages_missing_license_text": [
            {"name": p["name"], "version": p["version"], "license_declaration": p["license_declaration"]}
            for p in result if not p["license_text_files"]
        ],
        "packages_with_legacy_license_syntax": [
            {"name": p["name"], "version": p["version"], "license_declaration": p["license_declaration"]}
            for p in result if p["license_syntax_review_required"]
        ],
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
