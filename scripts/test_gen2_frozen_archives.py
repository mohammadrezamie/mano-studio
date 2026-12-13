"""Synthetic archive fixtures only; never execute or redistribute candidate bytes."""
import hashlib
import tempfile
import unittest
import warnings
from pathlib import Path
from zipfile import ZipFile

from scripts.verify_gen2_frozen_archives import inspect_archive, verify, ARCHIVES
from scripts.verify_gen2_clean_offline_reports import SPECS

def sha(data):
    return hashlib.sha256(data).hexdigest()

class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "fixture.zip"

    def make(self, rows):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            with ZipFile(self.path, "w") as archive:
                for name, data in rows:
                    archive.writestr(name, data)
        data = self.path.read_bytes()
        return dict(archive_size=len(data), archive_sha=sha(data))

    def test_exact_members_and_no_extraction(self):
        args = self.make([("setup.exe", b"setup"), ("portable.zip", b"portable")])
        result = inspect_archive(self.path, **args,
            members={"setup.exe": sha(b"setup"), "portable.zip": sha(b"portable")})
        self.assertEqual(result["setup.exe"]["size_bytes"], 5)
        self.assertEqual(result["portable.zip"]["sha256"], sha(b"portable"))
        self.assertEqual(list(self.path.parent.iterdir()), [self.path])

    def test_wrong_archive_identity(self):
        args = self.make([("setup.exe", b"setup")])
        for change in ({"archive_size": args["archive_size"]-1},
                       {"archive_size": args["archive_size"]+1},
                       {"archive_sha": "0"*64}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                inspect_archive(self.path, **{**args, **change}, members={})

    def test_duplicate_missing_wrong_and_empty_members(self):
        cases = [
            ([("setup.exe", b"a"), ("setup.exe", b"a")], {"setup.exe": sha(b"a")}),
            ([("other/setup.exe", b"a")], {"setup.exe": sha(b"a")}),
            ([("Setup.exe", b"a")], {"setup.exe": sha(b"a")}),
            ([("setup.exe", b"b")], {"setup.exe": sha(b"a")}),
            ([("setup.exe", b"")], {"setup.exe": sha(b"")}),
        ]
        for rows, members in cases:
            args = self.make(rows)
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                inspect_archive(self.path, **args, members=members)

    def test_production_specs_reject_synthetic_archive(self):
        self.make([("setup.exe", b"setup")])
        self.assertEqual(set(ARCHIVES), set(SPECS))
        for channel in SPECS:
            with self.assertRaises(ValueError):
                verify(self.path, channel)

if __name__ == "__main__":
    unittest.main()
