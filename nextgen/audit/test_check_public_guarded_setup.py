from copy import deepcopy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from check_guarded_setup_payload import AGREEMENT, APP, RUNTIME
from check_public_guarded_setup import API, GITHUB, parse_json, select_assets, verify


def as_pin(data):
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


class PublicGuardedSetupTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.runtime = self.root / "vendor.exe"
        self.runtime.write_bytes(b"separate runtime reference")
        self.name = "ManoStudio-Setup-v1.1.0-beta.3-x64.exe"
        self.checksum = self.name + ".sha256"
        self.mpl = "notices/mpl-source/option-ext-0.2.0.crate"
        member_bytes = {
            AGREEMENT: b"exact notice", self.mpl: b"exact source archive",
            RUNTIME: self.runtime.read_bytes(), APP: b"exact application",
        }
        members = {path: as_pin(data) for path, data in member_bytes.items()}
        setup_bytes = b"reviewed Setup fixture"
        setup = as_pin(setup_bytes)
        self.review = {
            "schema": 1, "channel": "beta", "version": "1.1.0-beta.3", "release_id": 25,
            "source_commit": "a" * 40, "source_checkout": "b" * 40, "source_tree": "c" * 40,
            "payload_pins": {"setup": setup, "members": members},
        }
        self.receipt = {
            "schema": 1, **{key: self.review[key] for key in
                            ("source_commit", "source_checkout", "source_tree", "channel", "version")},
            "original_independent_byte_audit": {
                "schema": 1, "head": self.review["source_commit"], "checkout": self.review["source_checkout"],
                "tree": self.review["source_tree"], "channel": "beta", "version": "1.1.0-beta.3",
                "setup_bytes": setup["bytes"], "setup_sha256": setup["sha256"],
                "verified_members": {path.rsplit("/", 1)[-1]: pin for path, pin in members.items()},
            },
            "owner_publication_decision": {"manual_publication_authorized": True},
        }
        files = {
            self.name: setup_bytes, self.checksum: f"{setup['sha256']}  {self.name}\n".encode(),
            "qualification.json": json.dumps(self.receipt).encode(), "Evergreen-Agreement.txt": member_bytes[AGREEMENT],
            "option-ext-0.2.0.crate": member_bytes[self.mpl],
        }
        tag = "v1.1.0-beta.3"
        self.release = {"id": 25, "draft": False, "prerelease": True, "tag_name": tag,
                        "target_commitish": "a" * 40, "html_url": f"{GITHUB}/releases/tag/{tag}", "assets": []}
        self.tag = {"ref": f"refs/tags/{tag}", "url": f"{API}/git/refs/tags/{tag}",
                    "object": {"sha": "a" * 40, "type": "commit", "url": f"{API}/git/commits/" + "a" * 40}}
        self.review["asset_pins"] = {}
        for ident, (name, data) in enumerate(files.items(), 51):
            pin = as_pin(data)
            self.review["asset_pins"][name] = {"id": ident, **pin}
            self.release["assets"].append({
                "name": name, "id": ident, "size": pin["bytes"], "digest": "sha256:" + pin["sha256"],
                "state": "uploaded", "browser_download_url": f"{GITHUB}/releases/download/{tag}/{name}",
            })
            (self.root / name).write_bytes(data)

    def revise_companion(self, name, data):
        """Model a separately consistent receipt whose cross-binding is incorrect."""
        pin = as_pin(data)
        self.review["asset_pins"][name].update(pin)
        a = next(a for a in self.release["assets"] if a["name"] == name)
        a.update(size=pin["bytes"], digest="sha256:" + pin["sha256"])
        (self.root / name).write_bytes(data)

    def verify_local(self, inspect_setup, checkout):
        with patch("check_public_guarded_setup.trusted_git"),                 patch("check_public_guarded_setup.check_git_source", checkout),                 patch("check_public_guarded_setup.inspect", inspect_setup):
            return verify(self.root, self.root, self.runtime, self.root / "archive-reader",
                          self.release, self.tag, self.review)

    def test_exact_receipt_closes_no_release_or_runtime_trust_gate(self):
        with patch("check_public_guarded_setup.inspect") as unpack,                 patch("check_public_guarded_setup.check_git_source") as checkout:
            unpack.return_value = {"static_payload_verified": True}
            checkout.return_value = "pr_merge_of_expected_head"
            self.release["assets"].reverse()
            receipt = self.verify_local(unpack, checkout)
        unpack.assert_called_once_with(self.root / self.name, self.root / "archive-reader",
                                       self.review["payload_pins"])
        self.assertTrue(receipt["embedded_runtime_matches_supplied_reference"])
        self.assertEqual(len(receipt["public_manual_assets"]), 5)
        for key in ("runtime_source_or_signature_authenticated", "publisher_assent_verified",
                    "native_windows_offline_acceptance_verified", "upgrade_rollback_verified",
                    "publication_approved", "automatic_install_approved"):
            self.assertIs(receipt[key], False)

    def test_release_identity_changes_fail_before_archive_reader(self):
        for key, value in (("id", True), ("id", 26), ("draft", True), ("prerelease", 1),
                           ("tag_name", "v1.0.1"), ("target_commitish", "b" * 40),
                           ("html_url", "https://example.invalid/release")):
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                select_assets({**self.release, key: value}, self.tag, self.review)
        with self.assertRaises(ValueError):
            select_assets(self.release, {**self.tag, "object": {**self.tag["object"], "type": "tag"}}, self.review)

    def test_mixed_or_replaced_companions_are_rejected(self):
        for change in ({"id": 999}, {"state": "new"}, {"digest": None}, {"size": True},
                       {"browser_download_url": f"{GITHUB}/wrong-name"}, {"name": self.name.upper()}):
            invalid = deepcopy(self.release)
            invalid["assets"][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                select_assets(invalid, self.tag, self.review)
        duplicate = {**self.release["assets"][0], "id": 999, "name": self.name.upper() + "."}
        with self.assertRaisesRegex(ValueError, "ambiguous"):
            select_assets({**self.release, "assets": self.release["assets"] + [duplicate]}, self.tag, self.review)

    def test_pin_mismatch_between_gallery_notice_and_embedded_notice(self):
        altered = deepcopy(self.review)
        altered["asset_pins"]["Evergreen-Agreement.txt"]["sha256"] = "f" * 64
        with self.assertRaisesRegex(ValueError, "packaged member pins disagree"):
            select_assets(self.release, self.tag, altered)

    def test_checksum_with_correct_digest_but_wrong_name_or_two_lines_fails(self):
        original = (self.root / self.checksum).read_bytes()
        for raw in (original.replace(self.name.encode(), b"Another.exe"), original * 2):
            self.revise_companion(self.checksum, raw)
            with patch("check_public_guarded_setup.inspect") as unpack,                     patch("check_public_guarded_setup.check_git_source") as checkout,                     self.assertRaisesRegex(ValueError, "must name this exact Setup"):
                self.verify_local(unpack, checkout)
            unpack.assert_not_called()

    def test_receipt_must_bind_actual_checkout_and_each_member(self):
        for key, label in (("checkout", "0" * 40), ("verified_members", {}), ("setup_bytes", 1)):
            changed = deepcopy(self.receipt)
            changed["original_independent_byte_audit"][key] = label
            self.revise_companion("qualification.json", json.dumps(changed).encode())
            with patch("check_public_guarded_setup.inspect") as unpack,                     patch("check_public_guarded_setup.check_git_source") as checkout,                     self.assertRaisesRegex(ValueError, "does not bind"):
                self.verify_local(unpack, checkout)
            unpack.assert_not_called()

    def test_runtime_file_is_checked_before_nsis_reader(self):
        self.runtime.write_bytes(b"wrong runtime")
        with patch("check_public_guarded_setup.inspect") as unpack,                 patch("check_public_guarded_setup.check_git_source") as checkout,                 self.assertRaisesRegex(ValueError, "Runtime reference does not match"):
            self.verify_local(unpack, checkout)
        unpack.assert_not_called()

    def test_same_size_companion_tampering_is_not_accepted(self):
        path = self.root / "Evergreen-Agreement.txt"
        path.write_bytes(b"x" * path.stat().st_size)
        with patch("check_public_guarded_setup.inspect") as unpack,                 patch("check_public_guarded_setup.check_git_source") as checkout,                 self.assertRaisesRegex(ValueError, "Local companion digest differs"):
            self.verify_local(unpack, checkout)
        unpack.assert_not_called()

    def test_duplicate_keys_and_nonfinite_values_are_not_accepted(self):
        for data in (b'{"release":{"id":1,"id":2}}', b'{"value":NaN}'):
            with self.subTest(data=data), self.assertRaises(ValueError):
                parse_json(data)


if __name__ == "__main__":
    unittest.main()
