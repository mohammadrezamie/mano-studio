"""One-shot Gen 2 initial release publication, only from reviewed main approval.

No historical release is promoted or deleted. Failed staging leaves a draft
for inspection. The default-branch workflow requires a separate exact-byte
approval record. Its absence is intentional until package evidence is reviewed.
"""
import argparse
import os
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
TAG = "v1.0.0"
SETUP = "ManoStudio-Setup-v1.0.0-x64.exe"
PORTABLE = "ManoStudio-v1.0.0-Windows-x64.zip"
SOURCE = "option-ext-0.2.0.crate"
SOURCE_DIGEST = "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d"
FILES = {SETUP, PORTABLE, SETUP + ".sha256", PORTABLE + ".sha256", SOURCE, "qualification.json"}
RUN_NAMES = {
    "Gen 2 Windows v1.0.0 release candidate",
    "Gen 2 React workbench",
    "Gen 2 RTL cross-engine parity",
    "Gen 2 Rust core",
    "Tests",
}
GATES = {"security", "redistribution", "corresponding_source", "native_acceptance", "regression", "data_preservation", "authenticity"}


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def gh(*args):
    return subprocess.check_output(["gh", *args])


def api(path):
    return json.loads(gh("api", path))


def sha(value, size=64):
    return isinstance(value, str) and re.fullmatch("[0-9a-f]{" + str(size) + "}", value) is not None


def read_zip(data, expected=None):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        names = [entry.filename for entry in entries]
        need(len(names) == len(set(names)) == len({n.casefold() for n in names}), "Duplicate archive paths")
        for entry in entries:
            name = entry.filename
            need(not entry.is_dir() and not name.startswith("/") and not any(part in {"", ".", ".."} for part in name.split("/")) and "\\" not in name and ":" not in name, "Unsafe archive path")
            need((entry.external_attr >> 16) & 0o170000 != 0o120000, "Archive symlink forbidden")
        if expected is not None:
            need(set(names) == expected, "Unexpected release artifact inventory")
        return {name: archive.read(name) for name in names}


def verify_payload(files, approval):
    expected = approval["assets"]
    need(set(expected) == FILES and all(sha(x) for x in expected.values()), "Asset approval inventory mismatch")
    need({name: digest(data) for name, data in files.items()} == expected, "Approved asset digest mismatch")
    for name in (SETUP, PORTABLE):
        need(files[name + ".sha256"].decode("ascii").strip() == expected[name] + "  " + name, "Checksum sidecar mismatch")
    need(expected[SOURCE] == SOURCE_DIGEST, "MPL source mismatch")
    q = json.loads(files["qualification.json"].decode("utf-8-sig"))
    need(q.get("version") == "1.0.0" and q.get("channel") == "stable", "Wrong qualification channel")
    need(q.get("source_commit") == approval["checkout_sha"] and q.get("source_tree") == approval["source_tree"], "Qualification provenance mismatch")
    for flag in ("exact_pair", "hosted_install", "portable_smoke", "uninstall_passed"):
        need(q.get(flag) is True, "Missing hosted qualification: " + flag)
    need(q.get("disconnected_vm_performed") is False and q.get("gen1_migration_performed") is False, "Unexpected acceptance claim")
    need(q.get("setup_signature") == q.get("executable_signature") == "NotSigned", "Unexpected signer status")
    p = read_zip(files[PORTABLE])
    m = json.loads(p.pop("release-manifest.json"))
    need(m.get("schema") == 1 and m.get("version") == "1.0.0" and m.get("channel") == "stable" and m.get("platform") == "windows-x64", "Portable release identity mismatch")
    need(m.get("source_commit") == approval["checkout_sha"] and m.get("source_tree") == approval["source_tree"] and m.get("requires_system_webview2") is True, "Portable provenance/prerequisite mismatch")
    entries = m["files"]
    need(len(entries) == len(p) and {e["path"] for e in entries} == set(p), "Manifest inventory mismatch")
    for e in entries:
        need(len(p[e["path"]]) == e["bytes"] and digest(p[e["path"]]) == e["sha256"], "Portable manifest digest mismatch")
    need(digest(p["mano-studio-gen2.exe"]) == q["exe_sha256"], "Executable pair mismatch")
    need(digest(p["notices/mpl-source/" + SOURCE]) == SOURCE_DIGEST, "Portable MPL source mismatch")
    need(q["notice_files"] == sum(name.startswith("notices/") for name in p), "Installed notice count mismatch")
    return q


