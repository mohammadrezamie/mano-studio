"""Exact-byte Beta 2 system-runtime promotion. No approval is inferred from CI."""
import argparse
import io
import json
from pathlib import Path, PureWindowsPath
import re
import tempfile
import zipfile

from publish_gen2_v1 import api, digest, gh, need, read_zip, sha

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
TAG = "v1.1.0-beta.2"
VERSION = TAG[1:]
CANDIDATE_HEAD = "ed8e2752e3795ece254f13d7ff075404ea9ec755"
CANDIDATE_TREE = "4b95dc9184072e8eda75de9a4e059e3e5fe31c1a"
CANDIDATE_CHECKOUT = "d4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9"
ORIGINAL_ARTIFACT = 16644522670
ORIGINAL_DIGEST = "87c88729349982514e923d0d018b7ec4bc4c32c7103e3aca0bbca7608ded9bd7"
EXE_DIGEST = "0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7"
SOURCE = "option-ext-0.2.0.crate"
SOURCE_DIGEST = "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d"
SETUP = "ManoStudio-Setup-" + TAG + "-x64.exe"
PORTABLE = "ManoStudio-" + TAG + "-Windows-x64.zip"
FILES = {SETUP, PORTABLE, SETUP + ".sha256", PORTABLE + ".sha256", SOURCE, "qualification.json"}
GATES = {"security", "redistribution", "corresponding_source", "native_acceptance", "regression", "data_preservation", "authenticity"}
WORKFLOW = "Beta 2 final system-runtime candidate qualification"
ARTIFACT = "mano-studio-v1.1.0-beta.2-system-runtime-release-candidate"
APPROVAL = Path("release-approvals/gen2-beta2-runtime-required.json")
NOTES = Path("release-approvals/gen2-beta2-runtime-required-notes.md")
SDK = {
    "LICENSE.txt": "0af8f1b807512aae39c2ac1aa4d0cae65cabecb6fd554b8439a5162a0d6eca55",
    "NOTICE.txt": "106423785c5b7eba0a8e61d1837f2132e9c828e20ad530f565d981c1df60dd90",
}
CLEAN = ("completed", "runtime_redistributable_absent", "native_smoke", "uninstall", "external_synthetic_documents_preserved")
UPGRADE = ("completed", "prior_smoke", "in_place_upgrade", "upgraded_smoke", "candidate_removed", "rollback_verified", "external_synthetic_documents_preserved", "stable_coexistence_verified")


def bounded_zip(raw, *, expected=None, compressed=64*1024**2, expanded=128*1024**2, members=1024):
    need(0 < len(raw) <= compressed, "Archive compressed size limit")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        entries = archive.infolist()
        need(0 < len(entries) <= members and sum(e.file_size for e in entries) <= expanded, "Archive expansion limit")
        for entry in entries:
            need(all(re.fullmatch(r"[A-Za-z0-9@_. +\-]+", p) and not p.endswith((".", " ")) and not PureWindowsPath(p).is_reserved() for p in entry.filename.split("/")), "Unsafe Windows archive path")
    return read_zip(raw, expected)


def require_flags(record, flags):
    for name in flags:
        need(record.get(name) is True, "Missing exact native gate: " + name)


