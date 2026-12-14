"""Read-only signing preflight for the exact published offline Setup pair.

Read approved bytes, extract known NSIS members, observe actual PE resources and
Windows trust status. This is not a signer, provider approval or installer test.
"""
import argparse
import json
from pathlib import Path
import re
import struct
import subprocess
import tempfile

from scripts.audit_guarded_offline_review import API, REPO, api, decode, hexstr, need
from scripts.audit_retained_offline_candidate import (
    APP, VENDOR, PINS, MAX_ARCHIVE, file_digest, require_fields, setup_name, verify_nsis,
)

ROOT = Path(__file__).resolve().parents[1]
READBACK = ROOT / "docs/release-evidence/owner-offline-public-readback-20261214.json"
OBSERVE = ROOT / "scripts/observe_windows_signing_metadata.ps1"
TEXT_FIELDS = (
    "product_name", "product_version", "file_version", "company_name", "original_filename",
    "internal_name", "file_description", "legal_copyright", "language",
)
MACHINES = {0x14C: "x86", 0x8664: "x64", 0xAA64: "arm64"}


def pe_machine(path):
    with path.open("rb") as stream:
        header = stream.read(64)
        need(len(header) == 64 and header[:2] == b"MZ", "Missing PE DOS header")
        offset = struct.unpack_from("<I", header, 60)[0]
        need(64 <= offset <= min(path.stat().st_size - 26, 1024 * 1024), "Invalid PE offset")
        stream.seek(offset)
        pe = stream.read(26)
    need(len(pe) == 26 and pe[:4] == b"PE\0\0", "Missing PE signature")
    machine = struct.unpack_from("<H", pe, 4)[0]
    magic = struct.unpack_from("<H", pe, 24)[0]
    need(machine in MACHINES and magic == (0x10B if machine == 0x14C else 0x20B),
         "Unknown or inconsistent PE architecture")
    return MACHINES[machine]


def observe(path):
    raw = subprocess.run(
        ["pwsh", "-NoProfile", "-NonInteractive", "-File", str(OBSERVE), "-Binary", str(path)],
        check=True, capture_output=True, timeout=180,
    ).stdout
    need(len(raw) <= 64 * 1024, "Oversized metadata observation")
    result = decode(raw)
    result["machine"] = pe_machine(path)
    return result


def validate_observation(row, size, digest, role):
    require_fields(row, {"bytes": size, "sha256": digest})
    need(row.get("machine") in MACHINES.values(), "Invalid PE machine")
    if role == "application":
        need(row["machine"] == "x64", "Application architecture mismatch")
    for field in TEXT_FIELDS:
        need(isinstance(row.get(field), str) and len(row[field]) <= 4096,
             "Invalid PE text field: " + field)
    for field in ("file_version_parts", "product_version_parts"):
        parts = row.get(field)
        need(isinstance(parts, list) and len(parts) == 4 and
             all(type(n) is int and 0 <= n <= 65535 for n in parts),
             "Invalid numeric version field: " + field)
    if role in ("application", "setup"):
        require_fields(row, {"authenticode_status": "NotSigned"})
        need(all(field in row and row[field] is None for field in
                 ("signer_subject", "signer_sha256", "timestamp_subject")),
             "Unexpected signing identity for known unsigned package")
    else:
        require_fields(row, {"authenticode_status": "Valid"})
        need(isinstance(row.get("signer_subject"), str) and
             re.search(r"(^|,\s*)O=Microsoft Corporation(,|$)", row["signer_subject"]),
             "Unexpected embedded runtime signer")
        need(hexstr(row.get("signer_sha256")), "Missing runtime certificate fingerprint")
    return row


def verify_public_identity(release, pin, q):
    require_fields(release, {"id": q["release_id"], "tag_name": "v" + pin["version"],
                            "draft": False, "prerelease": pin["channel"] == "beta"})
    need(isinstance(release.get("published_at"), str) and release["published_at"],
         "Missing publication time")
    name = setup_name(pin)
    expected = q["assets"]
    need(expected[name] == [pin["setup_bytes"], pin["setup_sha256"]], "Published pin mismatch")
    need(len(release["assets"]) == len(expected), "Public asset inventory mismatch")
    for item in release["assets"]:
        n = item["name"]
        need(n in expected, "Unexpected public asset")
        size, digest = expected[n]
        require_fields(item, {"size": size, "digest": "sha256:" + digest, "state": "uploaded",
                              "browser_download_url": f"https://github.com/{REPO}/releases/download/v{pin['version']}/{n}"})
    need({x["name"] for x in release["assets"]} == set(expected), "Duplicate or missing public asset")
    require_fields(q, {"source": pin["head"], "tree": pin["tree"], "version": pin["version"],
                       "channel": pin["channel"], "public_readback_verified": True,
                       "automatic_install_approved": False})
    return name


def inspect(channel, seven):
    pin = decode(PINS.read_bytes())[channel]
    q = decode(READBACK.read_bytes())["channels"][channel]
    release = api(f"{API}/releases/{q['release_id']}")
    name = verify_public_identity(release, pin, q)
    ref = api(f"{API}/git/ref/tags/v{pin['version']}")["object"]
    require_fields(ref, {"type": "commit", "sha": pin["head"]})
    commit = api(f"{API}/git/commits/{pin['head']}")
    require_fields(commit, {"sha": pin["head"]})
    require_fields(commit["tree"], {"sha": pin["tree"]})
    with tempfile.TemporaryDirectory(prefix="mano-signing-review-") as directory:
        work = Path(directory)
        subprocess.run(["gh", "release", "download", "v" + pin["version"], "--repo", REPO,
                        "--pattern", name, "--dir", str(work)],
                       check=True, capture_output=True, timeout=600)
        need(list(work.iterdir()) == [work / name], "Unexpected download inventory")
        setup = work / name
        need(file_digest(setup, MAX_ARCHIVE) == (pin["setup_bytes"], pin["setup_sha256"]),
             "Exact public Setup mismatch")
        members = verify_nsis(setup, pin, seven, work)
        paths = {"setup": setup, "application": work / "members" / APP,
                 "runtime": work / "members" / VENDOR}
        expected = {"setup": (pin["setup_bytes"], pin["setup_sha256"]),
                    "application": (pin["exe_bytes"], pin["exe_sha256"]),
                    "runtime": (pin["runtime_bytes"], pin["runtime_sha256"])}
        observations = {}
        for role, path in paths.items():
            observations[role] = validate_observation(observe(path), *expected[role], role)
            need(file_digest(path, MAX_ARCHIVE) == expected[role], "File changed after observation")
    return {
        "schema": 1, "scope": "exact-public-unsigned-signing-preflight",
        "channel": channel, "version": pin["version"], "release_id": q["release_id"],
        "source_commit": pin["head"], "source_tree": pin["tree"],
        "configured_product_name": pin["product_name"], "configured_identifier": pin["identifier"],
        "actual_pe_observations": observations, "verified_members": members,
        "public_setup_readback_verified": True, "embedded_runtime_signature_verified": True,
        "provider_metadata_approved": False, "windows_publisher_verified_for_mano": False,
        "installer_executed": False, "publication_approved": False, "automatic_install_approved": False,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", choices=("stable", "beta"), required=True)
    parser.add_argument("--seven", required=True, help="Trusted local 7-Zip executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = inspect(args.channel, args.seven)
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(result, output, indent=2)
        output.write("\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
