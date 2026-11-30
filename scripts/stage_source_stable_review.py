"""Stage exact latest Stable assets on its private draft; never publish."""
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlencode
from zipfile import ZipFile

import verify_source_stable as stable
import prepare_qt_source_review as sources

DRAFT_ID = 460598745
REPLACEMENT_RUN = 46261539394
SOURCE_RUN = 46261562205
SOURCE_ARTIFACT = (15310306430, "4063ca7e97e897b166730744b12d4add2a78d3ab41a5c70aeacfd8d2ae50e1bc")
REPLACEMENTS = {
    "isolated-path": (15310646170, "9732105c7d5f9339c5480a12b22a9de0e8213bbc522d3662126e8953ef44a982"),
    "pre-equipped": (15310785235, "7faad378f0de5c775e91a0a047fd22defe0c46c99da19d2ebbef3691012376f0"),
}
SOURCE_INNER_NAME = "Qt-6.12.1-PySide-6.12.0-source-REVIEW-ONLY.zip"
SOURCE_ASSET_NAME = "Qt-6.12.1-PySide-6.12.0-source-with-CPython-libffi-licenses-build46260948717-REVIEW-ONLY.zip"
SETUP_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-ManoStudio-Setup-v1.0.0-r31f070-build46260948717-x64.exe"
PORTABLE_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-ManoStudio-v1.0.0-Windows-x64-r31f070-build46260948717.zip"
EVIDENCE_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-stable-evidence-r31f070-build46260948717.zip"
MANIFEST_ASSET_NAME = "QT-SOURCE-REVIEW-ONLY-stable-manifest-r31f070-build46260948717-visual.json"
API = stable.API


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def artifact(run, pin):
    import io
    aid, expected = pin
    meta = stable.metadata(f"actions/artifacts/{aid}")
    require(meta["workflow_run"]["id"] == run and not meta["expired"]
            and meta["digest"] == "sha256:" + expected, "Artifact metadata mismatch")
    data = stable.api(f"actions/artifacts/{aid}/zip")
    require(stable.sha(data) == expected, "Artifact archive mismatch")
    z = ZipFile(io.BytesIO(data))
    require(z.testzip() is None and len(set(z.namelist())) == len(z.namelist()), "Invalid artifact")
    return z


def unique_leaf(z, name):
    matches = [n for n in z.namelist() if n.rsplit("/", 1)[-1] == name]
    require(len(matches) == 1, "Expected exactly one " + name)
    return z.read(matches[0])


def draft():
    record = stable.metadata(f"releases/{DRAFT_ID}")
    require(record["id"] == DRAFT_ID and record["draft"] is True and record["prerelease"] is False,
            "Stable release is not the expected private draft")
    return record


def upload(name, data):
    expected = "sha256:" + stable.sha(data)
    existing = {a["name"]: a for a in draft()["assets"]}
    if name in existing:
        require(existing[name]["digest"] == expected, "Existing review asset differs: " + name)
        return existing[name]["id"]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / name
        path.write_bytes(data)
        target = f"https://uploads.github.com/{API}/releases/{DRAFT_ID}/assets?" + urlencode({"name": name})
        raw = subprocess.check_output(["gh", "api", "--method", "POST", target,
            "--input", str(path), "--header", "Content-Type: application/octet-stream"])
        result = json.loads(raw)
        require(result["name"] == name and result["digest"] == expected, "Uploaded asset mismatch")
        return result["id"]


