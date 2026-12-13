"""Read-only verification of the retained Stable and Beta offline candidate bytes.

Never execute a Setup or its members; never emit an authorized guest manifest.
"""
import argparse
import hashlib
import json
from pathlib import Path, PureWindowsPath
import re
import stat
import subprocess
import tempfile
import zipfile

from scripts.audit_guarded_offline_review import API, DECISIONS, api, decode, flags, hexstr, need

PINS = Path(__file__).resolve().parents[1] / "docs/release-evidence/retained-offline-candidate-pins.json"
PAYLOAD = "guarded-setup-payload-review.json"
OFFLINE = "offline-prerequisite-review.json"
NOTICE = "REVIEW-ONLY.txt"
MAX_SMALL = 256 * 1024
MAX_ARCHIVE = 512 * 1024 * 1024
CHUNK = 1024 * 1024
VENDOR = "MicrosoftEdgeWebView2RuntimeInstaller.exe"
APP = "mano-studio-gen2.exe"
TERMS = "Evergreen-Agreement.txt"
MPL = "option-ext-0.2.0.crate"


def setup_name(pin):
    return "ManoStudio-Setup-v" + pin["version"] + "-x64.exe"


def digest_stream(src, limit, destination=None):
    h = hashlib.sha256()
    size = 0
    while block := src.read(CHUNK):
        size += len(block)
        need(size <= limit, "Byte limit exceeded")
        h.update(block)
        if destination is not None:
            destination.write(block)
    return size, h.hexdigest()


def file_digest(path, limit):
    need(path.is_file() and not path.is_symlink() and path.stat().st_size <= limit, "Invalid local file")
    with path.open("rb") as f:
        return digest_stream(f, limit)


def require_fields(obj, expected):
    need(isinstance(obj, dict), "Invalid report object")
    for key, value in expected.items():
        need(type(obj.get(key)) is type(value) and obj[key] == value, "Incorrect field: " + key)


def verify_reports(payload, offline, pin):
    shared = {k: pin[k] for k in ("channel", "setup_sha256", "setup_bytes", "runtime_sha256", "runtime_bytes")}
    require_fields(payload, {**shared, "schema": 1, "version": pin["version"],
        "identifier": pin["identifier"], "product_name": pin["product_name"],
        "source_checkout": pin["checkout"], "source_tree": pin["tree"],
        "file_version": pin["version"], "product_version": pin["version"],
        "agreement_notice_sha256": pin["agreement_sha256"],
        "mpl_corresponding_source_sha256": pin["mpl_sha256"],
        "setup_signature_status": "NotSigned", "exe_signature_status": "NotSigned"})
    flags(payload, ("completed",), ("actual_application_executed", "actual_terms_accepted",
        "publication_approved", "automatic_install_approved"))
    require_fields(payload.get("application"), {k: pin[k] for k in ("exe_sha256", "exe_bytes")})
    require_fields(offline, {**shared, "schema": 1})
    flags(offline, ("completed", "actual_runtime_member_verified"),
          ("actual_missing_runtime_install_verified", "actual_skip_verified", "publication_approved"))
    need(hexstr(str(offline.get("runtime_thumbprint", "")).lower(), 40), "Missing vendor certificate identity")
    need(isinstance(offline.get("runtime_signer"), str) and
         re.search(r"(^|,\s*)O=Microsoft Corporation(,|$)", offline["runtime_signer"]), "Wrong vendor")
    cases = offline.get("synthetic_cases")
    need(isinstance(cases, list) and len(cases) == len(DECISIONS), "Synthetic decision inventory")
    for case, (machine, user, code) in zip(cases, DECISIONS):
        require_fields(case, {"machine": machine, "user": user, "expected": code, "actual": code})


def verify_zip(archive, pin, work):
    need(file_digest(archive, MAX_ARCHIVE) == (pin["archive_bytes"], pin["archive_sha256"]), "Outer archive mismatch")
    name = setup_name(pin)
    expected = {name, name + ".sha256", PAYLOAD, OFFLINE, NOTICE}
    setup = work / name
    with zipfile.ZipFile(archive) as z:
        entries = z.infolist()
        need(len(entries) == len(expected) and {e.filename for e in entries} == expected, "Unexpected archive inventory")
        for entry in entries:
            kind = stat.S_IFMT(entry.external_attr >> 16)
            need(not entry.is_dir() and kind in (0, stat.S_IFREG) and not (entry.flag_bits & 1), "Unsafe ZIP member")
            limit = pin["setup_bytes"] if entry.filename == name else MAX_SMALL
            need(0 < entry.file_size <= limit, "Unexpected member size")
        need(z.getinfo(name).file_size == pin["setup_bytes"], "Setup member size")
        checksum = z.read(name + ".sha256").decode("ascii").splitlines()
        need(checksum == [pin["setup_sha256"] + "  " + name], "Invalid checksum member")
        notice = z.read(NOTICE).decode("utf-8-sig")
        need(notice.startswith("REVIEW CANDIDATE ONLY. Not a public release. Unsigned.") and
             "Do not install on an ordinary workstation." in notice, "Missing review-only restriction")
        verify_reports(decode(z.read(PAYLOAD)), decode(z.read(OFFLINE)), pin)
        with z.open(name) as src, setup.open("xb") as out:
            actual = digest_stream(src, pin["setup_bytes"], out)
        need(actual == (pin["setup_bytes"], pin["setup_sha256"]), "Actual Setup mismatch")
    return setup


