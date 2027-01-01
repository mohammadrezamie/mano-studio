"""Verify the documented Tauri NSIS marker is the only application byte delta.

Source: Tauri CLI v2.12.6, crates/tauri-bundler/src/bundle.rs.
Do not rewrite either input or use this comparison as signature verification.
"""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import unittest


UNKNOWN = b"__TAURI_BUNDLE_TYPE_VAR_UNK"
NSIS = b"__TAURI_BUNDLE_TYPE_VAR_NSS"


def compare_unmodified_to_nsis(portable, installed):
    if portable.count(UNKNOWN) != 1 or NSIS in portable:
        raise ValueError("Unmodified application did not contain exactly one unknown bundle marker")
    offset = portable.index(UNKNOWN)
    if installed != portable[:offset] + NSIS + portable[offset+len(UNKNOWN):]:
        raise ValueError("Setup application differs beyond the documented Tauri NSIS bundle marker")
    return {
        "portable_app_sha256": sha256(portable).hexdigest(),
        "setup_app_sha256": sha256(installed).hexdigest(),
        "marker_offset": offset,
        "only_difference": "Tauri bundle marker UNK to NSS",
    }


class MarkerComparison(unittest.TestCase):
    def test_exact_known_change(self):
        original = b"header" + UNKNOWN + b"payload"
        result = compare_unmodified_to_nsis(original, b"header" + NSIS + b"payload")
        self.assertEqual(result["marker_offset"], 6)
        self.assertNotEqual(result["portable_app_sha256"], result["setup_app_sha256"])

    def test_rejects_another_byte_change(self):
        with self.assertRaisesRegex(ValueError, "differs beyond"):
            compare_unmodified_to_nsis(b"a"+UNKNOWN+b"z", b"b"+NSIS+b"z")

    def test_rejects_ambiguous_marker(self):
        for original in (b"nothing", UNKNOWN+UNKNOWN, UNKNOWN+NSIS):
            with self.subTest(original=original), self.assertRaisesRegex(ValueError, "exactly one unknown"):
                compare_unmodified_to_nsis(original, original)

    def test_refuses_to_swap_package_identity(self):
        with self.assertRaisesRegex(ValueError, "exactly one unknown"):
            compare_unmodified_to_nsis(NSIS+b"app", UNKNOWN+b"app")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--unmodified", type=Path)
    parser.add_argument("--nsis-app", type=Path)
    args = parser.parse_args()
    if args.self_test:
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(MarkerComparison)
        parser.exit(0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1)
    if not args.unmodified or not args.nsis_app:
        parser.error("Both application paths are required")
    try:
        evidence = compare_unmodified_to_nsis(args.unmodified.read_bytes(), args.nsis_app.read_bytes())
    except (OSError, ValueError) as error:
        parser.exit(1, f"Application pair proof failed: {error}\n")
    print(json.dumps(evidence))


if __name__ == "__main__":
    main()

