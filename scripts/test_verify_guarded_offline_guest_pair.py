import json
import copy
import hashlib
import unittest
from scripts.verify_guarded_offline_guest_pair import verify_pair, snapshot, STAGES, IDENTITY, TRUE, FALSE, FIXTURE, REGISTRY

def raw(x):return json.dumps(x).encode()
def fixture():
    m=dict(schema=1,scope="operator-reviewed-production-offline-guest",production_agreement_reviewed=True,
           manual_guest_test_authorized=True,publication_approved=False,review_reference="https://github.com/mohammadrezamie/mano-studio/issues/1",
           channel="beta",version="1.1.0-beta.3",candidate_head="a"*40,source_tree="b"*40,candidate_artifact_id=123,
           setup_sha256="1"*64,exe_sha256="2"*64,runtime_sha256="3"*64,agreement_sha256="4"*64,native_package_assertion=True)
    manifest=raw(m)
    runtime=dict(registrations=[dict(key=r"HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",version="158.0.4370.61")],binaries=[dict(root=r"C:\Program Files (x86)",version="158.0.4370.61",scope="machine",sha256="5"*64,last_write_utc="2026-12-13T00:00:00.0000000Z")],directories=1)
    empty=dict(registrations=[],binaries=[],directories=0)
    reports=[]
    for state in ("present","absent"):
        reports.append(dict(schema=5,initial_runtime=state,snapshot_id="synthetic-"+state,manifest_sha256=hashlib.sha256(manifest).hexdigest(),
                            **{k:m[k] for k in IDENTITY},**dict.fromkeys(TRUE,True),**dict.fromkeys(FALSE,False),
                            expected_exe_sha256=m["exe_sha256"],installed_exe_sha256=m["exe_sha256"],installed_notice_sha256=m["agreement_sha256"],
                            registered_version=m["version"],phase="complete",error=None,external_fixture_before=FIXTURE,external_fixture_after=FIXTURE,
                            vm_model="Virtual Machine",vm_manufacturer="Microsoft Corporation",windows_build="10.0.19045.0",
                            network_checks=[dict(stage=s,up_adapters=0,default_routes=0) for s in STAGES],
                            runtime_before=runtime if state=="present" else empty,runtime_after_install=runtime,runtime_after_uninstall=runtime,
                            operator_observed_branch="SKIPPED" if state=="present" else "INSTALLED"))
    return manifest,*reports

class PairTests(unittest.TestCase):
    def test_pair_never_approves(self):
        m,p,a=fixture();q=verify_pair(m,raw(p),raw(a))
        self.assertIs(q["offline_gate_approved"],False)
        self.assertIs(q["publication_approved"],False)

    def test_mutations_fail(self):
        for state in (1,2):
            for key,value in (("setup_sha256","0"*64),("manifest_sha256","0"*64),("installed_notice_sha256","0"*64),("native_smoke_asm_first_passed",False),("native_smoke_rtl_first_passed",False),
                             ("first_use_operator_reported",False),("publication_approved",True),("operator_observed_branch","UNKNOWN"),("network_checks",[]),
                             ("external_fixture_after","0"*64),("runtime_after_uninstall",dict(registrations=[],binaries=[],directories=0))):
                m,p,a=fixture();q=p if state==1 else a;q[key]=value
                with self.subTest(state=state,key=key),self.assertRaises(ValueError):verify_pair(m,raw(p),raw(a))
        m,p,a=fixture();a["snapshot_id"]=p["snapshot_id"]
        with self.assertRaises(ValueError):verify_pair(m,raw(p),raw(a))
        m,p,a=fixture();a["runtime_before"]=p["runtime_before"]
        with self.assertRaises(ValueError):verify_pair(m,raw(p),raw(a))

    def test_runtime_selection_rejects_wrong_views_scope_and_invalid_records(self):
        _,p,_=fixture();good=p["runtime_before"]
        snapshot(good,True)
        mutations=[
            lambda s:s["registrations"][0].update(key="HKCU:\\unrelated\\"+REGISTRY[0].split("\\")[-1]),
            lambda s:s["registrations"][0].update(key=REGISTRY[2]),
            lambda s:s["registrations"][0].update(version="2147483648.0.0.1"),
            lambda s:s["registrations"][0].update(version="0158.0.4370.61"),
            lambda s:s["registrations"].append(copy.deepcopy(s["registrations"][0])),
            lambda s:s["binaries"][0].update(scope="user"),
            lambda s:s["binaries"][0].update(root="\\\\server\\share"),
            lambda s:s["binaries"][0].update(root="C:\\..\\temp"),
            lambda s:s["binaries"][0].update(last_write_utc="2026-99-13T00:00:00.0000000Z"),
            lambda s:s["binaries"][0].update(version="158.0.4370.62"),
            lambda s:s["binaries"].append(copy.deepcopy(s["binaries"][0])),
        ]
        for i,mutate in enumerate(mutations):
            s=copy.deepcopy(good);mutate(s)
            with self.subTest(case=i),self.assertRaises(ValueError):snapshot(s,True)
        both=copy.deepcopy(good)
        both["registrations"][0]["version"]="158.0.4370.62"
        both["registrations"].append(dict(key=REGISTRY[1],version="158.0.4370.61"))
        both["binaries"][0]["scope"]="user"
        with self.assertRaises(ValueError):snapshot(both,True)
        both["registrations"].pop(0);snapshot(both,True)
        m,p,a=fixture();p["schema"]=3
        with self.assertRaises(ValueError):verify_pair(m,raw(p),raw(a))

    def test_two_native_orders_require_separate_success_and_network_samples(self):
        manifest,present,absent=fixture()
        audited=verify_pair(manifest,raw(present),raw(absent))
        self.assertEqual(audited["reports"][0]["network_snapshot_count"],12)
        for key in ("native_smoke_asm_first_passed","native_smoke_rtl_first_passed"):
            with self.subTest(key=key):
                manifest,present,absent=fixture()
                del present[key]
                with self.assertRaises(ValueError):verify_pair(manifest,raw(present),raw(absent))
        manifest,present,absent=fixture()
        present["network_checks"]=[row for row in present["network_checks"] if "rtl-first" not in row["stage"]]
        with self.assertRaises(ValueError):verify_pair(manifest,raw(present),raw(absent))
        manifest,present,absent=fixture()
        absent["schema"]=4
        with self.assertRaises(ValueError):verify_pair(manifest,raw(present),raw(absent))

    def test_manifest_review_required(self):
        for key,value in (("production_agreement_reviewed",False),("manual_guest_test_authorized",False),("publication_approved",True),("version","1.1.0-beta.2")):
            m,p,a=fixture();v=json.loads(m);v[key]=value
            with self.assertRaises(ValueError):verify_pair(raw(v),raw(p),raw(a))

if __name__=="__main__":unittest.main()
