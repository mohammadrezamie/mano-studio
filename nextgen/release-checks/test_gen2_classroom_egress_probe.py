import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock, patch
import zipfile

from gen2_classroom_egress_probe import Candidate, browser_switches, extract_candidate, observed_flags, sha, verify_blocked_proxy


def zipped(files):
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w") as z:
        for name, value in files.items():
            z.writestr(name, value)
    return output.getvalue()


class ProbeBoundaries(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.payload = b"synthetic test bytes; never executed"
        self.name = "mano-studio-gen2.exe"
        self.checkout = "a"*40
        self.tree = "b"*40
        self.manifest = {
            "schema": 1, "platform": "windows-x64", "channel": "preview", "public_release_approved": False,
            "requires_system_webview2": True, "source_commit": self.checkout, "source_tree": self.tree,
            "files": [{"path": self.name, "bytes": len(self.payload), "sha256": sha(self.payload)}],
        }

    def bundle(self, payload=None, extras=None):
        path = self.root / "candidate.zip"
        data = zipped({self.name: self.payload if payload is None else payload,
                       "preview-manifest.json": json.dumps(self.manifest), **(extras or {})})
        path.write_bytes(data)
        return Candidate(path, sha(data), self.checkout, self.tree)

    def test_only_exact_pin_extracted(self):
        candidate = self.bundle()
        self.assertEqual(extract_candidate(candidate, self.root/"out").read_bytes(), self.payload)
        with self.assertRaisesRegex(ValueError, "ZIP digest"):
            extract_candidate(Candidate(candidate.artifact, "0"*64, self.checkout, self.tree), self.root/"bad")

    def test_checked_tree_and_file_digest(self):
        self.manifest["source_tree"] = "c"*40
        with self.assertRaisesRegex(ValueError, "source or release state"):
            extract_candidate(self.bundle(), self.root/"bad")
        self.manifest["source_tree"] = self.tree
        with self.assertRaisesRegex(ValueError, "Manifest mismatch"):
            extract_candidate(self.bundle(b"changed"), self.root/"bad")

    def test_extra_or_unsafe_path_is_rejected(self):
        for name in ("unexpected.exe", "../outside.txt"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                extract_candidate(self.bundle(extras={name: b"not part of the candidate"}), self.root/"bad")

    def test_proxy_preflight_rejects_a_listening_service(self):
        for denial in (ConnectionRefusedError, TimeoutError):
            with self.subTest(denial=denial), patch("socket.create_connection", side_effect=denial):
                verify_blocked_proxy(49217)
        with patch("socket.create_connection", return_value=MagicMock()):
            with self.assertRaisesRegex(ValueError, "unexpectedly accepted"):
                verify_blocked_proxy(49217)

    def test_browser_proof_requires_correct_profile_and_denial_flags(self):
        profile = self.root/"probe-profile"
        flags = browser_switches(49217)
        line = 'msedgewebview2.exe --user-data-dir="C:/Temp/probe-profile" ' + " ".join(flags.values())
        self.assertTrue(observed_flags([line], profile, flags))
        self.assertFalse(observed_flags([line.replace("probe-profile", "other-profile")], profile, flags))
        for flag in flags.values():
            with self.subTest(flag=flag):
                self.assertFalse(observed_flags([line.replace(flag, "")], profile, flags))


if __name__ == "__main__":
    unittest.main()
