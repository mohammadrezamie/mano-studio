"""Offline tests for the Windows x64 preview archive contract."""

import json
from pathlib import Path
import tempfile
import unittest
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

    def test_beta_rejects_missing_or_incorrect_corresponding_source(self):
        for source in (None, b"wrong source"):
            with self.subTest(source=source):
                if source is not None:
                    self.put("mpl-source/option-ext-0.2.0.crate", source)
                with self.assertRaisesRegex(ValueError, "MPL corresponding source"):
                    package(self.exe, self.notices, "a"*40, "b"*40, self.output, channel="beta")
                self.assertFalse(self.output.exists())

    def test_never_overwrites_existing_archive(self):
        self.output.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            self.build()
        self.assertEqual(self.output.read_bytes(), b"existing")


if __name__ == "__main__":
    unittest.main()
