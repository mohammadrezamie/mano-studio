import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest

from verify_stable_portable_identity import APP, IDENTIFIER, KEY, executable_versions, verify_identity


def version_record(file=(1, 0, 0, 0), product=None):
    product = file if product is None else product
    words = lambda v: ((v[0] << 16) | v[1], (v[2] << 16) | v[3])
    value = struct.pack("<13I", 0xFEEF04BD, 0x10000, *words(file), *words(product), *([0] * 7))
    prefix = bytes(6) + KEY
    content = bytearray(prefix + bytes((-len(prefix)) % 4) + value)
    struct.pack_into("<HHH", content, 0, len(content), len(value), 0)
    return bytes(content)


def fixture_pe(resources, *, type_id=16):
    data = bytearray(0x600)
    pe, opt, section, offset, rva = 0x80, 0x98, 0x188, 0x200, 0x1000
    data[:2] = b"MZ"
    struct.pack_into("<I", data, 60, pe)
    data[pe:pe + 4] = b"PE\0\0"
    struct.pack_into("<HH", data, pe + 4, 0x8664, 1)
    struct.pack_into("<H", data, pe + 20, 0xF0)
    struct.pack_into("<H", data, opt, 0x20B)
    struct.pack_into("<I", data, opt + 108, 16)
    struct.pack_into("<II", data, opt + 128, rva, 0x400)
    struct.pack_into("<4I", data, section + 8, 0x400, rva, 0x400, offset)
    for at, identity, value in [(0, type_id, 0x80000020), (32, 1, 0x80000040)]:
        struct.pack_into("<HII", data, offset + at + 14, 1, identity, value)
    struct.pack_into("<H", data, offset + 64 + 14, len(resources))
    for n, content in enumerate(resources):
        leaf, payload = 128 + n * 16, 256 + n * 128
        struct.pack_into("<II", data, offset + 80 + n * 8, 0x409 + n, leaf)
        struct.pack_into("<4I", data, offset + leaf, rva + payload, len(content), 0, 0)
        data[offset + payload:offset + payload + len(content)] = content
    return bytes(data)


class StableIdentityTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.desktop = self.root / "nextgen/desktop/src-tauri"
        self.desktop.mkdir(parents=True)
        self.portable = self.root / "portable"
        self.portable.mkdir()
        self.manifest_path = self.portable / "release-manifest.json"
        self.exe = self.portable / (APP + ".exe")

    def labels(self, version, *, lock_version=None, identifier=IDENTIFIER):
        (self.desktop / "Cargo.toml").write_text(f'[package]\nname = "{APP}"\nversion = "{version}"\n')
        (self.desktop / "Cargo.lock").write_text(f'[[package]]\nname = "{APP}"\nversion = "{lock_version or version}"\n')
        (self.desktop / "tauri.conf.json").write_text(json.dumps({
            "version": version, "identifier": identifier,
            "app": {"windows": [{"label": "main", "title": f"Mano Studio — {version}"}]},
        }))

    def manifest(self, version, payload, channel="stable"):
        self.exe.write_bytes(payload)
        self.manifest_path.write_text(json.dumps({
            "schema": 1, "version": version, "channel": channel, "platform": "windows-x64",
            "files": [{"path": self.exe.name, "bytes": len(payload), "sha256": hashlib.sha256(payload).hexdigest()}],
        }))

    def test_exact_major_minor_patch_and_both_resource_languages(self):
        self.labels("1.2.3")
        payload = fixture_pe([version_record((1, 2, 3, 0))] * 2)
        self.manifest("1.2.3", payload)
        self.assertEqual(verify_identity(self.root, self.portable, "1.2.3"), {
            "version": "1.2.3", "identifier": IDENTIFIER,
            "executable_sha256": hashlib.sha256(payload).hexdigest(), "version_resources_checked": 2,
        })

    def test_new_labels_and_matching_hash_do_not_relabel_an_old_executable(self):
        self.labels("1.0.1")
        self.manifest("1.0.1", fixture_pe([version_record()]))
        with self.assertRaisesRegex(ValueError, "Executable FileVersion or ProductVersion"):
            verify_identity(self.root, self.portable, "1.0.1")

    def test_conflicting_product_revision_and_secondary_language_are_rejected(self):
        self.labels("1.0.0")
        for payload in [
            fixture_pe([version_record(product=(1, 0, 0, 1))]),
            fixture_pe([version_record(), version_record((1, 0, 1, 0))]),
        ]:
            with self.subTest(payload=hashlib.sha256(payload).hexdigest()):
                self.manifest("1.0.0", payload)
                with self.assertRaisesRegex(ValueError, "Executable FileVersion or ProductVersion"):
                    verify_identity(self.root, self.portable, "1.0.0")

    def test_stale_lock_and_wrong_install_identity_are_rejected(self):
        self.manifest("1.0.0", fixture_pe([version_record()]))
        self.labels("1.0.0", lock_version="1.0.1")
        with self.assertRaisesRegex(ValueError, "Cargo package and lock"):
            verify_identity(self.root, self.portable, "1.0.0")
        self.labels("1.0.0", identifier="io.manostudio.preview")
        with self.assertRaisesRegex(ValueError, "Tauri identifier"):
            verify_identity(self.root, self.portable, "1.0.0")

    def test_wrong_channel_and_different_bytes_are_rejected(self):
        self.labels("1.0.0")
        payload = fixture_pe([version_record()])
        self.manifest("1.0.0", payload, channel="preview")
        with self.assertRaisesRegex(ValueError, "manifest does not declare"):
            verify_identity(self.root, self.portable, "1.0.0")
        self.manifest("1.0.0", payload)
        self.exe.write_bytes(payload[:-1] + b"\x01")
        with self.assertRaisesRegex(ValueError, "manifest size and digest"):
            verify_identity(self.root, self.portable, "1.0.0")

    def test_missing_truncated_and_unmapped_resource_are_rejected(self):
        actual = fixture_pe([version_record()])
        cases = [
            b"MZ",
            actual[:512],
            fixture_pe([version_record()], type_id=24),
            actual[:0x280] + struct.pack("<I", 0x800000) + actual[0x284:],
            fixture_pe([b"\x00" * 100]),
        ]
        for data in cases:
            with self.subTest(size=len(data), digest=hashlib.sha256(data).hexdigest()):
                with self.assertRaises(ValueError):
                    executable_versions(data)

    def test_noncanonical_stable_version_is_rejected(self):
        for v in ("1.0", "v1.0.0", "01.0.0", "1.0.1-beta.1", "1.0.65536", "1.0.1\n"):
            with self.subTest(version=v):
                with self.assertRaisesRegex(ValueError, "canonical stable|Windows resource limit"):
                    verify_identity(self.root, self.portable, v)
