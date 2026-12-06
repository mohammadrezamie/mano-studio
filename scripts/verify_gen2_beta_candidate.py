"""Read-only verification of the frozen Beta artifact and immutable Stable Setup."""
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

from publish_gen2_v1 import read_zip, need, digest

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO


def api(path):
    return json.loads(subprocess.check_output(["gh", "api", API + path]))


def main():
    r = json.loads(Path("release-approvals/gen2-beta-candidate-evidence.json").read_text())
    need(r["publication_approved"] is False, "Review must not authorize publication")
    for key in ("candidate_head", "checkout", "frozen_merge"):
        need(api("/git/commits/" + r[key])["tree"]["sha"] == r["tree"], "Source tree mismatch")
    for name, run_id in r["runs"].items():
        run = api("/actions/runs/" + str(run_id))
        need(run["name"] == name and run["head_sha"] == r["candidate_head"] and run["head_repository"]["full_name"] == REPO and run["event"] == "pull_request" and run["conclusion"] == "success", "Unqualified run")
    artifact = api("/actions/artifacts/" + str(r["artifact_id"]))
    need(artifact["workflow_run"]["id"] == r["runs"]["Gen 2 Windows v1.1.0-beta.1 release candidate"] and artifact["expired"] is False and artifact["digest"] == "sha256:" + r["artifact_sha256"], "Artifact identity mismatch")
    data = subprocess.check_output(["gh", "api", API + "/actions/artifacts/" + str(r["artifact_id"]) + "/zip"])
    need(digest(data) == r["artifact_sha256"], "Outer digest mismatch")
    files = read_zip(data, set(r["assets"]))
    need({name:digest(raw) for name,raw in files.items()} == r["assets"], "Exact asset hash mismatch")
    q = json.loads(files["qualification.json"].decode("utf-8-sig"))
    need(q["version"] == "1.1.0-beta.1" and q["channel"] == "beta" and q["source_commit"] == r["checkout"] and q["source_tree"] == r["tree"], "Qualification provenance mismatch")
    need(all(q[k] is True for k in ("exact_pair","hosted_install","portable_smoke","uninstall_passed")), "Missing qualification")
    need(q["setup_signature"] == q["executable_signature"] == "NotSigned", "Unexpected signature status")
    need(q["webview2_install_mode"] == "offlineInstaller" and q["notice_files"] == r["notice_files"], "Unexpected qualification")
    need(all(q[k] is False for k in ("disconnected_vm_performed","missing_runtime_bootstrap_performed","gen1_migration_performed","public_release_approved")), "Unexpected qualification claim")
    setup = "ManoStudio-Setup-v1.1.0-beta.1-x64.exe"
    portable = "ManoStudio-v1.1.0-beta.1-Windows-x64.zip"
    for name in (setup, portable):
        need(files[name+".sha256"].decode("ascii").strip() == r["assets"][name]+"  "+name, "Sidecar mismatch")
    p = read_zip(files[portable])
    m = json.loads(p.pop("release-manifest.json"))
    need(m["channel"] == "beta" and m["version"] == "1.1.0-beta.1" and m["source_commit"] == r["checkout"] and m["source_tree"] == r["tree"] and m["requires_system_webview2"] is True, "Portable provenance mismatch")
    need(len(p) == len(m["files"]) == r["portable_entries"] and set(p) == {e["path"] for e in m["files"]}, "Manifest inventory mismatch")
    for e in m["files"]:
        need(len(p[e["path"]]) == e["bytes"] and digest(p[e["path"]]) == e["sha256"], "Manifest entry mismatch")
    need(digest(p["mano-studio-gen2.exe"]) == q["exe_sha256"] == r["beta_exe_sha256"], "Executable pair mismatch")
    need(p["notices/mpl-source/option-ext-0.2.0.crate"] == files["option-ext-0.2.0.crate"], "MPL source mismatch")
    stable = api("/releases/" + str(r["stable_release_id"]))
    need(stable["tag_name"] == "v1.0.0" and not stable["draft"] and not stable["prerelease"], "Stable release changed")
    need(api("/releases/latest")["id"] == stable["id"], "Latest release changed")
    root = Path("beta-coexistence-input")
    root.mkdir(exist_ok=False)
    (root/"beta.exe").write_bytes(files[setup])
    subprocess.run(["gh","release","download","v1.0.0","--repo",REPO,"--pattern","ManoStudio-Setup-v1.0.0-x64.exe","--output",str(root/"stable.exe")],check=True)
    need(digest((root/"stable.exe").read_bytes()) == r["stable_setup_sha256"], "Stable Setup digest mismatch")
    print("Both exact Setup inputs and all 265 Beta portable entries verified; no publication")

if __name__ == "__main__":
    main()
