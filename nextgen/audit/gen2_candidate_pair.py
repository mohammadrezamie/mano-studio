"""Read-only preflight for Gen 2 Windows Setup plus Portable preview candidates.

GitHub API snapshots and both Windows package job logs must come from GitHub.
This does not authenticate a publisher, sign, approve, or publish a release.
"""

import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import zipfile


REPO = "mohammadrezamie/mano-studio"
REPO_ID = 1470075767
SETUP_WORKFLOW = ".github/workflows/gen2-desktop-spike.yml"
PORTABLE_WORKFLOW = ".github/workflows/gen2-portable-preview.yml"
SETUP_ARTIFACT = "gen2-0.2.0-windows-x64-setup-experiment"
EVIDENCE_ARTIFACT = "gen2-desktop-packaging-evidence"
PORTABLE_ARTIFACT = "gen2-windows-x64-portable-preview"
PORTABLE = "ManoStudio-Gen2-Preview-Windows-x64.zip"
APP = "mano-studio-gen2.exe"
SETUP_BUILD_LOCKS = {
    "Cargo.lock": "nextgen/desktop/src-tauri/Cargo.lock",
    "package-lock.json": "nextgen/workbench/package-lock.json",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def trusted_git(source_repo):
    """Read only local Git objects from the explicitly reviewed clone."""
    root = source_repo.resolve()
    # Do not let caller-provided Git environment or replace refs redirect the
    # trusted source path or reinterpret an exact commit's object contents.
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env.update(GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="", GIT_TERMINAL_PROMPT="0", GIT_OPTIONAL_LOCKS="0")

    def git(*args):
        try:
            return subprocess.run(
                ["git", "--no-replace-objects", "-C", str(root), *args],
                env=env, capture_output=True, check=True, timeout=15,
            ).stdout
        except (OSError, subprocess.SubprocessError) as error:
            raise ValueError("Missing or unreadable local Git object in the reviewed source clone") from error

    top = os.fsdecode(git("rev-parse", "--show-toplevel").rstrip(b"\r\n"))
    require(Path(top).resolve() == root, "Select the root of the reviewed local Git clone")
    return git


def check_git_source(git, head, checkout, tree):
    """Tie expected source IDs to existing local objects, without network."""
    for sha in {head, checkout}:
        require(git("cat-file", "-t", sha).rstrip(b"\r\n") == b"commit",
                "Expected a local Git object of type commit")
    headers = git("cat-file", "commit", checkout).split(b"\n\n", 1)[0].split(b"\n")
    require(headers[0] == b"tree " + tree.encode("ascii"), "Local Git checkout tree disagrees with expected source")
    require(git("cat-file", "-t", tree).rstrip(b"\r\n") == b"tree", "Expected a local Git object of type tree")
    if checkout == head:
        return "pr_head"
    parents = [line[7:] for line in headers[1:] if line.startswith(b"parent ")]
    require(len(parents) == 2 and parents[1] == head.encode("ascii"),
            "Local Git checkout is not a PR merge of the expected PR head")
    return "pr_merge_of_expected_head"


def check_run(record, workflow, head):
    require(record["repository"]["id"] == REPO_ID
            and record["repository"]["full_name"] == REPO
            and record["head_repository"]["id"] == REPO_ID
            and record["head_sha"] == head
            and record["path"].split("@")[0] == workflow
            and record["event"] == "pull_request"
            and record["status"] == "completed" and record["conclusion"] == "success",
            "Wrong repository, workflow, event, source or result")


def check_artifact(record, name, run, path):
    workflow_run = record["workflow_run"]
    require(record["name"] == name and record["expired"] is False
            and workflow_run["id"] == run["id"]
            and workflow_run["repository_id"] == REPO_ID
            and workflow_run["head_repository_id"] == REPO_ID
            and workflow_run["head_sha"] == run["head_sha"]
            and path.stat().st_size == record["size_in_bytes"],
            f"Wrong run, source, status or length for {name}")
    with path.open("rb") as f:
        require(record["digest"] == "sha256:" + digest(f), f"Wrong wrapper digest for {name}")


def exact_names(z):
    files = z.infolist()
    seen = set()
    for entry in files:
        name = entry.filename
        parts = name.split("/")
        require(not entry.is_dir() and name == entry.orig_filename
                and all(part not in ("", ".", "..") and not part.endswith((".", " "))
                        and re.fullmatch(r"[A-Za-z0-9@_. +()-]+", part) for part in parts)
                and name.lower() not in seen,
                "Unexpected or duplicate archive path")
        seen.add(name.lower())
    return {entry.filename for entry in files}


def pe_asset(z, name, architectures):
    with z.open(name) as f:
        header = f.read(4096)
    require(len(header) >= 64 and header[:2] == b"MZ", "Missing PE header")
    pe = struct.unpack_from("<I", header, 60)[0]
    require(pe + 24 + 152 <= len(header) and header[pe:pe+4] == b"PE\0\0",
            "Invalid PE header")
    variant = (header[pe+4:pe+6], header[pe+24:pe+26])
    architecture = {(b"\x64\x86", b"\x0b\x02"): "x64", (b"\x4c\x01", b"\x0b\x01"): "x86"}.get(variant)
    require(architecture in architectures, "Unexpected Windows PE architecture")
    security_directory = 144 if architecture == "x64" else 128
    cert_offset, cert_length = struct.unpack_from("<II", header, pe + 24 + security_directory)
    with z.open(name) as f:
        return {"name": name, "bytes": z.getinfo(name).file_size, "sha256": digest(f),
                "pe_architecture": architecture, "certificate_table_present": bool(cert_offset and cert_length)}


def check_setup_build_locks(evidence, names, git, checkout):
    records = {}
    for name, source_path in SETUP_BUILD_LOCKS.items():
        require(name in names, f"Setup evidence is missing {name}")
        source = git("cat-file", "blob", f"{checkout}:{source_path}")
        entry = evidence.getinfo(name)
        # A standard Windows checkout can add exactly one CR per source LF.
        # Bound the read before opening the member; don't normalize arbitrary text.
        max_size = len(source) + source.count(b"\n")
        require(len(source) <= entry.file_size <= max_size, f"Setup evidence disagrees with reviewed {name}")
        with evidence.open(entry) as f:
            raw = f.read(max_size + 1)
        same = raw == source
        require(same or (b"\r" not in source and raw == source.replace(b"\n", b"\r\n")),
                f"Setup evidence disagrees with reviewed {name}")
        records[name] = {"source_path": source_path, "source_sha256": hashlib.sha256(source).hexdigest(),
                         "evidence_sha256": hashlib.sha256(raw).hexdigest(),
                         "representation": "exact_git_bytes" if same else "windows_crlf_checkout"}
    return records


def check_installed_app(evidence, names, setup_hash):
    name = "installed-app.json"
    if name not in names:
        return None  # Older preview archives did not record the installed file.
    invalid = "Invalid installed application evidence"
    require(0 < evidence.getinfo(name).file_size <= 1024, invalid)
    record = json.loads(evidence.read(name).decode("utf-8-sig"))
    require(isinstance(record, dict)
            and record.keys() == {"schema", "name", "bytes", "sha256", "setup_sha256"}
            and type(record["schema"]) is int and record["schema"] == 1
            and record["name"] == APP
            and type(record["bytes"]) is int and 512 <= record["bytes"] <= 64 * 1024 * 1024
            and all(isinstance(record[key], str) and re.fullmatch(r"[a-f0-9]{64}", record[key])
                    for key in ("sha256", "setup_sha256")), invalid)
    require(record["setup_sha256"] == setup_hash, "Installed application evidence refers to a different Setup")
    return record


def check_checkout_log(contents, expected, label):
    log = contents.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    log_commits = re.findall(r"(?m)^[^\n]*git\.exe[\" ]+log -1 --format=%H[^\n]*\n[^\n]*?([a-f0-9]{40})\s*$", log)
    require(log_commits == [expected], f"Could not tie {label} checkout to the expected source")



def read_setup(setup_wrapper, evidence_wrapper, git, checkout):
    """Read the Setup and its evidence after the wrapper digests are verified."""
    with zipfile.ZipFile(setup_wrapper) as z, zipfile.ZipFile(evidence_wrapper) as e:
        names = exact_names(z)
        evidence_names = exact_names(e)
        setup_build_locks = check_setup_build_locks(e, evidence_names, git, checkout)
        require(len(names) == 1, "Expected exactly one Setup payload")
        setup_name, = names
        require(re.fullmatch(r"Mano Studio Gen2 Preview_[0-9.]+_x64-setup\.exe", setup_name), "Not a Gen 2 Setup filename")
        # NSIS uses an x86 installer stub even when the application is x64.
        setup = pe_asset(z, setup_name, {"x86", "x64"})
        require(0 < e.getinfo("setup-sha256.json").file_size <= 4096, "Invalid Setup digest record")
        ci_hash = json.loads(e.read("setup-sha256.json").decode("utf-8-sig"))
        require(ci_hash["Algorithm"] == "SHA256" and ci_hash["Hash"].lower() == setup["sha256"]
                and ci_hash["Path"].replace("\\", "/").split("/")[-1] == setup_name,
                "Setup binary disagrees with CI digest record")
        installed = check_installed_app(e, evidence_names, setup["sha256"])

    return setup, setup_build_locks, installed


def verify(args, meta):
    require(all(re.fullmatch(r"[a-f0-9]{40}", value) for value in (args.head, args.checkout, args.tree)),
            "Supply full head, checkout and tree SHA-1 IDs")
    git = trusted_git(args.source_repo)
    checkout_kind = check_git_source(git, args.head, args.checkout, args.tree)
    setup_run, portable_run = meta["setup_run"], meta["portable_run"]
    check_run(setup_run, SETUP_WORKFLOW, args.head)
    check_run(portable_run, PORTABLE_WORKFLOW, args.head)
    for field, name, run, path in (
        ("setup", SETUP_ARTIFACT, setup_run, args.setup),
        ("evidence", EVIDENCE_ARTIFACT, setup_run, args.evidence),
        ("portable", PORTABLE_ARTIFACT, portable_run, args.portable),
    ):
        check_artifact(meta[field], name, run, path)

    require(not args.setup_log.samefile(args.portable_log), "Setup and Portable need separate job logs")
    setup_log, portable_log = args.setup_log.read_bytes(), args.portable_log.read_bytes()
    require(setup_log != portable_log, "Setup and Portable have identical job log contents")
    check_checkout_log(setup_log, args.checkout, "Setup")
    check_checkout_log(portable_log, args.checkout, "Portable")

    setup, setup_build_locks, installed = read_setup(args.setup, args.evidence, git, args.checkout)

    with zipfile.ZipFile(args.portable) as z:
        require(exact_names(z) == {PORTABLE, PORTABLE + ".sha256"}, "Unexpected Portable wrapper contents")
        payload = z.read(PORTABLE)
        zip_hash = hashlib.sha256(payload).hexdigest()
        require(z.read(PORTABLE + ".sha256").decode().split() == [zip_hash, PORTABLE],
                "Portable ZIP does not match CI checksum")
        with zipfile.ZipFile(io.BytesIO(payload)) as p:
            names = exact_names(p)
            m = json.loads(p.read("preview-manifest.json"))
            require(m["schema"] == 1 and m["channel"] == "preview"
                    and m["platform"] == "windows-x64"
                    and m["source_commit"] == args.checkout and m["source_tree"] == args.tree
                    and m["public_release_approved"] is False and m["requires_system_webview2"] is True,
                    "Unexpected Portable release or source identity")
            entries = {item["path"]: item for item in m["files"]}
            require(len(entries) == len(m["files"]) and names == entries.keys() | {"preview-manifest.json"}
                    and {name for name in names if name.lower().endswith(".exe")} == {APP},
                    "Portable payload missing, extra or duplicated")
            require("OPEN-FIRST.txt" in names and "notices/rust/index.json" in names
                    and "notices/npm-production-inventory.json" in names,
                    "Portable prerequisite notes or license inventory missing")
            for name, entry in sorted(entries.items()):
                with p.open(name) as f:
                    require(p.getinfo(name).file_size == entry["bytes"] and digest(f) == entry["sha256"],
                            f"Portable manifest mismatch: {name}")
            portable_app = pe_asset(p, APP, {"x64"})

    installed_matches = None if installed is None else all(
        installed[key] == portable_app[key] for key in ("bytes", "sha256"))
    if getattr(args, "require_installed_app", False):
        require(installed is not None, "Setup is missing installed application evidence")
        require(installed_matches, "The installed application does not match the Portable executable")

    return {
        "schema": 1,
        "public_release_approved": False,
        "publisher_authenticity_verified": False,
        "source": {"pr_head": args.head, "checkout": args.checkout, "tree": args.tree,
                   "checkout_kind": checkout_kind, "local_git_binding_verified": True,
                   "setup_checkout_log_matches": True, "portable_checkout_log_matches": True},
        "setup": {**setup, "run": setup_run["id"], "artifact": meta["setup"]["id"],
                  "evidence_artifact": meta["evidence"]["id"], "build_locks": setup_build_locks,
                  "installed_app": installed, "installed_matches_portable": installed_matches},
        "portable": {"name": PORTABLE, "bytes": len(payload), "sha256": zip_hash, "app": portable_app,
                     "run": portable_run["id"], "artifact": meta["portable"]["id"], "requires_system_webview2": True},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("setup", "evidence", "portable", "metadata", "setup-log", "portable-log"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--source-repo", type=Path, required=True,
                        help="Root of a trusted clone with the exact source objects already fetched")
    for name in ("head", "checkout", "tree"):
        parser.add_argument("--" + name, required=True)
    parser.add_argument("--require-installed-app", action="store_true",
                        help="Require a hosted installed application record that matches Portable byte for byte")
    args = parser.parse_args()
    try:
        report = verify(args, read_json(args.metadata))
    except (OSError, ValueError, TypeError, KeyError, zipfile.BadZipFile) as e:
        parser.exit(1, f"Preview pair preflight failed: {e}\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
