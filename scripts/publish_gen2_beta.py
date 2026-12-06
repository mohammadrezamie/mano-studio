"""Publish the frozen unsigned Beta only after exact, separate approval.

No release is deleted, no existing assets are replaced, no update feed changes.
Run from trusted main with the dedicated publication workflow.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

from publish_gen2_v1 import read_zip, need, digest, sha

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
TAG = "v1.1.0-beta.1"
SETUP = "ManoStudio-Setup-v1.1.0-beta.1-x64.exe"
PORTABLE = "ManoStudio-v1.1.0-beta.1-Windows-x64.zip"
SOURCE = "option-ext-0.2.0.crate"
FILES = {SETUP, PORTABLE, SETUP + ".sha256", PORTABLE + ".sha256", SOURCE, "qualification.json"}
STABLE_ID = 470656723
CANDIDATE = "release-approvals/gen2-beta-candidate-evidence.json"
APPROVAL = "release-approvals/gen2-beta-publication.json"
NOTES = "release-approvals/gen2-beta-publication-notes.md"
REQUIRED_RUNS = {"Gen 2 Windows v1.1.0-beta.1 release candidate", "Gen 2 RTL cross-engine parity", "Tests"}
LIMITATIONS = {"unsigned_manual_only", "no_automatic_updates", "no_clean_missing_runtime_test",
               "no_disconnected_vm_test", "no_gen1_migration", "no_complete_settings_isolation"}


def gh(*args):
    return subprocess.check_output(["gh", *args])


def api(path):
    return json.loads(gh("api", API + path))


def verify_approval(a, record, record_raw, notes_raw):
    need(a.get("tag") == TAG and a.get("channel") == "beta", "Wrong approval identity")
    need(a.get("publication_approved") is True and a.get("automatic_install_approved") is False,
         "Separate manual publication approval required")
    need(a.get("candidate_evidence_sha256") == digest(record_raw), "Candidate approval digest mismatch")
    need(a.get("notes_sha256") == digest(notes_raw), "Notes approval digest mismatch")
    need(a.get("assets") == record["assets"] and set(a["assets"]) == FILES, "Wrong approved asset inventory")
    need(all(sha(x) for x in a["assets"].values()), "Malformed asset digest")
    need(a.get("source_tree") == record["tree"] and sha(a["source_tree"],40), "Source approval mismatch")
    need(set(a.get("limitations", [])) == LIMITATIONS, "Explicit limitations required")
    need(isinstance(a.get("reviewer"),str) and bool(a["reviewer"].strip()), "Missing reviewer")
    for k in ("coexistence_run_id","coexistence_artifact_id"):
        need(type(a.get(k)) is int and a[k] > 0, "Missing exact coexistence evidence")
    need(sha(a.get("coexistence_head"),40) and sha(a.get("coexistence_artifact_sha256")), "Missing coexistence provenance")
    for phrase in (TAG, "unsigned", "manual", "SHA-256", "WebView2", "not performed", "Gen 1", "settings"):
        need(phrase.lower() in notes_raw.decode().lower(), "Missing release disclosure: "+phrase)


def verify_run(run_id, name, head):
    r = api("/actions/runs/" + str(run_id))
    need(r["name"] == name and r["head_sha"] == head and r["head_repository"]["full_name"] == REPO
         and r["event"] == "pull_request" and r["status"] == "completed" and r["conclusion"] == "success",
         "Unqualified run: "+name)


def artifact_bytes(run_id, artifact_id, name, expected_digest):
    rows = api("/actions/runs/" + str(run_id) + "/artifacts")["artifacts"]
    matches = [x for x in rows if x["id"] == artifact_id]
    need(len(matches)==1 and matches[0]["name"]==name and not matches[0]["expired"]
         and matches[0]["digest"] == "sha256:"+expected_digest,"Artifact identity mismatch")
    raw = gh("api",API+"/actions/artifacts/"+str(artifact_id)+"/zip")
    need(digest(raw)==expected_digest,"Artifact digest mismatch")
    return raw


def verify_candidate(r):
    need(r["tag"] == TAG and r["channel"] == "beta" and r["publication_approved"] is False, "Wrong frozen evidence")
    for k in ("candidate_head","checkout","frozen_merge"):
        need(sha(r[k],40) and api("/git/commits/"+r[k])["tree"]["sha"]==r["tree"],"Candidate source mismatch")
    need(set(r["runs"])==REQUIRED_RUNS,"Missing exact candidate checks")
    for name, run_id in r["runs"].items():
        verify_run(run_id,name,r["candidate_head"])
    raw = artifact_bytes(r["runs"]["Gen 2 Windows v1.1.0-beta.1 release candidate"],r["artifact_id"],
                         "mano-studio-v1.1.0-beta.1-windows-x64-release-candidate",r["artifact_sha256"])
    files = read_zip(raw,FILES)
    need({k:digest(v) for k,v in files.items()}==r["assets"],"Candidate assets differ")
    for name in (SETUP,PORTABLE):
        need(files[name+".sha256"].decode("ascii").strip()==r["assets"][name]+"  "+name,"Checksum mismatch")
    q=json.loads(files["qualification.json"].decode("utf-8-sig"))
    need(q["version"]=="1.1.0-beta.1" and q["channel"]=="beta" and q["source_commit"]==r["checkout"] and q["source_tree"]==r["tree"],"Qualification provenance mismatch")
    need(all(q[k] is True for k in ("exact_pair","hosted_install","portable_smoke","uninstall_passed")),"Native qualification missing")
    need(all(q[k] is False for k in ("disconnected_vm_performed","missing_runtime_bootstrap_performed","gen1_migration_performed","public_release_approved")),"Unexpected qualification claim")
    need(q["setup_signature"]==q["executable_signature"]=="NotSigned" and q["webview2_install_mode"]=="offlineInstaller","Unexpected signer or runtime mode")
    p=read_zip(files[PORTABLE])
    m=json.loads(p.pop("release-manifest.json"))
    need(m["channel"]=="beta" and m["version"]=="1.1.0-beta.1" and m["source_commit"]==r["checkout"] and m["source_tree"]==r["tree"] and m["requires_system_webview2"] is True,"Portable identity mismatch")
    need(len(p)==len(m["files"])==r["portable_entries"] and set(p)=={e["path"] for e in m["files"]},"Portable inventory mismatch")
    for e in m["files"]:
        need(len(p[e["path"]])==e["bytes"] and digest(p[e["path"]])==e["sha256"],"Portable entry mismatch")
    need(digest(p["mano-studio-gen2.exe"])==q["exe_sha256"]==r["beta_exe_sha256"],"Executable pair mismatch")
    need(q["notice_files"]==r["notice_files"]==sum(k.startswith("notices/") for k in p),"Notice count mismatch")
    need(digest(files[SOURCE])=="04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d" and p["notices/mpl-source/"+SOURCE]==files[SOURCE],"Corresponding source mismatch")
    return files


def verify_coexistence_report(q,r):
    need(q["beta_source_tree"]==r["tree"] and q["stable_setup_sha256"]==r["stable_setup_sha256"] and q["beta_setup_sha256"]==r["assets"][SETUP],"Wrong coexistence inputs")
    need(all(q.get(k) is True for k in ("default_install_paths","coexistence_passed","beta_uninstall_preserves_stable","original_document_preserved","cleanup_passed")),"Coexistence not qualified")
    need(all(q.get(k) is False for k in ("clean_missing_runtime_performed","settings_isolation_verified","gen1_migration_performed")),"Unexpected coexistence claim")


def verify_coexistence(a,r):
    verify_run(a["coexistence_run_id"],"Exact Gen 2 Stable and Beta coexistence",a["coexistence_head"])
    data=artifact_bytes(a["coexistence_run_id"],a["coexistence_artifact_id"],"gen2-exact-beta-coexistence",a["coexistence_artifact_sha256"])
    q=json.loads(read_zip(data,{"beta-coexistence-result.json"})["beta-coexistence-result.json"].decode("utf-8-sig"))
    verify_coexistence_report(q,r)


def stable_snapshot():
    stable=api("/releases/"+str(STABLE_ID))
    need(stable["tag_name"]=="v1.0.0" and not stable["draft"] and not stable["prerelease"],"Stable identity changed")
    need(api("/releases/latest")["id"]==STABLE_ID,"Stable is no longer Latest")
    ref=api("/git/ref/tags/v1.0.0")["object"]
    need(ref["type"]=="commit" and ref["sha"]=="cf1e21e068610d1d8c5369d2be50d31cd57c9ed6","Stable tag changed")
    return {"id":stable["id"],"tag":ref["sha"],"assets":sorted((x["id"],x["name"],x["digest"]) for x in stable["assets"])}


def matching_releases():
    pages=json.loads(gh("api","--paginate","--slurp",API+"/releases?per_page=100"))
    return [x for page in pages for x in page if x["tag_name"]==TAG]


def verify_release(d,r,notes,draft):
    need(d["tag_name"]==TAG and d["target_commitish"]==r["candidate_head"] and d["prerelease"] is True and d["draft"] is draft and d["name"]=="Mano Studio "+TAG,"Release identity mismatch")
    need(d["body"].strip()==notes.strip(),"Release notes mismatch")
    expected={k:"sha256:"+v for k,v in r["assets"].items()}
    need(len(d["assets"])==len(expected) and {x["name"]:x["digest"] for x in d["assets"]}==expected and all(x["state"]=="uploaded" for x in d["assets"]),"Remote asset mismatch")


def publish():
    raw=Path(CANDIDATE).read_bytes()
    r=json.loads(raw)
    a=json.loads(Path(APPROVAL).read_bytes())
    notes_raw=Path(NOTES).read_bytes()
    verify_approval(a,r,raw,notes_raw)
    notes=notes_raw.decode()
    stable=stable_snapshot()
    verify_coexistence(a,r)
    files=verify_candidate(r)
    need(not any(x["ref"]=="refs/tags/"+TAG for x in api("/git/matching-refs/tags/"+TAG)),"Existing Beta tag; inspect instead of replacing")
    matches=matching_releases()
    resume=a.get("resume_draft_id")
    if resume is not None:
        need(type(resume) is int and len(matches)==1 and matches[0]["id"]==resume,"Explicit draft recovery mismatch")
        draft=api("/releases/"+str(resume))
        verify_release(draft,r,notes,True)
    else:
        need(not matches,"Existing Beta release; inspect instead of replacing")
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            for name,data in files.items():
                (root/name).write_bytes(data)
            (root/"notes.md").write_bytes(notes_raw)
            gh("release","create",TAG,"--repo",REPO,"--draft","--prerelease","--latest=false","--target",r["candidate_head"],"--title","Mano Studio "+TAG,"--notes-file",str(root/"notes.md"),*[str(root/name) for name in sorted(FILES)])
        matches=matching_releases()
        need(len(matches)==1,"New draft absent or ambiguous")
        draft=api("/releases/"+str(matches[0]["id"]))
        verify_release(draft,r,notes,True)
    need(stable_snapshot()==stable,"Stable changed during staging")
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"publish.json"
        path.write_text(json.dumps({"draft":False,"prerelease":True,"make_latest":"false"}))
        published=json.loads(gh("api","--method","PATCH",API+"/releases/"+str(draft["id"]),"--input",str(path)))
    verify_release(published,r,notes,False)
    ref=api("/git/ref/tags/"+TAG)["object"]
    need(ref["type"]=="commit" and ref["sha"]==r["candidate_head"],"Wrong public Beta tag")
    need(stable_snapshot()==stable,"Stable changed during publication")
    print(published["html_url"])


def self_test():
    from copy import deepcopy
    r={"tree":"a"*40,"assets":{name:"b"*64 for name in FILES},"stable_setup_sha256":"c"*64}
    q={"beta_source_tree":r["tree"],"stable_setup_sha256":r["stable_setup_sha256"],"beta_setup_sha256":r["assets"][SETUP],
       **dict.fromkeys(("default_install_paths","coexistence_passed","beta_uninstall_preserves_stable","original_document_preserved","cleanup_passed"),True),
       **dict.fromkeys(("clean_missing_runtime_performed","settings_isolation_verified","gen1_migration_performed"),False)}
    verify_coexistence_report(q,r)
    for k in q:
        bad=deepcopy(q);bad[k]=None
        try: verify_coexistence_report(bad,r)
        except ValueError: pass
        else: raise AssertionError("Invalid report accepted: "+k)
    notes=b"v1.1.0-beta.1 unsigned manual SHA-256 WebView2 not performed Gen 1 settings"
    raw=json.dumps(r).encode()
    a={"tag":TAG,"channel":"beta","publication_approved":True,"automatic_install_approved":False,"candidate_evidence_sha256":digest(raw),
       "notes_sha256":digest(notes),"assets":r["assets"],"source_tree":r["tree"],"limitations":list(LIMITATIONS),"reviewer":"test fixture",
       "coexistence_run_id":1,"coexistence_artifact_id":2,"coexistence_head":"d"*40,"coexistence_artifact_sha256":"e"*64}
    verify_approval(a,r,raw,notes)
    for k in a:
        bad=deepcopy(a);bad[k]=None
        try: verify_approval(bad,r,raw,notes)
        except (ValueError,TypeError): pass
        else: raise AssertionError("Invalid approval accepted: "+k)
    r["candidate_head"]="f"*40
    d={"tag_name":TAG,"target_commitish":r["candidate_head"],"prerelease":True,"draft":True,"name":"Mano Studio "+TAG,"body":notes.decode(),
       "assets":[{"name":k,"digest":"sha256:"+v,"state":"uploaded"} for k,v in r["assets"].items()]}
    verify_release(d,r,notes.decode(),True)
    for k in ("tag_name","target_commitish","prerelease","draft","name","body","assets"):
        bad=deepcopy(d);bad[k]=[] if k=="assets" else False
        try: verify_release(bad,r,notes.decode(),True)
        except (ValueError,AttributeError): pass
        else: raise AssertionError("Invalid draft accepted: "+k)
    print("Beta publication guards passed; no API writes")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish",action="store_true")
    args=parser.parse_args()
    publish() if args.publish else self_test()
