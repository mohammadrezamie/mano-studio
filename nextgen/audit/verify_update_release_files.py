"""Offline release-file consistency audit. NOT signature or publisher verification."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import sys

TARGET = "windows-x86_64-nsis"
BASE = "https://github.com/mohammadrezamie/mano-studio/releases/download/"
MAX_SIZE = 512 * 1024 * 1024


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON field")
        result[key] = value
    return result


def read_small(path, limit):
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    require(len(data) <= limit, "Metadata exceeds size limit")
    return data


def version_channel(version):
    match = re.fullmatch(r"(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-beta\.([1-9][0-9]*))?", version)
    require(match is not None, "Noncanonical version")
    require(all(len(n) <= 10 and int(n) <= 4294967295 for n in match.groups() if n is not None),
            "Version component exceeds u32")
    return "beta" if match.group(4) else "stable"


def signature_version(signature):
    """Parse only the CLI signature envelope. Its comment is NOT trusted yet."""
    require(isinstance(signature, str) and 0 < len(signature) <= 8192, "Invalid signature envelope")
    lines = base64.b64decode(signature, validate=True).decode("utf-8").splitlines()
    require(len(lines) == 4 and lines[0].startswith("untrusted comment: ")
            and lines[2].startswith("trusted comment: "), "Invalid Minisign document")
    signed = base64.b64decode(lines[1], validate=True)
    global_sig = base64.b64decode(lines[3], validate=True)
    require(len(signed) == 74 and signed[:2] in (b"Ed", b"ED") and len(global_sig) == 64,
            "Invalid signature record")
    fields = [part[8:] for part in lines[2][len("trusted comment: "):].split("\t")
              if part.startswith("version:")]
    require(len(fields) == 1, "Missing or ambiguous signed-version field")
    return fields[0]


def verify_files(manifest, installer, signature_file, channel, version):
    require(channel in ("stable", "beta") and version_channel(version) == channel,
            "Version/channel mismatch")
    expected = f"ManoStudio-Setup-v{version}-x64.exe"
    require(installer.name == expected and signature_file.name == expected + ".sig",
            "Wrong installer or signature filename")
    raw = json.loads(read_small(manifest, 1024 * 1024), object_pairs_hook=unique_object)
    require(isinstance(raw, dict), "Manifest must be an object")
    require(type(raw.get("generation")) is int and raw["generation"] == 2
            and raw.get("channel") == channel and raw.get("version") == version
            and raw.get("tag") == f"v{version}" and raw.get("target") == TARGET
            and raw.get("draft") is False and raw.get("prerelease") is (channel == "beta"),
            "Manifest identity mismatch")
    platforms = raw.get("platforms")
    require(isinstance(platforms, dict) and set(platforms) == {TARGET}, "Unexpected platform set")
    asset = platforms[TARGET]
    require(isinstance(asset, dict) and asset.get("url") == f"{BASE}v{version}/{expected}",
            "Unexpected installer URL")
    signature = read_small(signature_file, 8192).decode("ascii").strip()
    require(asset.get("signature") == signature, "Signature file differs from manifest")
    require(signature_version(signature) == version, "Signature comment version differs")
    declared = asset.get("size")
    require(type(declared) is int and 0 < declared <= MAX_SIZE, "Invalid declared size")
    sha = asset.get("sha256")
    require(isinstance(sha, str) and re.fullmatch(r"[a-f0-9]{64}", sha), "Invalid declared SHA-256")
    digest = hashlib.sha256()
    size = 0
    with installer.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            size += len(chunk)
            require(size <= declared and size <= MAX_SIZE, "Installer exceeds declared size")
            digest.update(chunk)
    require(size == declared and digest.hexdigest() == sha, "Installer size or SHA-256 mismatch")
    return {"result": "CONSISTENT_NOT_AUTHENTICATED", "channel": channel, "version": version,
            "size": size, "sha256": sha}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--installer", type=Path, required=True)
    parser.add_argument("--signature", type=Path, required=True)
    parser.add_argument("--channel", choices=("stable", "beta"), required=True)
    parser.add_argument("--version", required=True)
    args = parser.parse_args()
    try:
        result = verify_files(args.manifest, args.installer, args.signature, args.channel, args.version)
    except (OSError, ValueError, UnicodeError) as error:
        print(f"Consistency audit rejected: {error}", file=sys.stderr)
        return 1
    print(json.dumps(result, sort_keys=True))
    print("NOT cryptographic verification, publisher validation, or release approval.", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
