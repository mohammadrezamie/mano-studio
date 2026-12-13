"""Inventory direct PE imports from retained exact candidates. No execution."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import zipfile

REPO="mohammadrezamie/mano-studio"
API="repos/"+REPO
STABLE_ID=16689876735
STABLE_RUN=49143564282
STABLE_HEAD="144fbd52f4d6945afc2c54cd6d0b0946e18c0fb9"
STABLE_OUTER="edd0796c1916298549bd938911c9430a167788bb196fe0d80c006ce0c272c192"
BETA_ZIP="ManoStudio-v1.1.0-beta.2-Windows-x64.zip"
BETA_SHA="c09cef495ed804b8fe20178655be9517115aa5f591972d7184ebf737d0641b6b"
BETA_EXE="0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7"
STABLE_ZIP="ManoStudio-v1.0.1-Windows-x64.zip"
EXE="mano-studio-gen2.exe"

def need(ok,reason):
    if not ok:raise ValueError(reason)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def gh(*args):return subprocess.check_output(["gh",*args],timeout=180)
def api(path):return json.loads(gh("api",path))
def inventory(z):
    rows=z.infolist();names=[e.filename for e in rows]
    need(len(names)==len(set(n.casefold() for n in names)) and len(names)<=2048,"Ambiguous ZIP inventory")
    for e in rows:
        n=e.filename
        need(not e.is_dir() and not n.startswith("/") and "\\" not in n and ":" not in n and not any(p in ("",".","..") for p in n.split("/")) and (e.external_attr>>16)&0o170000!=0o120000,"Unsafe ZIP entry")
    return set(names)

def direct_imports(raw):
    """Bounded PE32+ import and delay-import parsing; no executable loading."""
    need(len(raw)>=256 and raw[:2]==b"MZ","Invalid DOS header")
    pe=struct.unpack_from("<I",raw,60)[0]
    need(64<=pe<=len(raw)-264 and raw[pe:pe+6]==b"PE\0\0\x64\x86","Expected AMD64 PE")
    sections=struct.unpack_from("<H",raw,pe+6)[0]
    optsize=struct.unpack_from("<H",raw,pe+20)[0]
    opt=pe+24
    need(1<=sections<=96 and optsize>=224 and opt+optsize+sections*40<=len(raw) and struct.unpack_from("<H",raw,opt)[0]==0x20b,"Invalid PE optional header")
    headers=struct.unpack_from("<I",raw,opt+60)[0]
    count=struct.unpack_from("<I",raw,opt+108)[0]
    need(count>=14,"Missing data directories")
    imagebase=struct.unpack_from("<Q",raw,opt+24)[0]
    ranges=[]
    for i in range(sections):
        q=opt+optsize+40*i
        vs,va,rs,ptr=struct.unpack_from("<IIII",raw,q+8)
        need(ptr+rs<=len(raw),"Section exceeds file")
        ranges.append((va,rs,ptr))
    def offset(rva,size):
        candidates=[]
        if 0<=rva and rva+size<=min(headers,len(raw)):candidates.append(rva)
        for va,rs,ptr in ranges:
            if va<=rva and rva+size<=va+rs:candidates.append(ptr+rva-va)
        need(len(candidates)==1,"Unmapped/ambiguous RVA")
        return candidates[0]
    def dll(rva):
        start=offset(rva,1)
        end=raw.find(b"\0",start,min(start+260,len(raw)))
        need(end>start,"Unterminated DLL name")
        need(offset(rva,end-start+1)==start,"DLL name crosses section")
        name=raw[start:end].decode("ascii").lower()
        need(re.fullmatch(r"[a-z0-9_.-]+\.dll",name) is not None,"Unexpected DLL name")
        return name
    def table(index,stride):
        rva,size=struct.unpack_from("<II",raw,opt+112+index*8)
        if not rva and not size:return []
        need(rva>0 and stride<=size<=1024*1024,"Invalid import table")
        found=[];terminated=False
        for i in range(min(size//stride,4096)):
            fields=struct.unpack_from("<"+"I"*(stride//4),raw,offset(rva+i*stride,stride))
            if not any(fields):terminated=True;break
            if index==1:
                name=fields[3]
            else:
                need(fields[0] in (0,1),"Unknown delay-import attributes")
                name=fields[1] if fields[0]==1 else fields[1]-imagebase
            need(name>0,"Invalid import name")
            found.append(dll(name))
        need(terminated,"Unterminated import table")
        return sorted(set(found))
    return {"imports":table(1,20),"delay_imports":table(13,32)}

def portable(raw,expected=None):
    need(len(raw)<=32*1024**2,"Portable archive size")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names=inventory(z)
        need(EXE in names and z.getinfo(EXE).file_size<=100*1024**2,"Missing application executable")
        data=z.read(EXE)
        h=sha(data)
        if expected:need(h==expected,"Executable identity mismatch")
        direct=direct_imports(data)
        all_imports=sorted(set(direct["imports"]+direct["delay_imports"]))
        # Flag external runtime candidates; OS/API-set imports still require
        # actual supported clean-OS qualification.
        external=[n for n in all_imports if re.match(r"^(vcruntime|msvcp|msvcr|concrt|webview2loader|libgcc|libstdc\+\+|libwinpthread)",n)]
        packaged={n.rsplit("/",1)[-1].lower() for n in names if n.lower().endswith(".dll")}
        return {"exe_sha256":h,"exe_bytes":len(data),**direct,"packaged_dlls":sorted(packaged),
                "known_external_runtime_imports":external,"known_external_unbundled":[n for n in external if n not in packaged],
                "dynamic_loading_not_exhaustively_audited":True,"clean_windows_prerequisites_verified":False}

def inspect():
    a=api(f"{API}/actions/artifacts/{STABLE_ID}")
    run=api(f"{API}/actions/runs/{STABLE_RUN}")
    need(a["digest"]=="sha256:"+STABLE_OUTER and a["workflow_run"]["id"]==STABLE_RUN and not a["expired"] and a["size_in_bytes"]<400*1024**2,"Stable artifact metadata mismatch")
    need(run["head_sha"]==STABLE_HEAD and run["conclusion"]=="success","Stable run identity")
    raw=gh("api",f"{API}/actions/artifacts/{STABLE_ID}/zip")
    need(len(raw)==a["size_in_bytes"] and sha(raw)==STABLE_OUTER,"Stable archive mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names=inventory(z)
        need({STABLE_ZIP,STABLE_ZIP+".sha256","qualification.json"}<=names,"Stable artifact inventory")
        need(z.getinfo(STABLE_ZIP).file_size<=32*1024**2,"Stable Portable too large")
        p=z.read(STABLE_ZIP);q=json.loads(z.read("qualification.json").decode("utf-8-sig"))
        need(z.read(STABLE_ZIP+".sha256").decode("ascii").strip()==sha(p)+"  "+STABLE_ZIP and q["version"]=="1.0.1" and q["public_release_approved"] is False,"Stable inner evidence mismatch")
        stable=portable(p,q["exe_sha256"])
    with tempfile.TemporaryDirectory() as td:
        gh("release","download","v1.1.0-beta.2","--repo",REPO,"--pattern",BETA_ZIP,"--dir",td)
        p=(Path(td)/BETA_ZIP).read_bytes()
        need(sha(p)==BETA_SHA,"Published Beta Portable hash mismatch")
        beta=portable(p,BETA_EXE)
    return {"schema":1,"stable_unguarded_candidate":stable,"published_beta2":beta,"guarded_review_executables_not_retained":True,"publication_approved":False}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--output",type=Path,required=True);a=p.parse_args()
    q=inspect();data=json.dumps(q,indent=2)+"\n";a.output.write_text(data,encoding="utf-8");print(data)

if __name__=="__main__":main()