def verify_nsis(setup, pin, seven, work):
    listing = subprocess.run([seven, "l", "-slt", "-sccUTF-8", str(setup)],
                             check=True, capture_output=True, timeout=90).stdout.decode("utf-8")
    members = [PureWindowsPath(line[7:].strip()).name.casefold()
               for line in listing.splitlines() if line.startswith("Path = ")]
    names = (VENDOR, APP, TERMS, MPL)
    for name in names:
        need(members.count(name.casefold()) == 1, "Missing or ambiguous NSIS member: " + name)
    need("microsoftedgewebview2setup.exe" not in members, "Online bootstrapper present")
    out = work / "members"
    out.mkdir()
    subprocess.run([seven, "e", str(setup), "-r", "-y", "-o" + str(out), *("*" + n for n in names)],
                   check=True, capture_output=True, timeout=300)
    files = list(out.iterdir())
    need({p.name for p in files} == set(names) and len(files) == len(names), "Unexpected extracted files")
    expected = {VENDOR: (pin["runtime_bytes"], pin["runtime_sha256"]),
                APP: (pin["exe_bytes"], pin["exe_sha256"]),
                TERMS: (MAX_SMALL, pin["agreement_sha256"]),
                MPL: (MAX_SMALL, pin["mpl_sha256"])}
    result = {}
    for name, (size, digest) in expected.items():
        actual_size, actual_hash = file_digest(out / name, size)
        need(actual_hash == digest and (name not in (VENDOR, APP) or actual_size == size),
             "Embedded member differs: " + name)
        result[name] = {"bytes": actual_size, "sha256": actual_hash}
    return result


def verify_remote(pin):
    run = api(f"{API}/actions/runs/{pin['run']}")
    require_fields(run, {"head_sha": pin["head"], "head_branch": pin["branch"],
                         "event": "pull_request", "status": "completed", "conclusion": "success",
                         "name": pin["run_name"]})
    artifact = api(f"{API}/actions/artifacts/{pin['artifact']}")
    require_fields(artifact, {"id": pin["artifact"], "name": pin["artifact_name"],
        "size_in_bytes": pin["archive_bytes"], "digest": "sha256:" + pin["archive_sha256"], "expired": False})
    require_fields(artifact.get("workflow_run"), {"id": pin["run"], "head_sha": pin["head"],
        "head_branch": pin["branch"], "repository_id": 1470075767, "head_repository_id": 1470075767})
    checkout = api(f"{API}/commits/{pin['checkout']}")
    head = api(f"{API}/commits/{pin['head']}")
    for obj, sha in ((checkout, pin["checkout"]), (head, pin["head"])):
        require_fields(obj, {"sha": sha})
        require_fields(obj["commit"]["tree"], {"sha": pin["tree"]})
    diff = api(f"{API}/compare/{pin['head']}...{pin['checkout']}")
    require_fields(diff, {"status": "ahead", "ahead_by": 1, "behind_by": 0, "files": []})
    require_fields(diff["merge_base_commit"], {"sha": pin["head"]})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", choices=("stable", "beta"), required=True)
    parser.add_argument("--seven", required=True, help="Path to trusted local 7-Zip executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    pins = decode(PINS.read_bytes())
    need(set(pins) == {"stable", "beta"}, "Pin channel inventory")
    pin = pins[args.channel]
    verify_remote(pin)
    with tempfile.TemporaryDirectory(prefix="mano-retained-audit-") as tmp:
        work = Path(tmp)
        archive = work / "candidate.zip"
        with archive.open("xb") as out:
            subprocess.run(["gh", "api", f"{API}/actions/artifacts/{pin['artifact']}/zip"],
                           stdout=out, check=True, timeout=600)
        setup = verify_zip(archive, pin, work)
        members = verify_nsis(setup, pin, args.seven, work)
    report = {"schema": 1, **pin, "verified_members": members,
              "archive_and_setup_bytes_verified": True, "source_tree_verified": True,
              "embedded_member_hashes_verified": True,
              "fresh_authenticode_verification": False,
              "actual_application_executed": False, "actual_terms_accepted": False,
              "manual_guest_test_authorized": False, "offline_gate_approved": False,
              "publication_approved": False, "automatic_install_approved": False}
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
