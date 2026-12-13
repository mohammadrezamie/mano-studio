"""Offline contract tests for current release automation and retired Python lanes.

Original draft promotion tests are preserved on archive/gen1-python-qt.
Do not contact GitHub or recreate the obsolete release workflows.
"""
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]


class CurrentReleaseTests(unittest.TestCase):
    def test_retired_workflows_cannot_reappear_on_main(self):
        for name in (
            "attach-release-evidence", "promote-approved-release", "refresh-release-drafts",
            "stage-current-review", "stage-final-native-tls-stable", "stage-release-drafts",
            "attest-reviewed-assets", "qt-windows-release-watch",
            "retire-legacy-release-drafts",
        ):
            with self.subTest(workflow=name):
                self.assertFalse((ROOT / ".github/workflows" / (name + ".yml")).exists())

    def test_retirement_record_preserves_exact_public_release_identity(self):
        record = json.loads((ROOT / "docs/archive/legacy-release-retirement.json").read_text())
        drafts = record["retire"]
        self.assertEqual({x["id"] for x in drafts}, {460598745, 460607136})
        self.assertEqual(len(drafts), 2)
        self.assertEqual(sum(len(x["assets"]) for x in drafts), 146)
        for draft in drafts:
            self.assertIs(draft["draft"], True)
            self.assertIsNone(draft["published_at"])
            self.assertTrue(draft["tag_name"].startswith("untagged-"))
        stable = record["preserve"]
        self.assertEqual(stable["id"], 470656723)
        self.assertEqual(stable["tag_name"], "v1.0.0")
        self.assertIs(stable["draft"], False)
        self.assertIs(stable["prerelease"], False)
        approved = json.loads((ROOT / "release-approvals/gen2-v1.json").read_text())
        self.assertEqual({x["name"]: x["digest"] for x in stable["assets"]},
                         {k: "sha256:" + v for k, v in approved["assets"].items()})
        self.assertIs(approved["automatic_install_approved"], False)

    def test_retired_runtime_required_workflow_has_no_publication_path(self):
        workflow = (ROOT / ".github/workflows/publish-gen2-beta2-runtime.yml").read_text(encoding="utf-8")
        for forbidden in ("contents: write", "  push:", "  publish:", "--publish"):
            self.assertNotIn(forbidden, workflow)
        result = subprocess.run([sys.executable, str(ROOT / "scripts/publish_gen2_beta2_runtime.py"), "--publish"], cwd=ROOT, capture_output=True, text=True, timeout=30)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("publication retired by owner", result.stderr)

    def test_current_stable_publisher_self_test(self):
        subprocess.run([sys.executable, str(ROOT / "scripts/publish_gen2_v1.py"), "--self-test"],
                       cwd=ROOT, check=True, timeout=30)


if __name__ == "__main__":
    unittest.main(verbosity=2)