def main():
    stable.main()
    target = Path("verified-stable")
    pin = json.loads((target / "pin.json").read_text())
    notice = json.loads((target / "notice-review.json").read_text())
    require(pin["source_sha"] == stable.SOURCE and pin["workflow_sha"] == stable.WORKFLOW,
            "Stable pin does not match latest reviewed source")
    require(stable.metadata(f"actions/runs/{REPLACEMENT_RUN}")["conclusion"] == "success",
            "Replacement review failed")
    replacement_summaries = {}
    for profile, record in REPLACEMENTS.items():
        with artifact(REPLACEMENT_RUN, record) as z:
            summary = json.loads(unique_leaf(z, "summary.json").decode("utf-8-sig"))
            require(summary["profile"] == profile and summary["installer_sha256"] == pin["setup_sha256"]
                    and summary["application_sha256"] == pin["application_sha256"]
                    and summary["settings_preserved"] is True and summary["document_preserved"] is True
                    and summary["legacy_tls_files_after"] == []
                    and summary["host_dll_cleanup_verified"] is True
                    and summary["host_dll_files_after"] == []
                    and len(summary["host_dll_files_before"]) == 43
                    and len(set(summary["legacy_tls_files_before"])) == 7
                    and all(summary[k] == "pass" for k in ("baseline_install", "replacement_install", "replacement_runtime_smoke", "uninstall"))
                    and summary["bare_os_verified"] is False
                    and summary["interactive_visual_verified"] is False
                    and summary["cross_version_upgrade_verified"] is False,
                    "Replacement evidence mismatch: " + profile)
            replacement_summaries[profile] = summary
    require(stable.metadata(f"actions/runs/{SOURCE_RUN}")["conclusion"] == "success",
            "Corresponding-source review build failed")
    with artifact(SOURCE_RUN, SOURCE_ARTIFACT) as z:
        source = unique_leaf(z, SOURCE_INNER_NAME)
        require(stable.sha(source) == unique_leaf(z, SOURCE_INNER_NAME + ".sha256").decode().split()[0],
                "Source archive hash mismatch")
    import io
    with ZipFile(io.BytesIO(source)) as z:
        require(z.testzip() is None, "Invalid source archive")
        manifest = json.loads(z.read("MANIFEST.json"))
        require(manifest["redistribution_approved"] is False and manifest["sources"] == sources.SOURCES,
                "Wrong source review manifest")
        expected_licenses = {
            "CPython-3.14.10": ("python/cpython", "b703b2c5e704341d61e367b9b940b77ed11dded0"),
            "libffi-3.4.4": ("python/cpython-source-deps", "73b247f34ef3ae1859b8c2c34d321d34ebc5db15"),
        }
        require({k: (v["repository"], v["commit"]) for k, v in manifest["runtime_license_sources"].items()} == expected_licenses,
                "Pinned CPython/libffi license source mismatch")
        for name, expected in manifest["files"].items():
            require(stable.sha(z.read(name)) == expected, "Source review file mismatch: " + name)
    with stable.artifact(stable.PACKAGE) as z:
        setup_blob = z.read(stable.SETUP)
        portable_blob = z.read(stable.PORTABLE)
    evidence_blob = stable.api(f"actions/artifacts/{stable.EVIDENCE[0]}/zip")
    require(stable.sha(evidence_blob) == stable.EVIDENCE[1], "Stable evidence archive digest mismatch")
    translator_blob = (target / "rtl_translator.py").read_bytes()
    require(stable.sha(translator_blob) == pin["rtl_translator_sha256"],
            "Standalone converter file hash mismatch")
    assets = {
        SETUP_ASSET_NAME: setup_blob,
        PORTABLE_ASSET_NAME: portable_blob,
        SOURCE_ASSET_NAME: source,
        EVIDENCE_ASSET_NAME: evidence_blob,
        "rtl_translator.py": translator_blob,
    }
    manifest_data = json.dumps({
        "source_pin": pin,
        "notice_review": notice,
        "visual_evidence": pin["visual_evidence"],
        "replacement_run": REPLACEMENT_RUN,
        "replacement_profiles": replacement_summaries,
        "source_review_run": SOURCE_RUN,
        "source_review_artifact": SOURCE_ARTIFACT,
        "public_release_approved": False,
        "redistribution_approved": False,
        "bare_os_verified": False,
        "interactive_visual_verified": False,
    }, indent=2).encode("utf-8")
    assets[MANIFEST_ASSET_NAME] = manifest_data
    for name, blob in list(assets.items()):
        assets[name + ".sha256"] = (stable.sha(blob) + "  " + name + "\n").encode("ascii")
    before = draft()
    results = {name: upload(name, data) for name, data in assets.items()}
    after = draft()
    require(after["target_commitish"] == before["target_commitish"], "Draft target changed")
    final = {a["name"]: a for a in after["assets"]}
    for name, data in assets.items():
        require(final[name]["digest"] == "sha256:" + stable.sha(data), "Final asset hash mismatch")
    (target / "stage.json").write_text(json.dumps({
        "release_id": DRAFT_ID, "draft": True, "asset_ids": results,
        "public_release_approved": False, "redistribution_approved": False,
    }, indent=2), encoding="utf-8")
    (target / stable.SETUP).unlink()


if __name__ == "__main__":
    main()
