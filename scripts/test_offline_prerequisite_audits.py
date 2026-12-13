import struct
import unittest
from scripts.audit_windows_prerequisite_imports import direct_imports
from scripts.review_webview2_vendor_acquisition import allowed, START, CDN

def fixture(delay=True):
    b=bytearray(2048);b[:2]=b"MZ";struct.pack_into("<I",b,60,128)
    pe=128;b[pe:pe+6]=b"PE\0\0\x64\x86";struct.pack_into("<H",b,pe+6,1);struct.pack_into("<H",b,pe+20,240)
    opt=pe+24;struct.pack_into("<H",b,opt,0x20b);struct.pack_into("<Q",b,opt+24,0x140000000);struct.pack_into("<I",b,opt+60,512);struct.pack_into("<I",b,opt+108,16)
    q=opt+240;struct.pack_into("<IIII",b,q+8,1024,4096,1024,512)
    struct.pack_into("<II",b,opt+112+8,4096,40);struct.pack_into("<I",b,512+12,4096+128);b[640:653]=b"KERNEL32.dll\0"
    if delay:
        struct.pack_into("<II",b,opt+112+13*8,4096+256,64);struct.pack_into("<II",b,768,1,4096+400);b[912:929]=b"VCRUNTIME140.dll\0"
    return b

class PrerequisiteTests(unittest.TestCase):
    def test_imports_and_delay_imports(self):
        self.assertEqual(direct_imports(fixture()),{"imports":["kernel32.dll"],"delay_imports":["vcruntime140.dll"]})
        self.assertEqual(direct_imports(fixture(False))["delay_imports"],[])
    def test_malformed_pe_fails(self):
        b=fixture();b[0]=0
        with self.assertRaises(ValueError):direct_imports(b)
        b=fixture();struct.pack_into("<I",b,512+12,999999)
        with self.assertRaises(ValueError):direct_imports(b)
        b=fixture();struct.pack_into("<I",b,768,2)
        with self.assertRaises(ValueError):direct_imports(b)
    def test_official_vendor_only(self):
        final=f"https://{CDN}/filestreamingservice/files/12345678-1234-1234-1234-123456789abc/MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
        self.assertTrue(allowed(START));self.assertTrue(allowed(final))
        for url in (final.replace("https:","http:"),final.replace(CDN,CDN+".evil.test"),final+"?x=1",final.replace("X64","X86"),"https://go.microsoft.com/fwlink/?linkid=1","https://example.com/a.exe"):
            self.assertFalse(allowed(url),url)

if __name__=="__main__":unittest.main()
