"""Independently read back the frozen Beta 4 review package; never execute it."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import stat
import subprocess
import tempfile
import zipfile

from scripts.audit_guarded_offline_review import (
    API, NAMES, api, decode, flags, need, verify,
)
from scripts.audit_retained_offline_candidate import (
    APP, VENDOR, MAX_ARCHIVE, MAX_SMALL, NOTICE, OFFLINE, PAYLOAD,
    digest_stream, file_digest, require_fields, setup_name, verify_nsis,
    verify_remote, verify_reports,
)
from scripts.review_public_signing_metadata import observe, validate_observation

PINS = Path(__file__).resolve().parents[1] / "docs/release-evidence/beta4-review-pins.json"
PREFLIGHT = "candidate-source-preflight.json"
AGREEMENT = "evergreen-agreement-review.json"
SHARED = {PREFLIGHT, AGREEMENT, PAYLOAD, OFFLINE}
EVIDENCE_NAMES = NAMES | {PREFLIGHT, PAYLOAD}
LIMIT = 2 * 1024 * 1024
SOURCE_PATHS = {
    "template_blob": "nextgen/release-checks/evergreen-guard/guarded-installer.nsi",
    "agreement_blob": "nextgen/workbench/src/evergreen-review.txt",
}


def source_hashes(pin):
    """Fetch independently pinned prior source blobs, not candidate-supplied digests."""
    hashes = {}
    for key, path in SOURCE_PATHS.items():
        expected = pin[key]
        for ref in (pin["prior"], pin["head"], pin["checkout"]):
            item = api(f"{API}/contents/{path}?ref={ref}")
            require_fields(item, {"sha": expected, "type": "file"})
        blob = api(f"{API}/git/blobs/{expected}")
        require_fields(blob, {"sha": expected, "encoding": "base64"})
        raw = base64.b64decode("".join(blob["content"].split()), validate=True)
        need(0 < len(raw) <= LIMIT and len(raw) == blob["size"], "Invalid source blob size")
        git_blob = hashlib.sha1(b"blob " + str(len(raw)).encode("ascii") + b"\0" + raw).hexdigest()
        need(git_blob == expected, "Source blob digest mismatch")
        hashes[key] = hashlib.sha256(raw).hexdigest()
    return hashes


def verify_preflight(raw, pin, hashes):
    report = decode(raw)
    require_fields(report, {"schema": 1, "checkout": pin["checkout"], "tree": pin["tree"],
        "channel": pin["channel"], "version": pin["version"], "identifier": pin["identifier"],
        "template_source_sha256": hashes["template_blob"],
        "agreement_source_sha256": hashes["agreement_blob"]})
    flags(report, ("source_preflight_passed",), ("publication_approved", "built_payload_verified",
        "publisher_assent_verified", "clean_offline_windows_acceptance_verified",
        "automatic_install_approved"))


def check_entries(z, expected, setup_pin=None):
    rows = z.infolist()
    need(len(rows) == len(expected) and {e.filename for e in rows} == expected,
         "Archive inventory mismatch")
    for e in rows:
        kind = stat.S_IFMT(e.external_attr >> 16)
        need(not e.is_dir() and kind in (0, stat.S_IFREG) and not (e.flag_bits & 1),
             "Unsafe archive member")
        limit = setup_pin["setup_bytes"] if setup_pin and e.filename == setup_name(setup_pin) else MAX_SMALL
        need(0 < e.file_size <= limit, "Unexpected archive member size")


def verify_evidence(archive, pin, hashes):
    need(file_digest(archive, LIMIT) == (pin["evidence_bytes"], pin["evidence_sha256"]),
         "Evidence archive identity mismatch")
    with zipfile.ZipFile(archive) as z:
        check_entries(z, EVIDENCE_NAMES)
        need(sum(e.file_size for e in z.infolist()) <= LIMIT, "Evidence expansion limit")
        files = {name: z.read(name) for name in EVIDENCE_NAMES}
    verify_preflight(files[PREFLIGHT], pin, hashes)
    agreement = decode(files[AGREEMENT])
    require_fields(agreement, {"prior_agreement_source": pin["prior"],
        "agreement_sha256": pin["agreement_sha256"], "actual_end_user_assent": False})
    summary = verify({name: files[name] for name in NAMES}, pin["channel"], {pin["agreement_sha256"]})
    require_fields(summary, {k: pin[k] for k in ("channel", "setup_bytes", "setup_sha256",
        "runtime_bytes", "runtime_sha256", "agreement_sha256")})
    verify_reports(decode(files[PAYLOAD]), decode(files[OFFLINE]), pin)
    return files, summary


def verify_candidate(archive, pin, work, evidence):
    need(file_digest(archive, MAX_ARCHIVE) == (pin["archive_bytes"], pin["archive_sha256"]),
         "Candidate archive identity mismatch")
    name = setup_name(pin)
    setup = work / name
    with zipfile.ZipFile(archive) as z:
        check_entries(z, {name, name + ".sha256", NOTICE} | SHARED, pin)
        need(z.getinfo(name).file_size == pin["setup_bytes"], "Setup member size mismatch")
        need(z.read(name + ".sha256").decode("ascii").splitlines() ==
             [pin["setup_sha256"] + "  " + name], "Invalid checksum member")
        notice = z.read(NOTICE).decode("utf-8-sig")
        need(notice.startswith("REVIEW CANDIDATE ONLY. Not a public release. Unsigned.") and
             "not carried forward" in notice and "Do not install on an ordinary workstation." in notice,
             "Missing review-only restriction")
        for shared in SHARED:
            need(z.read(shared) == evidence[shared], "Cross-artifact report mismatch: " + shared)
        with z.open(name) as src, setup.open("xb") as out:
            actual = digest_stream(src, pin["setup_bytes"], out)
        need(actual == (pin["setup_bytes"], pin["setup_sha256"]), "Actual Setup mismatch")
    return setup


def verify_evidence_identity(pin):
    item = api(f"{API}/actions/artifacts/{pin['evidence_artifact']}")
    require_fields(item, {"id": pin["evidence_artifact"], "name": pin["evidence_name"],
        "size_in_bytes": pin["evidence_bytes"], "digest": "sha256:" + pin["evidence_sha256"],
        "expired": False})
    require_fields(item["workflow_run"], {"id": pin["run"], "head_sha": pin["head"],
        "head_branch": pin["branch"], "repository_id": 1470075767, "head_repository_id": 1470075767})


def download_artifact(artifact_id, path):
    with path.open("xb") as out:
        subprocess.run(["gh", "api", f"{API}/actions/artifacts/{artifact_id}/zip"],
            stdout=out, check=True, timeout=600)


def inspect(pin, seven):
    verify_remote(pin)
    verify_evidence_identity(pin)
    hashes = source_hashes(pin)
    with tempfile.TemporaryDirectory(prefix="mano-beta4-audit-") as directory:
        work = Path(directory)
        evidence_zip, candidate_zip = work / "evidence.zip", work / "candidate.zip"
        download_artifact(pin["evidence_artifact"], evidence_zip)
        evidence, summary = verify_evidence(evidence_zip, pin, hashes)
        download_artifact(pin["artifact"], candidate_zip)
        setup = verify_candidate(candidate_zip, pin, work, evidence)
        members = verify_nsis(setup, pin, seven, work)
        observations = {}
        for role, path, prefix in (
            ("setup", setup, "setup"), ("application", work / "members" / APP, "exe"),
            ("runtime", work / "members" / VENDOR, "runtime"),
        ):
            expected = (pin[prefix + "_bytes"], pin[prefix + "_sha256"])
            row = validate_observation(observe(path), *expected, role)
            if role in ("application", "setup"):
                require_fields(row, {"product_name": pin["product_name"],
                    "product_version": pin["version"], "file_version": pin["version"]})
            need(file_digest(path, MAX_ARCHIVE) == expected, "File changed after observation")
            observations[role] = row
    return {"schema": 1, "scope": "exact-beta4-review-byte-audit-only", **pin,
        "source_hashes": hashes, "verified_members": members,
        "refusal_and_cancellation_evidence": summary, "actual_pe_observations": observations,
        "archive_and_setup_bytes_verified": True, "source_tree_verified": True,
        "cross_artifact_reports_verified": True, "embedded_member_hashes_verified": True,
        "fresh_embedded_microsoft_signature_verified": True,
        "actual_application_executed": False, "actual_terms_accepted": False,
        "publisher_assent_verified": False, "actual_offline_install_verified": False,
        "actual_skip_verified": False, "upgrade_rollback_verified": False,
        "publication_approved": False, "automatic_install_approved": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seven", required=True, help="Trusted local 7-Zip executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = inspect(decode(PINS.read_bytes()), args.seven)
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result, out, indent=2)
        out.write("\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
