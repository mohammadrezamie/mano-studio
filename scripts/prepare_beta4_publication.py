"""Prepare exact Beta 4 release inputs without creating a release or accepting terms."""
import argparse
import json
from pathlib import Path
import tempfile
import zipfile

from scripts.audit_guarded_offline_review import API, api, decode, flags, need
from scripts.audit_retained_offline_candidate import (
    APP, VENDOR, MPL, TERMS, MAX_ARCHIVE, file_digest, require_fields,
    setup_name, verify_nsis, verify_remote,
)
from scripts.audit_beta4_review import (
    PINS, LIMIT, check_entries, download_artifact, source_hashes,
    verify_candidate, verify_evidence, verify_evidence_identity,
)
from scripts.review_public_signing_metadata import validate_observation

AUDIT_PIN = PINS.with_name("beta4-independent-audit-pin.json")
AUDIT_FILE = "beta4-independent-byte-audit.json"


def audit_identity(record):
    run = api(f"{API}/actions/runs/{record['run']}")
    require_fields(run, {"head_sha": record["head"], "head_branch": "review/beta4-independent-byte-audit",
        "name": "Beta 4 independent retained byte audit", "event": "pull_request",
        "status": "completed", "conclusion": "success"})
    job = api(f"{API}/actions/jobs/{record['job']}")
    require_fields(job, {"id": record["job"], "run_id": record["run"], "conclusion": "success"})
    artifact = api(f"{API}/actions/artifacts/{record['artifact']}")
    require_fields(artifact, {"id": record["artifact"], "name": record["name"],
        "size_in_bytes": record["archive_bytes"], "digest": "sha256:" + record["archive_sha256"],
        "expired": False})
    require_fields(artifact["workflow_run"], {"id": record["run"], "head_sha": record["head"],
        "head_branch": "review/beta4-independent-byte-audit",
        "repository_id": 1470075767, "head_repository_id": 1470075767})


def checked_audit(archive, record, pin):
    need(file_digest(archive, LIMIT) == (record["archive_bytes"], record["archive_sha256"]),
         "Independent audit archive identity mismatch")
    with zipfile.ZipFile(archive) as z:
        check_entries(z, {AUDIT_FILE})
        raw = z.read(AUDIT_FILE)
    q = decode(raw)
    require_fields(q, {"schema": 1, "scope": "exact-beta4-review-byte-audit-only", **pin})
    flags(q, ("archive_and_setup_bytes_verified", "source_tree_verified",
        "cross_artifact_reports_verified", "embedded_member_hashes_verified",
        "fresh_embedded_microsoft_signature_verified"), ("actual_application_executed",
        "actual_terms_accepted", "publisher_assent_verified", "actual_offline_install_verified",
        "actual_skip_verified", "upgrade_rollback_verified", "publication_approved",
        "automatic_install_approved"))
    for role, prefix in (("setup", "setup"), ("application", "exe"), ("runtime", "runtime")):
        row = validate_observation(q["actual_pe_observations"][role],
            pin[prefix + "_bytes"], pin[prefix + "_sha256"], role)
        if role != "runtime":
            require_fields(row, {"product_name": pin["product_name"],
                "product_version": pin["version"], "file_version": pin["version"]})
    require_fields(q["refusal_and_cancellation_evidence"], {
        "actual_refusals": 6, "actual_cancellations": 2, "synthetic_decisions": 18,
        "setup_sha256": pin["setup_sha256"]})
    return q


def stage_assets(setup, extracted, output, pin, q, record):
    """Keep the original Setup bytes and the separately extracted required notices."""
    need(not output.exists(), "Use a fresh output directory")
    need(file_digest(setup, MAX_ARCHIVE) == (pin["setup_bytes"], pin["setup_sha256"]),
        "Setup differs from reviewed bytes")
    names = {setup_name(pin), setup_name(pin) + ".sha256", TERMS, MPL}
    for name, key in ((TERMS, "agreement_sha256"), (MPL, "mpl_sha256")):
        need(file_digest(extracted / name, LIMIT)[1] == pin[key], "Notice/source mismatch")
    output.mkdir()
    setup.replace(output / setup_name(pin))
    for name in (TERMS, MPL):
        (extracted / name).replace(output / name)
    checksum = pin["setup_sha256"] + "  " + setup_name(pin) + "\n"
    (output / (setup_name(pin) + ".sha256")).write_bytes(checksum.encode("ascii"))
    need({p.name for p in output.iterdir()} == names, "Unexpected staged assets")
    assets = {p.name: file_digest(p, MAX_ARCHIVE) for p in sorted(output.iterdir())}
    # The fifth public asset will be qualification.json only after a real
    # owner decision. This draft must never masquerade as public qualification.
    report = {"schema": 1, "scope": "beta4-publication-inputs-review-only",
        "channel": "beta", "version": pin["version"], "source_commit": pin["head"],
        "source_checkout": pin["checkout"], "source_tree": pin["tree"],
        "independent_audit": record, "original_independent_byte_audit": q,
        "staged_asset_bytes_and_sha256": assets,
        "publisher_assent_verified": False, "manual_publication_authorized": False,
        "ordinary_guest_acceptance_waived": False, "actual_offline_install_verified": False,
        "actual_runtime_present_skip_verified": False, "actual_upgrade_verified": False,
        "actual_coexistence_verified": False, "actual_rollback_verified": False,
        "full_data_preservation_verified": False, "actual_end_user_assent": False,
        "automatic_install_approved": False, "publication_approved": False}
    (output / "REVIEW-ONLY-qualification-draft.json").write_bytes(
        (json.dumps(report, indent=2) + "\n").encode("utf-8"))
    return report


def prepare(output, seven):
    pin, record = decode(PINS.read_bytes()), decode(AUDIT_PIN.read_bytes())
    verify_remote(pin)
    verify_evidence_identity(pin)
    audit_identity(record)
    hashes = source_hashes(pin)
    # Keep temporary files on the same filesystem as output for atomic moves.
    with tempfile.TemporaryDirectory(prefix="mano-beta4-stage-", dir=output.parent) as tmp:
        work = Path(tmp)
        for key, name in (("artifact", "candidate.zip"), ("evidence_artifact", "evidence.zip")):
            download_artifact(pin[key], work / name)
        download_artifact(record["artifact"], work / "audit.zip")
        q = checked_audit(work / "audit.zip", record, pin)
        require_fields(q, {"source_hashes": hashes})
        evidence, summary = verify_evidence(work / "evidence.zip", pin, hashes)
        require_fields(q, {"refusal_and_cancellation_evidence": summary})
        setup = verify_candidate(work / "candidate.zip", pin, work, evidence)
        members = verify_nsis(setup, pin, seven, work)
        require_fields(q, {"verified_members": members})
        return stage_assets(setup, work / "members", output, pin, q, record)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seven", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(prepare(args.output.resolve(), args.seven), indent=2))


if __name__ == "__main__":
    main()
