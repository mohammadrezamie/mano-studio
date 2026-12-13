"""Offline negative and approval-contract tests; no GitHub requests."""
import copy
import io
import unittest
import zipfile
import publish_gen2_beta2_runtime as p


class RuntimePromotionTests(unittest.TestCase):
    def archive(self, names):
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as z:
            for n in names:
                z.writestr(n,b"x")
        return out.getvalue()

    def fixture(self):
        hashes={n:"a"*64 for n in p.FILES}
        pair={n:hashes[n] for n in (p.SETUP,p.PORTABLE)}
        notes=p.TAG+" prerelease unsigned SHA-256 WebView2 already installed manual not performed not included automatic backup"
        approval={"tag":p.TAG,"channel":"beta","source_tree":p.CANDIDATE_TREE,"publication_approved":True,
                  "automatic_install_approved":False,"system_runtime_required":True,"assets":hashes.copy(),"notes_sha256":p.digest(notes.encode()),
                  "gates":{g:{"approved":True,"distribution_sha256":pair.copy(),"source_tree":p.CANDIDATE_TREE,"reviewer":"synthetic reviewer","scope":"fixture only","evidence":"https://github.com/"+p.REPO+"/issues/1"} for g in p.GATES}}
        return approval,hashes,notes

    def test_valid_contract(self):
        p.validate_approval(*self.fixture())

    def test_gate_and_scope_fail_closed(self):
        for key in p.GATES:
            a,h,n=self.fixture()
            a["gates"][key]["approved"]=False
            with self.assertRaisesRegex(ValueError,"Open or mismatched gate"):
                p.validate_approval(a,h,n)
        for key,value in (("system_runtime_required",False),("automatic_install_approved",True),("publication_approved",False)):
            a,h,n=self.fixture()
            a[key]=value
            with self.assertRaises(ValueError):
                p.validate_approval(a,h,n)

    def test_changed_bytes_and_notes_fail(self):
        a,h,n=self.fixture()
        h[p.SETUP]="b"*64
        with self.assertRaises(ValueError):
            p.validate_approval(a,h,n)
        a,h,n=self.fixture()
        with self.assertRaises(ValueError):
            p.validate_approval(a,h,n+" changed")

    def test_archive_path_and_limits(self):
        for names in (["../escape"],["a/CON"],["a/name."],["a:stream"],["a","A"],["a","a/b/../c"]):
            with self.subTest(names=names), self.assertRaises(ValueError):
                p.bounded_zip(self.archive(names))
        with self.assertRaises(ValueError):
            p.bounded_zip(self.archive(["a","b"]),members=1)
        with self.assertRaises(ValueError):
            p.bounded_zip(self.archive(["a"]),expanded=0)
        self.assertEqual(p.bounded_zip(self.archive(["ok.txt"]),expected={"ok.txt"}),{"ok.txt":b"x"})

    def test_review_only_assets_not_accepted(self):
        with self.assertRaisesRegex(ValueError,"Unexpected candidate inventory"):
            p.verify_payload({"ManoStudio-v1.1.0-beta.2-RuntimeRequired-REVIEW-Setup-x64.exe":b""},"a"*40)

    def test_missing_native_gates_fail(self):
        for key in p.CLEAN+p.UPGRADE:
            with self.assertRaisesRegex(ValueError,"Missing exact native gate"):
                p.require_flags({key:False},(key,))

    def test_remote_channel_and_draft(self):
        _,h,n=self.fixture()
        r={"tag_name":p.TAG,"name":"Mano Studio "+p.TAG,"target_commitish":p.CANDIDATE_HEAD,
           "draft":True,"prerelease":True,"body":n,"assets":[{"name":k,"digest":"sha256:"+v,"state":"uploaded"} for k,v in h.items()]}
        p.verify_remote(r,h,n,draft=True)
        for k,v in (("draft",False),("prerelease",False),("target_commitish","b"*40)):
            bad=copy.deepcopy(r)
            bad[k]=v
            with self.assertRaises(ValueError):
                p.verify_remote(bad,h,n,draft=True)


if __name__ == "__main__":
    unittest.main()
