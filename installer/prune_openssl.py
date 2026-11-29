"""Remove optional bundled TLS only when the retained PE import graph permits it."""
import argparse
import hashlib
import json
from pathlib import Path

import pefile


def prune(root):
    binaries = [p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in {".dll", ".pyd", ".exe"}]
    def openssl(p):
        return p.suffix.lower() == ".dll" and p.name.lower().startswith(("libssl", "libcrypto"))
    removed = [p for p in binaries if openssl(p) or p.name.lower() in {"_ssl.pyd", "_hashlib.pyd", "qopensslbackend.dll"}]
    if len([p for p in removed if openssl(p)]) != 4:
        raise ValueError("Unexpected OpenSSL inventory")
    names = {p.name.lower() for p in removed}
    for p in binaries:
        if p in removed:
            continue
        pe = pefile.PE(str(p), fast_load=True)
        try:
            pe.parse_data_directories(directories=[1, 13])
            imports = {e.dll.decode("ascii").lower() for attr in ("DIRECTORY_ENTRY_IMPORT", "DIRECTORY_ENTRY_DELAY_IMPORT") for e in getattr(pe, attr, [])}
        finally:
            pe.close()
        if imports & names:
            raise ValueError(f"Retained dependency {p}: {imports & names}")
    evidence = [{"path": p.relative_to(root).as_posix(), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in removed]
    for p in removed:
        p.unlink()
    return {"removed": evidence, "public_release_approved": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    args.report.write_text(json.dumps(prune(args.root), indent=2), encoding="utf-8")
