"""Fetch fixed, hash-pinned upstream archives for the Windows source-build pilot."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from shutil import copyfileobj
import subprocess
import tempfile
from urllib.request import urlopen


QT_BASE = "https://download.qt.io/archive/qt/6.12/6.12.1/submodules"
PYSIDE_BASE = "https://download.qt.io/official_releases/QtForPython/pyside6/PySide6-6.12.0-src"
ARCHIVES = {
    "qtbase-everywhere-src-6.12.1": (QT_BASE, "cd837bb9fd631e20439a04eaa0c2f252f19ad92fdf5adf10229d0fbc2fab2d53"),
    "qtsvg-everywhere-src-6.12.1": (QT_BASE, "6a7157a9a0556a129ae6582c7fbe57a0d6c0b83083cfcbd38d5d4a93b30c46e1"),
    "qtimageformats-everywhere-src-6.12.1": (QT_BASE, "20a40732228cf0734c5b2335d4a816c1cab97dcdcc6d13073c0b1065e1c6c608"),
    "qttranslations-everywhere-src-6.12.1": (QT_BASE, "5d537a0b849df9a0586fb20435ce232bc3e21e95025134f6ea8f5cc19622158a"),
    "pyside-setup-everywhere-src-6.12.0": (PYSIDE_BASE, "099c1a597cf33c1b000e11cf68a0b82d216fb802bf81726efc720394f10c7751"),
}


def extract(archive, destination):
    if os.name != "nt":
        subprocess.run(["tar", "-xf", str(archive), "-C", str(destination)],
                       check=True, timeout=180)
        return
    # Git for Windows may provide a tar that interprets a drive letter
    # as a remote archive. Use the Windows runner's configured 7-Zip.
    seven_zip = Path(os.environ["ProgramFiles"]) / "7-Zip" / "7z.exe"
    with tempfile.TemporaryDirectory(dir=destination) as temporary:
        subprocess.run([str(seven_zip), "x", "-y", "-bso0", f"-o{temporary}", str(archive)],
                       check=True, timeout=120)
        tar = Path(temporary) / archive.stem
        subprocess.run([str(seven_zip), "x", "-y", "-bso0", f"-o{destination}", str(tar)],
                       check=True, timeout=180)


def acquire(destination, evidence, *, download_only=False, verify_only=False):
    archives = destination / "archives"
    archives.mkdir(parents=True, exist_ok=True)
    records = []
    for name, (base, expected) in ARCHIVES.items():
        filename = name + ".tar.xz"
        archive = archives / filename
        url = f"{base}/{filename}"
        if not verify_only:
            with urlopen(url, timeout=45) as response, archive.open("wb") as output:
                copyfileobj(response, output)
        with archive.open("rb") as stream:
            actual = hashlib.file_digest(stream, "sha256").hexdigest()
        if actual != expected:
            raise ValueError(f"Upstream source hash mismatch: {filename}")
        print(f"Verified {filename} {actual}", flush=True)
        if not download_only and not name.startswith("qttranslations-"):
            extract(archive, destination)
            print(f"Extracted {name}", flush=True)
            if not (destination / name).is_dir():
                raise ValueError(f"Source tree missing after extraction: {name}")
        records.append({"filename": filename, "url": url, "sha256": actual})
    evidence.write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("evidence", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--download-only", action="store_true")
    modes.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    acquire(args.destination.resolve(), args.evidence,
            download_only=args.download_only, verify_only=args.verify_only)
