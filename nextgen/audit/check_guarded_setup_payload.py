"""Check the exact bytes in a guarded Windows NSIS package without running it."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile

from check_guarded_setup_source import unique_object
from gen2_candidate_pair import require

RUNTIME = "$PLUGINSDIR/MicrosoftEdgeWebView2RuntimeInstaller.exe"
APP = "mano-studio-gen2.exe"
AGREEMENT = "notices/Evergreen-Agreement.txt"
MPL_PATH = re.compile(r"notices/mpl-source/option-ext-[0-9]+\.[0-9]+\.[0-9]+\.crate")
LIMIT = 650 * 1024**2
REQUIRED_LIMITS = {RUNTIME: 600 * 1024**2, APP: 100 * 1024**2, AGREEMENT: 1024**2}
CHUNK = 1024**2


def record(value, limit):
    require(isinstance(value, dict) and value.keys() == {"bytes", "sha256"}
            and type(value["bytes"]) is int and 0 < value["bytes"] <= limit
            and isinstance(value["sha256"], str)
            and re.fullmatch(r"[a-f0-9]{64}", value["sha256"]) is not None,
            "Expected a positive bounded size and full lowercase SHA-256 pin")
    return value


def pins(value):
    require(isinstance(value, dict) and value.keys() == {"setup", "members"}
            and isinstance(value["members"], dict), "Expected Setup and member pins")
    members = value["members"]
    mpl = [name for name in members if MPL_PATH.fullmatch(name)]
    require(len(mpl) == 1 and members.keys() == REQUIRED_LIMITS.keys() | set(mpl),
            "Pin the guarded runtime, app, separate agreement, and reviewed MPL source archive")
    return record(value["setup"], LIMIT), {
        name: record(member, REQUIRED_LIMITS.get(name, 10 * CHUNK))
        for name, member in members.items()
    }


def files_equal(expected, stream, copy=None):
    """Stop when the reviewed byte count is exceeded, before any archive parsing."""
    total = 0
    sha = hashlib.sha256()
    for block in iter(lambda: stream.read(CHUNK), b""):
        total += len(block)
        require(total <= expected["bytes"], "Byte count exceeds reviewed pin")
        sha.update(block)
        if copy is not None:
            copy.write(block)
    return total == expected["bytes"] and sha.hexdigest() == expected["sha256"]


def listing_check(listing, members, setup_size):
    header, sep, body = listing.partition("\n----------\n")
    require(bool(sep) and re.findall(r"^Type = (.+)$", header, re.M) == ["Nsis"]
            and re.findall(r"^Physical Size = (.+)$", header, re.M) == [str(setup_size)],
            "Expected one NSIS archive covering the exact Setup bytes")
    # Detect a second entry with the same basename even when the path,
    # separator, or Windows case/trailing-dot spelling differs.
    candidates = {}
    for block in body.strip().split("\n\n"):
        names = re.findall(r"^Path = (.+)$", block, re.M)
        if not names:
            continue
        require(len(names) == 1, "Ambiguous archive listing")
        name, = names
        norm = name.replace("\\", "/").rsplit("/", 1)[-1].rstrip(" .").casefold()
        candidates.setdefault(norm, []).append((name, re.findall(r"^Size = (.+)$", block, re.M)))
    for path, expected in members.items():
        key = path.rsplit("/", 1)[-1].casefold()
        require(candidates.get(key) == [(path, [str(expected["bytes"])])],
                "Missing, duplicate, misplaced, or wrong-sized required member: " + path)


def inspect(setup, extractor, expected):
    setup_pin, members = pins(expected)
    require(setup.is_file() and not setup.is_symlink() and setup.stat().st_size == setup_pin["bytes"],
            "Setup must be the reviewed regular file of the exact size")
    require(extractor.is_absolute() and extractor.is_file() and not setup.samefile(extractor),
            "Supply the absolute path to a separate trusted 7-Zip executable")
    with tempfile.TemporaryDirectory(prefix="mano-guarded-check-") as scratch:
        snapshot = Path(scratch) / "setup.exe"
        with setup.open("rb") as source, snapshot.open("xb") as dest:
            require(stat.S_ISREG(os.fstat(source.fileno()).st_mode) and files_equal(setup_pin, source, copy=dest),
                    "Setup SHA-256 does not match the reviewed pin")
        snapshot.chmod(0o400)

        def run(args, output):
            # Stream only. No path from the archive is ever used as an output
            # pathname, and only the trusted reader process is started.
            subprocess.run([str(extractor), *args], cwd=scratch, stdin=subprocess.DEVNULL,
                           stdout=output, stderr=subprocess.DEVNULL, check=True, timeout=180)
            output.seek(0)

        with tempfile.TemporaryFile(dir=scratch) as out:
            run(["l", "-slt", "-tNsis", "-sccUTF-8", "--", str(snapshot)], out)
            listing = out.read(4 * CHUNK + 1)
            require(len(listing) <= 4 * CHUNK, "NSIS listing exceeds review limit")
            listing_check(listing.decode("utf-8").replace("\r\n", "\n"), members, setup_pin["bytes"])
        for path, member in members.items():
            with tempfile.TemporaryFile(dir=scratch) as out:
                run(["x", "-so", "-spd", "-ssc", "-tNsis", "-sccUTF-8", "--", str(snapshot), path], out)
                require(files_equal(member, out), "Extracted bytes do not match reviewed member: " + path)
    return {"schema": 1, "setup": setup_pin, "members": members, "static_payload_verified": True,
            "authenticode_verified": False, "actual_offline_install_verified": False,
            "upgrade_rollback_verified": False, "publisher_assent_verified": False,
            "publication_approved": False, "automatic_install_approved": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--setup", required=True, type=Path)
    parser.add_argument("--seven-zip", required=True, type=Path)
    parser.add_argument("--pins", required=True, type=Path)
    args = parser.parse_args()
    try:
        require(args.pins.is_file() and args.pins.stat().st_size <= 16 * 1024, "Invalid pin document")
        report = inspect(args.setup, args.seven_zip, json.loads(
            args.pins.read_text(encoding="utf-8"), object_pairs_hook=unique_object))
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Guarded Setup payload rejected: {error}\n")
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
