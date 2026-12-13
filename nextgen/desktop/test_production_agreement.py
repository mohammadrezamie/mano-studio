"""Verify the exact prior terms and owner decision; no actual user assent."""
import hashlib
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[2]
EVIDENCE=ROOT/"docs/release-evidence"
TEXT=ROOT/"nextgen/workbench/src/evergreen-review.txt"
MARKER="MICROSOFT SOFTWARE LICENSE TERMS\n"
class ProductionAgreementTests(unittest.TestCase):
    def test_exact_terms_and_separate_licenses(self):
        old=(EVIDENCE/"evergreen-installation-agreement-DRAFT-20261213.txt").read_text(encoding="utf-8")
        new=TEXT.read_text(encoding="utf-8")
        self.assertEqual(old.count(MARKER),1)
        self.assertEqual(new.count(MARKER),1)
        self.assertEqual(old.split(MARKER)[1],new.split(MARKER)[1])
        self.assertTrue(new.startswith("MANO STUDIO — INSTALLATION AGREEMENT\n"))
        self.assertNotIn("DRAFT ONLY",new)
        self.assertIn("external end users must affirmatively",new)
        self.assertIn("Microsoft Defender\nSmartScreen",new)
        self.assertIn("separate MIT license",new)
        record=json.loads((EVIDENCE/"evergreen-publisher-decision-20261214.json").read_text(encoding="utf-8"))
        self.assertTrue(record["owner_publisher_assent_recorded"])
        for flag in ("independent_legal_opinion","end_user_assent","clean_offline_install_verified","publication_approved","automatic_install_approved"):
            self.assertIs(record[flag],False)
        hashes={hashlib.sha256(s.encode("utf-8")).hexdigest() for s in (old,old.replace("\n","\r\n"))}
        self.assertIn(record["review_draft_sha256"],hashes)
        config=json.loads((ROOT/"nextgen/desktop/src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
        self.assertEqual(config["bundle"]["windows"]["webviewInstallMode"]["type"],"offlineInstaller")
        self.assertEqual(config["bundle"]["licenseFile"],"../../workbench/src/evergreen-review.txt")
if __name__=="__main__":unittest.main()
