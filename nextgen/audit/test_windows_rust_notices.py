import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from windows_rust_inventory import ROOT, generate
from windows_rust_notices import build_bundle


class NoticeBundleTests(unittest.TestCase):
    def test_bundle_copies_exact_license_text_and_emits_hash_index(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            package_root = root / "crate"
            package_root.mkdir()
            license_text = b"MIT fixture license text\n"
            (package_root / "LICENSE-MIT").write_bytes(license_text)
            output = root / "notices" / "rust"
            metadata = {
                "packages": [{
                    "name": "sample-crate",
                    "version": "1.2.3",
                    "manifest_path": str(package_root / "Cargo.toml"),
                }]
            }
            report = {
                "target": "x86_64-pc-windows-msvc",
                "feature_profile": "default + tauri/custom-protocol",
                "cargo_lock_sha256_lf": "a" * 64,
                "packages_with_legacy_license_syntax": [],
                "packages": [{
                    "name": "sample-crate",
                    "version": "1.2.3",
                    "license_declaration": "MIT",
                    "license_syntax_review_required": False,
                    "license_text_files": [{
                        "path": "LICENSE-MIT",
                        "origin": "crate",
                        "size_bytes": len(license_text),
                        "sha256": hashlib.sha256(license_text).hexdigest(),
                    }],
                }],
            }
            index = build_bundle(metadata, report, output)
            copied = output / "packages" / "sample-crate-1.2.3" / "LICENSE-MIT"
            self.assertEqual(copied.read_bytes(), license_text)
            self.assertEqual(index["package_count"], 1)
            self.assertEqual(index["license_file_count"], 1)
            self.assertEqual(index["packages"][0]["files"][0]["sha256"], hashlib.sha256(license_text).hexdigest())
            self.assertIn(b"MIT fixture license text", (output / "THIRD_PARTY_RUST_NOTICES.txt").read_bytes())
            self.assertTrue((output / "SOURCES.md").is_file())
            saved_index = json.loads((output / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(saved_index, index)

    def test_beta_desktop_packages_the_canonical_license_alongside_third_party_text(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "LICENSE").write_bytes(b"Exact third-party notice\n")
            (root / "Cargo.toml").touch()
            metadata = {
                "packages": [
                    {
                        "id": "desktop", "name": "mano-studio-gen2", "version": "1.1.0-beta.1",
                        "source": None, "license": "MIT",
                        "manifest_path": str(ROOT / "nextgen/desktop/src-tauri/Cargo.toml"),
                    },
                    {
                        "id": "tauri", "name": "tauri", "version": "2.13.0",
                        "source": "registry+https://github.com/rust-lang/crates.io-index", "license": "MIT",
                        "manifest_path": str(root / "Cargo.toml"),
                    },
                ],
                "resolve": {"root": "desktop", "nodes": [
                    {"id": "desktop", "features": []}, {"id": "tauri", "features": ["default", "custom-protocol"]},
                ]},
            }
            lock = (
                'version = 4\n[[package]]\nname = "mano-studio-gen2"\nversion = "1.1.0-beta.1"\n'
                '[[package]]\nname = "tauri"\nversion = "2.13.0"\n'
                'source = "registry+https://github.com/rust-lang/crates.io-index"\n'
                f'checksum = "{"a" * 64}"\n'
            ).encode()
            report = generate(metadata, lock, "mano-studio-gen2 v1.1.0-beta.1 (/checkout)\ntauri v2.13.0\n")
            output = root / "notices"
            index = build_bundle(metadata, report, output)
            self.assertEqual(index["package_count"], 2)
            self.assertEqual(index["license_file_count"], 2)
            self.assertEqual(
                (output / "packages" / "mano-studio-gen2-1.1.0-beta.1" / "LICENSE").read_bytes(),
                (ROOT / "LICENSE").read_bytes(),
            )
            self.assertEqual(
                (output / "packages" / "tauri-2.13.0" / "LICENSE").read_bytes(),
                b"Exact third-party notice\n",
            )

    def test_bundle_fails_if_a_license_source_changes_after_inventory(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            package_root = root / "crate"
            package_root.mkdir()
            (package_root / "LICENSE").write_text("changed", encoding="utf-8")
            metadata = {
                "packages": [{
                    "name": "sample-crate",
                    "version": "1.2.3",
                    "manifest_path": str(package_root / "Cargo.toml"),
                }]
            }
            report = {
                "target": "x86_64-pc-windows-msvc",
                "feature_profile": "default + tauri/custom-protocol",
                "cargo_lock_sha256_lf": "a" * 64,
                "packages_with_legacy_license_syntax": [],
                "packages": [{
                    "name": "sample-crate",
                    "version": "1.2.3",
                    "license_declaration": "MIT",
                    "license_syntax_review_required": False,
                    "license_text_files": [{
                        "path": "LICENSE",
                        "origin": "crate",
                        "size_bytes": 4,
                        "sha256": hashlib.sha256(b"old!").hexdigest(),
                    }],
                }],
            }
            with self.assertRaisesRegex(ValueError, "License source changed after inventory"):
                build_bundle(metadata, report, root / "notices")


if __name__ == "__main__":
    unittest.main()
