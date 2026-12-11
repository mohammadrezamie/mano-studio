import hashlib
import struct
import unittest

import gen2_payload_delta as audit


def synthetic_image(*, installed=True, change_code=False, bad_debug=False):
    data = bytearray(0x600)
    data[:2] = b"MZ"
    struct.pack_into("<I", data, 0x3C, 0x80)
    data[0x80:0x84] = b"PE\0\0"
    struct.pack_into("<HHIIIHH", data, 0x84, 0x8664, 2, 1 + installed, 0, 0, 0xF0, 0)
    opt = 0x98
    struct.pack_into("<H", data, opt, 0x20B)
    struct.pack_into("<I", data, opt + 108, 16)
    struct.pack_into("<II", data, opt + 112 + 8 * 6, 0x2000, 28)
    for i, (name, virtual, ptr) in enumerate(((b".text", 0x1000, 0x200), (b".rdata", 0x2000, 0x400))):
        section = opt + 0xF0 + 40 * i
        data[section:section+len(name)] = name
        struct.pack_into("<IIII", data, section + 8, 0x200, virtual, 0x200, ptr)
    struct.pack_into("<IIHHIIII", data, 0x400, 0, 1 + installed, 0, 0, 2, 25, 0x2040, 0x800 if bad_debug else 0x440)
    data[0x440:0x444] = b"RSDS"
    data[0x444:0x454] = bytes([1 + installed]) * 16
    marker = b"TAURI_BUNDLE_TYPE_VAR_" + (b"NSS" if installed else b"UNK")
    data[0x490:0x490 + len(marker)] = marker
    if change_code:
        data[0x201] = 0x90
    return bytes(data)


def verified_metadata(installed, portable):
    sha = lambda data: hashlib.sha256(data).hexdigest()
    info = lambda data: {"name": "mano-studio-gen2.exe", "bytes": len(data), "sha256": sha(data)}
    return {"schema": 1, "public_release_approved": False,
            "source": {"checkout": "1" * 40, "tree": "2" * 40, "local_git_binding_verified": True},
            "setup": {"installed_app": info(installed)}, "portable": {"app": info(portable)}}


class PayloadDeltaTests(unittest.TestCase):
    def compare(self, installed, portable):
        return audit.compare(installed, portable, verified_metadata(installed, portable))

    def test_only_recognizes_exact_known_deltas(self):
        result = self.compare(synthetic_image(), synthetic_image(installed=False))
        self.assertEqual(result["changed_bytes"], 21)
        self.assertEqual(result["unclassified_bytes"], 0)
        self.assertEqual(result["categories"]["tauri_bundle_marker"], 3)
        self.assertTrue(result["code_section_byte_identical"])
        self.assertFalse(result["public_release_approved"])

    def test_changed_code_is_not_equivalent(self):
        result = self.compare(synthetic_image(change_code=True), synthetic_image(installed=False))
        self.assertEqual(result["unclassified_bytes"], 1)
        self.assertFalse(result["code_section_byte_identical"])

    def test_unknown_data_change_is_not_equivalent_even_with_equal_code(self):
        installed = bytearray(synthetic_image())
        installed[0x500] = 1
        result = self.compare(bytes(installed), synthetic_image(installed=False))
        self.assertEqual(result["unclassified_bytes"], 1)
        self.assertTrue(result["code_section_byte_identical"])

    def test_codeview_age_is_not_part_of_the_guid(self):
        installed = bytearray(synthetic_image())
        installed[0x454] = 1
        result = self.compare(bytes(installed), synthetic_image(installed=False))
        self.assertEqual(result["unclassified_bytes"], 1)
        self.assertEqual(result["categories"]["codeview_identifier"], 16)

    def test_release_report_is_not_accepted(self):
        installed, portable = synthetic_image(), synthetic_image(installed=False)
        meta = verified_metadata(installed, portable)
        meta["public_release_approved"] = True
        with self.assertRaisesRegex(ValueError, "non-release candidate"):
            audit.compare(installed, portable, meta)

    def test_hash_binding_fails_before_interpretation(self):
        installed, portable = synthetic_image(), synthetic_image(installed=False)
        meta = verified_metadata(installed, portable)
        with self.assertRaisesRegex(ValueError, "digest"):
            audit.compare(installed, b"wrong bytes", meta)

    def test_malformed_debug_pointer_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "debug"):
            self.compare(synthetic_image(bad_debug=True), synthetic_image(installed=False))

    def test_duplicate_release_marker_is_not_classified(self):
        a,b = bytearray(synthetic_image()),bytearray(synthetic_image(installed=False))
        a[0x4C0:0x4D9], b[0x4C0:0x4D9] = a[0x490:0x4A9], b[0x490:0x4A9]
        result = self.compare(bytes(a),bytes(b))
        self.assertGreater(result["unclassified_bytes"], 0)
        self.assertEqual(result["categories"]["tauri_bundle_marker"], 0)


if __name__ == "__main__":
    unittest.main()
