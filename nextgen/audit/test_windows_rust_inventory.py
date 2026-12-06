import copy
from contextlib import chdir
import unittest

from windows_rust_inventory import REGISTRY, ROOT, generate, license_text_inventory, selected_packages


def fixture():
    names = {
        "mano-studio-gen2": ("bin", None),
        "tauri": ("lib", REGISTRY),
        "bridge": ("lib", REGISTRY),
        "derive": ("proc-macro", REGISTRY),
        "builder": ("lib", REGISTRY),
        "tester": ("lib", REGISTRY),
        "linux": ("lib", REGISTRY),
        "hidden-behind-macro": ("lib", REGISTRY),
    }

    def edge(name, kind=None):
        return {"pkg": name, "dep_kinds": [{"kind": kind, "target": None}]}

    edges = {
        "mano-studio-gen2": [edge("tauri"), edge("builder", "build"), edge("tester", "dev")],
        "tauri": [edge("bridge"), edge("derive"), edge("bridge", "dev")],
        "bridge": [edge("tauri")],
        "derive": [edge("hidden-behind-macro")],
    }
    lock = ["version = 4"]
    packages, nodes = [], []
    for name, (kind, source) in names.items():
        lock += ["[[package]]", f'name = "{name}"', 'version = "1.2.3"']
        if source:
            lock += [f'source = "{source}"', 'checksum = "' + "a" * 64 + '"']
        packages.append({
            "id": name, "name": name, "version": "1.2.3", "source": source,
            "license": "MIT", "license_file": None, "targets": [{"kind": [kind]}],
        })
        nodes.append({
            "id": name, "deps": edges.get(name, []),
            "features": ["custom-protocol", "default"] if name == "tauri" else [],
        })
    return {
        "packages": packages, "resolve": {"root": "mano-studio-gen2", "nodes": nodes},
    }, "\n".join(lock).encode()


TREE = "mano-studio-gen2 v1.2.3 (/checkout)\ntauri v1.2.3\nbridge v1.2.3\ntauri v1.2.3 (*)\n"


