"""Synthetic contract tests only; no candidate is executed or downloaded."""
import copy
import unittest
from unittest.mock import patch

from scripts.audit_beta4_refresh_review import FIXED, PRODUCT, validate_pins, verify_product_parent


def fixture():
    return {**FIXED, "tree": "a"*40, "artifact": 11, "archive_bytes": 306000000,
            "archive_sha256": "1"*64, "evidence_artifact": 12, "evidence_bytes": 10000,
            "evidence_sha256": "2"*64, "setup_bytes": 305000000, "setup_sha256": "3"*64,
            "exe_bytes": 18000000, "exe_sha256": "4"*64}


class RefreshedAuditTests(unittest.TestCase):
    def test_exact_pin_contract(self):
        pin = fixture()
        self.assertEqual(validate_pins(pin), pin)

    def test_mutated_fixed_fields(self):
        for key in FIXED:
            pin = fixture()
            pin[key] = False if type(pin[key]) is int else "wrong"
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_pins(pin)

    def test_reject_incomplete_or_unearned_pins(self):
        for key in fixture():
            pin = fixture()
            del pin[key]
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_pins(pin)
        for key, value in (("archive_sha256", "0"*64), ("setup_bytes", 100),
                           ("evidence_bytes", 3*1024*1024), ("artifact", True),
                           ("evidence_artifact", 11), ("publication_approved", True)):
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_pins({**fixture(), key: value})

    def test_exact_ordered_product_parents(self):
        pin = fixture()
        row = {"sha": pin["checkout"], "commit": {"tree": {"sha": pin["tree"]}},
               "parents": [{"sha": PRODUCT}, {"sha": pin["head"]}]}
        with patch("scripts.audit_beta4_refresh_review.api", return_value=row):
            verify_product_parent(pin)
        for key in ("parents", "tree", "sha"):
            wrong = copy.deepcopy(row)
            if key == "parents":
                wrong["parents"].reverse()
            elif key == "tree":
                wrong["commit"]["tree"]["sha"] = "b"*40
            else:
                wrong["sha"] = "b"*40
            with self.subTest(key=key), patch("scripts.audit_beta4_refresh_review.api", return_value=wrong), self.assertRaises(ValueError):
                verify_product_parent(pin)


if __name__ == "__main__":
    unittest.main()
