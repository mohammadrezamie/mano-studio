"""Stage reviewed test downloads on existing drafts with exact-byte checks."""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import tempfile
from urllib.parse import urlencode
from zipfile import ZipFile

REPOSITORY = "mohammadrezamie/mano-studio"
API = f"repos/{REPOSITORY}"
DRAFTS = {
    "stable": (460598745, "1.0.0", "WORKBENCH-COMPACT-REVIEW-ONLY"),
    "beta": (460607136, "1.1.0-beta.1", "TLS-UPGRADE-REVIEW-ONLY"),
}


def gh_api(path, *options):
    return subprocess.check_output(["gh", "api", *options, path])


def metadata(path):
    return json.loads(gh_api(path))


def require(condition, explanation):
    if not condition:
        raise ValueError(explanation)


def check_draft(release_id, beta):
    draft = metadata(f"{API}/releases/{release_id}")
    require(draft["id"] == release_id and draft["draft"] is True
            and draft["prerelease"] is beta, "Release identity or visibility changed")
    return {asset["name"]: asset for asset in draft["assets"]}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fetch_artifact(artifact_id, run_id, sha256):
    artifact = metadata(f"{API}/actions/artifacts/{artifact_id}")
    require(artifact["workflow_run"]["id"] == run_id and artifact["expired"] is False
            and artifact["digest"] == "sha256:" + sha256, "Unexpected artifact identity")
    raw = gh_api(f"{API}/actions/artifacts/{artifact_id}/zip")
    require(digest(raw) == sha256, "Artifact digest mismatch")
    return raw


def verify_replacement(args, setup_hash, application_hash):
    run = metadata(f"{API}/actions/runs/{args.replacement_run}")
    require(run["conclusion"] == "success", "Replacement review did not pass")
    raw = fetch_artifact(args.replacement_artifact, args.replacement_run, args.replacement_sha256)
    with ZipFile(io.BytesIO(raw)) as reports:
        summary = json.loads(reports.read("summary.json").decode("utf-8-sig"))
    require(summary["installer_sha256"] == setup_hash
            and summary["application_sha256"] == application_hash
            and summary["profile"] == "isolated-path"
            and len(set(summary["legacy_tls_files_before"])) == 7
            and summary["legacy_tls_files_after"] == []
            and summary["settings_preserved"] is True
            and summary["document_preserved"] is True
            and all(summary[key] == "pass" for key in (
                "baseline_install", "replacement_install", "replacement_runtime_smoke", "uninstall"
            )), "Replacement review does not match the candidate")


