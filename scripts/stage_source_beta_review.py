"""Stage the exact verified Beta2 packages and cross-version proof on its draft."""
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlencode

import verify_source_beta as beta

DRAFT_ID = 460607136
REPLACEMENT_RUN = 46260237651
REPLACEMENTS = {
    "isolated-path": (15309991052, "ca9a5c77e1d56fc57c02e839e0b224d85a9826da56950fdb7beca13fe2093a58"),
    "pre-equipped": (15310075641, "827b9d2108ea8bf6712c6bb7e743556853439256477f1f5373f3e37fb3cd5040"),
}
BASELINE_SETUP_SHA = "8c2837866ddc4e90b615766507c7e9ecffec061781b7e3f25a49cb215baa8793"
BASELINE_APP_SHA = "5c9e7523ebcf522d749fb37b9c1be838e4372ee93409423dad0369c67bb5373a"
SETUP_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-ManoStudio-Setup-v1.1.0-beta.2-r59dc-build46245722588-x64.exe"
PORTABLE_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-ManoStudio-v1.1.0-beta.2-Windows-x64-r59dc-build46245722588.zip"
EVIDENCE_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-beta2-evidence-r59dc-build46245722588.zip"
REGRESSION_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-beta2-full-regression-r59dc.zip"
MANIFEST_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-beta2-manifest-r59dc-build46245722588.json"
API = beta.common.API


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def upload(name, data):
    expected = "sha256:" + beta.common.sha(data)
    release = beta.metadata(f"releases/{DRAFT_ID}")
    require(release["draft"] is True and release["prerelease"] is True,
            "Refusing to upload outside the private Beta prerelease draft")
    existing = {a["name"]: a for a in release["assets"]}
    if name in existing:
        require(existing[name]["digest"] == expected, "Existing Beta review asset differs: " + name)
        return existing[name]["id"]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / name
        path.write_bytes(data)
        target = f"https://uploads.github.com/{API}/releases/{DRAFT_ID}/assets?" + urlencode({"name": name})
        raw = subprocess.check_output(["gh", "api", "--method", "POST", target,
            "--input", str(path), "--header", "Content-Type: application/octet-stream"])
        result = json.loads(raw)
    require(result["name"] == name and result["digest"] == expected,
            "Uploaded Beta asset digest mismatch: " + name)
    return result["id"]


def main():
    beta.main()
    target = Path("verified-beta")
    pin = json.loads((target / "pin.json").read_text())
    notice = json.loads((target / "notice-review.json").read_text())
    require(pin["source_sha"] == beta.SOURCE and pin["workflow_sha"] == beta.WORKFLOW,
            "Beta pin does not match the verified source")
    require(beta.metadata(f"actions/runs/{REPLACEMENT_RUN}")["conclusion"] == "success",
            "Beta1-to-Beta2 upgrade run did not pass")
    summaries = {}
    for profile, artifact_pin in REPLACEMENTS.items():
        with beta.artifact_for(REPLACEMENT_RUN, artifact_pin) as archive:
            names = [n for n in archive.namelist() if n.endswith("summary.json")]
            require(len(names) == 1, "Missing exact Beta upgrade summary")
            summary = json.loads(archive.read(names[0]).decode("utf-8-sig"))
        require(summary["profile"] == profile
                and summary["baseline_version"] == "1.1.0-beta.1"
                and summary["replacement_version"] == "1.1.0-beta.2"
                and summary["cross_version_upgrade_verified"] is True
                and summary["baseline_installer_sha256"] == BASELINE_SETUP_SHA
                and summary["baseline_application_sha256"] == BASELINE_APP_SHA
                and summary["installer_sha256"] == pin["setup_sha256"]
                and summary["application_sha256"] == pin["application_sha256"]
                and summary["legacy_tls_files_before"] == []
                and summary["legacy_tls_files_after"] == []
                and summary["host_dll_cleanup_verified"] is True
                and summary["host_dll_files_after"] == []
                and len(summary["host_dll_files_before"]) == 43
                and summary["settings_preserved"] is True
                and summary["document_preserved"] is True
                and summary["bare_os_verified"] is False
                and summary["interactive_visual_verified"] is False
                and all(summary[k] == "pass" for k in ("baseline_install", "replacement_install",
                                                       "replacement_runtime_smoke", "uninstall")),
                "Beta cross-version replacement evidence mismatch: " + profile)
        summaries[profile] = summary
    release = beta.metadata(f"releases/{DRAFT_ID}")
    require(release["draft"] is True and release["prerelease"] is True,
            "Beta draft state changed; refusing to stage")
    source_asset = next((a for a in release["assets"] if a["name"] == beta.SOURCE_BUNDLE_NAME), None)
    require(source_asset and source_asset["digest"] == "sha256:" + beta.SOURCE_BUNDLE_SHA,
            "Corresponding-source bundle is missing from the Beta draft")
    evidence_blob = beta.api(f"actions/artifacts/{beta.EVIDENCE[0]}/zip")
    regression_blob = beta.api(f"actions/artifacts/{beta.FULL_REGRESSION[0]}/zip")
    require(beta.common.sha(evidence_blob) == beta.EVIDENCE[1], "Beta visual evidence artifact hash mismatch")
    require(beta.common.sha(regression_blob) == beta.FULL_REGRESSION[1], "Beta full regression artifact hash mismatch")
    setup_blob = (target / beta.SETUP).read_bytes()
    portable_blob = (target / beta.PORTABLE).read_bytes()
    translator_blob = (target / "rtl_translator.py").read_bytes()
    require(beta.common.sha(translator_blob) == pin["rtl_translator_sha256"],
            "Standalone Beta converter hash mismatch")
    assets = {
        SETUP_ASSET_NAME: setup_blob,
        PORTABLE_ASSET_NAME: portable_blob,
        EVIDENCE_ASSET_NAME: evidence_blob,
        REGRESSION_ASSET_NAME: regression_blob,
        "rtl_translator.py": translator_blob,
    }
    manifest = json.dumps({
        "pin": pin,
        "notice_review": notice,
        "upgrade_run": REPLACEMENT_RUN,
        "upgrade_profiles": summaries,
        "baseline": {"version": "1.1.0-beta.1", "setup_sha256": BASELINE_SETUP_SHA,
                     "application_sha256": BASELINE_APP_SHA},
        "source_bundle_sha256": beta.SOURCE_BUNDLE_SHA,
        "public_release_approved": False,
        "redistribution_approved": False,
        "bare_os_verified": False,
        "interactive_visual_verified": False,
    }, indent=2).encode("utf-8")
    assets[MANIFEST_ASSET_NAME] = manifest
    for name, blob in list(assets.items()):
        assets[name + ".sha256"] = (beta.common.sha(blob) + "  " + name + "\n").encode("ascii")
    before = release["target_commitish"]
    results = {name: upload(name, blob) for name, blob in assets.items()}
    after = beta.metadata(f"releases/{DRAFT_ID}")
    require(after["target_commitish"] == before and after["draft"] is True,
            "Beta draft changed during staging")
    final = {a["name"]: a for a in after["assets"]}
    for name, blob in assets.items():
        require(final[name]["digest"] == "sha256:" + beta.common.sha(blob),
                "Staged Beta asset hash mismatch: " + name)
    (target / "stage.json").write_text(json.dumps({
        "release_id": DRAFT_ID, "draft": True, "prerelease": True,
        "asset_ids": results, "public_release_approved": False,
        "redistribution_approved": False,
    }, indent=2), encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
