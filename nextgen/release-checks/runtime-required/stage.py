"""Rebundle exact candidate application bytes, never execute a bundled runtime."""
import argparse
import io
import json
from pathlib import Path, PureWindowsPath
import re
import struct
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parents[2] / "scripts"))
from publish_gen2_v1 import gh, read_zip, need, digest
import stable_input as stable
import beta_input as beta
from runtime_template import generate, fixture

PINS = {
 "stable": (stable,"3a75c796d972e60a9c43f4604350f97c568194df","a4955f35a93b4422ff44e768e7018fa68a9bfa61","97905ab2076cb6f50e054976c91a199ecf20cad1",49040225524,16645148990,"1013c2139447363c752f6bb506e38bde04e0700f0bdc060f71cd4605e05cc800","99cd841742186427d45ec9956cbafd928680665b821d08d1f3ca2f02f913587a","7f4f1e954e8f643a70aa130483f022dcea5701b3ee59e2c22294de7aab0af174","c32983187959a8613ccf6da0966198f4e8297c7f61e2a5fde9c22af32f3748f4"),
 "beta": (beta,"ed8e2752e3795ece254f13d7ff075404ea9ec755","4b95dc9184072e8eda75de9a4e059e3e5fe31c1a","d4dde09205a9e6dd8f7a0c52aa32e425d7dfb3d9",49037999888,16644522670,"87c88729349982514e923d0d018b7ec4bc4c32c7103e3aca0bbca7608ded9bd7","d91b921b756dc43eed7a9d839751ca73dc9a3530852b9c0111857ea14ff573f1","0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7","b6b5c28b2947e5ce77ba257ba962b17f63d038f3390f3b9f5e160fa07c8dfef9")
}
EXE = "mano-studio-gen2.exe"
NOTICE = """Mano Studio — system-runtime-dependent Windows x64 distribution
This unsigned manual-download Setup contains the application and notices,
not the Microsoft WebView2 Runtime redistributable. WebView2 Evergreen must
already be installed. Setup does not download, install or update that runtime.
If absent, obtain it directly from Microsoft's official download page:
https://developer.microsoft.com/en-us/microsoft-edge/webview2/
The installed app uses the system WebView2 runtime. Its SmartScreen feature
may send information to Microsoft as described in Microsoft's Privacy
Statement (https://aka.ms/privacy) and Edge privacy whitepaper (SmartScreen
section). The shared runtime may update independently of Mano Studio.
Keep Windows protections enabled; verify the official repository and SHA-256.
Manual distribution only; not a signed automatic update or offline runtime
bootstrap. Preserve your original documents.
"""
def safe(name):
    return all(re.fullmatch(r"[A-Za-z0-9@_. +\-]+",p) and not p.endswith((".", " ")) and not PureWindowsPath(p).is_reserved() for p in name.split("/"))
