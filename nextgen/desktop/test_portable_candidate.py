"""Offline tests for the Windows x64 preview archive contract."""

import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from portable_candidate import EXE, package, sha


class PortableCandidateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.exe = self.root / EXE
        pe = bytearray(128)
        pe[:2] = b"MZ"
        pe[60:64] = (64).to_bytes(4, "little")
        pe[64:70] = b"PE\0\0\x64\x86"
        pe[88:90] = b"\x0b\x02"
        self.exe.write_bytes(pe)
        self.notices = self.root / "notices"
        self.rust_text = self.put("rust/packages/example-1/LICENSE", b"License text")
        self.put("Mano-Studio-LICENSE.txt", b"License text")
        self.put("rust/SOURCES.md", b"Sources")
        self.put("rust/THIRD_PARTY_RUST_NOTICES.txt", b"Notices")
        self.put("npm/node_modules/@scope/package/LICENSE", b"npm license text")
        self.put("npm-production-inventory.json", json.dumps([{
            "path": "node_modules/@scope/package", "files": ["LICENSE"]
        }]).encode())
        self.put("rust/index.json", json.dumps({
            "target": "x86_64-pc-windows-msvc", "package_count": 1, "license_file_count": 1,
            "packages": [{"files": [{"path": "packages/example-1/LICENSE", "size_bytes": 12,
                                    "sha256": sha(b"License text")}]}]
        }).encode())
        self.output = self.root / "preview.zip"

    def put(self, rel, data):
        path = self.notices / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return path

    def build(self, output=None):
        return package(self.exe, self.notices, "a"*40, "b"*40, output or self.output)

    def test_exact_repeatable_archive_and_clear_non_release_identity(self):
        manifest = self.build()
        copy = self.root / "another.zip"
        self.build(copy)
        self.assertEqual(copy.read_bytes(), self.output.read_bytes())
        self.assertFalse(manifest["public_release_approved"])
        self.assertTrue(manifest["requires_system_webview2"])
        self.assertEqual(manifest["notice_files"], {"rust": 1, "npm": 1})
        with zipfile.ZipFile(self.output) as z:
            self.assertEqual(z.read(EXE), self.exe.read_bytes())
            self.assertIn(b"already be installed", z.read("OPEN-FIRST.txt"))
            self.assertEqual(json.loads(z.read("preview-manifest.json")), manifest)
            self.assertEqual({name for name in z.namelist() if name.endswith(".exe")}, {EXE})
            for f in manifest["files"]:
                self.assertEqual(sha(z.read(f["path"])), f["sha256"])

    def test_rejects_stale_or_extra_notice_without_archive(self):
        self.rust_text.write_bytes(b"Unrelated")
        with self.assertRaisesRegex(ValueError, "Invalid notice"):
            self.build()
        self.rust_text.write_bytes(b"License text")
        self.put("npm/node_modules/untracked/LICENSE", b"Unexpected")
        with self.assertRaisesRegex(ValueError, "notice paths differ"):
            self.build()
        self.assertFalse(self.output.exists())

    def test_rejects_wrong_binary_architecture(self):
        raw = bytearray(self.exe.read_bytes())
        raw[68:70] = b"\x4c\x01"
        self.exe.write_bytes(raw)
        with self.assertRaisesRegex(ValueError, "Windows x64"):
            self.build()
        self.assertFalse(self.output.exists())

    def test_stable_rejects_missing_or_incorrect_corresponding_source(self):
        for source in (None, b"wrong source"):
            with self.subTest(source=source):
                if source is not None:
                    self.put("mpl-source/option-ext-0.2.0.crate", source)
                with self.assertRaisesRegex(ValueError, "MPL corresponding source"):
                    package(self.exe, self.notices, "a"*40, "b"*40, self.output, channel="stable")
                self.assertFalse(self.output.exists())

    def test_stable_versions_are_explicit_and_never_leak_into_preview(self):
        for version in ("", "1.0", "01.0.1", "1.0.1-beta.1", "v1.0.1",
                        "1.0.65536", "1.0.1\n", "../1.0.1", 101):
            with self.subTest(version=version):
                with self.assertRaisesRegex(ValueError, "canonical stable"):
                    package(self.exe, self.notices, "a"*40, "b"*40, self.output,
                            channel="stable", version=version)
                self.assertFalse(self.output.exists())
        with self.assertRaisesRegex(ValueError, "Preview archives"):
            package(self.exe, self.notices, "a"*40, "b"*40, self.output, version="1.0.1")
        self.assertFalse(self.output.exists())

    def test_stable_version_is_consistent_in_manifest_and_open_first(self):
        # Synthetic PE and corresponding-source fixture: mock only the first
        # pinned upstream digest check, not the actual ZIP integrity checks.
        fixture = b"synthetic corresponding source"
        self.put("mpl-source/option-ext-0.2.0.crate", fixture)
        self.put("mpl-source/SOURCES.txt", b"fixture notice")
        for supplied, expected in ((None, "1.0.0"), ("1.0.1", "1.0.1"), ("1.2.3", "1.2.3")):
            with self.subTest(version=supplied):
                output = self.root / (expected + ".zip")
                first = True
                def fixture_sha(data):
                    nonlocal first
                    if first and data == fixture:
                        first = False
                        return "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d"
                    return sha(data)
                with patch("portable_candidate.sha", side_effect=fixture_sha):
                    manifest = package(self.exe, self.notices, "a"*40, "b"*40,
                                       output, channel="stable", version=supplied)
                self.assertFalse(first)
                self.assertEqual(manifest["version"], expected)
                with zipfile.ZipFile(output) as archive:
                    self.assertEqual(json.loads(archive.read("release-manifest.json")), manifest)
                    self.assertTrue(archive.read("OPEN-FIRST.txt").startswith(
                        f"Mano Studio {expected} -".encode()))
                    for item in manifest["files"]:
                        self.assertEqual(sha(archive.read(item["path"])), item["sha256"])

    def test_never_overwrites_existing_archive(self):
        self.output.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            self.build()
        self.assertEqual(self.output.read_bytes(), b"existing")


if __name__ == "__main__":
    unittest.main()
