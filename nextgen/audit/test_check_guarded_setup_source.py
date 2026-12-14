import copy
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

import check_guarded_setup_source as gate


def fixture(channel="beta", version="1.1.0-beta.4"):
    product = "Mano Studio Gen2" + (" Beta" if channel == "beta" else "")
    cfg = {
        "identifier": "io.manostudio.gen2" + (".beta" if channel == "beta" else ""),
        "productName": product,
        "version": version,
        "bundle": {
            "active": True, "targets": ["nsis"],
            "windows": {
                "nsis": {"template": gate.TEMPLATE_REF, "installMode": "currentUser", "startMenuFolder": product},
                "webviewInstallMode": {"type": "offlineInstaller", "silent": True},
            },
            "licenseFile": gate.AGREEMENT_REF, "resources": {"notices/": "notices/"},
        },
    }
    if channel == "beta":
        cfg["plugins"] = {"updater": {"pubkey": "", "endpoints": [], "requireSignedVersion": True, "allowDowngrades": False}}
    files = {
        gate.CONFIG: json.dumps(cfg).encode(),
        gate.MANIFEST: f'[package]\nname = "{gate.APP_NAME}"\nversion = "{version}"\n'.encode(),
        gate.LOCK: f'[[package]]\nname = "{gate.APP_NAME}"\nversion = "{version}"\n'.encode(),
        gate.GUARDED_TEMPLATE: b"synthetic immutable template",
        gate.AGREEMENT: b"synthetic immutable terms for tests only",
    }
    pins = dict(channel=channel, version=version,
                template_sha256=hashlib.sha256(files[gate.GUARDED_TEMPLATE]).hexdigest(),
                agreement_sha256=hashlib.sha256(files[gate.AGREEMENT]).hexdigest())
    return files, pins


class GuardedSourceTests(unittest.TestCase):
    def test_two_channels_result_is_only_source_preflight(self):
        for channel, version in (("stable", "1.0.2"), ("beta", "1.1.0-beta.4")):
            with self.subTest(channel=channel):
                files, policy = fixture(channel, version)
                result = gate.verify_files(files.__getitem__, **policy)
                self.assertTrue(result["source_preflight_passed"])
                self.assertEqual(result["channel"], channel)
                for key in ("publication_approved", "publisher_assent_verified", "built_payload_verified",
                            "clean_offline_windows_acceptance_verified", "automatic_install_approved"):
                    self.assertIs(result[key], False)

    def test_refuses_cross_channel_or_disguised_preview_version(self):
        files, policy = fixture()
        for version in ("1.1.0", "1.1.0-beta.0", "01.1.0-beta.4", "1.1.0-beta.4+staged"):
            with self.subTest(version=version), self.assertRaisesRegex(ValueError, "channel"):
                gate.verify_files(files.__getitem__, **{**policy, "version": version})
        with self.assertRaisesRegex(ValueError, "identities"):
            gate.verify_files(files.__getitem__, **{**policy, "version": "1.1.0-beta.5"})

    def test_refuses_relabelled_stock_or_network_installer_and_missing_notices(self):
        files, policy = fixture()
        origin = json.loads(files[gate.CONFIG])
        changes = (
            (lambda cfg: cfg["bundle"]["windows"]["nsis"].pop("template"), "Stock"),
            (lambda cfg: cfg["bundle"]["windows"]["webviewInstallMode"].update(type="downloadBootstrapper"), "Stock"),
            (lambda cfg: cfg["bundle"].pop("licenseFile"), "agreement"),
            (lambda cfg: cfg["bundle"].pop("resources"), "notices"),
            (lambda cfg: cfg["bundle"].update(resources=["notices/"]), "configuration object"),
            (lambda cfg: cfg["bundle"]["windows"]["nsis"].update(installMode="perMachine"), "current-user"),
            (lambda cfg: cfg["bundle"].update(createUpdaterArtifacts=True), "Manual-only"),
            (lambda cfg: cfg["plugins"]["updater"].update(endpoints=["https://example.invalid/update"]), "configuration"),
        )
        for alter, expected in changes:
            with self.subTest(expected=expected), self.assertRaisesRegex(ValueError, expected):
                cfg = copy.deepcopy(origin)
                alter(cfg)
                gate.verify_files({**files, gate.CONFIG: json.dumps(cfg).encode()}.__getitem__, **policy)

    def test_rejects_duplicate_config_or_mismatched_reviewed_source_pins(self):
        files, policy = fixture()
        for path, defect in ((gate.GUARDED_TEMPLATE, "template"), (gate.AGREEMENT, "Agreement")):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, defect):
                gate.verify_files({**files, path: files[path] + b"\n"}.__getitem__, **policy)
        files[gate.CONFIG] = b'{"version":"0.2.0",' + files[gate.CONFIG][1:]
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            gate.verify_files(files.__getitem__, **policy)

    def test_reads_immutable_git_tree_not_dirty_worktree(self):
        files, policy = fixture()
        with tempfile.TemporaryDirectory() as path:
            root = Path(path)
            def cmd(*args):
                return subprocess.run(["git", "-C", path, *args], check=True, capture_output=True, text=True).stdout.strip()
            cmd("init")
            for name, value in files.items():
                target = root / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(value)
            cmd("add", "--all")
            cmd("-c", "user.name=Audit fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "Synthetic source")
            checkout, tree = cmd("rev-parse", "HEAD"), cmd("rev-parse", "HEAD^{tree}")
            (root / gate.CONFIG).write_text("{}")
            result = gate.verify_checkout(root, checkout, tree, **policy)
            self.assertEqual(result["checkout"], checkout)
            self.assertEqual(result["tree"], tree)
            with self.assertRaisesRegex(ValueError, "selected tree"):
                gate.verify_checkout(root, checkout, "0" * 40, **policy)


if __name__ == "__main__":
    unittest.main()
