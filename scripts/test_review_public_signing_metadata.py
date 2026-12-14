"""Synthetic negative tests for read-only public signing metadata review."""
import copy
from pathlib import Path
import struct
import tempfile
import unittest

from scripts import review_public_signing_metadata as review
from scripts.audit_guarded_offline_review import decode

class MetadataReviewTests(unittest.TestCase):
    def fixture(self):
        pin = decode(review.PINS.read_bytes())["stable"]
        q = decode(review.READBACK.read_bytes())["channels"]["stable"]
        release = {
            "id": q["release_id"], "tag_name": "v" + pin["version"],
            "draft": False, "prerelease": False, "published_at": "fixture",
            "assets": [
                {"name": name, "size": size, "digest": "sha256:" + digest,
                 "state": "uploaded",
                 "browser_download_url": f"https://github.com/{review.REPO}/releases/download/v{pin['version']}/{name}"}
                for name, (size, digest) in q["assets"].items()
            ],
        }
        return release, pin, q

    def observation(self):
        return {
            "bytes": 100, "sha256": "a" * 64, "machine": "x64",
            **{name: "fixture" for name in review.TEXT_FIELDS},
            "file_version_parts": [1, 0, 1, 0], "product_version_parts": [1, 0, 1, 0],
            "authenticode_status": "NotSigned", "signer_subject": None,
            "signer_sha256": None, "timestamp_subject": None,
        }

    def test_exact_published_identity(self):
        release, pin, q = self.fixture()
        self.assertEqual(review.verify_public_identity(release, pin, q), review.setup_name(pin))

    def test_public_identity_rejects_mutations(self):
        release, pin, q = self.fixture()
        for key, value in (("id", 1), ("tag_name", "v2.0.0"), ("draft", True),
                           ("prerelease", True), ("published_at", "")):
            with self.subTest(key=key):
                bad = dict(release, **{key: value})
                with self.assertRaises(ValueError):
                    review.verify_public_identity(bad, pin, q)
        for key, value in (("size", 0), ("digest", "sha256:" + "0"*64),
                           ("state", "new"), ("name", "unexpected.exe"),
                           ("browser_download_url", "https://example.com/file.exe")):
            with self.subTest(key=key):
                bad = copy.deepcopy(release)
                bad["assets"][0][key] = value
                with self.assertRaises(ValueError):
                    review.verify_public_identity(bad, pin, q)
        for key, value in (("source", "0"*40), ("tree", "0"*40), ("version", "2.0.0"),
                           ("channel", "beta"), ("public_readback_verified", False),
                           ("automatic_install_approved", True)):
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    review.verify_public_identity(release, pin, dict(q, **{key: value}))
        for assets in (release["assets"][:-1], release["assets"] + release["assets"][:1],
                       release["assets"][:-1] + release["assets"][:1]):
            with self.assertRaises(ValueError):
                review.verify_public_identity(dict(release, assets=assets), pin, q)

    def test_metadata_preserves_observations_without_claiming_provider_acceptance(self):
        row = self.observation()
        self.assertEqual(review.validate_observation(row, 100, "a"*64, "application"), row)
        self.assertEqual(review.validate_observation(dict(row, machine="x86"), 100, "a"*64, "setup")["machine"], "x86")
        # NSIS bootstrapper can be x86 even when the application is x64.
        # Do not silently normalize missing/empty PE strings to source config.
        self.assertEqual(review.validate_observation(dict(row, product_name=""), 100, "a"*64, "application")["product_name"], "")

    def test_rejects_metadata_mutations(self):
        row = self.observation()
        for key, value in (("bytes", 101), ("sha256", "b"*64), ("machine", "x86"),
                           ("machine", "unknown"), ("company_name", None),
                           ("product_name", "x"*4097), ("file_version_parts", [1,0,1]),
                           ("file_version_parts", [1,0,True,0]), ("product_version_parts", [1,0,0,65536]),
                           ("authenticode_status", "Valid"), ("signer_subject", "CN=unexpected"),
                           ("signer_sha256", "b"*64), ("timestamp_subject", "CN=unexpected")):
            with self.subTest(key=key, value=str(value)[:80]):
                with self.assertRaises(ValueError):
                    review.validate_observation(dict(row, **{key: value}), 100, "a"*64, "application")

    def test_vendor_requires_valid_microsoft_signature_and_fingerprint(self):
        row = dict(self.observation(), authenticode_status="Valid",
                   signer_subject="CN=Microsoft Corporation, O=Microsoft Corporation, C=US",
                   signer_sha256="b"*64)
        self.assertEqual(review.validate_observation(row, 100, "a"*64, "runtime"), row)
        for key, value in (("authenticode_status", "NotSigned"), ("authenticode_status", "UnknownError"),
                           ("signer_subject", "CN=Microsoft Corporation, O=Unrelated"),
                           ("signer_sha256", None), ("signer_sha256", "b"*40)):
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    review.validate_observation(dict(row, **{key: value}), 100, "a"*64, "runtime")

    def test_pe_machine_bounded_header(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)/"test.exe"
            for machine, magic, expected in ((0x14C,0x10B,"x86"), (0x8664,0x20B,"x64"),
                                              (0xAA64,0x20B,"arm64")):
                raw = bytearray(128)
                raw[:2] = b"MZ"
                struct.pack_into("<I",raw,60,64)
                raw[64:68] = b"PE\0\0"
                struct.pack_into("<H",raw,68,machine)
                struct.pack_into("<H",raw,88,magic)
                p.write_bytes(raw)
                self.assertEqual(review.pe_machine(p),expected)
            for offset, signature, machine, magic in ((0,b"PE\0\0",0x8664,0x20B),
                (256,b"PE\0\0",0x8664,0x20B),(64,b"BAD!",0x8664,0x20B),
                (64,b"PE\0\0",0x8664,0x10B),(64,b"PE\0\0",0xFFFF,0x20B)):
                raw = bytearray(128)
                raw[:2] = b"MZ"
                struct.pack_into("<I",raw,60,offset)
                raw[64:68] = signature
                struct.pack_into("<H",raw,68,machine)
                struct.pack_into("<H",raw,88,magic)
                p.write_bytes(raw)
                with self.assertRaises(ValueError):
                    review.pe_machine(p)
            p.write_bytes(b"MZ")
            with self.assertRaises(ValueError):
                review.pe_machine(p)

if __name__ == "__main__":
    unittest.main()