def verify_payload(files, review_head):
    need(set(files) == FILES, "Unexpected candidate inventory")
    hashes = {name: digest(raw) for name, raw in files.items()}
    for name in (SETUP, PORTABLE):
        need(files[name+".sha256"].decode("ascii").strip() == hashes[name]+"  "+name, "Sidecar mismatch")
    need(hashes[SOURCE] == SOURCE_DIGEST, "MPL source mismatch")
    need(1_000_000 < len(files[SETUP]) < 30*1024**2 and files[SETUP].startswith(b"MZ"), "Unexpected Setup payload")
    q = json.loads(files["qualification.json"].decode("utf-8-sig"))
    need(q.get("schema") == 1 and q.get("channel") == "beta" and q.get("version") == VERSION, "Qualification identity mismatch")
    need(q.get("review_head") == review_head and sha(q.get("review_checkout"), 40), "Packaging identity mismatch")
    need(q.get("original_candidate") == CANDIDATE_HEAD and q.get("source_commit") == CANDIDATE_CHECKOUT and q.get("source_tree") == CANDIDATE_TREE, "Source identity mismatch")
    need(q.get("original_artifact") == ORIGINAL_ARTIFACT and q.get("original_artifact_sha256") == ORIGINAL_DIGEST and q.get("exe_sha256") == EXE_DIGEST, "Original candidate mismatch")
    need(q.get("requires_system_webview2") is True and q.get("public_release_approved") is False and q.get("automatic_install_approved") is False, "Unexpected approval or prerequisite")
    need(q.get("portable_smoke") is True and q.get("portable_smoke_sha256") == hashes[PORTABLE], "Actual Portable smoke missing")
    need(q.get("assets") == {n: {"sha256": hashes[n], "bytes": len(files[n])} for n in (SETUP, PORTABLE, SOURCE)}, "Qualification asset mismatch")
    clean, up = q["clean_install"], q["upgrade"]
    for record in (clean, up):
        need(record.get("channel") == "beta" and record.get("version") == VERSION and record.get("publication_approved") is False and record.get("automatic_install_approved") is False, "Unexpected native approval")
        need(record.get("setup_sha256") == hashes[SETUP], "Setup evidence mismatch")
    require_flags(clean, CLEAN)
    require_flags(up, UPGRADE)
    need(clean.get("installed_exe_sha256") == up.get("exe_sha256") == EXE_DIGEST, "Installed executable mismatch")
    need(clean.get("setup_bytes") == len(files[SETUP]) and clean.get("runtime_before") == clean.get("runtime_after"), "Runtime or Setup metadata mismatch")
    need(clean.get("offline_missing_runtime_verified") is False and clean.get("physical_disconnected_verified") is False and up.get("physical_disconnected_verified") is False, "Unexpected offline acceptance")
    p = bounded_zip(files[PORTABLE])
    m = json.loads(p.pop("release-manifest.json"))
    need(m.get("schema") == 1 and m.get("version") == VERSION and m.get("channel") == "beta" and m.get("platform") == "windows-x64", "Portable identity mismatch")
    need(m.get("source_commit") == CANDIDATE_CHECKOUT and m.get("source_tree") == CANDIDATE_TREE and m.get("review_head") == review_head, "Portable provenance mismatch")
    need(m.get("requires_system_webview2") is True and m.get("includes_runtime_redistributable") is False and m.get("automatic_install_approved") is False and m.get("public_release_approved") is False, "Portable trust or prerequisite mismatch")
    entries = m["files"]
    need(len(entries) == len(p) and {e["path"] for e in entries} == set(p), "Manifest inventory mismatch")
    for e in entries:
        need(type(e["bytes"]) is int and e["bytes"] == len(p[e["path"]]) and e["sha256"] == digest(p[e["path"]]), "Portable member digest mismatch")
    need({n for n in p if not n.startswith("notices/")} == {"mano-studio-gen2.exe", "OPEN-FIRST.txt"}, "Unexpected application inventory")
    need(not any(n.lower().endswith((".exe", ".dll", ".msi", ".cab", ".ps1", ".bat", ".cmd")) for n in p if n.startswith("notices/")), "Executable notice member")
    need(digest(p["mano-studio-gen2.exe"]) == EXE_DIGEST, "Portable executable mismatch")
    need(digest(p["notices/mpl-source/"+SOURCE]) == SOURCE_DIGEST, "Portable corresponding source mismatch")
    need(clean.get("notice_files") == sum(n.startswith("notices/") for n in p), "Notice count mismatch")
    for name, expected in SDK.items():
        need(digest(p["notices/webview2-sdk/"+name]) == expected, "SDK notice mismatch")
    need("notices/TAURI-NSIS-TEMPLATE-MIT.txt" in p, "Template license missing")
    for name in ("OPEN-FIRST.txt", "notices/SYSTEM-RUNTIME.txt"):
        notice = p[name].decode("utf-8").lower()
        for term in ("unsigned", "runtime", "microsoft", "manual", "sha-256"):
            need(term in notice, "Missing disclosure: "+term)
        need("engineering review only" not in notice and "no publisher approval" not in notice, "Review-only disclosure in distribution")
    return hashes, q


def inspect(run_id, artifact_id, outer_digest, review_head):
    need(type(run_id) is int and run_id > 0 and type(artifact_id) is int and artifact_id > 0, "Invalid run/artifact ID")
    need(sha(outer_digest) and sha(review_head, 40), "Missing exact artifact identity")
    run = api(API+"/actions/runs/"+str(run_id))
    need(run["name"] == WORKFLOW and run["head_sha"] == review_head and run["head_repository"]["full_name"] == REPO and run["event"] == "pull_request" and run["status"] == "completed" and run["conclusion"] == "success", "Unqualified candidate run")
    artifact = api(API+"/actions/artifacts/"+str(artifact_id))
    need(artifact["name"] == ARTIFACT and artifact["expired"] is False and artifact["digest"] == "sha256:"+outer_digest and artifact["workflow_run"]["id"] == run_id and artifact["workflow_run"]["head_sha"] == review_head and 0 < artifact["size_in_bytes"] <= 64*1024**2, "Artifact metadata mismatch")
    raw = gh("api", API+"/actions/artifacts/"+str(artifact_id)+"/zip")
    need(len(raw) == artifact["size_in_bytes"] and digest(raw) == outer_digest, "Artifact byte identity mismatch")
    files = bounded_zip(raw, expected=FILES, members=6)
    hashes, q = verify_payload(files, review_head)
    for commit in (CANDIDATE_HEAD, CANDIDATE_CHECKOUT):
        need(api(API+"/git/commits/"+commit)["tree"]["sha"] == CANDIDATE_TREE, "Source tree mismatch")
    checkout = api(API+"/git/commits/"+q["review_checkout"])
    need(q["review_checkout"] == review_head or any(p["sha"] == review_head for p in checkout["parents"]), "Packaging checkout does not include reviewed head")
    return files, hashes, q