def verify_draft(draft, approval, notes):
    need(draft.get("draft") is True and draft.get("prerelease") is False
         and draft.get("tag_name") == TAG and draft.get("target_commitish") == approval["head_sha"]
         and draft.get("name") == "Mano Studio " + TAG, "Unexpected draft identity")
    need(draft.get("body", "").strip() == notes.strip(), "Draft notes differ from reviewed notes")
    expected = {name: "sha256:" + d for name, d in approval["assets"].items()}
    need(len(draft["assets"]) == len(expected) and {x["name"]: x["digest"] for x in draft["assets"]} == expected
         and all(x.get("state") == "uploaded" for x in draft["assets"]), "Remote draft assets mismatch; keep draft private")
    return expected


def run():
    a = json.loads(Path("release-approvals/gen2-v1.json").read_text(encoding="utf-8"))
    need(a.get("tag") == TAG and a.get("channel") == "stable" and a.get("automatic_install_approved") is False, "Approval identity mismatch")
    for k in ("head_sha", "checkout_sha", "source_tree"):
        need(sha(a.get(k), 40), "Missing exact source identity")
    need(sha(a.get("artifact_sha256")), "Missing artifact digest")
    need(a.get("offline_manual_waived") is True, "Missing owner decision")
    need(set(a["gates"]) == GATES, "Approval gate inventory mismatch")
    approved_distribution = {name: a["assets"][name] for name in (SETUP, PORTABLE)}
    for name, gate in a["gates"].items():
        need(gate.get("approved") is True and gate.get("distribution_sha256") == approved_distribution and gate.get("source_tree") == a["source_tree"], "Open or mismatched gate: " + name)
        need(isinstance(gate.get("reviewer"), str) and gate["reviewer"].strip(), "Missing reviewer")
        need(isinstance(gate.get("evidence"), str) and gate["evidence"].startswith("https://github.com/" + REPO + "/"), "Missing repository evidence")
    need(api(API + "/commits/" + a["head_sha"])["commit"]["tree"]["sha"] == a["source_tree"], "Release tag target tree mismatch")
    need(api(API + "/commits/" + a["checkout_sha"])["commit"]["tree"]["sha"] == a["source_tree"], "Build checkout tree mismatch")
    need(set(a["runs"]) == RUN_NAMES, "Missing required run")
    for name, run_id in a["runs"].items():
        need(type(run_id) is int and run_id > 0, "Invalid run identifier")
        r = api(API + "/actions/runs/" + str(run_id))
        need(r["name"] == name and r["head_sha"] == a["head_sha"] and r["head_repository"]["full_name"] == REPO and r["event"] == "pull_request" and r["status"] == "completed" and r["conclusion"] == "success", "Unqualified run: " + name)
    artifact_id = a["artifact_id"]
    need(type(artifact_id) is int and artifact_id > 0, "Invalid artifact identifier")
    build_run = a["runs"]["Gen 2 Windows v1.0.0 release candidate"]
    listing = api(API + "/actions/runs/" + str(build_run) + "/artifacts")
    matches = [x for x in listing["artifacts"] if x["id"] == artifact_id]
    need(len(matches) == 1 and matches[0]["name"] == "mano-studio-v1.0.0-windows-x64-release-candidate" and matches[0]["expired"] is False and matches[0]["digest"] == "sha256:" + a["artifact_sha256"], "Artifact identity mismatch")
    data = gh("api", API + "/actions/artifacts/" + str(artifact_id) + "/zip")
    need(digest(data) == a["artifact_sha256"], "Outer artifact digest mismatch")
    files = read_zip(data, FILES)
    verify_payload(files, a)
    notes = Path("release-approvals/gen2-v1-notes.md").read_text(encoding="utf-8")
    for phrase in ("v1.0.0", "unsigned", "SHA-256", "WebView2", "not performed", "Gen 1", "manual"):
        need(phrase.lower() in notes.lower(), "Missing release disclosure: " + phrase)
    need(not any(ref["ref"] == "refs/tags/" + TAG for ref in api(API + "/git/matching-refs/tags/" + TAG)), "Tag already exists; inspect instead of replacing")
    releases = json.loads(gh("api", "--paginate", "--slurp", API + "/releases?per_page=100"))
    matching = [x for page in releases for x in page if x["tag_name"] == TAG]
    resume_id = a.get("resume_draft_id")
    if resume_id is not None:
        need(type(resume_id) is int and resume_id > 0, "Invalid approved draft ID")
        need(len(matching) == 1 and matching[0]["id"] == resume_id, "Approved draft absent or ambiguous")
        draft = api(API + "/releases/" + str(resume_id))
        verify_draft(draft, a, notes)
    else:
        need(not matching, "Release already exists; do not overwrite")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for name, data in files.items():
            (root / name).write_bytes(data)
        notes_path = root / "notes.md"
        notes_path.write_text(notes, encoding="utf-8")
        if resume_id is None:
            gh("release", "create", TAG, "--repo", REPO, "--draft", "--target", a["head_sha"], "--title", "Mano Studio " + TAG, "--notes-file", str(notes_path), *[str(root / name) for name in sorted(FILES)])
            releases = json.loads(gh("api", "--paginate", "--slurp", API + "/releases?per_page=100"))
            matches = [x for page in releases for x in page if x["tag_name"] == TAG]
            need(len(matches) == 1, "New draft absent or ambiguous")
            draft = api(API + "/releases/" + str(matches[0]["id"]))
        else:
            draft = api(API + "/releases/" + str(resume_id))
        expected = verify_draft(draft, a, notes)
        payload = root / "publish.json"
        payload.write_text(json.dumps({"draft": False, "prerelease": False, "make_latest": "true"}), encoding="utf-8")
        published = json.loads(gh("api", "--method", "PATCH", API + "/releases/" + str(draft["id"]), "--input", str(payload)))
        need(published["draft"] is False and published["prerelease"] is False and published["tag_name"] == TAG, "Publication response mismatch")
        need(len(published["assets"]) == len(expected) and {x["name"]: x["digest"] for x in published["assets"]} == expected, "Published assets mismatch")
        ref = api(API + "/git/ref/tags/" + TAG)
        need(ref["object"]["type"] == "commit" and ref["object"]["sha"] == a["head_sha"], "Published tag target mismatch")
        print(published["html_url"])


