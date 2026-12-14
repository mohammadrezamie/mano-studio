"""Synthetic contract checks for review-only metadata acquisition."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

from scripts.audit_beta4_refresh_review import FIXED
from scripts.collect_beta4_refresh_pins import choose_artifacts, report_fields
from scripts.test_audit_beta4_review import evidence_fixture, encoded
from scripts.audit_retained_offline_candidate import PAYLOAD, OFFLINE


def metadata(name, artifact_id, size, digest):
    return {"id": artifact_id, "name": name, "size_in_bytes": size,
            "digest": "sha256:"+digest, "expired": False,
            "workflow_run": {"id": FIXED["run"], "head_sha": FIXED["head"],
                             "head_branch": FIXED["branch"], "repository_id": 1470075767,
                             "head_repository_id": 1470075767}}


def rows():
    return [metadata(FIXED["artifact_name"], 11, 306000000, "a"*64),
            metadata(FIXED["evidence_name"], 12, 10000, "b"*64)]


class CollectPinsTests(unittest.TestCase):
    def test_artifacts_match_by_name_not_order(self):
        pin = choose_artifacts(rows()[::-1])
        self.assertEqual(pin["artifact"], 11)
        self.assertEqual(pin["evidence_artifact"], 12)
        self.assertEqual(pin["archive_sha256"], "a"*64)

    def test_artifact_mutations_fail(self):
        for key, value in (("id", True), ("name", "unexpected"), ("expired", True),
                           ("digest", "bad"), ("size_in_bytes", 0), ("size_in_bytes", 10**10)):
            items = rows()
            items[0][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                choose_artifacts(items)
        for key in ("id", "head_sha", "head_branch", "repository_id", "head_repository_id"):
            items = rows()
            items[0]["workflow_run"][key] = "wrong"
            with self.subTest(key=key), self.assertRaises(ValueError):
                choose_artifacts(items)
        with self.assertRaises(ValueError):
            choose_artifacts(rows()[:1])
        with self.assertRaises(ValueError):
            choose_artifacts(rows()+rows()[:1])
        items = rows()
        items[1]["id"] = items[0]["id"]
        with self.assertRaises(ValueError):
            choose_artifacts(items)

    def test_proposal_extracts_bounded_report_fields(self):
        _, evidence, _ = evidence_fixture()
        pin = {**FIXED, "tree": "a"*40, **choose_artifacts(rows())}
        payload = json.loads(evidence[PAYLOAD])
        offline = json.loads(evidence[OFFLINE])
        payload.update({k: FIXED[k] for k in ("channel", "version", "identifier",
                       "product_name", "runtime_bytes", "runtime_sha256")})
        payload.update(setup_bytes=305000000, setup_sha256="3"*64,
                       application={"exe_bytes": 18000000, "exe_sha256": "4"*64})
        offline.update({k: FIXED[k] for k in ("channel", "runtime_bytes", "runtime_sha256")})
        evidence[PAYLOAD], evidence[OFFLINE] = encoded(payload), encoded(offline)
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp)/"evidence.zip"
            def write(files):
                with zipfile.ZipFile(archive, "w") as z:
                    for name, raw in files.items():
                        z.writestr(name, raw)
                return {**pin, "evidence_bytes": archive.stat().st_size,
                        "evidence_sha256": hashlib.sha256(archive.read_bytes()).hexdigest()}
            actual = write(evidence)
            proposal = report_fields(archive, actual)
            self.assertEqual(proposal["setup_bytes"], 305000000)
            self.assertEqual(proposal["exe_sha256"], "4"*64)
            self.assertNotIn("publication_approved", proposal)
            with self.assertRaises(ValueError):
                report_fields(archive, {**actual, "evidence_sha256":"0"*64})
            for key, value in (("version", "1.1.0-beta.3"), ("runtime_sha256", "0"*64),
                               ("setup_bytes", 10)):
                altered = {**evidence, PAYLOAD: encoded({**payload, key: value})}
                with self.subTest(key=key), self.assertRaises(ValueError):
                    report_fields(archive, write(altered))
            with self.assertRaises(ValueError):
                report_fields(archive, write({**evidence, "../extra":b"x"}))


if __name__ == "__main__":
    unittest.main()
