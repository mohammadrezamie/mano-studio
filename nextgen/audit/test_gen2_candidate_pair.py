"""Offline regression tests for exact Gen 2 preview pair verification."""

import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
import zipfile

import gen2_candidate_pair as pair


def sha(value):
    return hashlib.sha256(value).hexdigest()


def archive(files):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        for name, data in files.items():
            z.writestr(name, data)
    return stream.getvalue()


class PreviewPairTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.source_repo = root / "source"
        self.source_repo.mkdir()
        self.git("init", "--quiet")
        self.base_tree = self.git("mktree", input="")
        self.base = self.git("commit-tree", self.base_tree, "-m", "Base")
        self.locks = {
            "Cargo.lock": ("nextgen/desktop/src-tauri/Cargo.lock", b'version = 4\n'),
            "package-lock.json": ("nextgen/workbench/package-lock.json", b'{"lockfileVersion":3}\n'),
        }
        for name, data in self.locks.values():
            file = self.source_repo / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(data)
        self.git("add", ".")
        tree = self.git("write-tree")
        head = self.git("commit-tree", tree, "-p", self.base, "-m", "PR head")
        checkout = self.git("commit-tree", tree, "-p", self.base, "-p", head, "-m", "CI PR merge")
        self.args = SimpleNamespace(
            head=head, checkout=checkout, tree=tree, source_repo=self.source_repo,
            setup=root/"setup.zip", evidence=root/"evidence.zip", portable=root/"portable.zip",
            setup_log=root/"setup-job.log", portable_log=root/"portable-job.log",
        )
        self.setup_name = "Mano Studio Gen2 Preview_0.2.0_x64-setup.exe"
        self.meta = {"setup_run": self.run_data(1, pair.SETUP_WORKFLOW),
                     "portable_run": self.run_data(2, pair.PORTABLE_WORKFLOW)}
        pe = bytearray(512)
        pe[:2] = b"MZ"
        pe[60:64] = (64).to_bytes(4, "little")
        pe[64:70] = b"PE\0\0\x64\x86"
        pe[88:90] = b"\x0b\x02"
        self.exe = bytes(pe)
        pe[68:70] = b"\x4c\x01"
        pe[88:90] = b"\x0b\x01"
        self.setup_exe = bytes(pe)
        self.set_artifact("setup", pair.SETUP_ARTIFACT, 1, archive({self.setup_name: self.setup_exe}))
        self.setup_digest = {"Algorithm": "SHA256", "Hash": sha(self.setup_exe), "Path": self.setup_name}
        self.evidence()
        self.files = {pair.APP: self.exe, "OPEN-FIRST.txt": b"Preview only", "notices/rust/index.json": b"{}",
                      "notices/npm-production-inventory.json": b"[]"}
        self.manifest = {
            "schema": 1, "channel": "preview", "platform": "windows-x64",
            "source_commit": self.args.checkout, "source_tree": self.args.tree,
            "public_release_approved": False, "requires_system_webview2": True,
            "files": [{"path": name, "bytes": len(data), "sha256": sha(data)} for name, data in self.files.items()],
        }
        self.portable()
        self.write_log(self.args.checkout)

    def git(self, *args, input=None):
        return subprocess.run(
            ["git", "-c", "user.name=Preview Test", "-c", "user.email=preview-test@example.invalid", *args],
            cwd=self.source_repo, input=input, text=True, capture_output=True, check=True,
        ).stdout.strip()

    def write_log(self, checkout, *, logs=None):
        for log in (self.args.setup_log, self.args.portable_log) if logs is None else logs:
            stamp = "2026-12-03T20:49:56Z" if log == self.args.setup_log else "2026-12-03T20:51:12Z"
            log.write_text(f'{stamp} [command]"C:\\Git\\bin\\git.exe" log -1 --format=%H\n'
                           f'{stamp} {checkout}\n', encoding="utf-8")

    def run_data(self, run_id, workflow):
        return {"id": run_id, "repository": {"id": pair.REPO_ID, "full_name": pair.REPO},
                "head_repository": {"id": pair.REPO_ID}, "head_sha": self.args.head,
                "path": workflow, "event": "pull_request", "status": "completed", "conclusion": "success"}

    def set_artifact(self, key, name, run, contents):
        getattr(self.args, key).write_bytes(contents)
        self.meta[key] = {"id": 100 + len(self.meta), "name": name, "expired": False, "size_in_bytes": len(contents),
                          "digest": "sha256:" + sha(contents), "workflow_run": {
                              "id": run, "repository_id": pair.REPO_ID, "head_repository_id": pair.REPO_ID,
                              "head_sha": self.args.head}}

    def evidence(self, locks=None, *, installed=None):
        if locks is None:
            locks = {name: data for name, (_, data) in self.locks.items()}
        files = {"setup-sha256.json": json.dumps(self.setup_digest), **locks}
        if installed is not None:
            files["installed-app.json"] = json.dumps(installed)
        self.set_artifact("evidence", pair.EVIDENCE_ARTIFACT, 1, archive(files))

    def installed_record(self, **overrides):
        return {"schema": 1, "setup_sha256": sha(self.setup_exe), "name": pair.APP,
                "bytes": len(self.exe), "sha256": sha(self.exe), **overrides}


    def portable(self):
        payload = archive({**self.files, "preview-manifest.json": json.dumps(self.manifest)})
        self.set_artifact("portable", pair.PORTABLE_ARTIFACT, 2, archive({
            pair.PORTABLE: payload, pair.PORTABLE + ".sha256": f"{sha(payload)}  {pair.PORTABLE}\n"}))

    def test_exact_pair_without_release_or_publisher_approval(self):
        result = pair.verify(self.args, self.meta)
        self.assertEqual(result["source"]["checkout"], self.args.checkout)
        self.assertTrue(result["source"]["local_git_binding_verified"])
        self.assertTrue(result["source"]["setup_checkout_log_matches"])
        self.assertTrue(result["source"]["portable_checkout_log_matches"])
        self.assertEqual(result["source"]["checkout_kind"], "pr_merge_of_expected_head")
        self.assertEqual(result["setup"]["sha256"], sha(self.setup_exe))
        self.assertEqual(result["setup"]["pe_architecture"], "x86")
        self.assertIsNone(result["setup"]["installed_app"])
        self.assertIsNone(result["setup"]["installed_matches_portable"])
        for name, (source_path, data) in self.locks.items():
            self.assertEqual(result["setup"]["build_locks"][name], {
                "source_path": source_path, "source_sha256": sha(data),
                "evidence_sha256": sha(data), "representation": "exact_git_bytes",
            })
        self.assertEqual(result["portable"]["app"]["pe_architecture"], "x64")
        self.assertEqual(result["portable"]["app"]["sha256"], sha(self.exe))
        self.assertFalse(result["setup"]["certificate_table_present"])
        self.assertFalse(result["publisher_authenticity_verified"])
        self.assertFalse(result["public_release_approved"])

    def test_records_the_installed_app_and_matches_portable_exactly(self):
        self.args.require_installed_app = True
        record = self.installed_record()
        self.evidence(installed=record)
        result = pair.verify(self.args, self.meta)
        self.assertEqual(result["setup"]["installed_app"], record)
        self.assertIs(result["setup"]["installed_matches_portable"], True)

    def test_strict_check_requires_actual_installed_app_evidence(self):
        self.args.require_installed_app = True
        with self.assertRaisesRegex(ValueError, "missing installed application evidence"):
            pair.verify(self.args, self.meta)

    def test_installed_application_evidence_must_bind_the_same_setup(self):
        self.evidence(installed=self.installed_record(setup_sha256=sha(self.exe)))
        with self.assertRaisesRegex(ValueError, "different Setup"):
            pair.verify(self.args, self.meta)

    def test_different_installed_binary_is_reported_but_rejected_when_match_is_required(self):
        for overrides in ({"sha256": sha(self.exe + b"Different")}, {"bytes": len(self.exe) + 1}):
            with self.subTest(overrides=overrides):
                self.args.require_installed_app = False
                self.evidence(installed=self.installed_record(**overrides))
                self.assertIs(pair.verify(self.args, self.meta)["setup"]["installed_matches_portable"], False)
                self.args.require_installed_app = True
                with self.assertRaisesRegex(ValueError, "does not match the Portable"):
                    pair.verify(self.args, self.meta)

    def test_rejects_invalid_installed_evidence_even_in_legacy_mode(self):
        for overrides in ({"schema": True}, {"name": "another.exe"}, {"bytes": True},
                          {"bytes": 0}, {"sha256": "wrong"}, {"extra": "not accepted"}):
            with self.subTest(overrides=overrides):
                self.evidence(installed=self.installed_record(**overrides))
                with self.assertRaisesRegex(ValueError, "Invalid installed application evidence"):
                    pair.verify(self.args, self.meta)

    def test_rejects_setup_build_lock_that_disagrees_with_reviewed_tree(self):
        locks = {name: data for name, (_, data) in self.locks.items()}
        locks["package-lock.json"] = b'{"lockfileVersion":2}\n'
        self.evidence(locks)
        with self.assertRaisesRegex(ValueError, "package-lock.json"):
            pair.verify(self.args, self.meta)

    def test_accepts_only_complete_windows_checkout_line_endings(self):
        locks = {name: data.replace(b"\n", b"\r\n") for name, (_, data) in self.locks.items()}
        self.evidence(locks)
        result = pair.verify(self.args, self.meta)
        for name, (_, data) in self.locks.items():
            record = result["setup"]["build_locks"][name]
            self.assertEqual(record["representation"], "windows_crlf_checkout")
            self.assertEqual(record["source_sha256"], sha(data))
            self.assertEqual(record["evidence_sha256"], sha(locks[name]))
        # A lone CR is not the exact Git blob or a standard Windows checkout.
        locks["Cargo.lock"] = self.locks["Cargo.lock"][1].replace(b"\n", b"\r")
        self.evidence(locks)
        with self.assertRaisesRegex(ValueError, "Cargo.lock"):
            pair.verify(self.args, self.meta)

    def test_rejects_missing_setup_build_lock(self):
        self.evidence({"Cargo.lock": self.locks["Cargo.lock"][1]})
        with self.assertRaisesRegex(ValueError, "package-lock.json"):
            pair.verify(self.args, self.meta)

    def test_rejects_pair_with_self_consistent_but_stale_git_tree(self):
        self.args.tree = self.base_tree
        self.manifest["source_tree"] = self.base_tree
        self.portable()
        with self.assertRaisesRegex(ValueError, "checkout tree"):
            pair.verify(self.args, self.meta)

    def test_rejects_checkout_from_a_different_pr_head(self):
        other = self.git("commit-tree", self.args.tree, "-p", self.base, "-m", "Different PR")
        self.args.checkout = self.git("commit-tree", self.args.tree, "-p", self.base, "-p", other, "-m", "Other merge")
        self.manifest["source_commit"] = self.args.checkout
        self.write_log(self.args.checkout)
        self.portable()
        with self.assertRaisesRegex(ValueError, "expected PR head"):
            pair.verify(self.args, self.meta)

    def test_rejects_missing_local_checkout_object(self):
        self.args.checkout = "d"*40
        self.manifest["source_commit"] = self.args.checkout
        self.write_log(self.args.checkout)
        self.portable()
        with self.assertRaisesRegex(ValueError, "local Git object"):
            pair.verify(self.args, self.meta)

    def test_accepts_direct_pr_head_checkout(self):
        self.args.checkout = self.args.head
        self.manifest["source_commit"] = self.args.head
        self.write_log(self.args.head)
        self.portable()
        self.assertEqual(pair.verify(self.args, self.meta)["source"]["checkout"], self.args.head)

    def test_rejects_mixed_portable_checkout_despite_matching_manifest(self):
        self.write_log(self.base, logs=(self.args.portable_log,))
        with self.assertRaisesRegex(ValueError, "tie Portable checkout"):
            pair.verify(self.args, self.meta)

    def test_rejects_missing_portable_checkout_command(self):
        self.args.portable_log.write_text("job did not record checkout", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "tie Portable checkout"):
            pair.verify(self.args, self.meta)

    def test_rejects_reusing_same_job_log_for_both_artifacts(self):
        self.args.portable_log = self.args.setup_log
        with self.assertRaisesRegex(ValueError, "separate job logs"):
            pair.verify(self.args, self.meta)

    def test_rejects_same_job_log_copied_to_a_separate_file(self):
        self.args.portable_log.write_bytes(self.args.setup_log.read_bytes())
        self.assertFalse(self.args.setup_log.samefile(self.args.portable_log))
        with self.assertRaisesRegex(ValueError, "identical job log contents"):
            pair.verify(self.args, self.meta)

    def test_rejects_mixed_setup_checkout(self):
        self.write_log("d"*40, logs=(self.args.setup_log,))
        with self.assertRaisesRegex(ValueError, "tie Setup checkout"):
            pair.verify(self.args, self.meta)

    def test_rejects_mixed_portable_tree(self):
        self.manifest["source_tree"] = "d"*40
        self.portable()
        with self.assertRaisesRegex(ValueError, "Portable release or source identity"):
            pair.verify(self.args, self.meta)

    def test_rejects_wrong_artifact_run_or_outer_hash(self):
        self.meta["setup"]["workflow_run"]["id"] = 2
        with self.assertRaisesRegex(ValueError, "Wrong run"):
            pair.verify(self.args, self.meta)
        self.meta["setup"]["workflow_run"]["id"] = 1
        self.meta["setup"]["digest"] = "sha256:" + "d"*64
        with self.assertRaisesRegex(ValueError, "Wrong wrapper digest"):
            pair.verify(self.args, self.meta)

    def test_rejects_setup_from_wrong_ci_digest_record(self):
        self.setup_digest["Hash"] = "d"*64
        self.evidence()
        with self.assertRaisesRegex(ValueError, "Setup binary disagrees"):
            pair.verify(self.args, self.meta)

    def test_rejects_portable_bytes_after_manifest(self):
        self.files["OPEN-FIRST.txt"] = b"Different"
        self.portable()
        with self.assertRaisesRegex(ValueError, "Portable manifest mismatch"):
            pair.verify(self.args, self.meta)

    def test_rejects_case_collision_in_portable(self):
        self.files["open-first.txt"] = self.files["OPEN-FIRST.txt"]
        self.portable()
        with self.assertRaisesRegex(ValueError, "duplicate archive path"):
            pair.verify(self.args, self.meta)


if __name__ == "__main__":
    unittest.main()
