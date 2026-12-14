"""Synthetic mutation contracts for the Beta 4 review, without running any Setup."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

from scripts.audit_beta4_review import (
    AGREEMENT, PREFLIGHT, EVIDENCE_NAMES, SHARED,
    verify_candidate, verify_evidence, verify_preflight,
)
from scripts.audit_guarded_offline_review import MODES, CANCEL
from scripts.audit_retained_offline_candidate import NOTICE, OFFLINE, PAYLOAD, setup_name
from scripts.test_audit_retained_offline_candidate import fixture


def encoded(value):
    return json.dumps(value).encode("utf-8")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def beta_fixture():
    pin, old = fixture()
    original_name = setup_name(pin)
    pin.update(channel="beta", version="1.1.0-beta.4", identifier="io.manostudio.gen2.beta",
               product_name="Mano Studio Gen2 Beta", prior="8"*40)
    setup = old.pop(original_name)
    old.pop(original_name + ".sha256")
    name = setup_name(pin)
    old[name] = setup
    old[name + ".sha256"] = (pin["setup_sha256"] + "  " + name).encode("ascii")
    payload = json.loads(old[PAYLOAD])
    payload.update(channel=pin["channel"], version=pin["version"], identifier=pin["identifier"],
                   product_name=pin["product_name"], file_version=pin["version"], product_version=pin["version"])
    old[PAYLOAD] = encoded(payload)
    offline = json.loads(old[OFFLINE])
    offline["channel"] = pin["channel"]
    old[OFFLINE] = encoded(offline)
    hashes = {"template_blob": "a"*64, "agreement_blob": "b"*64}
    old[PREFLIGHT] = encoded({
        "schema": 1, "checkout": pin["checkout"], "tree": pin["tree"], "channel": "beta",
        "version": pin["version"], "identifier": pin["identifier"],
        "template_source_sha256": hashes["template_blob"],
        "agreement_source_sha256": hashes["agreement_blob"],
        "source_preflight_passed": True, "publication_approved": False,
        "built_payload_verified": False, "publisher_assent_verified": False,
        "clean_offline_windows_acceptance_verified": False, "automatic_install_approved": False,
    })
    old[AGREEMENT] = encoded({"channel": "beta", "prior_agreement_source": pin["prior"],
        "agreement_sha256": pin["agreement_sha256"], "actual_end_user_assent": False,
        "rendered_guard": True, "publisher_assent": False, "publication_approved": False})
    old[NOTICE] += b" Prior assent is not carried forward."
    return pin, old, hashes


def evidence_fixture():
    pin, candidate, hashes = beta_fixture()
    pin.update(runtime_bytes=295406344, setup_bytes=305193774)
    evidence = {k: candidate[k] for k in SHARED}
    for key in (PAYLOAD, OFFLINE):
        obj = json.loads(evidence[key])
        obj.update(runtime_bytes=pin["runtime_bytes"], setup_bytes=pin["setup_bytes"])
        evidence[key] = encoded(obj)
    common = {"setup_sha256": pin["setup_sha256"], "completed": True,
              "publisher_assent": False, "publication_approved": False}
    evidence["setup-sha256.json"] = encoded({"Hash": pin["setup_sha256"].upper(), "Algorithm": "SHA256"})
    evidence["evergreen-setup-refusal.json"] = encoded({**common, "schema": 1, "channel": "beta",
        "interactive_acceptance_verified": False, "missing_runtime_bootstrap_verified": False,
        "cases": [{"mode": mode, "exit_code": 2, "target_absent": True,
                   "sampled_registry_unchanged": True, "synthetic_document_unchanged": True} for mode in MODES]})
    evidence["evergreen-interactive-cancel.json"] = encoded({**common, "schema": 2, "mode": "actual-cancel",
        "stage": "complete", "failure": None,
        "cases": [{"case": case, "unchecked_initially": True, "forward_disabled": True,
                   "sampled_registry_unchanged": True, "document_unchanged": True,
                   "target_created": False, "actual_terms_accepted": False} for case in CANCEL]})
    evidence["offline-nsis-listing.txt"] = b"Path = $PLUGINSDIR/MicrosoftEdgeWebView2RuntimeInstaller.exe\n"
    return pin, evidence, hashes


def write_archive(work, members, pin, prefix):
    path = work / "test.zip"
    with zipfile.ZipFile(path, "w") as z:
        for name, value in members.items():
            z.writestr(name, value)
    return path, {**pin, prefix+"_bytes": path.stat().st_size, prefix+"_sha256": sha(path.read_bytes())}


class Beta4AuditTests(unittest.TestCase):
    def candidate(self, pin, files, evidence):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            archive, pins = write_archive(work, files, pin, "archive")
            return verify_candidate(archive, pins, work, evidence).read_bytes()

    def evidence(self, pin, files, hashes):
        with tempfile.TemporaryDirectory() as tmp:
            archive, pins = write_archive(Path(tmp), files, pin, "evidence")
            return verify_evidence(archive, pins, hashes)

    def test_exact_candidate_and_evidence(self):
        pin, files, hashes = beta_fixture()
        self.assertEqual(self.candidate(pin, files, files), files[setup_name(pin)])
        pin, files, hashes = evidence_fixture()
        self.assertEqual(set(files), EVIDENCE_NAMES)
        returned, summary = self.evidence(pin, files, hashes)
        self.assertEqual(returned, files)
        self.assertEqual(summary["actual_refusals"], 6)
        self.assertEqual(summary["actual_cancellations"], 2)

    def test_candidate_rejects_relabelled_reports_or_bytes(self):
        pin, files, _ = beta_fixture()
        name = setup_name(pin)
        for key, value in ((PREFLIGHT, b"wrong"), (PAYLOAD, b"wrong"),
                           (AGREEMENT, b"wrong"), (OFFLINE, b"wrong"),
                           (name, b"x"*pin["setup_bytes"]), (name+".sha256", b"wrong"),
                           (NOTICE, b"REVIEW CANDIDATE ONLY. Not a public release. Unsigned. Do not install on an ordinary workstation.")):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.candidate(pin, {**files, key: value}, files)
        with self.assertRaises(ValueError):
            self.candidate(pin, {**files, "../extra": b"x"}, files)

    def test_preflight_rejects_claims_and_changed_source(self):
        pin, files, hashes = beta_fixture()
        for key, value in (("checkout", "0"*40), ("tree", "0"*40), ("version", "1.1.0-beta.3"),
                           ("template_source_sha256", "f"*64), ("agreement_source_sha256", "f"*64),
                           ("publisher_assent_verified", True), ("publication_approved", True),
                           ("built_payload_verified", True), ("schema", True)):
            row = json.loads(files[PREFLIGHT]); row[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                verify_preflight(encoded(row), pin, hashes)

    def test_evidence_rejects_unearned_assent_and_refusals(self):
        pin, files, hashes = evidence_fixture()
        for filename, key, value in (
            (AGREEMENT, "publisher_assent", True), (AGREEMENT, "actual_end_user_assent", True),
            (AGREEMENT, "prior_agreement_source", "0"*40),
            (PAYLOAD, "actual_terms_accepted", True), (OFFLINE, "actual_skip_verified", True),
            ("evergreen-setup-refusal.json", "cases", []),
            ("evergreen-interactive-cancel.json", "cases", []),
        ):
            row = json.loads(files[filename]); row[key] = value
            with self.subTest(filename=filename,key=key), self.assertRaises(ValueError):
                self.evidence(pin, {**files, filename: encoded(row)}, hashes)


if __name__ == "__main__":
    unittest.main()
