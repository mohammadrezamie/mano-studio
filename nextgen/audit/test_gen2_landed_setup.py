"""Regression tests for the push-only, offline Gen 2 Setup audit."""

from copy import deepcopy
import unittest

import gen2_landed_setup as landed
import test_gen2_candidate_pair as fixtures


class LandedSetupTests(unittest.TestCase):
    def setUp(self):
        fixture = fixtures.PreviewPairTests()
        self.addCleanup(fixture.doCleanups)
        fixture.setUp()
        fixture.evidence(installed=fixture.installed_record())
        self.fixture = fixture
        self.args = fixture.args
        self.meta = {
            "run": deepcopy(fixture.meta["setup_run"]),
            "setup": deepcopy(fixture.meta["setup"]),
            "evidence": deepcopy(fixture.meta["evidence"]),
        }
        run = self.meta["run"]
        run.update(event="push", head_sha=self.args.checkout, head_branch=landed.BRANCH, run_attempt=2)
        run["head_repository"]["full_name"] = landed.REPO
        self.meta["job"] = {
            "id": 517, "run_id": run["id"], "run_attempt": 2, "name": "package",
            "labels": ["windows-latest"], "head_branch": landed.BRANCH, "head_sha": run["head_sha"],
            "status": "completed", "conclusion": "success",
            "started_at": "2026-12-03T20:49:50Z", "completed_at": "2026-12-03T20:52:50Z",
            "steps": [{"name": landed.SMOKE_STEP, "status": "completed", "conclusion": "success",
                       "completed_at": "2026-12-03T20:51:50Z"}],
        }
        for kind in ("setup", "evidence"):
            self.bind_artifact(kind)

    def bind_artifact(self, key):
        a = deepcopy(self.fixture.meta[key])
        a["created_at"] = "2026-12-03T20:52:00Z"
        a["expires_at"] = "2026-12-05T20:52:00Z"
        a["workflow_run"].update(head_sha=self.args.checkout, head_branch=landed.BRANCH)
        self.meta[key] = a

    def test_exact_landed_check_does_not_make_release_claims(self):
        result = landed.verify(self.args, self.meta)
        self.assertEqual(result["source"]["checkout"], self.args.checkout)
        self.assertEqual(result["source"]["tree"], self.args.tree)
        self.assertEqual(result["source"]["branch"], landed.BRANCH)
        self.assertEqual(result["setup"]["sha256"], fixtures.sha(self.fixture.setup_exe))
        self.assertEqual(result["setup"]["installed_app"], self.fixture.installed_record())
        self.assertEqual(result["setup"]["run_attempt"], 2)
        self.assertTrue(result["setup"]["hosted_install_launch_uninstall_passed"])
        for flag in ("public_release_approved", "publisher_authenticity_verified",
                     "interactive_windows_acceptance_verified", "offline_install_or_rollback_verified",
                     "portable_partner_verified"):
            self.assertIs(result[flag], False)

    def test_pull_request_wrong_branch_or_different_commit_is_not_landed_evidence(self):
        for key, value in (("event", "pull_request"), ("head_branch", "main"), ("head_sha", self.args.head)):
            with self.subTest(key=key):
                meta = deepcopy(self.meta)
                meta["run"][key] = value
                with self.assertRaisesRegex(ValueError, "Wrong landed Beta"):
                    landed.verify(self.args, meta)

    def test_attempt_and_runner_are_bound_to_successful_package_job(self):
        for key, value in (("run_attempt", 1), ("run_id", 9), ("labels", ["ubuntu-latest"]),
                           ("head_sha", self.args.head), ("conclusion", "failure")):
            with self.subTest(key=key):
                meta = deepcopy(self.meta)
                meta["job"][key] = value
                with self.assertRaisesRegex(ValueError, "Wrong Windows packaging job"):
                    landed.verify(self.args, meta)

    def test_smoke_must_succeed_exactly_once(self):
        good = self.meta["job"]["steps"][0]
        for steps in ([], [good,good], [{**good, "conclusion": "skipped"}]):
            meta = deepcopy(self.meta)
            meta["job"]["steps"] = steps
            with self.assertRaisesRegex(ValueError, "step did not pass"):
                landed.verify(self.args, meta)

    def test_setup_and_evidence_must_be_uploaded_after_smoke_in_this_job(self):
        for key in ("setup", "evidence"):
            for created in ("2026-12-03T20:50:00Z", "2026-12-03T20:53:00Z"):
                with self.subTest(key=key, created=created):
                    meta = deepcopy(self.meta)
                    meta[key]["created_at"] = created
                    with self.assertRaisesRegex(ValueError, "outside the successful landed packaging job"):
                        landed.verify(self.args, meta)

    def test_job_log_must_show_landed_checkout(self):
        self.fixture.write_log(self.args.head, logs=(self.args.setup_log,))
        with self.assertRaisesRegex(ValueError, "Setup checkout"):
            landed.verify(self.args, self.meta)

    def test_missing_installed_record_is_no_longer_optional_in_landed_lane(self):
        self.fixture.evidence()
        self.bind_artifact("evidence")
        with self.assertRaisesRegex(ValueError, "missing installed application evidence"):
            landed.verify(self.args, self.meta)

    def test_bad_wrapper_digest_cannot_report_success(self):
        self.meta["setup"]["digest"] = "sha256:" + "0" * 64
        with self.assertRaisesRegex(ValueError, "Wrong wrapper digest"):
            landed.verify(self.args, self.meta)


if __name__ == "__main__":
    unittest.main()
