"""Carry verified Qt notice inputs to the exact native-TLS candidate, without refreezing."""
import hashlib, json, shutil, zipfile, sys
from pathlib import Path
import pefile

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def locate(root, pattern):
    files=list(Path(root).rglob(pattern))
    if len(files)!=1: raise ValueError(f"Expected one {pattern}: {files}")
    return files[0]
def checked_extract(p,dest):
    from installer.windows_zip_paths import validate_windows_paths
    with zipfile.ZipFile(p) as z:
        validate_windows_paths(z,"ManoStudio/")
        if z.testzip(): raise ValueError("CRC failure")
        z.extractall(dest)
def qt_inventory(root):
    return {p.relative_to(root).as_posix():sha(p) for p in root.rglob("*")
            if p.is_file() and p.suffix.lower() in {".dll",".pyd",".qm"} and
            any(part.lower() in {"pyside6","shiboken6"} for part in p.relative_to(root).parts)}
def main():
    current=locate("new","*native-tls-REVIEW-ONLY.zip")
    checksum=Path(str(current)+".sha256").read_text(encoding="utf-8-sig").split()[0]
    if sha(current)!=checksum: raise ValueError("New portable checksum mismatch")
    old=locate("old","*Windows-x64.zip")
    if sha(old)!="5fa7c3f2e79290126c2cd7e401f60652f5dfb5ba82a48af3d69f551e533fa0c3":
        raise ValueError("Old portable digest mismatch")
    checked_extract(current,Path("dist")); checked_extract(old,Path("prior"))
    root=Path("dist/ManoStudio"); prior=Path("prior/ManoStudio")
    mesa=root/"_internal/PySide6/opengl32sw.dll"
    if mesa.exists():
        if sha(mesa)!="18aedc7a4b610f53bcc7b7a5c5ed9293c7e86f030e3273ad54ed3bb1ebd36702":
            raise ValueError("Unreviewed Mesa bytes")
        for p in root.rglob("*"):
            if p==mesa or p.suffix.lower() not in {".dll",".pyd",".exe"}: continue
            pe=pefile.PE(str(p),fast_load=True)
            try:
                pe.parse_data_directories(directories=[1,13])
                if any(e.dll.lower()==b"opengl32sw.dll" for a in ("DIRECTORY_ENTRY_IMPORT","DIRECTORY_ENTRY_DELAY_IMPORT") for e in getattr(pe,a,[])):
                    raise ValueError("Retained binary imports Mesa")
            finally: pe.close()
        mesa.unlink()
    Path("evidence").mkdir(exist_ok=True)
    # TLS removals are intentional; compare all remaining native Qt files and catalogs.
    def filtered(root):
        return {k:v for k,v in qt_inventory(root).items() if not Path(k).name.lower().startswith(("libssl","libcrypto")) and Path(k).name.lower()!="qopensslbackend.dll"}
    a,b=filtered(root),filtered(prior)
    if a!=b: raise ValueError("Qt binary/catalog delta requires review: "+str(sorted(set(a)^set(b)|{k for k in a.keys()&b.keys() if a[k]!=b[k]})))
    for p in root.rglob("*"):
        if p.suffix.lower() in {".dll",".pyd"} and p.name.lower().startswith(("libssl","libcrypto","_ssl.pyd","qopensslbackend.dll")):
            raise ValueError("Bundled OpenSSL remains")
    notices=root/"third-party-notices"
    # OpenSSL was verified before pruning. Its now-historical inventory
    # belongs in the build evidence rather than the installed notices.
    openssl_notices=notices/"openssl"
    if openssl_notices.is_dir():
        shutil.move(openssl_notices,Path("evidence")/"removed-openssl-notices")
    old_notices=prior/"third-party-notices"
    folders=[p for p in old_notices.iterdir() if p.is_dir() and (p/"REVIEW-MANIFEST.json").is_file()]
    if len(folders)!=1: raise ValueError("Expected expanded upstream notices")
    manifest=json.loads((folders[0]/"REVIEW-MANIFEST.json").read_text(encoding="utf-8-sig"))
    records=[r for m in manifest["modules"] for r in m["files"]]
    if len(records)<200: raise ValueError("Incomplete notices")
    for r in records:
        p=folders[0]/r["path"]
        if not p.is_file() or sha(p)!=r["sha256"]: raise ValueError("Notice mismatch")
    shutil.copytree(folders[0],notices/folders[0].name)
    inv=notices/"inventory.json"; data=json.loads(inv.read_text(encoding="utf-8-sig"))
    data["binaries"]=[{"path":p.relative_to(root).as_posix(),"size":p.stat().st_size,"sha256":sha(p)}
        for p in sorted(root.rglob("*")) if p.is_file() and p.suffix.lower() in {".dll",".exe",".pyd"}]
    inv.write_text(json.dumps(data,indent=2)+"\n",encoding="utf-8")
    Path("evidence/exact-payload.json").write_text(json.dumps({"input_portable_sha256":checksum,"matching_qt_entries":len(a),"verified_notice_records":len(records),"application_sha256":sha(root/"ManoStudio.exe"),"public_release_approved":False},indent=2))
if __name__=="__main__": main()
