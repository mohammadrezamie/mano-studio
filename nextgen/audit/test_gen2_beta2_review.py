"""Offline regression fixtures; no real release or trusted publisher claims."""
import hashlib
import io
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
import zipfile
import subprocess

import gen2_beta2_review as beta
from gen2_candidate_pair import APP, REPO, REPO_ID


def sha(data):
    return hashlib.sha256(data).hexdigest()


def archive(files):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        for name, data in files.items():
            z.writestr(name, data)
    return stream.getvalue()


def record(value):
    return json.dumps(value).encode()


class Beta2ReviewTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        repo = root/"repo"
        repo.mkdir()
        def git(*args):
            return subprocess.check_output(["git", "-c", "user.name=Review", "-c",
                                            "user.email=review@example.invalid", "-C", str(repo), *args],
                                           text=True).strip()
        git("init", "--quiet")
        tree = git("write-tree")
        base = git("commit-tree", tree, "-m", "base")
        text = b"example license"
        self.cargo = b"version = 4\n"
        lock = {"packages":{"":{"version":"1.0.0"},"node_modules/example":{"version":"1.0.0"},
                            "node_modules/dev-only":{"version":"2.0.0","dev":True}}}
        for path, data in {
            "LICENSE":text, "nextgen/desktop/src-tauri/Cargo.lock":self.cargo,
            "nextgen/workbench/package-lock.json":record(lock),
            **{"nextgen/desktop/third-party/webview2-sdk/"+name:text for name in ("LICENSE.txt","NOTICE.txt","SOURCES.md")},
        }.items():
            f=repo/path
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(data)
        git("add", ".")
        tree = git("write-tree")
        head = git("commit-tree", tree, "-p", base, "-m", "head")
        checkout = git("commit-tree", tree, "-p", base, "-p", head, "-m", "merge")
        self.args = SimpleNamespace(source_repo=repo, base=base, head=head,
                                    checkout=checkout, tree=tree, artifact=root/"review.zip", job_log=root/"job.log")
        self.args.job_log.write_text(f'2026-12-11T20:00:00Z [command]"C:\\Git\\bin\\git.exe" log -1 --format=%H\n2026-12-11T20:00:00Z {checkout}\n')
        pe = bytearray(512)
        pe[:2] = b"MZ"
        pe[60:64] = (64).to_bytes(4,"little")
        pe[64:70] = b"PE\0\0\x64\x86"
        pe[88:90] = b"\x0b\x02"
        self.app = bytes(pe)
        pe[68:70] = b"\x4c\x01"
        pe[88:90] = b"\x0b\x01"
        self.setup = bytes(pe)
        text = b"example license"
        self.files = {
            APP:self.app, "OPEN-FIRST.txt":b"not approved for public release",
            "notices/Mano-Studio-LICENSE.txt":text, "notices/rust/SOURCES.md":text,
            "notices/rust/THIRD_PARTY_RUST_NOTICES.txt":text,
            "notices/rust/packages/example-1/LICENSE":text,
            "notices/npm/node_modules/example/LICENSE":text,
            "notices/webview2-sdk/LICENSE.txt":text, "notices/webview2-sdk/NOTICE.txt":text,
            "notices/webview2-sdk/SOURCES.md":text,
            "notices/rust/index.json":record({"target":"x86_64-pc-windows-msvc", "package_count":1,
                "cargo_lock_sha256_lf":sha(self.cargo),"license_file_count":1,"packages":[{"files":[{"path":"packages/example-1/LICENSE",
                    "size_bytes":len(text),"sha256":sha(text)}]}]}),
            "notices/npm-production-inventory.json":record([{"path":"node_modules/example","version":"1.0.0","files":["LICENSE"]}]),
        }
        self.manifest = {"schema":1,"version":beta.VERSION,"channel":"beta","platform":"windows-x64",
            "distribution":"engineering_review_only","source_commit":checkout,"source_tree":tree,
            "public_release_approved":False,"requires_system_webview2":True,"notice_files":{"rust":1,"npm":1}}
        self.report = {"schema":1,"channel":"beta","version":beta.VERSION,"pr_head":head,
            "source_commit":checkout,"source_tree":tree,"stable_setup_sha256":beta.STABLE_HASH,
            "beta1_setup_sha256":beta.BETA1_HASH, **dict.fromkeys(beta.TRUE_FLAGS,True),
            **dict.fromkeys(beta.FALSE_FLAGS,False)}
        self.installed = {"schema":1,"setup_sha256":sha(self.setup),"name":APP,"bytes":len(self.app),"sha256":sha(self.app)}
        self.meta = {"run":{"id":41,"repository":{"id":REPO_ID,"full_name":REPO},
            "head_repository":{"id":REPO_ID},"head_sha":head,"path":beta.WORKFLOW,
            "event":"pull_request","status":"completed","conclusion":"success"}}
        self.rebuild()

    def rebuild(self, *, extra=None, manifest_overrides=None, report_overrides=None, wrapper_overrides=None):
        manifest = {**self.manifest,"files":[{"path":n,"bytes":len(d),"sha256":sha(d)} for n,d in self.files.items()],
                    **(manifest_overrides or {})}
        portable = archive({**self.files,beta.MANIFEST:record(manifest)})
        report = {**self.report,"candidate_setup_sha256":sha(self.setup),
                  "candidate_portable_sha256":sha(portable),"candidate_exe_sha256":sha(self.app),**(report_overrides or {})}
        contents = {beta.PREFIX+beta.SETUP:self.setup,beta.PREFIX+beta.PORTABLE:portable,
            beta.PREFIX+beta.SETUP+".sha256":f"{sha(self.setup)}  {beta.SETUP}\n".encode(),
            beta.PREFIX+beta.PORTABLE+".sha256":f"{sha(portable)}  {beta.PORTABLE}\n".encode(),
            beta.REPORT:record(report),beta.INSTALLED:record(self.installed),
            **(extra or {}),**(wrapper_overrides or {})}
        raw = archive(contents)
        self.args.artifact.write_bytes(raw)
        self.meta["artifact"] = {"id":42,"name":beta.ARTIFACT,"expired":False,"size_in_bytes":len(raw),
            "digest":"sha256:"+sha(raw),"workflow_run":{"id":41,"repository_id":REPO_ID,
            "head_repository_id":REPO_ID,"head_sha":self.args.head}}

    def test_exact_review_never_authorizes_publication(self):
        result = beta.verify(self.args,self.meta)
        self.assertTrue(result["engineering_evidence_verified"])
        self.assertFalse(result["public_release_approved"])
        self.assertFalse(result["publisher_authenticity_verified"])
        self.assertEqual(result["app_sha256"],sha(self.app))
        self.assertTrue(result["source_notice_binding_verified"])
        self.assertEqual(result["unqualified"],list(beta.FALSE_FLAGS))

    def test_reject_all_gate_mutations(self):
        for key in (*beta.TRUE_FLAGS,*beta.FALSE_FLAGS):
            with self.subTest(key=key):
                self.rebuild(report_overrides={key:not self.report[key]})
                with self.assertRaisesRegex(ValueError,"gate or inflated"):
                    beta.verify(self.args,self.meta)

    def test_reject_mismatch_installed_executable(self):
        self.installed["sha256"]="0"*64
        self.rebuild()
        with self.assertRaisesRegex(ValueError,"Installed/Portable"):
            beta.verify(self.args,self.meta)

    def test_reject_wrong_predecessor_and_source(self):
        for key,value in (("stable_setup_sha256","0"*64),("beta1_setup_sha256","0"*64),
                          ("source_tree","0"*40),("pr_head","0"*40)):
            with self.subTest(key=key):
                self.rebuild(report_overrides={key:value})
                with self.assertRaises(ValueError):
                    beta.verify(self.args,self.meta)

    def test_reject_archive_inventory_and_duplicate_json(self):
        self.rebuild(extra={"unexpected.txt":b"untrusted"})
        with self.assertRaisesRegex(ValueError,"archive members|wrapper inventory"):
            beta.verify(self.args,self.meta)
        self.rebuild(wrapper_overrides={beta.REPORT:b'{"schema":1,"schema":1}'})
        with self.assertRaisesRegex(ValueError,"Duplicate JSON"):
            beta.verify(self.args,self.meta)

    def test_reject_notice_mutation_even_if_outer_hash_updated(self):
        self.files["notices/rust/packages/example-1/LICENSE"]=b"changed"
        self.rebuild()
        with self.assertRaisesRegex(ValueError,"Rust notice digest"):
            beta.verify(self.args,self.meta)

    def test_reject_source_notice_mutation_with_recomputed_hashes(self):
        for path in ("notices/Mano-Studio-LICENSE.txt","notices/webview2-sdk/LICENSE.txt",
                     "notices/webview2-sdk/NOTICE.txt","notices/webview2-sdk/SOURCES.md"):
            original=self.files[path]
            with self.subTest(path=path):
                self.files[path]=b"substituted notice"
                self.rebuild()
                with self.assertRaisesRegex(ValueError,"Source notice text mismatch"):
                    beta.verify(self.args,self.meta)
                self.files[path]=original

    def test_reject_stale_lock_and_npm_inventory(self):
        path="notices/rust/index.json"
        original=self.files[path]
        index=json.loads(original)
        index["cargo_lock_sha256_lf"]="0"*64
        self.files[path]=record(index)
        self.rebuild()
        with self.assertRaisesRegex(ValueError,"different lock"):
            beta.verify(self.args,self.meta)
        self.files[path]=original
        self.files["notices/npm-production-inventory.json"]=record([{"path":"node_modules/example","version":"2.0.0","files":["LICENSE"]}])
        self.rebuild()
        with self.assertRaisesRegex(ValueError,"differs from source lock"):
            beta.verify(self.args,self.meta)

    def test_reject_manifest_promotion_and_extra_exe(self):
        self.rebuild(manifest_overrides={"public_release_approved":True})
        with self.assertRaisesRegex(ValueError,"identity or approval"):
            beta.verify(self.args,self.meta)
        self.files["other.exe"]=self.app
        self.rebuild()
        with self.assertRaisesRegex(ValueError,"Unexpected executable"):
            beta.verify(self.args,self.meta)

    def test_reject_wrong_base_or_unqualified_run(self):
        old=self.args.base
        self.args.base=self.args.head
        with self.assertRaisesRegex(ValueError,"merge base"):
            beta.verify(self.args,self.meta)
        self.args.base=old
        self.meta["run"]["conclusion"]="failure"
        with self.assertRaises(ValueError):
            beta.verify(self.args,self.meta)

    def test_reject_wrong_wrapper_digest_and_checksum(self):
        self.meta["artifact"]["digest"]="sha256:"+"0"*64
        with self.assertRaises(ValueError):
            beta.verify(self.args,self.meta)
        self.rebuild(wrapper_overrides={beta.PREFIX+beta.SETUP+".sha256":b"wrong"})
        with self.assertRaisesRegex(ValueError,"Checksum sidecar"):
            beta.verify(self.args,self.meta)


if __name__ == "__main__":
    unittest.main()