def self_test():
    assert sha("a" * 64) and not sha("a" * 63)
    unsafe_names = ["../escape", "/absolute", "a/../b", "C:drive"]
    # ZipInfo normalizes backslashes to slashes on Windows while reading.
    # Test the raw separator policy on POSIX and traversal semantics on Windows.
    unsafe_names.append("a\\..\\b" if os.sep == "\\\\" else "a\\b")
    for name in unsafe_names:
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, "w") as archive:
            # ZipInfo preserves the literal hostile archive name on Windows;
            # writestr(str, ...) normalizes backslashes on that platform.
            entry = zipfile.ZipInfo("fixture")
            entry.filename = entry.orig_filename = name
            archive.writestr(entry, b"test")
        try:
            read_zip(stream.getvalue())
        except ValueError:
            pass
        else:
            raise AssertionError("Unsafe path accepted")
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        archive.writestr("safe.txt", b"test")
    assert read_zip(stream.getvalue(), {"safe.txt"}) == {"safe.txt": b"test"}
    try:
        read_zip(stream.getvalue(), {"other.txt"})
    except ValueError:
        pass
    else:
        raise AssertionError("Unexpected inventory accepted")
    from copy import deepcopy
    approved = {"head_sha": "a" * 40, "assets": {"example.exe": "b" * 64}}
    draft = {"draft": True, "prerelease": False, "tag_name": TAG, "target_commitish": approved["head_sha"],
             "name": "Mano Studio " + TAG, "body": "notes", "assets": [
                 {"name": "example.exe", "digest": "sha256:" + "b" * 64, "state": "uploaded"}]}
    assert verify_draft(draft, approved, "notes") == {"example.exe": "sha256:" + "b" * 64}
    for path, value in (("draft", False), ("tag_name", "v2.0.0"), ("body", "other notes"),
                        ("target_commitish", "c" * 40), ("assets", [])):
        broken = deepcopy(draft)
        broken[path] = value
        try:
            verify_draft(broken, approved, "notes")
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid draft accepted: " + path)
    print("Release validation smoke contract passed; no API writes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    self_test() if args.self_test else run()
