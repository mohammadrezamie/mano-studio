"""Build the Windows x64 Rust third-party license notice bundle.

Run after frontend staging:
    python nextgen/audit/windows_rust_notices.py --output nextgen/desktop/src-tauri/notices/rust

The script fetches the locked Cargo source packages, selects the same target-filtered
normal dependency graph as windows_rust_inventory.py, copies the exact discovered
license/notice texts (plus pinned repository-root overrides), verifies every copied
file against its recorded SHA-256, and writes a package/file index. It does not
grant legal approval or normalize ambiguous license declarations.
"""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess

from windows_rust_inventory import FEATURE, MANIFEST, ROOT, TARGET, generate


def load_report():
    lock_path = MANIFEST.with_name("Cargo.lock")
    lock_before = lock_path.read_bytes()
    common = [
        "--locked", "--manifest-path", str(MANIFEST), "--features", FEATURE,
    ]
    subprocess.check_call(
        ["cargo", "fetch", "--locked", "--manifest-path", str(MANIFEST), "--target", TARGET],
        cwd=MANIFEST.parent,
    )
    tree = subprocess.check_output(
        [
            "cargo", "tree", *common, "--target", TARGET,
            "--edges", "normal,no-proc-macro", "--prefix", "none", "--format", "{p}",
        ],
        cwd=MANIFEST.parent,
        text=True,
    )
    metadata = json.loads(subprocess.check_output(
        [
            "cargo", "metadata", *common, "--format-version", "1",
            "--filter-platform", TARGET,
        ],
        cwd=MANIFEST.parent,
    ))
    if lock_before != lock_path.read_bytes():
        raise ValueError("Cargo.lock changed while collecting Rust license notices")
    return metadata, lock_before, generate(metadata, lock_before, tree)


def build_bundle(metadata, report, output):
    package_index = {}
    for package in metadata["packages"]:
        package_index.setdefault((package["name"], package["version"]), []).append(package)

    output = Path(output)
    if output.exists():
        shutil.rmtree(output)
    output.mkdir(parents=True)
    package_records = []
    notice_parts = [
        b"MANO STUDIO GEN 2 - THIRD-PARTY RUST LICENSE NOTICES\n",
        b"Generated from the locked Windows x64 normal-library dependency graph.\n",
        b"Preserve each included copyright notice and license text.\n\n",
    ]

    for item in report["packages"]:
        key = (item["name"], item["version"])
        matches = package_index.get(key, [])
        if len(matches) != 1:
            raise ValueError(f"Expected exactly one Cargo metadata package for {key}")
        package = matches[0]
        if not item["license_text_files"]:
            raise ValueError(f"No license text or pinned override for {key}")

        package_dir = output / "packages" / f"{item['name']}-{item['version']}"
        package_dir.mkdir(parents=True, exist_ok=True)
        copied = []
        for license_file in item["license_text_files"]:
            if license_file["origin"] == "crate":
                source = Path(package["manifest_path"]).resolve().parent / license_file["path"]
            else:
                source = ROOT / license_file["path"]
            if not source.is_file():
                raise ValueError(f"License source disappeared for {key}: {source}")
            payload = source.read_bytes()
            digest = hashlib.sha256(payload).hexdigest()
            if len(payload) != license_file["size_bytes"] or digest != license_file["sha256"]:
                raise ValueError(f"License source changed after inventory for {key}: {source}")

            destination = package_dir / Path(license_file["path"]).name
            if destination.exists():
                raise ValueError(f"Duplicate license filename for {key}: {destination.name}")
            destination.write_bytes(payload)
            bundle_path = destination.relative_to(output).as_posix()
            copied.append({
                "path": bundle_path,
                "origin": license_file["origin"],
                "source_path": license_file["path"],
                "size_bytes": len(payload),
                "sha256": digest,
            })
            notice_parts.extend([
                f"\n{'=' * 78}\nPACKAGE: {item['name']} {item['version']}\n".encode("utf-8"),
                f"DECLARED LICENSE: {item['license_declaration']}\n".encode("utf-8"),
                f"SOURCE: {license_file['origin']} — {license_file['path']}\n".encode("utf-8"),
                b"\n",
                payload,
                b"\n",
            ])

        package_records.append({
            "name": item["name"],
            "version": item["version"],
            "license_declaration": item["license_declaration"],
            "license_syntax_review_required": item["license_syntax_review_required"],
            "files": copied,
        })

    index = {
        "target": report["target"],
        "feature_profile": report["feature_profile"],
        "cargo_lock_sha256_lf": report["cargo_lock_sha256_lf"],
        "package_count": len(package_records),
        "license_file_count": sum(len(package["files"]) for package in package_records),
        "packages_with_legacy_license_syntax": report["packages_with_legacy_license_syntax"],
        "packages": package_records,
        "scope": "Bundled Rust license and notice texts; not legal approval or installer binary SBOM",
    }
    (output / "index.json").write_text(
        json.dumps(index, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    sources = ROOT / "nextgen/desktop/third-party/rust-licenses/SOURCES.md"
    if not sources.is_file():
        raise ValueError(f"Rust license provenance file is missing: {sources}")
    shutil.copyfile(sources, output / "SOURCES.md")
    (output / "THIRD_PARTY_RUST_NOTICES.txt").write_bytes(b"".join(notice_parts))
    return index


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        type=Path,
        default=MANIFEST.parent / "notices" / "rust",
        help="destination directory inside the Tauri notices resource",
    )
    args = parser.parse_args()
    metadata, _lock, report = load_report()
    index = build_bundle(metadata, report, args.output)
    print(json.dumps({
        "target": index["target"],
        "feature_profile": index["feature_profile"],
        "package_count": index["package_count"],
        "license_file_count": index["license_file_count"],
        "legacy_license_syntax_review_count": len(index["packages_with_legacy_license_syntax"]),
        "output": str(args.output),
    }, indent=2))


if __name__ == "__main__":
    main()
