import base64
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from verify_update_release_files import BASE, TARGET, verify_files


def envelope(version):
    # Synthetic shape only; zero signature bytes are intentionally NOT authentic.
    lines = ["untrusted comment: test fixture",
             base64.b64encode(b"ED" + bytes(72)).decode(),
             "trusted comment: timestamp:0\tfile:fixture\tversion:" + version,
             base64.b64encode(bytes(64)).decode()]
    return base64.b64encode("\n".join(lines).encode()).decode()


class UpdateReleaseFilesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.fixture("stable", "2.0.0")

    def fixture(self, channel, version):
        self.channel, self.version = channel, version
        self.exe = self.root / f"ManoStudio-Setup-v{version}-x64.exe"
        self.sig = self.root / (self.exe.name + ".sig")
        self.feed = self.root / "feed.json"
        self.exe.write_bytes(b"fixture bytes")
        self.sig.write_text(envelope(version) + "\n", encoding="ascii")
        self.asset = {"url": BASE + "v" + version + "/" + self.exe.name,
                      "signature": envelope(version), "size": len(b"fixture bytes"),
                      "sha256": hashlib.sha256(b"fixture bytes").hexdigest()}
        self.raw = {"generation": 2, "channel": channel, "tag": "v" + version,
                    "target": TARGET, "draft": False, "prerelease": channel == "beta",
                    "version": version, "platforms": {TARGET: self.asset}}

    def check(self):
        self.feed.write_text(json.dumps(self.raw), encoding="utf-8")
        return verify_files(self.feed, self.exe, self.sig, self.channel, self.version)

    def test_exact_files_are_consistent_not_authenticated(self):
        for channel, version in (("stable", "2.0.0"), ("beta", "2.0.0-beta.3")):
            with self.subTest(channel=channel):
                self.fixture(channel, version)
                self.assertEqual(self.check()["result"], "CONSISTENT_NOT_AUTHENTICATED")

    def test_changed_bytes_and_length(self):
        for payload in (b"Fixture bytes", b"fixture bytes\n", b"fixture"):
            with self.subTest(payload=payload):
                self.exe.write_bytes(payload)
                with self.assertRaises(ValueError):
                    self.check()

    def test_wrong_identity(self):
        for field, value in (("generation", True), ("channel", "beta"), ("tag", "latest"),
                             ("draft", True), ("prerelease", True), ("version", "2.0.1"),
                             ("target", "windows-x86_64-msi")):
            with self.subTest(field=field):
                self.fixture("stable", "2.0.0")
                self.raw[field] = value
                with self.assertRaises(ValueError):
                    self.check()

    def test_wrong_asset_metadata(self):
        for field, value in (("url", "https://example.com/file.exe"), ("size", True),
                             ("size", 0), ("size", 512 * 1024 * 1024 + 1),
                             ("sha256", "A" * 64), ("signature", envelope("2.0.1"))):
            with self.subTest(field=field):
                self.fixture("stable", "2.0.0")
                self.asset[field] = value
                with self.assertRaises(ValueError):
                    self.check()

    def test_signature_comment_mismatch_and_malformed_envelope(self):
        for sig in (envelope("2.0.1"), "not base64", base64.b64encode(b"no version").decode()):
            with self.subTest(sig=sig):
                self.sig.write_text(sig, encoding="ascii")
                self.asset["signature"] = sig
                with self.assertRaises(ValueError):
                    self.check()

    def test_duplicate_fields_and_extra_platform(self):
        self.feed.write_text('{"generation": 1,' + json.dumps(self.raw)[1:], encoding="utf-8")
        with self.assertRaises(ValueError):
            verify_files(self.feed, self.exe, self.sig, self.channel, self.version)
        self.raw["platforms"]["unexpected"] = self.asset
        with self.assertRaises(ValueError):
            self.check()

    def test_noncanonical_and_wrong_channel_versions(self):
        for channel, version in (("stable", "02.0.0"), ("beta", "2.0.0"),
                                 ("stable", "2.0.0-beta.1"), ("beta", "2.0.0-beta.0"),
                                 ("stable", "4294967296.0.0")):
            with self.subTest(version=version):
                self.fixture(channel, version)
                with self.assertRaises(ValueError):
                    self.check()

    def test_wrong_filename(self):
        self.exe = self.exe.rename(self.root / "wrong.exe")
        with self.assertRaises(ValueError):
            self.check()


if __name__ == "__main__":
    unittest.main()
