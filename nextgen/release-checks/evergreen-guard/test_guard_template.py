import unittest
from guard_template import BLOB, EDITS, UPSTREAM, generate, git_blob, patch, fixture

class GuardTests(unittest.TestCase):
    def setUp(self):
        self.raw = UPSTREAM.read_bytes()
        self.original = self.raw.decode("utf-8").replace("\r\n", "\n")
        self.guarded = generate(self.raw)
    def test_exact_upstream_pin(self):
        self.assertEqual(git_blob(self.original.encode()), BLOB)
        with self.assertRaisesRegex(ValueError, "Unreviewed"):
            generate(self.raw+b"\n; unexpected change")
    def test_each_anchor_is_unique_and_required(self):
        for old, _ in EDITS:
            with self.subTest(anchor=old[:40]):
                with self.assertRaises(ValueError):
                    patch(self.original.replace(old, "", 1))
                with self.assertRaises(ValueError):
                    patch(self.original.replace(old, old+old, 1))
    def test_gate_before_side_effects(self):
        s=self.guarded
        init=s.index("Function .onInit")
        refuse=s.index("StrCpy $ManoAgreementAccepted 0",init)
        self.assertLess(refuse,s.index("!insertmacro SetContext",init))
        self.assertLess(refuse,s.index("!insertmacro MULTIUSER_INIT",init))
        self.assertIn('  ${If} ${Silent}\n  ${OrIf} $PassiveMode = 1\n  ${OrIf} $UpdateMode = 1',s[init:s.index("FunctionEnd",init)])
        for marker in ("Section WebView2", "Section Install", "Function PageLeaveReinstall"):
            self.assertIn(marker+"\n  Call ManoRequireAgreement\n",s)
        self.assertIn('!define MUI_PAGE_CUSTOMFUNCTION_PRE ManoLicensePre\n!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ManoLicenseLeave\n!define MUI_LICENSEPAGE_CHECKBOX',s)
        self.assertIn('!error "Mano review requires an explicit license file"',s)
        self.assertEqual(s.count("StrCpy $ManoAgreementAccepted 1"),1)
        self.assertEqual(s.count("Call ManoRequireAgreement"),3)
    def test_uninstaller_and_vendor_runtime_untouched(self):
        self.assertEqual(self.original.split("Function un.onInit",1)[1],self.guarded.split("Function un.onInit",1)[1])
        self.assertIn('File "/oname=$TEMP\\MicrosoftEdgeWebView2RuntimeInstaller.exe" "${WEBVIEW2INSTALLERPATH}"',self.guarded)
    def test_interactive_driver_uses_literal_type_and_never_toggles_actual_terms(self):
        driver = (UPSTREAM.parent / "test_interactive_agreement.ps1").read_text(encoding="utf-8")
        self.assertNotRegex(driver, r"(?i)\$w::")
        self.assertIn("[ManoAgreementWindows]::Children", driver)
        for case in ("synthetic-toggle-decline", "synthetic-accept"):
            start = driver.index("if($case -eq '"+case+"')")
            block = driver[start:driver.index("if(![ManoAgreementWindows]::Click", start)]
            self.assertIn("if($Mode -cne 'synthetic')", block)
        self.assertIn("actual_terms_accepted=$false", driver)
    def test_fixture_uses_same_actual_functions(self):
        f=fixture(self.guarded)
        for marker in ("Function ManoLicensePre","Function ManoLicenseLeave","Function ManoRequireAgreement"):
            fn=self.guarded.split(marker,1)[1].split("FunctionEnd",1)[0]
            self.assertIn(marker+fn+"FunctionEnd",f)
        self.assertIn("Call ManoRequireAgreement",f)
        self.assertNotIn("{{",f)
if __name__ == "__main__":
    unittest.main()
