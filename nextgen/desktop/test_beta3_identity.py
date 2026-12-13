"""Offline frozen Beta 3 identity checks; does not grant release approval."""
import json
from pathlib import Path
import tomllib
import unittest

ROOT = Path(__file__).resolve().parent
VERSION = "1.1.0-beta.3"

class Beta3IdentityTests(unittest.TestCase):
    def test_exact_native_identity_and_closed_update_gate(self):
        cfg = json.loads((ROOT / "src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
        cargo = tomllib.loads((ROOT / "src-tauri/Cargo.toml").read_text(encoding="utf-8"))
        lock = tomllib.loads((ROOT / "src-tauri/Cargo.lock").read_text(encoding="utf-8"))
        self.assertEqual(cfg["version"], VERSION)
        self.assertEqual(cargo["package"]["version"], VERSION)
        self.assertEqual([p["version"] for p in lock["package"] if p["name"] == "mano-studio-gen2"], [VERSION])
        self.assertEqual(cfg["identifier"], "io.manostudio.gen2.beta")
        self.assertEqual(cfg["productName"], "Mano Studio Gen2 Beta")
        self.assertEqual(cfg["bundle"]["windows"]["nsis"]["startMenuFolder"], "Mano Studio Gen2 Beta")
        self.assertEqual(cfg["bundle"]["windows"]["webviewInstallMode"], {"type":"offlineInstaller","silent":True})
        self.assertEqual(cfg["plugins"]["updater"]["pubkey"], "")
        self.assertEqual(cfg["plugins"]["updater"]["endpoints"], [])
        self.assertTrue(cfg["plugins"]["updater"]["requireSignedVersion"])
        self.assertFalse(cfg["plugins"]["updater"]["allowDowngrades"])
        self.assertIn("fn package_qualified() -> bool { false }", (ROOT / "src-tauri/src/updater.rs").read_text(encoding="utf-8"))
        self.assertIn("cargo:rustc-env=MANO_RELEASE_CHANNEL=beta", (ROOT / "src-tauri/build.rs").read_text(encoding="utf-8"))
        self.assertIn('updaterStatus.app_version!=="'+VERSION+'"', (ROOT / "desktop-ready.mjs").read_text(encoding="utf-8"))

if __name__ == "__main__":
    unittest.main()
