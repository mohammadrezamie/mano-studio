"""Offline contract tests of local review staging, never real installation."""
import copy
import unittest

from scripts.audit_beta4_refresh_review import PRODUCT
from scripts.stage_beta4_refresh_payload import SOURCE_HASHES, UNVERIFIED, validate_report
from scripts.test_audit_beta4_refresh_review import fixture
from scripts.audit_retained_offline_candidate import APP, VENDOR, TERMS, MPL


def sample():
    pin = fixture()
    report = {**pin, "schema": 1, "scope": "exact-refreshed-beta4-review-byte-audit-only",
              "product_source": PRODUCT, "source_hashes": dict(SOURCE_HASHES),
              **dict.fromkeys(("archive_and_setup_bytes_verified", "source_tree_verified",
              "cross_artifact_reports_verified", "embedded_member_hashes_verified",
              "fresh_embedded_microsoft_signature_verified"), True),
              **dict.fromkeys(UNVERIFIED, False),
              "verified_members": {
                  APP: {"bytes": pin["exe_bytes"], "sha256": pin["exe_sha256"]},
                  VENDOR: {"bytes": pin["runtime_bytes"], "sha256": pin["runtime_sha256"]},
                  TERMS: {"bytes": 19475, "sha256": pin["agreement_sha256"]},
                  MPL: {"bytes": 7345, "sha256": pin["mpl_sha256"]}},
              "actual_pe_observations": {
                  "setup": {"bytes": pin["setup_bytes"], "sha256": pin["setup_sha256"],
                            "authenticode_status": "NotSigned", "product_version": pin["version"]},
                  "application": {"bytes": pin["exe_bytes"], "sha256": pin["exe_sha256"],
                                  "authenticode_status": "NotSigned", "product_version": pin["version"], "machine": "x64"},
                  "runtime": {"bytes": pin["runtime_bytes"], "sha256": pin["runtime_sha256"],
                              "authenticode_status": "Valid", "signer_subject": "O=Microsoft Corporation"}}}
    return report, pin


class StageContracts(unittest.TestCase):
    def test_exact_review_report(self):
        report, pin = sample()
        self.assertIs(validate_report(report, pin), report)

    def test_no_inferred_acceptance(self):
        report, pin = sample()
        for key in UNVERIFIED:
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_report({**report, key: True}, pin)

    def test_no_drift_in_bytes_source_or_signature(self):
        report, pin = sample()
        for key in ("setup_sha256", "exe_sha256", "runtime_sha256", "head", "tree", "product_source"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate_report({**report, key: "wrong"}, pin)
        for role, key, value in (("runtime","authenticode_status","NotSigned"),
                                 ("runtime","signer_subject","Other"),
                                 ("setup","product_version","1.1.0-beta.3"),
                                 ("application","machine","x86")):
            altered = copy.deepcopy(report)
            altered["actual_pe_observations"][role][key] = value
            with self.subTest(role=role,key=key), self.assertRaises(ValueError):
                validate_report(altered, pin)
        for member in (APP,VENDOR,TERMS,MPL):
            altered = copy.deepcopy(report)
            altered["verified_members"][member]["sha256"] = "0"*64
            with self.subTest(member=member), self.assertRaises(ValueError):
                validate_report(altered, pin)
        altered = copy.deepcopy(report)
        altered["verified_members"]["unexpected.exe"] = {"bytes": 1, "sha256": "0"*64}
        with self.assertRaises(ValueError):
            validate_report(altered, pin)


if __name__ == "__main__":
    unittest.main()
