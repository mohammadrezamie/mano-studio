"""Offline negative and approval-contract tests; no GitHub requests."""
import copy
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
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

    def test_retired_publication_cannot_write(self):
        with patch.object(p, "gh", side_effect=AssertionError("Unexpected GitHub write")), patch.object(p, "api", side_effect=AssertionError("Unexpected network")):
            with self.assertRaisesRegex(ValueError, "publication retired by owner"):
                p.publish({}, {}, {}, "")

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


    def payload_fixture(self):
        head="a"*40
        exe=b"synthetic executable"
        source=b"synthetic MPL source"
        setup=b"MZ"+b"x"*1_000_000
        sdk={"LICENSE.txt":b"license","NOTICE.txt":b"notice"}
        disclosure=b"Unsigned manual installation; system runtime required. Microsoft; SHA-256."
        pfiles={"mano-studio-gen2.exe":exe,"OPEN-FIRST.txt":disclosure,
                "notices/SYSTEM-RUNTIME.txt":disclosure,
                "notices/TAURI-NSIS-TEMPLATE-MIT.txt":b"MIT",
                "notices/mpl-source/"+p.SOURCE:source}
        pfiles.update({"notices/webview2-sdk/"+n:b for n,b in sdk.items()})
        pins={"EXE_DIGEST":p.digest(exe),"SOURCE_DIGEST":p.digest(source),"SDK":{n:p.digest(b) for n,b in sdk.items()}}
        m={"schema":1,"version":p.VERSION,"channel":"beta","platform":"windows-x64",
           "source_commit":p.CANDIDATE_CHECKOUT,"source_tree":p.CANDIDATE_TREE,"review_head":head,
           "requires_system_webview2":True,"includes_runtime_redistributable":False,"automatic_install_approved":False,"public_release_approved":False,
           "files":[{"path":n,"bytes":len(b),"sha256":p.digest(b)} for n,b in pfiles.items()]}
        pfiles["release-manifest.json"]=json.dumps(m).encode()
        out=io.BytesIO()
        with zipfile.ZipFile(out,"w") as z:
            for n,b in pfiles.items():
                z.writestr(n,b)
        portable=out.getvalue()
        files={p.SETUP:setup,p.PORTABLE:portable,p.SOURCE:source}
        assets={n:{"sha256":p.digest(b),"bytes":len(b)} for n,b in files.items()}
        for n in (p.SETUP,p.PORTABLE):
            files[n+".sha256"]=(assets[n]["sha256"]+"  "+n+"\n").encode()
        common={"version":p.VERSION,"channel":"beta","publication_approved":False,"automatic_install_approved":False,"setup_sha256":p.digest(setup),"physical_disconnected_verified":False}
        clean={**common,**{n:True for n in p.CLEAN},"installed_exe_sha256":p.digest(exe),"setup_bytes":len(setup),"runtime_before":{"fixture":1},"runtime_after":{"fixture":1},"offline_missing_runtime_verified":False,"notice_files":sum(n.startswith("notices/") for n in pfiles)}
        up={**common,**{n:True for n in p.UPGRADE},"exe_sha256":p.digest(exe)}
        q={"schema":1,"version":p.VERSION,"channel":"beta","review_head":head,"review_checkout":"b"*40,
           "original_candidate":p.CANDIDATE_HEAD,"source_commit":p.CANDIDATE_CHECKOUT,"source_tree":p.CANDIDATE_TREE,
           "original_artifact":p.ORIGINAL_ARTIFACT,"original_artifact_sha256":p.ORIGINAL_DIGEST,"exe_sha256":p.digest(exe),
           "requires_system_webview2":True,"public_release_approved":False,"automatic_install_approved":False,
           "portable_smoke":True,"portable_smoke_sha256":p.digest(portable),"assets":assets,"clean_install":clean,"upgrade":up}
        files["qualification.json"]=json.dumps(q).encode()
        return files,q,head,pins

    def test_exact_payload_and_tampering(self):
        files,q,head,pins=self.payload_fixture()
        with patch.multiple(p,**pins):
            hashes,report=p.verify_payload(files,head)
            self.assertEqual(hashes[p.SETUP],p.digest(files[p.SETUP]))
            self.assertIs(report["portable_smoke"],True)
            for key,mutate in (("portable",lambda v:v.update(portable_smoke=False)),("runtime",lambda v:v["clean_install"].update(runtime_redistributable_absent=False)),("rollback",lambda v:v["upgrade"].update(rollback_verified=False)),("identity",lambda v:v.update(original_candidate="c"*40))):
                bad=copy.deepcopy(q)
                mutate(bad)
                with self.subTest(key=key),self.assertRaises(ValueError):
                    p.verify_payload({**files,"qualification.json":json.dumps(bad).encode()},head)
            with self.assertRaises(ValueError):
                p.verify_payload({**files,p.SETUP+".sha256":b"wrong"},head)


if __name__ == "__main__":
    unittest.main()
