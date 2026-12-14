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
from threading import Event, Timer

from check_guarded_setup_source import unique_object
from gen2_candidate_pair import require

RUNTIME = "$PLUGINSDIR/MicrosoftEdgeWebView2RuntimeInstaller.exe"
APP = "mano-studio-gen2.exe"
AGREEMENT = "notices/Evergreen-Agreement.txt"
MPL_PATH = re.compile(r"notices/mpl-source/option-ext-[0-9]+\.[0-9]+\.[0-9]+\.crate")
LIMIT = 650 * 1024**2
REQUIRED_LIMITS = {RUNTIME: 600 * 1024**2, APP: 100 * 1024**2, AGREEMENT: 1024**2}
CHUNK = 1024**2
LISTING_LIMIT = 4 * CHUNK
READER_TIMEOUT = 180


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


def matches_pinned_prefix(expected, stream, copy=None):
    """Hash exactly one bounded segment without depending on EOF."""
    remaining = expected["bytes"]
    sha = hashlib.sha256()
    while remaining:
        block = stream.read(min(CHUNK, remaining))
        if not block:
            return False
        remaining -= len(block)
        sha.update(block)
        if copy is not None:
            copy.write(block)
    return sha.hexdigest() == expected["sha256"]


def files_equal(expected, stream, copy=None):
    matched = matches_pinned_prefix(expected, stream, copy)
    require(not stream.read(1), "Byte count exceeds reviewed pin")
    return matched


def listing_check(listing, members, setup_size):
    header, sep, body = listing.partition("\n----------\n")
    require(bool(sep) and re.findall(r"^Type = (.+)$", header, re.M) == ["Nsis"]
            and re.findall(r"^Physical Size = (.+)$", header, re.M) == [str(setup_size)],
            "Expected one NSIS archive covering the exact Setup bytes")
    # Detect a second entry with the same basename even when the path,
    # separator, or Windows case/trailing-dot spelling differs.
    candidates = {}
    ordered_paths = []
    for block in body.strip().split("\n\n"):
        names = re.findall(r"^Path = (.+)$", block, re.M)
        if not names:
            continue
        require(len(names) == 1, "Ambiguous archive listing")
        name, = names
        if name in members:
            ordered_paths.append(name)
        norm = name.replace("\\", "/").rsplit("/", 1)[-1].rstrip(" .").casefold()
        candidates.setdefault(norm, []).append((name, re.findall(r"^Size = (.+)$", block, re.M)))
    for path, expected in members.items():
        key = path.rsplit("/", 1)[-1].casefold()
        require(candidates.get(key) == [(path, [str(expected["bytes"])])],
                "Missing, duplicate, misplaced, or wrong-sized required member: " + path)
    return tuple(ordered_paths)


def verify_member_stream(stream, ordered_paths, members):
    # 7-Zip writes selected NSIS members in archive order. Independent size
    # and digest boundaries ensure a changed order or concatenation fails.
    for path in ordered_paths:
        require(matches_pinned_prefix(members[path], stream),
                "Extracted bytes do not match reviewed member: " + path)
    require(not stream.read(1), "Extra output after the last reviewed member")


def read_archive(command, scratch, consume, timeout=READER_TIMEOUT):
    """Consume bounded output directly and require a successful reader exit."""
    expired = Event()
    with subprocess.Popen(command, cwd=scratch, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as reader:
        # A buffered read and wait can both block. Kill the direct reader on
        # expiry so it cannot leave either operation waiting on its pipe.
        def expire():
            if reader.poll() is None:
                expired.set()
                reader.kill()

        timer = Timer(timeout, expire)
        timer.daemon = True
        timer.start()
        try:
            result = consume(reader.stdout)
            code = reader.wait()
            if expired.is_set():
                raise subprocess.TimeoutExpired(command, timeout)
            if code:
                raise subprocess.CalledProcessError(code, command)
            return result
        finally:
            timer.cancel()
            timer.join()
            if reader.poll() is None:
                reader.kill()


def read_listing(stream):
    result = stream.read(LISTING_LIMIT + 1)
    require(len(result) <= LISTING_LIMIT, "NSIS listing exceeds review limit")
    return result.decode("utf-8").replace("\r\n", "\n")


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

        # No shell, archive-defined output path, or temporary extracted file.
        listing = read_archive(
            [str(extractor), "l", "-slt", "-tNsis", "-sccUTF-8", "--", str(snapshot)],
            scratch, read_listing,
        )
        ordered_paths = listing_check(listing, members, setup_pin["bytes"])
        read_archive(
            [str(extractor), "x", "-so", "-spd", "-ssc", "-tNsis", "-sccUTF-8", "--",
             str(snapshot), *ordered_paths],
            scratch, lambda stream: verify_member_stream(stream, ordered_paths, members),
        )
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
