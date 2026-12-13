import unittest
from runtime_template import generate, fixture, ROOT
class RuntimeTemplateTests(unittest.TestCase):
 def test_pinned_template_removes_every_runtime_acquisition(self):
  text=generate((ROOT/"upstream-installer.nsi").read_bytes())
  self.assertEqual(text.count("Call ManoRequireSystemRuntime"),4)
  self.assertIn("Section WebView2\n  Call ManoRequireSystemRuntime\nSectionEnd",text)
  self.assertIn("Function PageLeaveReinstall\n  Call ManoRequireSystemRuntime",text)
  self.assertIn("!insertmacro SetContext\n  Call ManoRequireSystemRuntime",text)
  self.assertNotIn("NSISdl::download",text)
  self.assertNotIn("update_webview:",text)
  self.assertIn("SetErrorLevel 3",text)
  self.assertEqual(text.count(r"Clients\${WEBVIEW2APPGUID}"),2)
 def test_tampering_refused(self):
  with self.assertRaises(ValueError):generate((ROOT/"upstream-installer.nsi").read_bytes()+b"\n")
 def test_fixture_has_no_real_registry_reads_or_writes(self):
  s=fixture()
  self.assertIn("Call ManoVersionPresent",s)
  self.assertNotIn("ReadRegStr",s)
  self.assertNotIn("WriteReg",s)
  self.assertNotIn("DeleteReg",s)
if __name__=="__main__":unittest.main()
