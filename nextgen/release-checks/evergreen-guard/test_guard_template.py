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
        self.assertIn('File "/oname=$PLUGINSDIR\\MicrosoftEdgeWebView2RuntimeInstaller.exe" "${WEBVIEW2INSTALLERPATH}"',self.guarded)
    def test_fixture_uses_same_actual_functions(self):
        f=fixture(self.guarded)
        for marker in ("Function ManoLicensePre","Function ManoLicenseLeave","Function ManoRequireAgreement"):
            fn=self.guarded.split(marker,1)[1].split("FunctionEnd",1)[0]
            self.assertIn(marker+fn+"FunctionEnd",f)
        self.assertIn("Call ManoRequireAgreement",f)
        self.assertNotIn("{{",f)
        self.assertNotIn("ManoFindRuntime",f)
        self.assertNotIn("MINIMUMWEBVIEW2VERSION",f)

    def test_offline_runtime_contract(self):
        from offline_contract import FUNCTIONS, SECTION, COMPILE_GUARD, fixture as decision_fixture
        s=self.guarded
        self.assertIn(COMPILE_GUARD,s)
        self.assertIn(SECTION,s)
        self.assertIn(FUNCTIONS,s)
        self.assertEqual(SECTION.count("ExecWait"),1)
        self.assertEqual(SECTION.count("Call ManoFindRuntime"),2)
        self.assertLess(SECTION.index("Call ManoRequireAgreement"),SECTION.index("Call ManoFindRuntime"))
        self.assertLess(SECTION.index("$5 = 1"),SECTION.index("File "))
        self.assertLess(SECTION.index("ExecWait"),SECTION.rindex("Call ManoFindRuntime"))
        for token in ("NSISdl::download","install_webview2:","update_webview:","MicrosoftEdgeWebview2Setup.exe","needsadmin=true"):
            self.assertNotIn(token,s)
        f=decision_fixture()
        self.assertIn(FUNCTIONS.split("Function ManoFindRuntime",1)[0],f)
        self.assertNotIn("ReadRegStr",f)
        self.assertNotIn("ExecWait",f)

if __name__ == "__main__":
    unittest.main()
