"""Regression coverage for the desktop preview retention boundary."""

from pathlib import Path
import re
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
        capture = (
            "      - name: Capture actual desktop previews\n"
            "        run: python -m scripts.capture_workspace\n"
        )
        upload_inputs = (
            "        with:\n"
            "          name: desktop-previews-${{ matrix.os }}\n"
            "          path: screenshots/\n"
            "          if-no-files-found: error\n"
            "          retention-days: ${{ steps.preview_retention.outputs.days }}\n"
        )
        # Version tags and immutable commit SHA pins have the same artifact
        # semantics. Permit a pin's optional version annotation.
        upload = r"      - uses: actions/upload-artifact@(?:[0-9a-fA-F]{40}|v[0-9][A-Za-z0-9._+-]*)(?:[ \t]+#[^\n]*)?\n"
        pattern = re.escape(selector + capture) + upload + re.escape(upload_inputs)
        self.assertRegex(workflow, pattern)
        for ref in ("v5", "v4.6.2", "a" * 40 + " # v4.6.2"):
            with self.subTest(ref=ref):
                pinned = re.sub(upload, f"      - uses: actions/upload-artifact@{ref}\\n", workflow)
                self.assertRegex(pinned, pattern)
        self.assertNotRegex(
            re.sub(upload, "      - uses: actions/upload-artifact@\\n", workflow), pattern
        )
        for old, new in (("if-no-files-found: error", "if-no-files-found: warn"),
                         ("path: screenshots/", "path: other/"),
                         ("retention-days:", "overwrite:"),
                         ("name: desktop-previews-", "name: different-"),
                         ("actions/upload-artifact@", "other/upload-artifact@")):
            with self.subTest(changed=old):
                self.assertNotRegex(workflow.replace(old, new), pattern)
        self.assertNotRegex(workflow.replace(selector + capture, capture + selector), pattern)

    def test_tests_workflow_external_actions_are_full_commit_pins(self):
        workflow = (ROOT / ".github/workflows/tests.yml").read_text(encoding="utf-8")
        expected = ("actions/checkout", "actions/setup-python", "actions/upload-artifact")
        use_line = r"^[ \t]*(?:-[ \t]+)?uses:[ \t]*(.*)$"
        # Full repository paths may include an action within a subdirectory.
        # Local or container actions are outside this workflow's current scope.
        pinned = re.compile(
            r"""(?P<quote>['"]?)(?P<action>[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+"""
            r"""(?:/[A-Za-z0-9_.-]+)*)@[0-9a-f]{40}(?P=quote)(?:[ \t]+#.*)?"""
        )

        def verify(text):
            actions = []
            for scalar in re.findall(use_line, text, re.MULTILINE):
                match = pinned.fullmatch(scalar.strip())
                self.assertIsNotNone(match, f"Expected a full external action commit pin: {scalar}")
                action = match.group("action")
                self.assertFalse(any(part in {".", ".."} for part in action.split("/")))
                actions.append(action)
            for action in expected:
                self.assertEqual(actions.count(action), 1, f"Expected one use of {action}")

        verify(workflow)
        # New, separately reviewed SHA-pinned actions must not force a change
        # to this invariant. These are synthetic format fixtures, not pin advice.
        verify(workflow + "      - uses: actions/cache@" + "a" * 40 + "\n")
        verify(workflow + "      - uses: 'owner/repo/subaction@" + "b" * 40 + "' # reviewed\n")
        for spec in ("actions/cache@v4", "actions/cache@main", "actions/cache",
                     "actions/cache@", "", "actions/cache@" + "a" * 39,
                     "./local@" + "a" * 40, "owner/repo/..@" + "a" * 40):
            with self.subTest(spec=spec):
                with self.assertRaises(AssertionError):
                    verify(workflow + f"      - uses: {spec}\n")
        with self.assertRaises(AssertionError):
            verify(workflow + "      - uses: actions/checkout@" + "c" * 40 + "\n")
        with self.assertRaises(AssertionError):
            verify(workflow.replace("uses: actions/checkout@", "uses: other/checkout@"))


if __name__ == "__main__":
    unittest.main()
