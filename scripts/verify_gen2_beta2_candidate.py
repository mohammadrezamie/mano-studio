"""Read-only verification and staging of a frozen unsigned Beta 2 candidate.

No GitHub write calls, release promotion, installer execution or trust grants.
Run only after all exact-head product workflows pass. Explicit artifact IDs
bind this review to one immutable candidate rather than a moving branch.
"""
import argparse
import json
from pathlib import Path
import tempfile

if __package__:
    from .publish_gen2_v1 import gh, read_zip, need, digest, sha, SOURCE, SOURCE_DIGEST
else:
    from publish_gen2_v1 import gh, read_zip, need, digest, sha, SOURCE, SOURCE_DIGEST

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
VERSION = "1.1.0-beta.2"
TAG = "v" + VERSION
SETUP = "ManoStudio-Setup-" + TAG + "-x64.exe"
PORTABLE = "ManoStudio-" + TAG + "-Windows-x64.zip"
FILES = {SETUP, PORTABLE, SETUP + ".sha256", PORTABLE + ".sha256", SOURCE, "qualification.json"}
PACKAGE = "Gen 2 Windows " + TAG + " release candidate"
RUNS = {PACKAGE, "Tests", "Gen 2 Windows desktop packaging spike", "Gen 2 Windows x64 portable preview",
        "Gen 2 Rust core", "Gen 2 RTL cross-engine parity", "Gen 2 React workbench",
        "Windows Rust release dependency inventory"}
PUBLISHED = {
    "stable": (470656723, "v1.0.0", False, "9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0",
               "67008459431b3152819cd3aef0d7fc9d0e2c28668bda26c3f63b9ccd5f8d4381"),
    "beta1": (470929760, "v1.1.0-beta.1", True, "51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa",
              "053fbbe2845f9475dedb0c01c804f9e8bf07f5e040ce5ed248d20f9306120f2c"),
}


def api(path):
    return json.loads(gh("api", API + path))


def verify_runs(rows, head, run_id):
    need(sha(head, 40), "Malformed candidate head")
    found = {}
    for row in rows:
        name = row.get("name")
        if name not in RUNS:
            continue
        need(name not in found, "Ambiguous workflow run: " + name)
        need(row.get("head_sha") == head and row.get("head_repository", {}).get("full_name") == REPO
             and row.get("event") == "pull_request" and row.get("status") == "completed"
             and row.get("conclusion") == "success", "Unqualified workflow: " + name)
        need(type(row.get("id")) is int and row["id"] > 0, "Invalid run identifier")
        found[name] = row["id"]
    need(set(found) == RUNS and found[PACKAGE] == run_id, "Incomplete or wrong exact candidate checks")
    need(len(set(found.values())) == len(RUNS), "Duplicate run identifiers")
    return found


def verify_payload(files, tree, checkout):
    need(set(files) == FILES and sha(tree, 40) and sha(checkout, 40), "Wrong asset inventory or provenance")
    hashes = {k: digest(v) for k, v in files.items()}
    for name in (SETUP, PORTABLE):
        need(files[name + ".sha256"].decode("ascii").strip() == hashes[name] + "  " + name, "Checksum sidecar mismatch")
    need(hashes[SOURCE] == SOURCE_DIGEST, "MPL corresponding source mismatch")
    q = json.loads(files["qualification.json"].decode("utf-8-sig"))
    need(q.get("version") == VERSION and q.get("channel") == "beta"
         and q.get("source_tree") == tree and q.get("source_commit") == checkout, "Qualification identity mismatch")
    for flag in ("exact_pair", "hosted_install", "portable_smoke", "uninstall_passed"):
        need(q.get(flag) is True, "Missing hosted acceptance: " + flag)
    for flag in ("disconnected_vm_performed", "missing_runtime_bootstrap_performed", "gen1_migration_performed", "public_release_approved"):
        need(q.get(flag) is False, "Unexpected acceptance claim: " + flag)
    need(q.get("setup_signature") == q.get("executable_signature") == "NotSigned", "Unexpected signer status")
    need(q.get("webview2_install_mode") == "offlineInstaller" and q.get("setup_bytes") == len(files[SETUP]), "Setup metadata mismatch")
    payload = read_zip(files[PORTABLE])
    m = json.loads(payload.pop("release-manifest.json"))
    need(m.get("schema") == 1 and m.get("platform") == "windows-x64"
         and m.get("version") == VERSION and m.get("channel") == "beta"
         and m.get("source_commit") == checkout and m.get("source_tree") == tree
         and m.get("requires_system_webview2") is True, "Portable identity mismatch")
    entries = m["files"]
    need(len(entries) == len(payload) and {e["path"] for e in entries} == set(payload), "Portable inventory mismatch")
    for e in entries:
        data = payload[e["path"]]
        need(type(e["bytes"]) is int and len(data) == e["bytes"] and digest(data) == e["sha256"], "Portable entry mismatch")
    need(digest(payload["mano-studio-gen2.exe"]) == q.get("exe_sha256"), "Setup/Portable executable mismatch")
    need(payload["notices/mpl-source/" + SOURCE] == files[SOURCE], "Portable MPL source mismatch")
    need(q.get("notice_files") == sum(k.startswith("notices/") for k in payload), "Notice count mismatch")
    return {"assets": hashes, "beta2_exe_sha256": q["exe_sha256"], "portable_entries": len(payload), "notice_files": q["notice_files"]}


