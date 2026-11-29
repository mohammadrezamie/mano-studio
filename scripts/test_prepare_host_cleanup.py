"""Regression checks for narrow generated installer cleanup."""
import unittest
from prepare_host_cleanup import cleanup_paths, patch, TLS, CRT


class CleanupTests(unittest.TestCase):
    def manifest(self):
        paths = ["_internal/ucrtbase.dll"] + [
            f"_internal/api-ms-win-core-test-{i}.dll" for i in range(42)
        ]
        return {"target": "Windows 10/11 x64", "remaining": [],
                "removed_count": 43, "removed": [{"path": p} for p in paths]}

    def test_exact_files_only(self):
        paths = cleanup_paths(self.manifest())
        self.assertEqual(len(paths), 63)
        self.assertEqual(len(CRT), 13)
        result = patch("[Setup]\nAppName=Mano Studio\n[Files]\n", paths)
        self.assertIn("MinVersion=10.0", result)
        self.assertEqual(result.count("Type: files;"), 63)
        self.assertNotIn("*", result)
        self.assertNotIn("filesandordirs", result)

    def test_existing_tls_block(self):
        entries = "\n".join(f'Type: files; Name: "{{app}}\\{p.replace("/", chr(92))}"' for p in TLS)
        text = "[Setup]\n#ifdef NativeWindowsTls\n[InstallDelete]\n" + entries + "\n#endif\n[Files]\n"
        result = patch(text, cleanup_paths(self.manifest()))
        self.assertEqual(result.count("[InstallDelete]"), 1)
        self.assertEqual(result.count("Type: files;"), 63)

    def test_reject_outside_or_wildcard(self):
        for bad in ["../ucrtbase.dll", "_internal/*", "_internal/api-ms-win-core-*.dll", "_internal/../ucrtbase.dll", "C:/Windows/ucrtbase.dll"]:
            report = self.manifest()
            report["removed"][1]["path"] = bad
            with self.assertRaises(ValueError):
                cleanup_paths(report)


if __name__ == "__main__":
    unittest.main()
