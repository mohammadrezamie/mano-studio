"""Regression coverage for the desktop preview retention boundary."""

from pathlib import Path
import unittest

from scripts.desktop_preview_retention import preview_retention_days


REPO = "mohammadrezamie/mano-studio"
ROOT = Path(__file__).resolve().parents[1]


def event(head="fix/editor-focus", base="main", title="Improve editor focus"):
    return {"pull_request": {
        "draft": False,
        "head": {"ref": head, "repo": {"full_name": REPO}},
        "base": {"ref": base, "repo": {"full_name": REPO}},
        "title": title,
        "labels": [],
    }}


class DesktopPreviewRetentionTests(unittest.TestCase):
    def test_routine_pull_request(self):
        for head in ("fix/editor-focus", "feat/keyboard", "feature/editor",
                     "ci/python-matrix", "test/logic"):
            with self.subTest(head=head):
                self.assertEqual(preview_retention_days("pull_request", event(head)), 30)

    def test_main_and_other_events_keep_baselines(self):
        for name in ("push", "workflow_dispatch", "pull_request_target", "", "schedule"):
            with self.subTest(name=name):
                self.assertEqual(preview_retention_days(name, event()), 90)

    def test_review_and_designated_branch_routes(self):
        for head in ("release/stable-final", "review/gallery-input",
                     "audit/visuals", "gallery/next-readme", "qa/visuals",
                     "maintenance/editor", "feature/native-save",
                     "fix/beta4-install", "test/security-update",
                     "feat/exact-evidence", "fix/release-notes",
                     "test/upgrade", "fix/offline", "feat/rollback",
                     "feature/", "unknown"):
            with self.subTest(head=head):
                self.assertEqual(preview_retention_days("pull_request", event(head)), 90)

    def test_review_titles_protect_generic_branches(self):
        for title in ("Stable acceptance", "Beta review", "Gallery import selection",
                      "Native proof", "Evidence handoff", "SECURITY remediation"):
            with self.subTest(title=title):
                self.assertEqual(preview_retention_days("pull_request", event(title=title)), 90)

    def test_all_labels_protect_including_owner_designation(self):
        for label in ("retain-exact-evidence", "track: stable", "track: beta", "other"):
            with self.subTest(label=label):
                payload = event()
                payload["pull_request"]["labels"] = [{"name": label}]
                self.assertEqual(preview_retention_days("pull_request", payload), 90)

    def test_non_main_draft_and_fork_routes(self):
        payloads = [event(base="develop/nextgen-v2")]
        fork = event()
        fork["pull_request"]["head"]["repo"]["full_name"] = "elsewhere/mano-studio"
        payloads.append(fork)
        draft = event()
        draft["pull_request"]["draft"] = True
        payloads.append(draft)
        for payload in payloads:
            self.assertEqual(preview_retention_days("pull_request", payload), 90)

    def test_unknown_or_missing_event_metadata_protects(self):
        for payload in (None, {}, [], {"pull_request": None}):
            self.assertEqual(preview_retention_days("pull_request", payload), 90)
        for key in ("draft", "labels", "head", "base", "title"):
            payload = event()
            del payload["pull_request"][key]
            self.assertEqual(preview_retention_days("pull_request", payload), 90)
        for value in (None, {}, "", "retain-exact-evidence"):
            payload = event()
            payload["pull_request"]["labels"] = value
            self.assertEqual(preview_retention_days("pull_request", payload), 90)
        payload = event()
        payload["pull_request"]["head"]["repo"] = None
        self.assertEqual(preview_retention_days("pull_request", payload), 90)

    def test_workflow_uses_selection_before_existing_capture(self):
        workflow = (ROOT / ".github/workflows/tests.yml").read_text(encoding="utf-8")
        selector = (
            "      - name: Select desktop preview retention\n"
            "        id: preview_retention\n"
            "        run: python -m scripts.desktop_preview_retention\n"
        )
        capture_upload = (
            "      - name: Capture actual desktop previews\n"
            "        run: python -m scripts.capture_workspace\n"
            "      - uses: actions/upload-artifact@v4\n"
            "        with:\n"
            "          name: desktop-previews-${{ matrix.os }}\n"
            "          path: screenshots/\n"
            "          if-no-files-found: error\n"
            "          retention-days: ${{ steps.preview_retention.outputs.days }}\n"
        )
        self.assertIn(selector + capture_upload, workflow)


if __name__ == "__main__":
    unittest.main()
