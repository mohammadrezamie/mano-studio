"""Offline fixtures for the OpenSSL watcher exact-source receipt contract."""

import copy
import hashlib
import io
import json
import subprocess
import unittest
import zipfile
from datetime import datetime, timedelta, timezone
from unittest.mock import mock_open, patch

from scripts import openssl_source_retention as retained


NOW = datetime(2026, 12, 26, tzinfo=timezone.utc)
HEAD = "a" * 40
SOURCE_SHA = "b" * 64
SOURCE_ZIP_DIGEST = "sha256:" + "c" * 64
REPOSITORY_ID = 1470075767
WORKFLOW_ID = 433958918


def json_bytes(value):
    return json.dumps(value).encode("utf-8")


def timestamp(delta=timedelta(days=60)):
    return (NOW + delta).isoformat().replace("+00:00", "Z")


def zip_payload(payload=None, *, name=retained.RECEIPT_FILE, raw=None, extra=False):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr(name, json_bytes(payload) if raw is None else raw)
        if extra:
            z.writestr("extra.txt", "unexpected")
    return buffer.getvalue()


class FakeGithub:
    def __init__(self):
        self.responses = {}
        self.calls = []

    def api(self, endpoint, *, paginate=False):
        self.calls.append((endpoint, paginate))
        if endpoint not in self.responses:
            raise retained.EvidenceError("Fixture has no such GitHub response")
        value = self.responses[endpoint]
        if isinstance(value, Exception):
            raise value
        return value

    def json(self, endpoint):
        return retained.decode_json(self.api(endpoint))


