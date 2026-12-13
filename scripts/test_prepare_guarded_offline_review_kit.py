"""Offline staging and mutation checks using inert byte fixtures."""
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

from scripts.audit_retained_offline_candidate import setup_name
from scripts.test_audit_retained_offline_candidate import fixture
from scripts.prepare_guarded_offline_review_kit import (
    check_fixtures, draft_manifest, encoded, sha, stage, FIXTURES
)
from scripts.verify_guarded_offline_guest_pair import verify_manifest


class StageTests(unittest.TestCase):
    def inputs(self, root):
        pin, members = fixture()
        pin.update(head="8"*40,artifact=123)
        candidate=root/"candidate.zip"
        with zipfile.ZipFile(candidate,"w") as z:
            for name,data in members.items():z.writestr(name,data)
        pin.update(archive_bytes=candidate.stat().st_size,archive_sha256=sha(candidate.read_bytes()))
        report={**pin,"schema":1,"archive_and_setup_bytes_verified":True,"source_tree_verified":True,
            "embedded_member_hashes_verified":True,"fresh_authenticode_verification":False,
            "actual_application_executed":False,"actual_terms_accepted":False,"manual_guest_test_authorized":False,
            "offline_gate_approved":False,"publication_approved":False,"automatic_install_approved":False}
        audit=root/"audit.zip"
        with zipfile.ZipFile(audit,"w") as z:z.writestr("retained-stable-audit.json",encoded(report))
        record={"artifact_id":456,"archive_bytes":audit.stat().st_size,"archive_sha256":sha(audit.read_bytes()),"report":report}
        previous=root/"prior.exe";previous.write_bytes(b"synthetic prior")
        prior={"version":"1.0.0","setup_sha256":sha(previous.read_bytes()),"exe_sha256":"9"*64,"requires_runtime_present":False}
        return candidate,audit,previous,pin,record,prior

    def test_exact_staging_and_draft_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);c,a,p,pin,record,prior=self.inputs(root);out=root/"out"
            q=stage(c,a,p,out,pin,record,prior)
            self.assertTrue(q["staging_complete"])
            for k in ("manual_guest_test_authorized","actual_install_verified","upgrade_verified","publication_approved","automatic_install_approved"):
                self.assertIs(q[k],False)
            self.assertFalse((out/"INCOMPLETE.txt").exists())
            self.assertEqual(sha((out/setup_name(pin)).read_bytes()),pin["setup_sha256"])
            self.assertEqual(sha((out/q["prior_setup"]).read_bytes()),prior["setup_sha256"])
            self.assertEqual(check_fixtures(out/"fixtures"),q["fixtures"])
            self.assertEqual((out/"fixtures"/"تمرین.rtl").read_bytes(),FIXTURES["تمرین.rtl"].encode("utf-8"))
            with self.assertRaises(ValueError):verify_manifest((out/"manifest-DRAFT-DO-NOT-RUN.json").read_bytes())
            with self.assertRaises(ValueError):stage(c,a,p,out,pin,record,prior)

    def test_prior_and_audit_wrong_bytes_fail_before_output(self):
        for kind in ("audit","prior"):
            with self.subTest(kind=kind),tempfile.TemporaryDirectory() as d:
                root=Path(d);c,a,p,pin,record,prior=self.inputs(root);out=root/"out"
                (a if kind=="audit" else p).write_bytes(b"changed")
                with self.assertRaises(ValueError):stage(c,a,p,out,pin,record,prior)
                self.assertFalse(out.exists())

    def test_audit_semantics_and_candidate_corruption(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);c,a,p,pin,record,prior=self.inputs(root);out=root/"out"
            record["report"]["publication_approved"]=True
            with self.assertRaises(ValueError):stage(c,a,p,out,pin,record,prior)
            self.assertFalse(out.exists())
            record["report"]["publication_approved"]=False;c.write_bytes(b"changed")
            with self.assertRaises(ValueError):stage(c,a,p,out,pin,record,prior)
            self.assertTrue((out/"INCOMPLETE.txt").exists())
            self.assertFalse((out/"staging-record.json").exists())

    def test_fixture_mutations(self):
        for kind in ("bytes","missing","extra"):
            with self.subTest(kind=kind),tempfile.TemporaryDirectory() as d:
                root=Path(d);c,a,p,pin,record,prior=self.inputs(root);out=root/"out"
                stage(c,a,p,out,pin,record,prior);f=out/"fixtures"
                if kind=="bytes":(f/"تمرین.rtl").write_bytes(b"changed")
                elif kind=="missing":(f/"exercise.asm").unlink()
                else:(f/"extra").write_bytes(b"extra")
                with self.assertRaises(ValueError):check_fixtures(f)


if __name__=="__main__":unittest.main()
