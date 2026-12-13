import json
import unittest
from scripts.verify_gen2_clean_offline_reports import SPECS, TRUE_FLAGS, FALSE_FLAGS, FIXTURE_HASH, LIMIT, verify

def fixture(channel):
    version, head, setup, exe = SPECS[channel]
    return dict(schema=1,channel=channel,candidate_head=head,setup_sha256=setup,
        expected_exe_sha256=exe,installed_exe_sha256=exe,registered_version=version,
        phase="complete",error=None,native_package_assertion_performed=channel=="beta",
        runtime_versions_after=["145.0.3800.1"],vm_model="Virtual Machine",
        windows_build="10.0.19045.0",external_fixture_sha256_before=FIXTURE_HASH,
        external_fixture_sha256_after=FIXTURE_HASH,**dict.fromkeys(TRUE_FLAGS,True),
        **dict.fromkeys(FALSE_FLAGS,False))

def raw(q):
    return json.dumps(q).encode()

class ReportTests(unittest.TestCase):
    def test_exact_self_reports_never_approve(self):
        for c in SPECS:
            result = verify(raw(fixture(c)), c)
            self.assertTrue(result["self_report_consistent"])
            for k in ("external_hypervisor_evidence_reviewed","standard_account_membership_reviewed","publication_approved","automatic_install_approved"):
                self.assertIs(result[k],False)

    def test_mutated_evidence_fails_closed(self):
        for c in SPECS:
            q = fixture(c)
            for key in TRUE_FLAGS:
                for value in (False,1,None,"true"):
                    with self.subTest(channel=c,key=key,value=value),self.assertRaises(ValueError):
                        verify(raw({**q,key:value}),c)
            for key in FALSE_FLAGS:
                with self.assertRaises(ValueError):
                    verify(raw({**q,key:True}),c)
            for key,value in (("setup_sha256","0"*64),("installed_exe_sha256","0"*64),
                ("candidate_head","0"*40),("registered_version","0.0.0"),
                ("phase","preflight"),("error","test"),("native_package_assertion_performed",c!="beta"),
                ("external_fixture_sha256_after","0"*64),("runtime_versions_after",[]),
                ("runtime_versions_after",["0.0.0.0"]),("runtime_versions_after",["n/a"]),
                ("runtime_versions_after","145.0.0.1"),("windows_build","unknown"),("schema",True)):
                with self.subTest(channel=c,key=key),self.assertRaises(ValueError):
                    verify(raw({**q,key:value}),c)
            for key in ("error","runtime_absent_before","publication_approved"):
                changed=q.copy()
                del changed[key]
                with self.assertRaises(ValueError):
                    verify(raw(changed),c)

    def test_cross_channel_duplicate_and_size_rejected(self):
        with self.assertRaises(ValueError):
            verify(raw(fixture("stable")),"beta")
        with self.assertRaises(ValueError):
            verify(b'{"schema":1,"schema":1}',"stable")
        with self.assertRaises(ValueError):
            verify(b" "* (LIMIT+1),"stable")

if __name__ == "__main__":
    unittest.main()