def published_metadata(role):
    rid, tag, prerelease, setup_hash, exe_hash = PUBLISHED[role]
    release = api("/releases/" + str(rid))
    need(release["tag_name"] == tag and release["draft"] is False
         and release["prerelease"] is prerelease, "Published release identity changed")
    name = "ManoStudio-Setup-" + tag + "-x64.exe"
    matches = [a for a in release["assets"] if a["name"] == name]
    need(len(matches) == 1 and matches[0]["digest"] == "sha256:" + setup_hash, "Published Setup identity changed")
    return {"tag": tag, "name": name, "setup_sha256": setup_hash, "exe_sha256": exe_hash}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--head", required=True)
    parser.add_argument("--run", type=int, required=True)
    parser.add_argument("--artifact", type=int, required=True)
    parser.add_argument("--stage", type=Path, required=True)
    args = parser.parse_args()
    need(sha(args.head, 40) and args.run > 0 and args.artifact > 0, "Malformed review input")
    need(not args.stage.exists(), "Staging path already exists")
    need(args.stage.parent.is_dir(), "Staging parent absent")
    tree = api("/git/commits/" + args.head)["tree"]["sha"]
    rows = api("/actions/runs?head_sha=" + args.head + "&event=pull_request&per_page=100")
    need(rows["total_count"] <= 100, "Ambiguous workflow history")
    runs = verify_runs(rows["workflow_runs"], args.head, args.run)
    artifact = api("/actions/artifacts/" + str(args.artifact))
    need(artifact["workflow_run"]["id"] == args.run and artifact["expired"] is False
         and artifact["name"] == "mano-studio-" + TAG + "-windows-x64-release-candidate"
         and 0 < artifact["size_in_bytes"] <= 1024**3, "Wrong candidate artifact")
    expected = artifact["digest"]
    need(isinstance(expected, str) and expected.startswith("sha256:") and sha(expected[7:]), "Missing artifact digest")
    raw = gh("api", API + "/actions/artifacts/" + str(args.artifact) + "/zip")
    need(len(raw) <= 1024**3 and digest(raw) == expected[7:], "Artifact hash mismatch")
    files = read_zip(raw, FILES)
    checkout = json.loads(files["qualification.json"].decode("utf-8-sig"))["source_commit"]
    need(sha(checkout, 40) and api("/git/commits/" + checkout)["tree"]["sha"] == tree, "Workflow checkout tree differs from frozen head")
    report = verify_payload(files, tree, checkout)
    need(api("/releases/latest")["id"] == PUBLISHED["stable"][0], "Stable no longer Latest")
    report.update({"schema": 1, "tag": TAG, "candidate_head": args.head, "checkout": checkout,
                   "tree": tree, "runs": runs, "artifact_id": args.artifact, "artifact_sha256": expected[7:],
                   "publication_approved": False, "automatic_install_approved": False,
                   "prior": {role: published_metadata(role) for role in PUBLISHED}})
    # Stage only verified bytes, in a new directory. No executable is launched.
    with tempfile.TemporaryDirectory(dir=args.stage.parent) as tmp:
        root = Path(tmp) / "verified"
        root.mkdir()
        (root / "beta2.exe").write_bytes(files[SETUP])
        for role, record in report["prior"].items():
            dest = root / (role + ".exe")
            gh("release", "download", record["tag"], "--repo", REPO, "--pattern", record["name"], "--output", str(dest))
            need(digest(dest.read_bytes()) == record["setup_sha256"], "Published download digest mismatch")
        (root / "evidence.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        # A concurrent staging operation must not replace another directory.
        args.stage.mkdir(exist_ok=False)
        for file in root.iterdir():
            with (args.stage / file.name).open("xb") as target:
                target.write(file.read_bytes())
    print("Verified exact Beta 2 candidate, Stable and Beta 1 inputs. No publication or installation authorized.")


if __name__ == "__main__":
    main()
