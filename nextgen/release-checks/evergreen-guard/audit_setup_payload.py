"""Read-only inventory of the actual application member extracted from Setup.

Uses the reviewed PE parser from scripts/audit_windows_prerequisite_imports.py
on main bc4edf8bd02e695fb2c618f390661d7835df7967. No program execution or runtime registration.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct

def need(ok,reason):
    if not ok:raise ValueError(reason)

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


def inspect(exe):
    need(exe.name=="mano-studio-gen2.exe" and exe.is_file() and not exe.is_symlink() and 0<exe.stat().st_size<=100*1024**2,"Invalid application member")
    raw=exe.read_bytes()
    direct=direct_imports(raw)
    external=[n for n in sorted(set(direct["imports"]+direct["delay_imports"])) if re.match(r"^(vcruntime|msvcp|msvcr|concrt|webview2loader|libgcc|libstdc\+\+|libwinpthread)",n)]
    need(not external,"Additional runtime dependencies require explicit packaging review: "+", ".join(external))
    return {"exe_sha256":hashlib.sha256(raw).hexdigest(),"exe_bytes":len(raw),**direct,
            "known_external_runtime_imports":external,"dynamic_loading_not_exhaustively_audited":True,
            "clean_windows_prerequisites_verified":False}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--exe",type=Path,required=True)
    a=p.parse_args()
    print(json.dumps(inspect(a.exe),indent=2))