def validate_approval(a, hashes, notes):
    need(a.get("tag") == TAG and a.get("channel") == "beta" and a.get("source_tree") == CANDIDATE_TREE, "Approval identity mismatch")
    need(a.get("publication_approved") is True and a.get("automatic_install_approved") is False and a.get("system_runtime_required") is True, "Missing manual publication/scope approval")
    need(a.get("assets") == hashes and a.get("notes_sha256") == digest(notes.encode("utf-8")), "Approved bytes or notes mismatch")
    need(set(a["gates"]) == GATES, "Approval gate inventory mismatch")
    pair = {n: hashes[n] for n in (SETUP, PORTABLE)}
    for name, gate in a["gates"].items():
        need(gate.get("approved") is True and gate.get("distribution_sha256") == pair and gate.get("source_tree") == CANDIDATE_TREE, "Open or mismatched gate: "+name)
        need(isinstance(gate.get("reviewer"), str) and gate["reviewer"].strip(), "Missing reviewer")
        need(isinstance(gate.get("scope"), str) and gate["scope"].strip(), "Missing review scope")
        need(isinstance(gate.get("evidence"), str) and gate["evidence"].startswith("https://github.com/"+REPO+"/"), "Missing repository evidence")
    for phrase in (TAG, "prerelease", "unsigned", "SHA-256", "WebView2", "already installed", "manual", "not performed", "not included", "automatic", "backup"):
        need(phrase.lower() in notes.lower(), "Missing release disclosure: "+phrase)


def verify_remote(r, hashes, notes, *, draft):
    need(r["tag_name"] == TAG and r["name"] == "Mano Studio "+TAG and r["target_commitish"] == CANDIDATE_HEAD and r["draft"] is draft and r["prerelease"] is True, "Remote release identity mismatch")
    need(r["body"].strip() == notes.strip(), "Remote notes mismatch")
    assets = r["assets"]
    need(len(assets) == len(hashes) and {x["name"]: x["digest"] for x in assets} == {n:"sha256:"+h for n,h in hashes.items()} and all(x.get("state") == "uploaded" for x in assets), "Remote release assets mismatch")


def publish(a, files, hashes, notes):
    need(not any(r["ref"] == "refs/tags/"+TAG for r in api(API+"/git/matching-refs/tags/"+TAG)), "Tag already exists; do not overwrite")
    pages = json.loads(gh("api", "--paginate", "--slurp", API+"/releases?per_page=100"))
    need(not any(r["tag_name"] == TAG for page in pages for r in page), "Release already exists; inspect instead of overwrite")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for n,b in files.items():
            (root/n).write_bytes(b)
        (root/"notes.md").write_text(notes,encoding="utf-8")
        gh("release","create",TAG,"--repo",REPO,"--draft","--prerelease","--latest=false","--target",CANDIDATE_HEAD,"--title","Mano Studio "+TAG,"--notes-file",str(root/"notes.md"),*[str(root/n) for n in sorted(files)])
        pages = json.loads(gh("api","--paginate","--slurp",API+"/releases?per_page=100"))
        matches = [r for page in pages for r in page if r["tag_name"] == TAG]
        need(len(matches)==1,"New draft absent or ambiguous")
        draft = api(API+"/releases/"+str(matches[0]["id"]))
        verify_remote(draft, hashes, notes, draft=True)
        request = root/"publish.json"
        request.write_text(json.dumps({"draft":False,"prerelease":True,"make_latest":"false"}),encoding="utf-8")
        result = json.loads(gh("api","--method","PATCH",API+"/releases/"+str(draft["id"]),"--input",str(request)))
        verify_remote(result,hashes,notes,draft=False)
        remote = api(API+"/releases/tags/"+TAG)
        verify_remote(remote,hashes,notes,draft=False)
        ref = api(API+"/git/ref/tags/"+TAG)
        need(ref["object"]["type"]=="commit" and ref["object"]["sha"]==CANDIDATE_HEAD,"Published tag mismatch")
        downloads = root/"downloaded"
        downloads.mkdir()
        gh("release","download",TAG,"--repo",REPO,"--dir",str(downloads))
        need({p.name:digest(p.read_bytes()) for p in downloads.iterdir() if p.is_file()}==hashes,"Published download digest mismatch")
        print(result["html_url"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inspect",action="store_true")
    parser.add_argument("--run-id",type=int)
    parser.add_argument("--artifact-id",type=int)
    parser.add_argument("--artifact-sha256")
    parser.add_argument("--review-head")
    parser.add_argument("--publish",action="store_true")
    args = parser.parse_args()
    need(args.inspect != args.publish,"Choose inspect or publish")
    if args.inspect:
        _, hashes, q = inspect(args.run_id,args.artifact_id,args.artifact_sha256,args.review_head)
        print(json.dumps({"assets":hashes,"qualification":q},indent=2))
    else:
        a = json.loads(APPROVAL.read_text(encoding="utf-8"))
        notes = NOTES.read_text(encoding="utf-8")
        files, hashes, _ = inspect(a["run_id"],a["artifact_id"],a["artifact_sha256"],a["review_head"])
        validate_approval(a,hashes,notes)
        publish(a,files,hashes,notes)


if __name__ == "__main__":
    main()