class RetentionTests(unittest.TestCase):
    def setUp(self):
        self.identity = retained.Identity(retained.REPO, REPOSITORY_ID, "3.5.10",
                                          SOURCE_SHA, retained.FINGERPRINT, 999)
        self.api = FakeGithub()
        self.workflow_endpoint = "actions/workflows/openssl-lts-watch.yml"
        self.api.responses[self.workflow_endpoint] = json_bytes({
            "id": WORKFLOW_ID, "path": retained.WORKFLOW_PATH,
        })
        self.list_endpoint = "actions/artifacts?per_page=100&name=" + self.identity.marker_name
        self.markers = []
        self.set_inventory()
        self.marker, self.run, self.source, self.payload = self.add_exact()

    def set_inventory(self, *, count=None, pages=None):
        rows = self.markers
        if pages is None:
            pages = [{"total_count": len(rows) if count is None else count, "artifacts": rows}]
        self.api.responses[self.list_endpoint] = b"\n".join(json_bytes(p) for p in pages)

    def set_document(self, endpoint, value):
        self.api.responses[endpoint] = json_bytes(value)

    def set_marker_zip(self, marker, payload=None, **options):
        raw = zip_payload(payload, **options)
        marker["size_in_bytes"] = len(raw)
        marker["digest"] = "sha256:" + hashlib.sha256(raw).hexdigest()
        self.api.responses[f"actions/artifacts/{marker['id']}/zip"] = raw
        self.set_inventory()

    def add_exact(self, run_id=100, marker_id=10, source_id=20):
        workflow_run = {
            "id": run_id, "repository_id": REPOSITORY_ID, "head_repository_id": REPOSITORY_ID,
            "head_branch": "main", "head_sha": HEAD,
        }
        marker = {
            "id": marker_id, "name": self.identity.marker_name, "expired": False,
            "expires_at": timestamp(), "workflow_run": copy.deepcopy(workflow_run),
        }
        self.markers.append(marker)
        run = {
            "id": run_id, "workflow_id": WORKFLOW_ID, "path": retained.WORKFLOW_PATH,
            "event": "schedule", "head_branch": "main", "head_sha": HEAD,
            "repository": {"id": REPOSITORY_ID, "full_name": retained.REPO},
            "head_repository": {"id": REPOSITORY_ID, "full_name": retained.REPO},
            "status": "completed", "conclusion": "success", "run_attempt": 2,
        }
        source = {
            "id": source_id, "name": self.identity.source_name, "expired": False,
            "expires_at": timestamp(), "digest": SOURCE_ZIP_DIGEST,
            "size_in_bytes": 53_352_796, "workflow_run": copy.deepcopy(workflow_run),
        }
        payload = self.identity.manifest(run_id=run_id, run_attempt=2, head_sha=HEAD,
                                         artifact_id=source_id, artifact_digest=SOURCE_ZIP_DIGEST)
        self.set_document(f"actions/runs/{run_id}", run)
        self.set_document(f"actions/artifacts/{source_id}", source)
        self.set_marker_zip(marker, payload)
        return marker, run, source, payload

    def decide(self):
        return retained.find_reusable(self.api, self.identity, NOW)

    def test_exact_matching_fresh_source_reuses_only_manifest_bound_archive(self):
        self.assertEqual(self.decide(), (20, 100))
        self.assertIn((self.list_endpoint, True), self.api.calls)
        self.assertIn(("actions/artifacts/10/zip", False), self.api.calls)
        self.assertIn(("actions/artifacts/20", False), self.api.calls)
        self.assertNotIn(("actions/artifacts/20/zip", False), self.api.calls)
        self.assertNotEqual(SOURCE_ZIP_DIGEST, "sha256:" + SOURCE_SHA)

    def test_no_identity_receipt_requires_fresh_upload(self):
        self.markers.clear()
        self.set_inventory()
        self.assertIsNone(self.decide())

    def test_different_source_sha_or_version_queries_a_distinct_identity(self):
        for version, sha in [("3.5.10", "d" * 64), ("3.5.11", SOURCE_SHA)]:
            with self.subTest(version=version, sha=sha):
                identity = retained.Identity(retained.REPO, REPOSITORY_ID, version,
                                             sha, retained.FINGERPRINT, 999)
                ep = "actions/artifacts?per_page=100&name=" + identity.marker_name
                self.set_document(ep, {"total_count": 0, "artifacts": []})
                self.assertIsNone(retained.find_reusable(self.api, identity, NOW))
                self.assertNotEqual(identity.marker_name, self.identity.marker_name)

    def test_fingerprint_must_be_the_freshly_verified_pinned_primary(self):
        with self.assertRaises(retained.EvidenceError):
            retained.Identity(retained.REPO, REPOSITORY_ID, "3.5.10",
                              SOURCE_SHA, "A" * 40, 999)

    def test_marker_at_expiry_buffer_or_expired_cannot_authorize_reuse(self):
        for expired, expires in [(True, timestamp()), (False, timestamp(timedelta(days=14)))]:
            with self.subTest(expired=expired, expires=expires):
                self.marker.update(expired=expired, expires_at=expires)
                self.set_inventory()
                self.assertIsNone(self.decide())
        self.assertNotIn(("actions/runs/100", False), self.api.calls)

    def test_full_archive_expiry_buffer_enforced_independently(self):
        self.source["expires_at"] = timestamp(timedelta(days=13))
        self.set_document("actions/artifacts/20", self.source)
        self.assertIsNone(self.decide())

    def test_failed_or_nonterminal_run_never_reused(self):
        for status, conclusion in [("completed", "failure"), ("in_progress", None),
                                   ("completed", "cancelled")]:
            with self.subTest(status=status, conclusion=conclusion):
                self.run.update(status=status, conclusion=conclusion)
                self.set_document("actions/runs/100", self.run)
                self.assertIsNone(self.decide())
        self.assertNotIn(("actions/artifacts/10/zip", False), self.api.calls)

    def test_other_workflow_branch_event_or_repository_never_reused(self):
        variants = [
            ("workflow_id", WORKFLOW_ID + 1), ("path", ".github/workflows/other.yml"),
            ("head_branch", "feature/test"), ("event", "pull_request"),
            ("repository", {"id": 1, "full_name": "other/repo"}),
            ("head_repository", {"id": 1, "full_name": "other/repo"}),
        ]
        for key, value in variants:
            with self.subTest(key=key):
                run = dict(self.run)
                run[key] = value
                self.set_document("actions/runs/100", run)
                self.assertIsNone(self.decide())
        self.assertNotIn(("actions/artifacts/10/zip", False), self.api.calls)

    def test_foreign_marker_and_current_run_are_ignored(self):
        for field, value in [("repository_id", 1), ("head_repository_id", 1),
                             ("head_branch", "other"), ("id", 999)]:
            with self.subTest(field=field):
                original = self.marker["workflow_run"]
                self.marker["workflow_run"] = dict(original, **{field: value})
                self.set_inventory()
                self.assertIsNone(self.decide())
                self.marker["workflow_run"] = original
        self.assertNotIn(("actions/runs/100", False), self.api.calls)

    def test_current_successful_rerun_cannot_use_older_attempt_receipt(self):
        self.run["run_attempt"] = 3
        self.set_document("actions/runs/100", self.run)
        with self.assertRaisesRegex(retained.EvidenceError, "attempt"):
            self.decide()

    def test_receipt_must_bind_exact_source_and_strict_schema(self):
        for key, value in [("source_sha256", "d" * 64), ("signing_fingerprint", "A" * 40),
                           ("version", "3.5.11"), ("schema", True), ("head_sha", "f" * 40),
                           ("repository_id", 1), ("run_id", 101)]:
            with self.subTest(key=key):
                payload = dict(self.payload, **{key: value})
                self.set_marker_zip(self.marker, payload)
                with self.assertRaises(retained.EvidenceError):
                    self.decide()

    def test_receipt_cannot_bind_itself_or_noncanonical_artifact_digest(self):
        for payload in [dict(self.payload, source_artifact_id=10),
                        dict(self.payload, source_artifact_digest=SOURCE_SHA)]:
            with self.subTest(payload=payload):
                self.set_marker_zip(self.marker, payload)
                with self.assertRaises(retained.EvidenceError):
                    self.decide()

    def test_receipt_zip_readback_digest_and_exact_single_member_are_required(self):
        variants = [
            {"name": "different.json"}, {"extra": True},
            {"raw": b'{"schema":1,"schema":1}'},
            {"raw": b"x" * (retained.MAX_MANIFEST_BYTES + 1)},
        ]
        for options in variants:
            with self.subTest(options=tuple(options)):
                self.set_marker_zip(self.marker, self.payload, **options)
                with self.assertRaises(retained.EvidenceError):
                    self.decide()
        self.set_marker_zip(self.marker, self.payload)
        self.api.responses["actions/artifacts/10/zip"] += b"x"
        with self.assertRaisesRegex(retained.EvidenceError, "transport"):
            self.decide()

    def test_source_full_artifact_name_digest_run_and_head_must_match(self):
        variants = [
            ("id", 21), ("name", "different"), ("digest", "sha256:" + "f" * 64),
            ("size_in_bytes", 0), ("workflow_run", dict(self.source["workflow_run"], id=101)),
            ("workflow_run", dict(self.source["workflow_run"], head_sha="f" * 40)),
            ("workflow_run", dict(self.source["workflow_run"], head_repository_id=1)),
        ]
        for key, value in variants:
            with self.subTest(key=key):
                self.set_document("actions/artifacts/20", dict(self.source, **{key:value}))
                with self.assertRaises(retained.EvidenceError):
                    self.decide()

    def test_multiple_equally_eligible_receipts_are_ambiguous(self):
        self.add_exact(run_id=101, marker_id=11, source_id=21)
        with self.assertRaisesRegex(retained.EvidenceError, "Ambiguous"):
            self.decide()

    def test_pagination_requires_all_unique_exact_rows(self):
        # A foreign/failed candidate on the first page must not hide a valid later one.
        other, _, _, _ = self.add_exact(run_id=101, marker_id=11, source_id=21)
        other["expired"] = True
        self.set_inventory(pages=[{"total_count": 2, "artifacts": [other]},
                                  {"total_count": 2, "artifacts": [self.marker]}])
        self.assertEqual(self.decide(), (20, 100))
        for pages in [
            [{"total_count": 2, "artifacts": [self.marker]}],
            [{"total_count": 2, "artifacts": [self.marker, self.marker]}],
            [{"total_count": 1, "artifacts": [dict(self.marker, name="different")]}],
            [{"total_count": 1, "artifacts": [self.marker]}, {"total_count": 2, "artifacts": []}],
        ]:
            with self.subTest(pages=len(pages)):
                self.set_inventory(pages=pages)
                with self.assertRaises(retained.EvidenceError):
                    self.decide()

    def test_api_errors_instead_of_inventory_run_or_source_fail_closed(self):
        for endpoint in [self.workflow_endpoint, self.list_endpoint, "actions/runs/100",
                         "actions/artifacts/10/zip", "actions/artifacts/20"]:
            with self.subTest(endpoint=endpoint):
                original = self.api.responses[endpoint]
                self.api.responses[endpoint] = retained.EvidenceError("API unavailable")
                with self.assertRaises(retained.EvidenceError):
                    self.decide()
                self.api.responses[endpoint] = original

    def test_actual_subprocess_client_paginates_bound_repository_and_fails_closed(self):
        gh = retained.Github(retained.REPO)
        with patch.object(retained.subprocess, "run",
                          side_effect=subprocess.CalledProcessError(1, ["gh"])) as call:
            with self.assertRaises(retained.EvidenceError):
                gh.api("actions/artifacts?per_page=100", paginate=True)
        self.assertEqual(call.call_args.args[0], ["gh", "api", "--paginate",
                         f"repos/{retained.REPO}/actions/artifacts?per_page=100"])

    def test_malformed_inventory_json_and_missing_expiry_are_not_absence(self):
        for raw in [b"", b"[]", b'{"total_count":0,"total_count":0,"artifacts":[]}', b"{"]:
            with self.subTest(raw=raw):
                self.api.responses[self.list_endpoint] = raw
                with self.assertRaises(retained.EvidenceError):
                    self.decide()
        self.marker.pop("expires_at")
        self.set_inventory()
        with self.assertRaises(retained.EvidenceError):
            self.decide()

    def cli_env(self):
        return {
            "GH_REPO": retained.REPO,
            "GITHUB_REPOSITORY_ID": str(REPOSITORY_ID),
            "VERSION": self.identity.version,
            "SOURCE_SHA256": SOURCE_SHA,
            "SIGNING_FINGERPRINT": retained.FINGERPRINT,
            "GITHUB_RUN_ID": "999",
            "GITHUB_RUN_ATTEMPT": "3",
            "GITHUB_SHA": HEAD,
            "GITHUB_OUTPUT": "fixture-output.txt",
            "SOURCE_ARTIFACT_ID": "20",
            "SOURCE_ARTIFACT_DIGEST": SOURCE_ZIP_DIGEST.removeprefix("sha256:"),
        }

    def test_lookup_cli_emits_explicit_reuse_decision_and_existing_source_ids(self):
        for found in [(20, 100), None]:
            with self.subTest(found=found):
                fixture_file = mock_open()
                with (
                    patch.dict(retained.os.environ, self.cli_env()),
                    patch("sys.argv", ["checker", "lookup"]),
                    patch.object(retained, "Github", return_value=self.api),
                    patch.object(retained, "find_reusable", return_value=found),
                    patch.object(retained.Path, "open", fixture_file),
                ):
                    retained.main()
                actual = "".join(c.args[0] for c in fixture_file().write.call_args_list)
                self.assertIn(f"marker_name={self.identity.marker_name}\n", actual)
                self.assertIn("reuse=true\n" if found else "reuse=false\n", actual)
                self.assertEqual("source_artifact_id=20\n" in actual, bool(found))
                self.assertEqual("source_run_id=100\n" in actual, bool(found))

    def test_receipt_cli_binds_current_run_attempt_and_action_output_digest(self):
        with (
            patch.dict(retained.os.environ, self.cli_env()),
            patch("sys.argv", ["checker", "receipt"]),
            patch.object(retained.Path, "write_text") as writer,
        ):
            retained.main()
        payload = json.loads(writer.call_args.args[0])
        self.assertEqual(payload, self.identity.manifest(run_id=999, run_attempt=3, head_sha=HEAD,
                         artifact_id=20, artifact_digest=SOURCE_ZIP_DIGEST))


if __name__ == "__main__":
    unittest.main()
