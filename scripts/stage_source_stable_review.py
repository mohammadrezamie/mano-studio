"""Stage exact verified assets on the existing private draft, never publish."""
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlencode
from zipfile import ZipFile

import verify_source_stable as stable
import prepare_qt_source_review as sources

DRAFT_ID = 460598745
REPLACEMENT_RUN = 46236608203
SOURCE_RUN = 46236726592
SOURCE_ARTIFACT = (15300201689, "00dee727d0f6aade73904918fbaec87713013bc11817a065428be07dfa23a145")
REPLACEMENTS = {
    "isolated-path": (15300511736, "b8c53344c727ba5ffe5ba0d9bddc563068dfa803422a395de14e81175f23f4d2"),
    "pre-equipped": (15299842497, "b0d8552cd495d72ca2763e29845dca951fda8b886b5585198739cc69b46cdf25"),
}
API = stable.API


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def artifact(run, pin):
    import io
    aid, expected = pin
    meta = stable.metadata(f"actions/artifacts/{aid}")
    require(meta["workflow_run"]["id"] == run and not meta["expired"] and meta["digest"] == "sha256:" + expected,
            "Artifact metadata mismatch")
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
    print("Runtime notice warnings:", json.dumps(notice["warnings"]), flush=True)
    require(stable.metadata(f"actions/runs/{REPLACEMENT_RUN}")["conclusion"] == "success", "Replacement review failed")
    for profile, record in REPLACEMENTS.items():
        with artifact(REPLACEMENT_RUN, record) as z:
            summary = json.loads(unique_leaf(z, "summary.json").decode("utf-8-sig"))
            require(summary["profile"] == profile and summary["installer_sha256"] == pin["setup_sha256"]
                    and summary["application_sha256"] == pin["application_sha256"]
                    and summary["settings_preserved"] is True and summary["document_preserved"] is True
                    and summary["legacy_tls_files_after"] == []
                    and len(set(summary["legacy_tls_files_before"])) == 7
                    and all(summary[k] == "pass" for k in ("baseline_install", "replacement_install", "replacement_runtime_smoke", "uninstall")),
                    "Replacement evidence mismatch: " + profile)
    require(stable.metadata(f"actions/runs/{SOURCE_RUN}")["conclusion"] == "success", "Source review build failed")
    source_name = "Qt-6.12.1-PySide-6.12.0-source-REVIEW-ONLY.zip"
    with artifact(SOURCE_RUN, SOURCE_ARTIFACT) as z:
        source = unique_leaf(z, source_name)
        require(stable.sha(source) == unique_leaf(z, source_name + ".sha256").decode().split()[0], "Source archive hash mismatch")
    import io
    with ZipFile(io.BytesIO(source)) as z:
        require(z.testzip() is None, "Invalid source archive")
        manifest = json.loads(z.read("MANIFEST.json"))
        require(manifest["redistribution_approved"] is False and manifest["sources"] == sources.SOURCES,
                "Wrong source review manifest")
        for name, expected in manifest["files"].items():
            require(stable.sha(z.read(name)) == expected, "Source review file mismatch: " + name)
    with stable.artifact(stable.PACKAGE) as z:
        assets = {n: z.read(n) for n in (stable.SETUP, stable.PORTABLE)}
    assets[source_name] = source
    for name, blob in list(assets.items()):
        assets[name + ".sha256"] = (stable.sha(blob) + "  " + name + "\n").encode()
    assets["QT-SOURCE-REVIEW-ONLY-stable-evidence.json"] = json.dumps({
        "pin": pin, "notice_review": notice, "replacement_run": REPLACEMENT_RUN,
        "replacement_artifacts": REPLACEMENTS, "source_review_run": SOURCE_RUN,
        "source_review_artifact": SOURCE_ARTIFACT, "public_release_approved": False,
    }, indent=2).encode()
    before = draft()
    results = {name: upload(name, data) for name, data in assets.items()}
    after = draft()
    require(after["target_commitish"] == before["target_commitish"], "Draft target changed")
    final = {a["name"]: a for a in after["assets"]}
    for name, data in assets.items():
        require(final[name]["digest"] == "sha256:" + stable.sha(data), "Final asset hash mismatch")
    (target / "stage.json").write_text(json.dumps({"release_id": DRAFT_ID, "draft": True,
        "asset_ids": results, "public_release_approved": False}, indent=2))
    # The review installer is already retained in the original build artifact.
    (target / stable.SETUP).unlink()


if __name__ == "__main__":
    main()
