import json
import unittest
import io
import zipfile
from scripts.audit_guarded_offline_review import verify, unpack, sha, DECISIONS, MODES, CANCEL

H="a"*64
A="b"*64
def fixture():
    files={
      "setup-sha256.json":{"Hash":H.upper(),"Algorithm":"SHA256"},
      "evergreen-agreement-review.json":dict(channel="stable",agreement_sha256=A,rendered_guard=True,publisher_assent=False,publication_approved=False),
      "evergreen-setup-refusal.json":dict(schema=1,channel="stable",setup_sha256=H,completed=True,publisher_assent=False,publication_approved=False,interactive_acceptance_verified=False,missing_runtime_bootstrap_verified=False,cases=[dict(mode=m,exit_code=2,target_absent=True,sampled_registry_unchanged=True,synthetic_document_unchanged=True) for m in MODES]),
      "evergreen-interactive-cancel.json":dict(schema=2,mode="actual-cancel",stage="complete",failure=None,setup_sha256=H,completed=True,publisher_assent=False,publication_approved=False,cases=[dict(case=c,unchecked_initially=True,forward_disabled=True,sampled_registry_unchanged=True,document_unchanged=True,target_created=False,actual_terms_accepted=False) for c in CANCEL]),
      "offline-prerequisite-review.json":dict(schema=1,channel="stable",setup_sha256=H,completed=True,publication_approved=False,actual_runtime_member_verified=True,actual_missing_runtime_install_verified=False,actual_skip_verified=False,setup_bytes=310000000,runtime_bytes=295000000,runtime_sha256="c"*64,runtime_thumbprint="d"*40,runtime_signer="CN=Microsoft Corporation, O=Microsoft Corporation, C=US",synthetic_cases=[dict(machine=m,user=u,expected=e,actual=e) for m,u,e in DECISIONS])
    }
    return {**{k:json.dumps(v).encode() for k,v in files.items()},"offline-nsis-listing.txt":b"Path = $PLUGINSDIR/MicrosoftEdgeWebView2RuntimeInstaller.exe\n"}

class AuditTests(unittest.TestCase):
    def test_exact_evidence_is_not_installation_approval(self):
        r=verify(fixture(),"stable",{A})
        self.assertEqual(r["synthetic_decisions"],18)
        for k in ("actual_missing_runtime_install_verified","actual_skip_verified","publication_approved","publisher_assent"):
            self.assertIs(r[k],False)

    def test_mutations_fail(self):
        cases=[
            ("evergreen-agreement-review.json","publisher_assent",True),
            ("evergreen-agreement-review.json","agreement_sha256",H),
            ("evergreen-setup-refusal.json","setup_sha256",A),
            ("evergreen-setup-refusal.json","cases",[]),
            ("evergreen-interactive-cancel.json","mode","synthetic"),
            ("offline-prerequisite-review.json","actual_skip_verified",True),
            ("offline-prerequisite-review.json","actual_missing_runtime_install_verified",True),
            ("offline-prerequisite-review.json","runtime_bytes",0),
            ("offline-prerequisite-review.json","runtime_signer","CN=Unrelated"),
            ("offline-prerequisite-review.json","synthetic_cases",[]),
        ]
        for file,key,val in cases:
            with self.subTest(file=file,key=key),self.assertRaises(ValueError):
                f=fixture()
                q=json.loads(f[file]);q[key]=val
                f[file]=json.dumps(q).encode()
                verify(f,"stable",{A})
        for listing in (b"",b"Path = MicrosoftEdgeWebview2Setup.exe\n",fixture()["offline-nsis-listing.txt"]*2):
            f=fixture();f["offline-nsis-listing.txt"]=listing
            with self.assertRaises(ValueError):verify(f,"stable",{A})

    def test_archive_inventory_and_digest(self):
        out=io.BytesIO()
        with zipfile.ZipFile(out,"w") as z:
            for k,v in fixture().items():z.writestr(k,v)
        raw=out.getvalue()
        self.assertEqual(unpack(raw,{"outer":sha(raw)}),fixture())
        with self.assertRaises(ValueError):unpack(raw,{"outer":H})
        with zipfile.ZipFile(out,"a") as z:z.writestr("../unexpected",b"bad")
        raw=out.getvalue()
        with self.assertRaises(ValueError):unpack(raw,{"outer":sha(raw)})

if __name__=="__main__":unittest.main()
