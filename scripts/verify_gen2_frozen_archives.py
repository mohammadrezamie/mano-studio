"""Read-only preflight of the two exact December candidate archives.

Never extracts, launches, downloads, or approves an installer.
"""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

from scripts.verify_gen2_clean_offline_reports import SPECS, PROVENANCE

ARCHIVES = {
    "stable": (49040225524, 311694821,
        "1013c2139447363c752f6bb506e38bde04e0700f0bdc060f71cd4605e05cc800",
        "99cd841742186427d45ec9956cbafd928680665b821d08d1f3ca2f02f913587a"),
    "beta": (49037999888, 312745393,
        "87c88729349982514e923d0d018b7ec4bc4c32c7103e3aca0bbca7608ded9bd7",
        "d91b921b756dc43eed7a9d839751ca73dc9a3530852b9c0111857ea14ff573f1"),
}
CHUNK = 1024 * 1024
MAX_MEMBER = 512 * CHUNK

def digest(stream, limit):
    h = hashlib.sha256()
    size = 0
    while True:
        block = stream.read(CHUNK)
        if not block:
            break
        size += len(block)
        if size > limit:
            raise ValueError("File exceeds expected bound")
        h.update(block)
    return size, h.hexdigest()

def inspect_archive(path, *, archive_size, archive_sha, members):
    """Check exact archive bytes before parsing, then exact named members.

    Only used with immutable production specifications in the CLI.
    """
    with Path(path).open("rb") as stream:
        if digest(stream, archive_size) != (archive_size, archive_sha):
            raise ValueError("Candidate archive size or SHA-256 mismatch")
        stream.seek(0)
        with ZipFile(stream) as archive:
            names = archive.namelist()
            if len(names) != len(set(names)):
                raise ValueError("Duplicate archive member")
            result = {}
            for name, expected in members.items():
                if names.count(name) != 1:
                    raise ValueError("Exact candidate member missing: " + name)
                info = archive.getinfo(name)
                if info.is_dir() or not 0 < info.file_size <= MAX_MEMBER:
                    raise ValueError("Invalid candidate member size")
                with archive.open(info) as member:
                    size, sha = digest(member, info.file_size)
                if size != info.file_size or sha != expected:
                    raise ValueError("Candidate member mismatch: " + name)
                result[name] = {"size_bytes": size, "sha256": sha}
            # Detect ordinary changes to the opened file during verification.
            stream.seek(0)
            if digest(stream, archive_size) != (archive_size, archive_sha):
                raise ValueError("Candidate archive changed during inspection")
            return result

def verify(path, channel):
    version, head, setup, _ = SPECS[channel]
    tree, artifact = PROVENANCE[channel]
    run, size, outer, portable = ARCHIVES[channel]
    members = {
        f"ManoStudio-Setup-v{version}-x64.exe": setup,
        f"ManoStudio-v{version}-Windows-x64.zip": portable,
    }
    checked = inspect_archive(path, archive_size=size, archive_sha=outer, members=members)
    return {"channel": channel, "version": version, "candidate_head": head,
        "source_tree": tree, "workflow_run": run, "artifact_id": artifact,
        "archive_size_bytes": size, "archive_sha256": outer, "members": checked,
        "archive_integrity_verified": True, "publisher_authenticity_verified": False,
        "offline_gate_approved": False, "redistribution_approved": False,
        "publication_approved": False, "automatic_install_approved": False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stable", type=Path, required=True)
    parser.add_argument("--beta", type=Path, required=True)
    args = parser.parse_args()
    reports = [verify(args.stable, "stable"), verify(args.beta, "beta")]
    print(json.dumps({"schema": 1, "reports": reports, "publication_approved": False}, indent=2))

if __name__ == "__main__":
    main()
