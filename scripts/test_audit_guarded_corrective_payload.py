import copy
import json
import unittest
from scripts.audit_guarded_corrective_payload import load_record, validate, PAYLOAD
from scripts.test_audit_guarded_offline_review import fixture

def sample(channel):
    r=load_record();p=r["channels"][channel]
    files=fixture()
    for name in ("setup-sha256.json","evergreen-agreement-review.json","evergreen-setup-refusal.json","evergreen-interactive-cancel.json","offline-prerequisite-review.json"):
        q=json.loads(files[name])
        if "channel" in q:q["channel"]=channel
        if "Hash" in q:q["Hash"]=p["setup"].upper()
        if "setup_sha256" in q:q["setup_sha256"]=p["setup"]
        if "agreement_sha256" in q:q["agreement_sha256"]=r["agreement_sha256"]
        if "runtime_sha256" in q:q.update(runtime_sha256=r["runtime_sha256"],runtime_bytes=r["runtime_bytes"],setup_bytes=p["bytes"])
        files[name]=json.dumps(q).encode()
    q=dict(schema=1,channel=channel,version=p["version"],product_name="Mano Studio Gen2"+(" Beta" if channel=="beta" else ""),
           identifier="io.manostudio.gen2"+(".beta" if channel=="beta" else ""),source_checkout=p["checkout"],source_tree=p["tree"],
           setup_sha256=p["setup"],setup_bytes=p["bytes"],runtime_sha256=r["runtime_sha256"],runtime_bytes=r["runtime_bytes"],
           file_version=p["version"],product_version=p["version"],agreement_notice_sha256=r["agreement_sha256"],
           mpl_corresponding_source_sha256=r["mpl_sha256"],setup_signature_status="NotSigned",exe_signature_status="NotSigned",
           completed=True,actual_application_executed=False,actual_terms_accepted=False,publication_approved=False,automatic_install_approved=False,
           application=dict(exe_sha256=p["exe"],exe_bytes=123456,imports=["kernel32.dll"],delay_imports=[],known_external_runtime_imports=[],
                            dynamic_loading_not_exhaustively_audited=True,clean_windows_prerequisites_verified=False))
    files[PAYLOAD]=json.dumps(q).encode()
    return r,files

class CorrectiveReviewTests(unittest.TestCase):
    def test_both_channels(self):
        for c in ("stable","beta"):
            r,f=sample(c);q=validate(f,r,c)
            self.assertEqual(len(q["member_sha256"]),7)
            self.assertFalse(q["payload"]["publication_approved"])
    def test_mutations(self):
        for k,v in (("source_tree","0"*40),("source_checkout","0"*40),("actual_terms_accepted",True),("publication_approved",True),("setup_signature_status","Valid"),("agreement_notice_sha256","0"*64),("version","1.1.0-beta.2"),("setup_sha256","0"*64)):
            with self.subTest(field=k),self.assertRaises(ValueError):
                r,f=sample("beta");q=json.loads(f[PAYLOAD]);q[k]=v;f[PAYLOAD]=json.dumps(q).encode();validate(f,r,"beta")
        for k,v in (("exe_sha256","0"*64),("known_external_runtime_imports",["vcruntime140.dll"]),("clean_windows_prerequisites_verified",True)):
            with self.subTest(field=k),self.assertRaises(ValueError):
                r,f=sample("stable");q=json.loads(f[PAYLOAD]);q["application"][k]=v;f[PAYLOAD]=json.dumps(q).encode();validate(f,r,"stable")
if __name__=="__main__":unittest.main()