class InventoryTests(unittest.TestCase):
    def test_only_reachable_normal_libraries_and_desktop_root(self):
        metadata, lock = fixture()
        report = generate(metadata, lock, TREE)
        self.assertEqual(report["target"], "x86_64-pc-windows-msvc")
        self.assertEqual(
            [p["name"] for p in report["packages"]],
            ["bridge", "mano-studio-gen2", "tauri"],
        )
        self.assertEqual(report["packages"][0]["checksum"], "a" * 64)
        self.assertEqual(report["packages"][0]["license_expression"], "MIT")
        self.assertEqual(len(report["cargo_lock_sha256_lf"]), 64)
        self.assertEqual(report, generate(metadata, lock.replace(b"\n", b"\r\n"), TREE))

    def test_missing_locked_package_fails(self):
        metadata, lock = fixture()
        with self.assertRaisesRegex(ValueError, "does not match Cargo.lock"):
            generate(metadata, lock.replace(b'name = "bridge"', b'name = "different"'), TREE)

    def test_wrong_feature_profile_fails(self):
        metadata, lock = fixture()
        wrong = copy.deepcopy(metadata)
        wrong["resolve"]["nodes"][1]["features"] = ["default"]
        with self.assertRaisesRegex(ValueError, "lacks Tauri features: custom-protocol"):
            generate(wrong, lock, TREE)


    def test_missing_license_declaration_fails_closed(self):
        metadata, lock = fixture()
        package = next(p for p in metadata["packages"] if p["name"] == "bridge")
        package["license"] = None
        package["license_file"] = None
        with self.assertRaisesRegex(ValueError, "no Cargo license or license_file declaration"):
            generate(metadata, lock, TREE)

    def test_declared_license_file_must_exist(self):
        import tempfile
        from pathlib import Path

        metadata, lock = fixture()
        package = next(p for p in metadata["packages"] if p["name"] == "bridge")
        package["license"] = None
        package["license_file"] = "LICENSE"
        with tempfile.TemporaryDirectory() as directory:
            package["manifest_path"] = str(Path(directory) / "Cargo.toml")
            with self.assertRaisesRegex(ValueError, "declares a missing license file"):
                generate(metadata, lock, TREE)
            Path(directory, "LICENSE").write_text("license text", encoding="utf-8")
            report = generate(metadata, lock, TREE)
            bridge = next(p for p in report["packages"] if p["name"] == "bridge")
            self.assertTrue(bridge["license_file_declared"])

    def test_license_text_inventory_hashes_root_license_and_notice_files(self):
        import hashlib
        import tempfile
        from pathlib import Path

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            license_text = b"MIT license fixture"
            notice_text = b"Third-party notice fixture"
            copyright_text = b"Copyright holder fixture"
            (root / "LICENSE-MIT").write_bytes(license_text)
            (root / "NOTICE.md").write_bytes(notice_text)
            (root / "COPYRIGHT").write_bytes(copyright_text)
            (root / "README.md").write_text("not a license file", encoding="utf-8")
            package = {
                "name": "bridge",
                "version": "1.2.3",
                "manifest_path": str(root / "Cargo.toml"),
                "license_file": None,
            }
            records = license_text_inventory(package)
            self.assertEqual(
                records,
                [
                    {
                        "path": "COPYRIGHT",
                        "origin": "crate",
                        "size_bytes": len(copyright_text),
                        "sha256": hashlib.sha256(copyright_text).hexdigest(),
                    },
                    {
                        "path": "LICENSE-MIT",
                        "origin": "crate",
                        "size_bytes": len(license_text),
                        "sha256": hashlib.sha256(license_text).hexdigest(),
                    },
                    {
                        "path": "NOTICE.md",
                        "origin": "crate",
                        "size_bytes": len(notice_text),
                        "sha256": hashlib.sha256(notice_text).hexdigest(),
                    },
                ],
            )

    def test_pinned_upstream_license_overrides_cover_missing_crate_text(self):
        packages = [
            ("webview2-com", "0.39.1", "MIT", "upstream"),
            ("webview2-com-sys", "0.39.1", "MIT", "upstream"),
            ("alloc-stdlib", "0.3.0", "BSD-3-Clause", "upstream"),
        ]
        for name, version, license_expression, origin in packages:
            with self.subTest(package=name):
                records = license_text_inventory({
                    "name": name,
                    "version": version,
                    "license": license_expression,
                })
                self.assertEqual(len(records), 1)
                self.assertEqual(records[0]["origin"], origin)
                self.assertEqual(len(records[0]["sha256"]), 64)
                self.assertGreater(records[0]["size_bytes"], 100)

    def test_only_exact_local_mano_manifests_can_use_the_repository_license(self):
        packages = [
            ("mano-core", "0.1.0", "nextgen/core/Cargo.toml"),
            ("mano-studio-gen2", "0.2.0", "nextgen/desktop/src-tauri/Cargo.toml"),
            ("mano-studio-gen2", "1.1.0-beta.1", "nextgen/desktop/src-tauri/Cargo.toml"),
        ]
        for name, version, manifest in packages:
            with self.subTest(package=name, version=version):
                package = {
                    "name": name, "version": version, "license": "MIT", "source": None,
                    "manifest_path": str(ROOT / manifest),
                }
                records = license_text_inventory(package)
                self.assertEqual(len(records), 1)
                self.assertEqual((records[0]["path"], records[0]["origin"]), ("LICENSE", "repository"))
                self.assertEqual(len(records[0]["sha256"]), 64)
                self.assertGreater(records[0]["size_bytes"], 100)
                with self.assertRaisesRegex(ValueError, "license override expects 'MIT'"):
                    license_text_inventory(dict(package, license="Apache-2.0"))

    def test_mano_name_or_version_cannot_substitute_for_source_and_manifest(self):
        import tempfile
        from pathlib import Path

        with tempfile.TemporaryDirectory() as directory:
            foreign = Path(directory) / "Cargo.toml"
            foreign.touch()
            package = {
                "name": "mano-studio-gen2", "version": "0.2.0", "license": "MIT", "source": None,
                "manifest_path": str(ROOT / "nextgen/desktop/src-tauri/Cargo.toml"),
            }
            for impostor in (
                dict(package, source=REGISTRY),
                dict(package, source="git+https://example.invalid/repository"),
                dict(package, manifest_path=str(foreign)),
                dict(package, manifest_path=str(ROOT / "nextgen/core/Cargo.toml")),
                {key: value for key, value in package.items() if key != "source"},
                {key: value for key, value in package.items() if key != "manifest_path"},
            ):
                with self.subTest(package=impostor):
                    self.assertEqual(license_text_inventory(impostor), [])

            # The relative path must point to the real manifest even when the
            # packaging workflow launches these tests from nextgen/desktop.
            with chdir(ROOT):
                relative = dict(package, manifest_path="nextgen/desktop/src-tauri/Cargo.toml")
                self.assertEqual(license_text_inventory(relative), [])

    def test_declared_license_file_must_stay_inside_package_root(self):
        import tempfile
        from pathlib import Path

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "LICENSE.txt").write_text("license", encoding="utf-8")
            package = {
                "name": "bridge",
                "version": "1.2.3",
                "manifest_path": str(root / "Cargo.toml"),
                "license_file": "LICENSE.txt",
            }
            self.assertEqual(license_text_inventory(package)[0]["path"], "LICENSE.txt")
            package["license_file"] = "../outside.txt"
            with self.assertRaisesRegex(ValueError, "escapes its package root"):
                license_text_inventory(package)

    def test_legacy_slash_license_declarations_are_flagged_without_rewriting(self):
        metadata, lock = fixture()
        package = next(p for p in metadata["packages"] if p["name"] == "bridge")
        package["license"] = "MIT/Apache-2.0"
        report = generate(metadata, lock, TREE)
        bridge = next(p for p in report["packages"] if p["name"] == "bridge")
        self.assertEqual(bridge["license_expression"], "MIT/Apache-2.0")
        self.assertEqual(bridge["license_declaration"], "MIT/Apache-2.0")
        self.assertTrue(bridge["license_syntax_review_required"])
        self.assertEqual(
            report["packages_with_legacy_license_syntax"],
            [{"name": "bridge", "version": "1.2.3", "license_declaration": "MIT/Apache-2.0"}],
        )

    def test_all_inventory_lists_are_deterministic_for_different_selection_orders(self):
        from unittest.mock import patch

        metadata, lock = fixture()
        names = ["bridge", "mano-studio-gen2", "tauri"]
        for package in metadata["packages"]:
            if package["name"] in names:
                package["license"] = "MIT/Apache-2.0"
        selections = [(name, "1.2.3") for name in names]
        with patch("windows_rust_inventory.selected_packages", return_value=selections):
            first = generate(metadata, lock, TREE)
        with patch("windows_rust_inventory.selected_packages", return_value=list(reversed(selections))):
            second = generate(metadata, lock, TREE)
        self.assertEqual(first, second)
        for key in ("packages", "packages_missing_license_text", "packages_with_legacy_license_syntax"):
            self.assertEqual([p["name"] for p in first[key]], names)

    def test_tauri_default_feature_is_required(self):
        metadata, lock = fixture()
        wrong = copy.deepcopy(metadata)
        wrong["resolve"]["nodes"][1]["features"] = ["custom-protocol"]
        with self.assertRaisesRegex(ValueError, "lacks Tauri features: default"):
            generate(wrong, lock, TREE)

    def test_bad_tree_or_ambiguous_source_fails_closed(self):
        metadata, lock = fixture()
        with self.assertRaisesRegex(ValueError, "unrecognized Cargo tree"):
            selected_packages("warning: unexpected output")
        duplicate = dict(metadata["packages"][1], id="tauri-duplicate")
        metadata["packages"].append(duplicate)
        with self.assertRaisesRegex(ValueError, "exactly one metadata record"):
            generate(metadata, lock, TREE)


if __name__ == "__main__":
    unittest.main()