def git(source,*args):
    return subprocess.check_output(["git","-C",str(source),*args],text=True).strip()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--channel", choices=PINS,required=True)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--evidence",type=Path,required=True)
    a=p.parse_args()
    v,head,tree,checkout,run,artifact,outer,portable,exe,setup=PINS[a.channel]
    source=a.source.resolve()
    need(git(source,"rev-parse","HEAD")==head and git(source,"rev-parse","HEAD^{tree}")==tree,"Wrong source checkout")
    need(not git(source,"status","--porcelain"),"Candidate checkout not clean")
    rows=v.api("/actions/runs?head_sha="+head+"&event=pull_request&per_page=100")
    need(rows["total_count"]<=100,"Ambiguous run history")
    runs=v.verify_runs(rows["workflow_runs"],head,run)
    meta=v.api("/actions/artifacts/"+str(artifact))
    need(meta["workflow_run"]["id"]==run and meta["workflow_run"]["head_sha"]==head and not meta["expired"] and meta["digest"]=="sha256:"+outer and meta["name"]=="mano-studio-"+v.TAG+"-windows-x64-release-candidate" and 0<meta["size_in_bytes"]<=1024**3,"Wrong artifact")
    raw=gh("api",v.API+"/actions/artifacts/"+str(artifact)+"/zip")
    need(len(raw)==meta["size_in_bytes"] and digest(raw)==outer,"Outer digest mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        need(len(z.infolist())==6 and sum(e.file_size for e in z.infolist())<=1024**3,"Unexpected outer expansion")
    assets=read_zip(raw,v.FILES)
    del raw
    need(digest(assets[v.PORTABLE])==portable and digest(assets[v.SETUP])==setup,"Frozen inner asset digest mismatch")
    need(v.api("/git/commits/"+checkout)["tree"]["sha"]==tree,"Built tree mismatch")
    result=v.verify_payload(assets,tree,checkout)
    with zipfile.ZipFile(io.BytesIO(assets[v.PORTABLE])) as z:
        need(len(z.infolist())<=1024 and sum(e.file_size for e in z.infolist())<=128*1024**2,"Unexpected Portable expansion")
    payload=read_zip(assets[v.PORTABLE])
    need(all(safe(n) for n in payload),"Unsafe Windows member")
    need({n for n in payload if not n.startswith("notices/")}=={EXE,"OPEN-FIRST.txt","release-manifest.json"},"Unexpected Portable payload")
    need(not any(n.lower().endswith((".exe",".dll",".msi",".cab",".ps1",".bat",".cmd")) for n in payload if n!=EXE),"Unexpected executable payload")
    binary=payload[EXE]
    need(digest(binary)==exe and binary[:2]==b"MZ" and len(binary)>=64,"Wrong app")
    off=struct.unpack_from("<I",binary,60)[0]
    need(off+26<=len(binary) and binary[off:off+6]==b"PE\0\0\x64\x86" and binary[off+24:off+26]==b"\x0b\x02","Not AMD64 PE32+")
    tauri=source/"nextgen/desktop/src-tauri"
    target=tauri/"target/release"
    notices=tauri/"notices"
    need(not target.exists() and not notices.exists(),"Expected pristine bundle staging paths")
    target.mkdir(parents=True)
    (target/EXE).write_bytes(binary)
    for n,data in payload.items():
        if n.startswith("notices/"):
            out=tauri.joinpath(*n.split("/"))
            out.parent.mkdir(parents=True,exist_ok=True)
            out.write_bytes(data)
            need(digest(out.read_bytes())==digest(data),"Notice readback failed")
    # Keep original notice contents except the known packaging-specific line.
    source_notice=notices/"mpl-source/SOURCES.txt"
    original=source_notice.read_bytes()
    text=original.decode("utf-8-sig")
    matches=[line for line in text.splitlines() if "Setup embeds" in line and "WebView2" in line]
    need(len(matches)==1,"Packaging notice line not uniquely recognized")
    updated=text.replace(matches[0],"This Setup and Portable require the existing system WebView2 runtime. Neither includes or installs the runtime redistributable.")
    source_notice.write_text(updated,encoding="utf-8",newline="\n")
    (notices/"SYSTEM-RUNTIME.txt").write_text(NOTICE,encoding="utf-8",newline="\n")
    (notices/"TAURI-NSIS-TEMPLATE-MIT.txt").write_bytes((ROOT/"UPSTREAM-LICENSE-MIT.txt").read_bytes())
    cfgpath=tauri/"tauri.conf.json"
    cfg=json.loads(cfgpath.read_text(encoding="utf-8"))
    need(cfg["version"]==v.VERSION and cfg["bundle"]["windows"]["nsis"]["installMode"]=="currentUser" and cfg["bundle"]["windows"]["webviewInstallMode"]["type"]=="offlineInstaller","Unexpected frozen config")
    cfg["bundle"]["windows"]["webviewInstallMode"]={"type":"skip"}
    cfg["bundle"]["windows"]["nsis"]["template"]="runtime-required.nsi"
    cfg["bundle"]["createUpdaterArtifacts"]=False
    cfgpath.write_text(json.dumps(cfg,indent=2)+"\n",encoding="utf-8")
    template=generate((ROOT/"upstream-installer.nsi").read_bytes())
    (tauri/"runtime-required.nsi").write_text(template,encoding="utf-8",newline="\n")
    a.evidence.mkdir(parents=True,exist_ok=False)
    (a.evidence/"runtime-predicate-fixture.nsi").write_text(fixture(),encoding="utf-8",newline="\n")
    report={"schema":1,"channel":a.channel,"version":v.VERSION,"head":head,"tree":tree,"checkout":checkout,"run":run,"artifact":artifact,"outer_sha256":outer,"original_setup_sha256":setup,"portable_sha256":portable,"exe_sha256":exe,"original_setup_bytes":len(assets[v.SETUP]),"exact_candidate_checks":runs,"original_notice_sha256":digest(original),"new_notice_sha256":digest(source_notice.read_bytes()),"notice_files":sum(1 for n in notices.rglob("*") if n.is_file()),"template_sha256":digest((tauri/"runtime-required.nsi").read_bytes()),"publication_approved":False,"automatic_install_approved":False,"offline_missing_runtime_verified":False}
    # Verify the exact official prior releases for real upgrade/rollback testing.
    prior_dir=a.evidence/"prior"
    prior_dir.mkdir()
    prior={}
    for role in v.PUBLISHED:
        record=v.published_metadata(role)
        path=prior_dir/(role+".exe")
        gh("release","download",record["tag"],"--repo",v.REPO,"--pattern",record["name"],"--output",str(path))
        need(digest(path.read_bytes())==record["setup_sha256"],"Prior public Setup digest mismatch")
        prior[role]=record
    report["prior"]=prior
    # The static loader has a separate permissive SDK license; verify the exact
    # original notice bytes. This is not clearance of the shared Runtime terms.
    sdk_hashes={"LICENSE.txt":"0af8f1b807512aae39c2ac1aa4d0cae65cabecb6fd554b8439a5162a0d6eca55","NOTICE.txt":"106423785c5b7eba0a8e61d1837f2132e9c828e20ad530f565d981c1df60dd90"}
    for name,expected in sdk_hashes.items():
        need(digest((notices/"webview2-sdk"/name).read_bytes())==expected,"SDK notice changed: "+name)
    report["sdk_notice_hashes"]=sdk_hashes
    (a.evidence/"stage.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("Staged exact candidate application bytes; no compiler or runtime execution.")
if __name__=="__main__":
    main()