def reviewed_files(args, setup, portable, prefix):
    run = metadata(f"{API}/actions/runs/{args.run}")
    require(run["conclusion"] == "success" and run["head_sha"] == args.source,
            "Build run did not complete successfully for the expected source")
    raw = fetch_artifact(args.artifact, args.run, args.outer_sha256)
    with ZipFile(io.BytesIO(raw)) as archive:
        require(archive.testzip() is None and len(set(archive.namelist())) == len(archive.namelist()),
                "Artifact failed ZIP validation")
        require(archive.read("commit.txt").decode("utf-8-sig").strip() == args.source,
                "Artifact source marker differs")
        for name in ("portable-windows.txt", "portable-offscreen.txt", "mano-smoke.txt"):
            require(archive.read(name).decode("utf-8-sig").strip() == "PASS",
                    f"Missing successful test: {name}")
        installed = json.loads(archive.read("mano-installed-payload.json").decode("utf-8-sig"))
        require(installed["result"] == "PASS", "Installed payload did not match")
        reconciliation = json.loads(archive.read("exact-payload.json"))
        require(reconciliation["matching_qt_entries"] > 0
                and reconciliation["verified_notice_records"] >= 200
                and reconciliation["public_release_approved"] is False,
                "Missing review-only notice reconciliation")
        files = {}
        for name in (setup, portable):
            content = archive.read(name)
            actual = digest(content)
            checksum = archive.read(name + ".sha256").decode("utf-8-sig").split()[0]
            require(actual == checksum, f"Digest mismatch: {name}")
            staged_name = f"{prefix}-{name}"
            files[staged_name] = content
            files[staged_name + ".sha256"] = f"{actual}  {staged_name}\n".encode()
        setup_bytes = files[f"{prefix}-{setup}"]
        require(setup_bytes.startswith(b"MZ"), "Expected a Windows Setup PE")
        with ZipFile(io.BytesIO(files[f"{prefix}-{portable}"])) as payload:
            require(payload.testzip() is None, "Portable failed ZIP validation")
            removed = ("libssl", "libcrypto", "_ssl.pyd", "_hashlib.pyd", "qopensslbackend.dll", "opengl32sw.dll")
            require(not any(PurePosixPath(name).name.lower().startswith(removed)
                            for name in payload.namelist()), "Unexpected runtime file")
            application_hash = digest(payload.read("ManoStudio/ManoStudio.exe"))
    verify_replacement(args, digest(setup_bytes), application_hash)
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("track", choices=DRAFTS)
    parser.add_argument("run", type=int)
    parser.add_argument("artifact", type=int)
    parser.add_argument("source")
    parser.add_argument("outer_sha256")
    parser.add_argument("replacement_run", type=int)
    parser.add_argument("replacement_artifact", type=int)
    parser.add_argument("replacement_sha256")
    parser.add_argument("--attest-dir", type=Path)
    args = parser.parse_args()
    release_id, version, prefix = DRAFTS[args.track]
    setup = f"ManoStudio-Setup-v{version}-x64.exe"
    portable = f"ManoStudio-v{version}-Windows-x64.zip"
    files = reviewed_files(args, setup, portable, prefix)
    is_beta = args.track == "beta"
    if args.attest_dir is not None:
        # This read-only job follows the successful stage job and independently
        # validates the pinned build artifact above. It needs no draft token.
        args.attest_dir.mkdir(exist_ok=False)
        subjects = {}
        for original in (setup, portable):
            name = f"{prefix}-{original}"
            content = files[name]
            actual = "sha256:" + digest(content)
            (args.attest_dir / original).write_bytes(content)
            subjects[original] = actual
        predicate = {"kind": "post-build exact review asset verification",
                     "repository": REPOSITORY, "track": args.track, "source_sha": args.source,
                     "build_run": args.run, "artifact_id": args.artifact, "assets": subjects,
                     "draft_id": release_id, "hosted_replacement_run": args.replacement_run,
                     "hosted_replacement_artifact_id": args.replacement_artifact,
                     "authenticode_verified": False,
                     "public_release_approved": False}
        args.attest_dir.with_suffix(".json").write_text(
            json.dumps(predicate, indent=2) + "\n", encoding="utf-8"
        )
        return
    existing = check_draft(release_id, is_beta)
    with tempfile.TemporaryDirectory() as temp:
        for name, content in files.items():
            expected = "sha256:" + digest(content)
            if name in existing:
                require(existing[name]["digest"] == expected, f"Existing asset differs: {name}")
                continue
            path = Path(temp) / name
            path.write_bytes(content)
            query = urlencode({"name": name})
            target = f"https://uploads.github.com/{API}/releases/{release_id}/assets?{query}"
            uploaded = json.loads(gh_api(target, "--method", "POST", "--input", str(path),
                                         "--header", "Content-Type: application/octet-stream"))
            require(uploaded["name"] == name and uploaded["digest"] == expected,
                    f"Upload did not preserve asset identity: {name}")
    final = check_draft(release_id, is_beta)
    for name, content in files.items():
        require(final[name]["digest"] == "sha256:" + digest(content), f"Final mismatch: {name}")
        print(f"Verified private draft asset {name}, ID {final[name]['id']}")


if __name__ == "__main__":
    main()
