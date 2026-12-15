import copy
import unittest
from unittest.mock import patch
from scripts.audit_beta5_review import EXACT, PINS, PRODUCT, validate_pins, verify_parent
from scripts.audit_guarded_offline_review import decode

class Beta5AuditTests(unittest.TestCase):
    def test_exact_ledger(self):
        self.assertEqual(validate_pins(decode(PINS.read_bytes())), EXACT)

    def test_every_pin_mutation_and_unknown_field_rejected(self):
        for key, value in EXACT.items():
            with self.subTest(key=key):
                bad = dict(EXACT)
                bad[key] = value + 1 if isinstance(value, int) else value + "x"
                with self.assertRaises(Exception):
                    validate_pins(bad)
                bad = dict(EXACT)
                del bad[key]
                with self.assertRaises(Exception):
                    validate_pins(bad)
        with self.assertRaises(Exception):
            validate_pins({**EXACT, "publication_approved": True})

    def test_checkout_parents_tree(self):
        exact = {"sha": EXACT["checkout"], "commit": {"tree": {"sha": EXACT["tree"]}},
                 "parents": [{"sha": PRODUCT}, {"sha": EXACT["head"]}]}
        with patch("scripts.audit_beta5_review.api", return_value=exact):
            verify_parent(EXACT)
        for key in ("sha", "commit", "parents"):
            mutated = copy.deepcopy(exact)
            if key == "parents":
                mutated[key].reverse()
            elif key == "commit":
                mutated[key]["tree"]["sha"] = "0"*40
            else:
                mutated[key] = "0"*40
            with patch("scripts.audit_beta5_review.api", return_value=mutated):
                with self.assertRaises(Exception):
                    verify_parent(EXACT)

if __name__ == "__main__":
    unittest.main()
