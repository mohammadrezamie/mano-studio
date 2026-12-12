"""Synthetic negative checks; no API calls or executables."""
import io
import json
import unittest
from unittest.mock import patch
import zipfile

from scripts import verify_gen2_beta2_candidate as v


def encode(value):
    return json.dumps(value).encode()


def archive(files):
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for path, data in files.items():
            z.writestr(path, data)
    return out.getvalue()


class Beta2EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.head, self.tree, self.checkout = "a"*40, "b"*40, "c"*40
        self.rows = [{"name": name, "id": i+1, "head_sha": self.head, "head_repository": {"full_name": v.REPO},
                      "event": "pull_request", "status": "completed", "conclusion": "success"}
                     for i, name in enumerate(sorted(v.RUNS))]
        self.run_id = next(x["id"] for x in self.rows if x["name"] == v.PACKAGE)
        self.source = b"synthetic corresponding source"
        self.payload = {"mano-studio-gen2.exe": b"synthetic app", "notices/mpl-source/"+v.SOURCE: self.source}
        self.manifest = {"schema":1,"platform":"windows-x64","version":v.VERSION,"channel":"beta",
                         "source_commit":self.checkout,"source_tree":self.tree,"requires_system_webview2":True,
                         "files":[{"path":k,"bytes":len(b),"sha256":v.digest(b)} for k,b in self.payload.items()]}
        self.q = {"version":v.VERSION,"channel":"beta","source_tree":self.tree,"source_commit":self.checkout,
                  "exact_pair":True,"hosted_install":True,"portable_smoke":True,"uninstall_passed":True,
                  "disconnected_vm_performed":False,"missing_runtime_bootstrap_performed":False,
                  "gen1_migration_performed":False,"public_release_approved":False,"setup_signature":"NotSigned",
                  "executable_signature":"NotSigned","webview2_install_mode":"offlineInstaller",
                  "setup_bytes":5,"exe_sha256":v.digest(self.payload["mano-studio-gen2.exe"]),"notice_files":1}
    def files(self):
        files = {v.SETUP:b"setup",v.PORTABLE:archive({**self.payload,"release-manifest.json":encode(self.manifest)}),
                 v.SOURCE:self.source,"qualification.json":encode(self.q)}
        for name in (v.SETUP,v.PORTABLE):
            files[name+".sha256"] = (v.digest(files[name])+"  "+name+"\n").encode()
        return files
    def verify(self, files=None):
        with patch.object(v, "SOURCE_DIGEST", v.digest(self.source)):
            return v.verify_payload(self.files() if files is None else files,self.tree,self.checkout)
    def test_exact_workflows(self):
        self.assertEqual(len(v.verify_runs(self.rows,self.head,self.run_id)),8)
        for key,value in [("head_sha","d"*40),("event","push"),("status","in_progress"),("conclusion","failure"),("head_repository",{"full_name":"other/repo"})]:
            rows = [dict(x) for x in self.rows]
            rows[0][key] = value
            with self.subTest(key=key),self.assertRaises(ValueError):
                v.verify_runs(rows,self.head,self.run_id)
        for rows in (self.rows[:-1],self.rows+[self.rows[0]]):
            with self.assertRaises(ValueError):
                v.verify_runs(rows,self.head,self.run_id)
        with self.assertRaises(ValueError):
            v.verify_runs(self.rows,self.head,999)
    def test_exact_payload(self):
        self.assertEqual(self.verify()["portable_entries"],2)
    def test_every_qualification_field_required(self):
        for key in list(self.q):
            with self.subTest(key=key):
                previous = self.q[key]
                self.q[key] = None
                with self.assertRaises(ValueError):
                    self.verify()
                self.q[key] = previous
    def test_manifest_and_byte_mismatches(self):
        for key in list(self.manifest):
            with self.subTest(key=key):
                previous = self.manifest[key]
                self.manifest[key] = [] if key=="files" else None
                with self.assertRaises(ValueError):
                    self.verify()
                self.manifest[key] = previous
        self.payload["mano-studio-gen2.exe"] = b"modified app"
        with self.assertRaises(ValueError):
            self.verify()
    def test_outer_sidecar_and_inventory(self):
        for key in v.FILES:
            files=self.files()
            del files[key]
            with self.subTest(key=key),self.assertRaises(ValueError):
                self.verify(files)
        files=self.files()
        files[v.SETUP+".sha256"]=b"wrong"
        with self.assertRaises(ValueError):
            self.verify(files)


if __name__ == "__main__":
    unittest.main()
