"""Stage only the exact already-built #704 Portable review bytes (no rebuild)."""
import argparse
import json
from pathlib import Path, PureWindowsPath
import struct
import zipfile
import io
import re
from publish_gen2_v1 import gh, read_zip, need, digest, sha

REPO = "mohammadrezamie/mano-studio"
API = "repos/" + REPO
HEAD = "9b9b70f8e4fb93773558bb203bcebb246afd8e89"
BASE = "981ea72aac44ef81a5873f15c8bc4f9cbba9c0bd"
CHECKOUT = "66bb1b28ae7e83ef64f79a7a14feb717a606d8fb"
RUN = 49114344065
ARTIFACT = 16676112951
OUTER_SHA = "37464209167fcfe63df52168fd0643c286ec1c9cd6f611625adf628424f44fe9"
OUTER_SIZE = 7648505
ZIP = "ManoStudio-Gen2-Preview-Windows-x64.zip"
EXE = "mano-studio-gen2.exe"

def api(path):
    return json.loads(gh("api", API + path))

def safe_member(path):
    return all(
        re.fullmatch(r"[A-Za-z0-9@_. +\-]+", p)
        and not p.endswith((".", " "))
        and not PureWindowsPath(p).is_reserved()
        for p in path.split("/")
    )

def verify_portable(raw, tree):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        need(len(z.infolist()) <= 1024, "Unexpected number of members")
        need(sum(e.file_size for e in z.infolist()) <= 128 * 1024**2, "Unbounded portable expansion")
    payload = read_zip(raw)
    need(all(safe_member(name) for name in payload), "Unsafe Windows archive member")
    need("preview-manifest.json" in payload, "Manifest missing")
    manifest = json.loads(payload.pop("preview-manifest.json"))
    need(manifest.get("schema") == 1 and manifest.get("channel") == "preview"
         and manifest.get("platform") == "windows-x64"
         and manifest.get("source_commit") == CHECKOUT and manifest.get("source_tree") == tree
         and manifest.get("requires_system_webview2") is True
         and manifest.get("public_release_approved") is False, "Portable provenance or scope mismatch")
    entries = manifest["files"]
    need(len(entries) == len(payload) and {e["path"] for e in entries} == set(payload), "Manifest inventory mismatch")
    for e in entries:
        data = payload[e["path"]]
        need(type(e["bytes"]) is int and e["bytes"] == len(data) and e["sha256"] == digest(data), "Manifest member hash mismatch")
    need({name for name in payload if not name.startswith("notices/")} == {EXE, "OPEN-FIRST.txt"}, "Unexpected executable or payload")
    need(not any(name.lower().endswith((".exe", ".dll", ".msi", ".bat", ".cmd", ".ps1")) for name in payload if name != EXE), "Unexpected executable member")
    need(all(name in payload for name in ("notices/Mano-Studio-LICENSE.txt", "notices/rust/index.json", "notices/npm-production-inventory.json")), "Required notices missing")
    binary = payload[EXE]
    need(len(binary) >= 64 and binary[:2] == b"MZ", "Missing PE header")
    off = struct.unpack_from("<I", binary, 60)[0]
    need(off + 26 <= len(binary) and binary[off:off+6] == b"PE\0\0\x64\x86" and binary[off+24:off+26] == b"\x0b\x02", "Not AMD64 PE32+")
    return payload, {"exe_sha256":digest(binary),"portable_sha256":digest(raw),"notice_files":sum(n.startswith("notices/") for n in payload)}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", type=Path, required=True)
    args = parser.parse_args()
    need(not args.stage.exists() and args.stage.parent.is_dir(), "Use a fresh staging directory")
    run = api("/actions/runs/" + str(RUN))
    need(run["head_sha"] == HEAD and run["head_repository"]["full_name"] == REPO
         and run["event"] == "pull_request" and run["conclusion"] == "success"
         and run["name"] == "Gen 2 Windows x64 portable preview", "Wrong qualification run")
    artifact = api("/actions/artifacts/" + str(ARTIFACT))
    need(artifact["name"] == "gen2-windows-x64-portable-preview"
         and artifact["expired"] is False and artifact["size_in_bytes"] == OUTER_SIZE
         and artifact["digest"] == "sha256:" + OUTER_SHA
         and artifact["workflow_run"]["id"] == RUN
         and artifact["workflow_run"]["head_sha"] == HEAD, "Wrong artifact identity")
    head = api("/git/commits/" + HEAD)
    checkout = api("/git/commits/" + CHECKOUT)
    tree = head["tree"]["sha"]
    need(sha(tree,40) and checkout["tree"]["sha"] == tree
         and {p["sha"] for p in checkout["parents"]} == {HEAD,BASE}, "Actual checkout tree/parents mismatch")
    raw = gh("api", API + "/actions/artifacts/" + str(ARTIFACT) + "/zip")
    need(len(raw) == OUTER_SIZE and digest(raw) == OUTER_SHA, "Outer archive mismatch")
    files = read_zip(raw, {ZIP, ZIP + ".sha256"})
    need(files[ZIP+".sha256"].decode("ascii").strip() == digest(files[ZIP])+"  "+ZIP, "ZIP checksum sidecar mismatch")
    payload, report = verify_portable(files[ZIP],tree)
    args.stage.mkdir()
    dest = args.stage / "app"
    dest.mkdir()
    for path, data in payload.items():
        target = dest.joinpath(*path.split("/"))
        target.parent.mkdir(parents=True,exist_ok=True)
        with target.open("xb") as out:
            out.write(data)
        need(digest(target.read_bytes()) == digest(data), "Staging readback mismatch")
    report.update({"schema":1,"head":HEAD,"checkout":CHECKOUT,"tree":tree,"run":RUN,"artifact_id":ARTIFACT,
                   "artifact_sha256":OUTER_SHA,"public_release_approved":False,"automatic_install_approved":False})
    (args.stage/"provenance.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("Exact no-install review artifact staged:",report["exe_sha256"])

if __name__ == "__main__":
    main()
