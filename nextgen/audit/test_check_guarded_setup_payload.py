import hashlib
import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from check_guarded_setup_payload import (
    AGREEMENT, APP, RUNTIME, files_equal, inspect, listing_check, pins, read_archive, read_listing, verify_member_stream,
)

MPL = "notices/mpl-source/option-ext-0.2.0.crate"
FIXTURE = {
    RUNTIME: b"synthetic runtime bytes",
    APP: b"synthetic app bytes",
    AGREEMENT: b"synthetic agreement, not the SDK notice",
    MPL: b"synthetic source archive",
}


def stamp(data):
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def listing(members=FIXTURE, kind="Nsis", size=5):
    return (f"Type = {kind}\nPhysical Size = {size}\n\n----------\n"
            + "\n".join(f"Path = {path}\nSize = {len(raw)}\n" for path, raw in members.items()))


class GuardedPayloadTests(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        root = Path(fixture.name)
        self.setup = root / "candidate.exe"
        self.setup.write_bytes(b"setup")
        self.reader = root / "trusted-reader"
        self.reader.touch()
        self.expected = {"setup": stamp(b"setup"),
                         "members": {path: stamp(raw) for path, raw in FIXTURE.items()}}

    def archive_reader(self, args, cwd, consume):
        self.assertEqual(args[0], str(self.reader))
        snapshot = Path(args[args.index("--") + 1])
        self.assertEqual(snapshot.parent, Path(cwd))
        self.assertNotEqual(snapshot, self.setup)
        self.assertEqual(snapshot.read_bytes(), b"setup")
        self.assertEqual(list(Path(cwd).iterdir()), [snapshot])
        if args[1] == "l":
            return consume(io.BytesIO(listing().encode()))
        self.assertIn("-so", args)
        self.assertIn("-spd", args)
        self.assertIn("-ssc", args)
        requested = tuple(args[args.index("--") + 2:])
        self.assertEqual(requested, tuple(FIXTURE))
        return consume(io.BytesIO(b"".join(FIXTURE.values())))

    def test_exact_snapshot_and_all_four_streamed_bytes(self):
        with patch("check_guarded_setup_payload.read_archive", side_effect=self.archive_reader) as reader:
            # JSON pin order must not dictate the reader's NSIS ordering.
            reversed_pins = {**self.expected, "members": dict(reversed(self.expected["members"].items()))}
            result = inspect(self.setup, self.reader, reversed_pins)
        self.assertEqual(reader.call_count, 2)
        self.assertTrue(result["static_payload_verified"])
        for gate in ("actual_offline_install_verified", "publisher_assent_verified",
                     "publication_approved", "automatic_install_approved", "authenticode_verified",
                     "upgrade_rollback_verified"):
            self.assertIs(result[gate], False)

    def test_setup_hash_checked_before_reader_is_started(self):
        self.setup.write_bytes(b"setup"[::-1])
        with patch("check_guarded_setup_payload.read_archive") as reader, self.assertRaisesRegex(
            ValueError, "SHA-256"
        ):
            inspect(self.setup, self.reader, self.expected)
        reader.assert_not_called()

    def test_setup_cannot_be_its_own_reader(self):
        with self.assertRaisesRegex(ValueError, "separate trusted"):
            inspect(self.setup, self.setup, self.expected)

    def test_stock_preview_runtime_path_is_not_the_guarded_slot(self):
        actual = dict(FIXTURE)
        actual[RUNTIME.replace("$PLUGINSDIR", "$TEMP")] = actual.pop(RUNTIME)
        with self.assertRaisesRegex(ValueError, "misplaced"):
            listing_check(listing(actual), self.expected["members"], 5)

    def test_sdk_notice_is_not_separate_agreement(self):
        actual = dict(FIXTURE)
        actual["notices/WebView2-LICENSE.txt"] = actual.pop(AGREEMENT)
        with self.assertRaisesRegex(ValueError, "Evergreen-Agreement"):
            listing_check(listing(actual), self.expected["members"], 5)

    def test_ambiguous_basename_rejects_case_slash_and_trailing_dot_alias(self):
        actual = {**FIXTURE, "nested\\EVERGREEN-AGREEMENT.TXT.": FIXTURE[AGREEMENT]}
        with self.assertRaisesRegex(ValueError, "duplicate"):
            listing_check(listing(actual), self.expected["members"], 5)

    def test_ambiguous_exact_repeat_is_not_one_member(self):
        text = listing() + f"\nPath = {APP}\nSize = {len(FIXTURE[APP])}\n"
        with self.assertRaisesRegex(ValueError, "duplicate"):
            listing_check(text, self.expected["members"], 5)

    def test_listing_requires_exact_size_and_nsis_kind(self):
        for text in (listing(kind="zip"), listing(size=4), listing({**FIXTURE, APP: b"x"})):
            with self.subTest(text=text[:40]), self.assertRaises(ValueError):
                listing_check(text, self.expected["members"], 5)

    def test_missing_extra_and_truthy_noninteger_pins_fail(self):
        for actual in (
            {k: v for k, v in self.expected["members"].items() if k != MPL},
            {**self.expected["members"], "notes.txt": stamp(b"some other pin")},
            {**self.expected["members"], APP: {**stamp(b"a"), "bytes": True}},
        ):
            with self.subTest(actual=actual), self.assertRaises(ValueError):
                pins({**self.expected, "members": actual})

    def test_listed_matches_but_extracted_agreement_does_not(self):
        def changed(args, cwd, consume):
            if args[1] == "x":
                altered = {**FIXTURE, AGREEMENT: b"x" * len(FIXTURE[AGREEMENT])}
                return consume(io.BytesIO(b"".join(altered.values())))
            return self.archive_reader(args, cwd, consume)
        with patch("check_guarded_setup_payload.read_archive", side_effect=changed), self.assertRaisesRegex(
            ValueError, "Extracted bytes"
        ):
            inspect(self.setup, self.reader, self.expected)

    def test_reader_failure_does_not_return_partial_green(self):
        with patch("check_guarded_setup_payload.read_archive", side_effect=subprocess.TimeoutExpired("7z", 1)):
            with self.assertRaises(subprocess.TimeoutExpired):
                inspect(self.setup, self.reader, self.expected)

    def test_joint_stream_checks_all_member_boundaries_and_exact_eof(self):
        names = tuple(FIXTURE)
        joined = b"".join(FIXTURE.values())
        verify_member_stream(io.BytesIO(joined), names, self.expected["members"])
        for bad in (joined[:-1], b"".join(reversed(FIXTURE.values()))):
            with self.subTest(length=len(bad)), self.assertRaisesRegex(ValueError, "Extracted bytes"):
                verify_member_stream(io.BytesIO(bad), names, self.expected["members"])
        with self.assertRaisesRegex(ValueError, "Extra output"):
            verify_member_stream(io.BytesIO(joined + b"x"), names, self.expected["members"])

    def test_child_exit_is_checked_even_after_the_right_bytes(self):
        for status in (0, 7):
            command = [sys.executable, "-u", "-c",
                       f"import sys; sys.stdout.buffer.write(b'abc'); sys.exit({status})"]
            consume = lambda stream: files_equal(stamp(b"abc"), stream)
            if status:
                with self.assertRaises(subprocess.CalledProcessError) as error:
                    read_archive(command, self.setup.parent, consume)
                self.assertEqual(error.exception.returncode, status)
            else:
                self.assertTrue(read_archive(command, self.setup.parent, consume))

    def test_deadline_includes_waiting_for_eof_and_successful_exit(self):
        command = [sys.executable, "-u", "-c",
                   "import sys,time; sys.stdout.buffer.write(b'abc'); time.sleep(20)"]
        with self.assertRaises(subprocess.TimeoutExpired):
            read_archive(command, self.setup.parent,
                         lambda stream: files_equal(stamp(b"abc"), stream), timeout=0.25)

    def test_overlong_pipe_is_rejected_at_first_extra_byte(self):
        command = [sys.executable, "-u", "-c",
                   "import sys,time; sys.stdout.buffer.write(b'abcd'); time.sleep(20)"]
        with self.assertRaisesRegex(ValueError, "count exceeds"):
            read_archive(command, self.setup.parent,
                         lambda stream: files_equal(stamp(b"abc"), stream), timeout=5)

    def test_listing_read_has_a_hard_upper_bound(self):
        with patch("check_guarded_setup_payload.LISTING_LIMIT", 4):
            self.assertEqual(read_listing(io.BytesIO(b"a\r\nb")), "a\nb")
            with self.assertRaisesRegex(ValueError, "listing exceeds"):
                read_listing(io.BytesIO(b"abcde"))

    def test_stream_aborts_on_extra_bytes_without_hashing_an_unbounded_member(self):
        with self.assertRaisesRegex(ValueError, "count exceeds"):
            files_equal(stamp(b"abc"), io.BytesIO(b"abcd"))
        self.assertFalse(files_equal(stamp(b"abcd"), io.BytesIO(b"abc")))


if __name__ == "__main__":
    unittest.main()
