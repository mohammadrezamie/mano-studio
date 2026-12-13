"""Synthetic mutation tests: no executable, network or installer invocation."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from scripts.audit_guarded_offline_review import DECISIONS
from scripts.audit_retained_offline_candidate import OFFLINE, PAYLOAD, NOTICE, setup_name, verify_zip


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fixture():
    setup = b"synthetic Setup bytes only"
    pin = {"channel": "stable", "version": "1.0.1", "identifier": "io.manostudio.gen2",
           "product_name": "Mano Studio Gen2", "checkout": "1"*40, "tree": "2"*40,
           "setup_bytes": len(setup), "setup_sha256": sha(setup), "runtime_bytes": 100,
           "runtime_sha256": "3"*64, "exe_bytes": 20, "exe_sha256": "4"*64,
           "agreement_sha256": "5"*64, "mpl_sha256": "6"*64}
    shared = {k: pin[k] for k in ("channel", "setup_sha256", "setup_bytes", "runtime_sha256", "runtime_bytes")}
    payload = {**shared, "schema": 1, "version": pin["version"], "identifier": pin["identifier"],
               "product_name": pin["product_name"], "source_checkout": pin["checkout"], "source_tree": pin["tree"],
               "file_version": pin["version"], "product_version": pin["version"],
               "agreement_notice_sha256": pin["agreement_sha256"], "mpl_corresponding_source_sha256": pin["mpl_sha256"],
               "setup_signature_status": "NotSigned", "exe_signature_status": "NotSigned", "completed": True,
               "actual_application_executed": False, "actual_terms_accepted": False,
               "publication_approved": False, "automatic_install_approved": False,
               "application": {"exe_bytes": pin["exe_bytes"], "exe_sha256": pin["exe_sha256"]}}
    offline = {**shared, "schema": 1, "completed": True, "actual_runtime_member_verified": True,
               "actual_missing_runtime_install_verified": False, "actual_skip_verified": False,
               "publication_approved": False, "runtime_thumbprint": "7"*40, "runtime_signer": "CN=Microsoft, O=Microsoft Corporation, C=US",
               "synthetic_cases": [{"machine": m, "user": u, "expected": c, "actual": c} for m,u,c in DECISIONS]}
    name = setup_name(pin)
    return pin, {name: setup, name + ".sha256": (pin["setup_sha256"]+"  "+name+"\r\n").encode("ascii"),
                 PAYLOAD: json.dumps(payload).encode(), OFFLINE: json.dumps(offline).encode(),
                 NOTICE: b"REVIEW CANDIDATE ONLY. Not a public release. Unsigned. Do not install on an ordinary workstation."}


class RetainedAuditTests(unittest.TestCase):
    def run_archive(self, pin, members, *, bad_outer=False):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            archive = work / "candidate.zip"
            with zipfile.ZipFile(archive, "w") as z:
                for name, contents in members.items():
                    z.writestr(name, contents)
            pin = {**pin, "archive_bytes": archive.stat().st_size,
                   "archive_sha256": "0"*64 if bad_outer else sha(archive.read_bytes())}
            return verify_zip(archive, pin, work).read_bytes()

    def test_exact_payload(self):
        pin, members = fixture()
        self.assertEqual(self.run_archive(pin, members), members[setup_name(pin)])

    def test_outer_digest_and_actual_exe(self):
        pin, members = fixture()
        with self.assertRaises(ValueError):
            self.run_archive(pin, members, bad_outer=True)
        members[setup_name(pin)] = b"x"*pin["setup_bytes"]
        with self.assertRaises(ValueError):
            self.run_archive(pin, members)

    def test_inventory_and_checksum(self):
        pin, members = fixture()
        for changed in ({**members, "../extra": b"x"}, {**members, setup_name(pin)+".sha256": b"wrong"},
                        {**members, NOTICE: b"public release"}):
            with self.subTest(changed=list(changed)):
                with self.assertRaises(ValueError):
                    self.run_archive(pin, changed)

    def test_pinned_payload_and_no_unearned_approvals(self):
        for key, value in (("source_tree", "9"*40), ("source_checkout", "9"*40),
                           ("publication_approved", True), ("actual_terms_accepted", True),
                           ("actual_application_executed", True), ("automatic_install_approved", True),
                           ("agreement_notice_sha256", "9"*64), ("schema", True)):
            pin, members = fixture()
            obj = json.loads(members[PAYLOAD]); obj[key] = value
            members[PAYLOAD] = json.dumps(obj).encode()
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    self.run_archive(pin, members)

    def test_offline_decisions_and_vendor(self):
        for key, value in (("actual_skip_verified", True), ("actual_missing_runtime_install_verified", True),
                           ("runtime_signer", "O=Other Company"), ("synthetic_cases", [])):
            pin, members = fixture()
            obj = json.loads(members[OFFLINE]); obj[key] = value
            members[OFFLINE] = json.dumps(obj).encode()
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    self.run_archive(pin, members)

    def test_duplicate_json_field_rejected(self):
        pin, members = fixture()
        members[PAYLOAD] = members[PAYLOAD][:-1] + b', "schema": 1}'
        with self.assertRaises(ValueError):
            self.run_archive(pin, members)


if __name__ == "__main__":
    unittest.main()
