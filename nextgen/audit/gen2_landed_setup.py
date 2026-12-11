"""Verify an exact landed Gen 2 Beta Setup engineering artifact offline.

Use official same-repository GitHub metadata and the original Windows job log.
No binary is executed. This is not a release, publisher, or native-user gate.
"""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re
import zipfile

from gen2_candidate_pair import (
    EVIDENCE_ARTIFACT, REPO, REPO_ID, SETUP_ARTIFACT, SETUP_WORKFLOW,
    check_artifact, check_checkout_log, check_git_source, read_json, read_setup,
    require, trusted_git,
)

BRANCH = "develop/nextgen-v2"
SMOKE_STEP = "Install, launch actual local WebView and uninstall"


def timestamp(value):
    require(isinstance(value, str) and value.endswith("Z"), "Expected a UTC timestamp from GitHub")
    return datetime.fromisoformat(value[:-1] + "+00:00")


def verify(args, meta):
    require(all(re.fullmatch(r"[a-f0-9]{40}", value) for value in (args.checkout, args.tree)),
            "Supply full landed checkout and tree SHA-1 IDs")
    git = trusted_git(args.source_repo)
    check_git_source(git, args.checkout, args.checkout, args.tree)
    run, job = meta["run"], meta["job"]
    require(run["repository"]["id"] == REPO_ID and run["repository"]["full_name"] == REPO
            and run["head_repository"]["id"] == REPO_ID and run["head_repository"]["full_name"] == REPO
            and run["path"].split("@")[0] == SETUP_WORKFLOW and run["event"] == "push"
            and run["head_branch"] == BRANCH and run["head_sha"] == args.checkout
            and run["status"] == "completed" and run["conclusion"] == "success",
            "Wrong landed Beta repository, workflow, event, source or result")
    require(job["run_id"] == run["id"] and job["run_attempt"] == run["run_attempt"]
            and job["name"] == "package" and "windows-latest" in job["labels"]
            and job["head_branch"] == BRANCH and job["head_sha"] == args.checkout
            and job["status"] == "completed" and job["conclusion"] == "success",
            "Wrong Windows packaging job or run attempt")
    steps = [step for step in job["steps"] if step["name"] == SMOKE_STEP]
    require(len(steps) == 1 and steps[0]["status"] == "completed" and steps[0]["conclusion"] == "success",
            "The Windows install, launch and uninstall step did not pass")
    started, ended = timestamp(job["started_at"]), timestamp(job["completed_at"])
    smoke_done = timestamp(steps[0]["completed_at"])
    require(started <= smoke_done <= ended, "Windows smoke timestamp is outside the packaging job")

    for key, name, path in (("setup", SETUP_ARTIFACT, args.setup),
                            ("evidence", EVIDENCE_ARTIFACT, args.evidence)):
        artifact = meta[key]
        require(artifact["workflow_run"]["head_branch"] == BRANCH
                and smoke_done <= timestamp(artifact["created_at"]) <= ended,
                "Artifact is outside the successful landed packaging job after smoke")
        check_artifact(artifact, name, run, path)

    require(0 < args.setup_log.stat().st_size <= 16 * 1024 * 1024, "Invalid Windows job log size")
    check_checkout_log(args.setup_log.read_bytes(), args.checkout, "Setup")
    setup, locks, installed = read_setup(args.setup, args.evidence, git, args.checkout)
    require(installed is not None, "Setup is missing installed application evidence")
    return {
        "schema": 1,
        "public_release_approved": False,
        "publisher_authenticity_verified": False,
        "interactive_windows_acceptance_verified": False,
        "offline_install_or_rollback_verified": False,
        "portable_partner_verified": False,
        "source": {"branch": BRANCH, "checkout": args.checkout, "tree": args.tree,
                   "local_git_binding_verified": True, "setup_checkout_log_matches": True},
        "setup": {**setup, "run": run["id"], "run_attempt": run["run_attempt"], "job": job["id"],
                  "artifact": meta["setup"]["id"], "evidence_artifact": meta["evidence"]["id"],
                  "artifact_expires_at": meta["setup"]["expires_at"],
                  "build_locks": locks, "installed_app": installed,
                  "hosted_install_launch_uninstall_passed": True},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source-repo", "setup", "evidence", "metadata", "setup-log"):
        parser.add_argument("--" + name, type=Path, required=True)
    for name in ("checkout", "tree"):
        parser.add_argument("--" + name, required=True)
    args = parser.parse_args()
    try:
        report = verify(args, read_json(args.metadata))
    except (OSError, ValueError, TypeError, KeyError, zipfile.BadZipFile) as error:
        parser.exit(1, f"Landed Setup preflight failed: {error}\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
