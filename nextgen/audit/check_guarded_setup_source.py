"""Read-only preflight for a versioned, manual-download Windows Setup source.

Supply the selected immutable checkout and independently reviewed source pins.
This cannot qualify a built artifact, approve terms, sign or publish anything.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tomllib

from gen2_candidate_pair import require, trusted_git

CONFIG = "nextgen/desktop/src-tauri/tauri.conf.json"
MANIFEST = "nextgen/desktop/src-tauri/Cargo.toml"
LOCK = "nextgen/desktop/src-tauri/Cargo.lock"
GUARDED_TEMPLATE = "nextgen/release-checks/evergreen-guard/guarded-installer.nsi"
AGREEMENT = "nextgen/workbench/src/evergreen-review.txt"
TEMPLATE_REF = "../../release-checks/evergreen-guard/guarded-installer.nsi"
AGREEMENT_REF = "../../workbench/src/evergreen-review.txt"
APP_NAME = "mano-studio-gen2"
CHANNELS = {
    "stable": ("io.manostudio.gen2", "Mano Studio Gen2", ""),
    "beta": ("io.manostudio.gen2.beta", "Mano Studio Gen2 Beta", r"-beta\.(?:[1-9][0-9]*)"),
}
SEMVER_BASE = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
MAX_SOURCE_BYTES = 2 * 1024 * 1024


def digest(data):
    return hashlib.sha256(data).hexdigest()


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate Tauri configuration key: " + key)
        result[key] = value
    return result


def object_field(value, label):
    require(isinstance(value, dict), label + " must be a configuration object")
    return value


def verify_files(read, *, channel, version, template_sha256, agreement_sha256):
    require(channel in CHANNELS, "Choose Stable or Beta explicitly")
    app_id, product, suffix = CHANNELS[channel]
    require(re.fullmatch(SEMVER_BASE + suffix, version) is not None, "Version does not belong to the requested channel")
    require(all(re.fullmatch(r"[a-f0-9]{64}", x) for x in (template_sha256, agreement_sha256)),
            "Supply full independently reviewed source SHA-256 pins")
    cfg = object_field(json.loads(read(CONFIG), object_pairs_hook=unique_object), "Tauri root")
    package = tomllib.loads(read(MANIFEST).decode("utf-8"))["package"]
    packages = tomllib.loads(read(LOCK).decode("utf-8"))["package"]
    bundle = object_field(cfg["bundle"], "Bundle")
    windows = object_field(bundle["windows"], "Windows bundle")
    nsis = object_field(windows["nsis"], "NSIS")
    require((cfg["identifier"], cfg["productName"], nsis["startMenuFolder"]) == (app_id, product, product),
            "Installer identity or Start menu folder does not match the release channel")
    require(cfg["version"] == package["version"] == version
            and package["name"] == APP_NAME
            and [p["version"] for p in packages if p["name"] == APP_NAME] == [version],
            "Tauri, Rust package and locked application identities do not agree")
    require(bundle.get("active") is True and bundle.get("targets") == ["nsis"]
            and nsis.get("installMode") == "currentUser",
            "Source must configure an explicit current-user NSIS Setup")
    require(windows.get("webviewInstallMode") == {"type": "offlineInstaller", "silent": True}
            and nsis.get("template") == TEMPLATE_REF,
            "Stock or network-dependent Setup is not the reviewed offline configuration")
    require(bundle.get("licenseFile") == AGREEMENT_REF, "Setup does not reference the required agreement source")
    require(object_field(bundle.get("resources", {}), "Bundle resources").get("notices/") == "notices/", "Setup does not stage the notices directory")
    require(bundle.get("createUpdaterArtifacts", False) is False, "Manual-only Setup must not generate updater artifacts")
    plugins = object_field(cfg.get("plugins", {}), "Plugins")
    if "updater" in plugins:
        updater = object_field(plugins["updater"], "Updater")
        require(updater.get("pubkey") == "" and updater.get("endpoints") == []
                and updater.get("requireSignedVersion") is True and updater.get("allowDowngrades") is False,
                "Update configuration is not closed for manual-only Setup")
    template, agreement = read(GUARDED_TEMPLATE), read(AGREEMENT)
    require(template and digest(template) == template_sha256, "Guarded installer template does not match the reviewed pin")
    require(agreement and digest(agreement) == agreement_sha256, "Agreement source does not match the reviewed pin")
    return {
        "channel": channel, "version": version, "identifier": app_id,
        "template_source_sha256": template_sha256, "agreement_source_sha256": agreement_sha256,
        "source_preflight_passed": True, "publication_approved": False,
        "built_payload_verified": False, "publisher_assent_verified": False,
        "clean_offline_windows_acceptance_verified": False, "automatic_install_approved": False,
    }


def verify_checkout(source_repo, checkout, tree, **policy):
    require(all(re.fullmatch(r"[a-f0-9]{40}", x) for x in (checkout, tree)),
            "Supply full immutable checkout and tree SHA-1 IDs")
    git = trusted_git(source_repo)
    require(git("cat-file", "-t", checkout).strip() == b"commit", "Reviewed checkout is not a commit")
    require(git("rev-parse", checkout + "^{tree}").strip().decode("ascii") == tree,
            "Reviewed checkout does not have the selected tree")

    def read(path):
        spec = checkout + ":" + path
        require(git("cat-file", "-t", spec).strip() == b"blob", "Expected a committed source file: " + path)
        require(int(git("cat-file", "-s", spec)) <= MAX_SOURCE_BYTES, "Source input exceeds review limit: " + path)
        return git("cat-file", "blob", spec)

    return {"schema": 1, "checkout": checkout, "tree": tree, **verify_files(read, **policy)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-repo", required=True, type=Path)
    parser.add_argument("--checkout", required=True)
    parser.add_argument("--tree", required=True)
    parser.add_argument("--channel", choices=CHANNELS, required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--template-sha256", required=True)
    parser.add_argument("--agreement-sha256", required=True)
    try:
        report = verify_checkout(**vars(parser.parse_args()))
    except (OSError, ValueError, TypeError, KeyError) as error:
        parser.exit(1, f"Guarded Setup source preflight failed: {error}\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
