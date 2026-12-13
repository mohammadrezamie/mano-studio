"""Retain the exact candidate pair; never publish a GitHub Release."""
import argparse
import json
from pathlib import Path
import shutil
import sys
import zipfile
import subprocess
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parents[2]/"scripts"))
from publish_gen2_v1 import digest,need,read_zip,sha
from stage import PINS,safe,EXE

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--evidence",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--review-head",required=True)
    a=p.parse_args()
    e=a.evidence
    stage=json.loads((e/"stage.json").read_text(encoding="utf-8-sig"))
    clean=json.loads((e/"runtime-required-result.json").read_text(encoding="utf-8-sig"))
    up=json.loads((e/"runtime-required-upgrade.json").read_text(encoding="utf-8-sig"))
    v,head,tree,checkout,run,artifact,outer,portable,exe,original_setup=PINS[stage["channel"]]
    need(sha(a.review_head,40) and stage["head"]==head and stage["tree"]==tree and stage["checkout"]==checkout and stage["exe_sha256"]==exe,"Review identity mismatch")
    for record in (clean,up):
        need(record["channel"]==stage["channel"] and record["version"]==v.VERSION and record["completed"] is True and record["publication_approved"] is False and record["automatic_install_approved"] is False,"Review incomplete")
    for key in ("runtime_redistributable_absent","native_smoke","uninstall","external_synthetic_documents_preserved"):
        need(clean[key] is True,"Missing clean-install gate: "+key)
    for key in ("prior_smoke","in_place_upgrade","upgraded_smoke","candidate_removed","rollback_verified","external_synthetic_documents_preserved"):
        need(up[key] is True,"Missing upgrade gate: "+key)
    need(stage["channel"]!="beta" or up["stable_coexistence_verified"] is True,"Missing Stable coexistence")
    tauri=a.source/"nextgen/desktop/src-tauri"
    setup=list((tauri/"target/release/bundle/nsis").glob("*setup.exe"))
    need(len(setup)==1 and digest(setup[0].read_bytes())==clean["setup_sha256"]==up["setup_sha256"],"Review Setup changed")
    binary=(tauri/"target/release"/EXE).read_bytes()
    need(digest(binary)==exe==clean["installed_exe_sha256"]==up["exe_sha256"],"Application changed")
    notices=tauri/"notices"
    payload={EXE:binary,"OPEN-FIRST.txt":("Mano Studio "+v.VERSION+" — WINDOWS X64, SYSTEM RUNTIME REQUIRED\n\nExtract the entire ZIP into a writable folder and run "+EXE+".\nMicrosoft Edge WebView2 Evergreen Runtime must already be installed.\nNo runtime installer is included, downloaded or launched. If absent, get it directly from https://developer.microsoft.com/en-us/microsoft-edge/webview2/. Core workspaces run locally.\nThe shared runtime can update independently and SmartScreen may send data to Microsoft.\nSee https://aka.ms/privacy and https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen.\nThe application is unsigned. Keep Windows protections enabled; verify the official release origin and SHA-256 checksums before use. Manual installation only; not an authenticated automatic update.\nSee notices/ for license and source details. Preserve your original documents.\n").encode("utf-8")}
    for path in sorted(notices.rglob("*")):
        need(not path.is_symlink(),"Unexpected notice symlink")
        if path.is_file():
            rel="notices/"+path.relative_to(notices).as_posix()
            need(safe(rel) and not rel.lower().endswith((".exe",".dll",".msi",".cab",".ps1",".bat",".cmd")),"Unsafe notice path")
            payload[rel]=path.read_bytes()
    need(sum(n.startswith("notices/") for n in payload)==stage["notice_files"],"Notice count mismatch")
    manifest={"schema":1,"channel":stage["channel"],"version":v.VERSION,"platform":"windows-x64","source_commit":checkout,"source_tree":tree,"review_head":a.review_head,"requires_system_webview2":True,"includes_runtime_redistributable":False,"public_release_approved":False,"automatic_install_approved":False,"files":[{"path":n,"bytes":len(b),"sha256":digest(b)} for n,b in sorted(payload.items())]}
    payload["release-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    a.output.mkdir(parents=True,exist_ok=False)
    pzip=a.output/("ManoStudio-"+v.TAG+"-Windows-x64.zip")
    psetup=a.output/("ManoStudio-Setup-"+v.TAG+"-x64.exe")
    shutil.copyfile(setup[0],psetup)
    with zipfile.ZipFile(pzip,"x",compression=zipfile.ZIP_DEFLATED) as z:
        for n,b in sorted(payload.items()):
            z.writestr(zipfile.ZipInfo(n),b,compress_type=zipfile.ZIP_DEFLATED)
    need(read_zip(pzip.read_bytes(),set(payload))==payload,"Portable readback mismatch")
    need(digest(psetup.read_bytes())==clean["setup_sha256"],"Setup readback mismatch")
    assets={}
    for path in (psetup,pzip):
        h=digest(path.read_bytes());assets[path.name]={"sha256":h,"bytes":path.stat().st_size}
        (a.output/(path.name+".sha256")).write_text(h+"  "+path.name+"\n",encoding="ascii")
    source_file=notices/"mpl-source/option-ext-0.2.0.crate"
    shutil.copyfile(source_file,a.output/source_file.name)
    assets[source_file.name]={"sha256":digest(source_file.read_bytes()),"bytes":source_file.stat().st_size}
    result={"schema":1,"channel":stage["channel"],"version":v.VERSION,"review_head":a.review_head,"review_checkout":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"original_candidate":head,"source_commit":checkout,"source_tree":tree,"original_artifact":artifact,"original_artifact_sha256":outer,"exe_sha256":exe,"assets":assets,"clean_install":clean,"upgrade":up,"requires_system_webview2":True,"public_release_approved":False,"automatic_install_approved":False}
    (a.output/"qualification.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("Retained exact candidate Setup and matching Portable. No public release.")
if __name__=="__main__":main()
