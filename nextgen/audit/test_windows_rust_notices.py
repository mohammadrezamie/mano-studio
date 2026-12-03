import hashlib
import json
import tempfile
import unittest
from pathlib import Path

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
