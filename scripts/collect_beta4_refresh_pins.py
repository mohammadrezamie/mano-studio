"""Collect a review-only pin proposal from the exact refreshed Beta 4 run.

The proposal is not an independent byte audit, publisher assent or publication
approval. The large candidate archive is deliberately not downloaded here.
"""
import argparse
import json
from pathlib import Path
import tempfile
import zipfile

from scripts.audit_beta4_refresh_review import FIXED, validate_pins, verify_product_parent
from scripts.audit_beta4_review import (
    EVIDENCE_NAMES, check_entries, download_artifact, source_hashes, verify_evidence,
)
from scripts.audit_guarded_offline_review import API, api, decode, hexstr, need
from scripts.audit_retained_offline_candidate import (
    MAX_ARCHIVE, PAYLOAD, OFFLINE, file_digest, require_fields, verify_remote,
)

LIMIT = 2 * 1024 * 1024


def artifact_fields(item, name, limit):
    require_fields(item, {"name": name, "expired": False})
    require_fields(item["workflow_run"], {
        "id": FIXED["run"], "head_sha": FIXED["head"], "head_branch": FIXED["branch"],
        "repository_id": 1470075767, "head_repository_id": 1470075767,
    })
    artifact_id, size, digest = item["id"], item["size_in_bytes"], item["digest"]
    need(type(artifact_id) is int and artifact_id > 0, "Invalid archive ID")
    need(type(size) is int and 0 < size <= limit, "Invalid archive length")
    need(isinstance(digest, str) and digest.startswith("sha256:") and hexstr(digest[7:]),
         "Missing archive digest")
    return artifact_id, size, digest[7:]


def choose_artifacts(rows):
    need(isinstance(rows, list) and len(rows) == 2, "Expected exactly two retained archives")
    by_name = {row["name"]: row for row in rows}
    need(set(by_name) == {FIXED["artifact_name"], FIXED["evidence_name"]}, "Unexpected artifact names")
    a = artifact_fields(by_name[FIXED["artifact_name"]], FIXED["artifact_name"], MAX_ARCHIVE)
    e = artifact_fields(by_name[FIXED["evidence_name"]], FIXED["evidence_name"], LIMIT)
    need(a[0] != e[0], "Duplicate artifact ID")
    return dict(zip(("artifact", "archive_bytes", "archive_sha256",
                     "evidence_artifact", "evidence_bytes", "evidence_sha256"), a+e))


def report_fields(archive, pin):
    need(file_digest(archive, LIMIT) == (pin["evidence_bytes"], pin["evidence_sha256"]),
         "Evidence archive identity mismatch")
    with zipfile.ZipFile(archive) as z:
        check_entries(z, EVIDENCE_NAMES)
        need(sum(e.file_size for e in z.infolist()) <= LIMIT, "Evidence expansion limit")
        payload, offline = (decode(z.read(name)) for name in (PAYLOAD, OFFLINE))
    require_fields(payload, {k: pin[k] for k in ("channel", "version", "identifier",
                    "product_name", "runtime_bytes", "runtime_sha256")})
    require_fields(offline, {k: pin[k] for k in ("channel", "runtime_bytes", "runtime_sha256")})
    proposed = {**pin, "setup_bytes": payload["setup_bytes"], "setup_sha256": payload["setup_sha256"],
                "exe_bytes": payload["application"]["exe_bytes"],
                "exe_sha256": payload["application"]["exe_sha256"]}
    validate_pins(proposed)
    return proposed


def collect():
    run = api(f"{API}/actions/runs/{FIXED['run']}")
    require_fields(run, {"id": FIXED["run"], "head_sha": FIXED["head"],
        "head_branch": FIXED["branch"], "event": "pull_request",
        "status": "completed", "conclusion": "success", "name": FIXED["run_name"]})
    checkout = api(f"{API}/commits/{FIXED['checkout']}")
    pin = {**FIXED, "tree": checkout["commit"]["tree"]["sha"]}
    verify_product_parent(pin)
    listing = api(f"{API}/actions/runs/{FIXED['run']}/artifacts?per_page=100")
    require_fields(listing, {"total_count": 2})
    pin.update(choose_artifacts(listing["artifacts"]))
    # Cross-check list metadata against individual artifact records.
    for key, name, limit, prefix in (
        ("artifact", FIXED["artifact_name"], MAX_ARCHIVE, "archive"),
        ("evidence_artifact", FIXED["evidence_name"], LIMIT, "evidence"),
    ):
        item = api(f"{API}/actions/artifacts/{pin[key]}")
        need(artifact_fields(item, name, limit) ==
             (pin[key], pin[prefix+"_bytes"], pin[prefix+"_sha256"]),
             "Artifact listing and individual metadata differ")
    with tempfile.TemporaryDirectory(prefix="mano-beta4-pin-proposal-") as tmp:
        evidence = Path(tmp) / "evidence.zip"
        download_artifact(pin["evidence_artifact"], evidence)
        pin = report_fields(evidence, pin)
        verify_remote(pin)
        verify_evidence(evidence, pin, source_hashes(pin))
    return pin


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True,
                        help="New proposal file, not the committed approval or audit report")
    args = parser.parse_args()
    need(args.output.name.endswith(".proposal.json"), "Use a separate .proposal.json file")
    pin = collect()
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(pin, out, indent=2)
        out.write("\n")
    print("Review-only proposal written; independent retained Setup audit still required.")


if __name__ == "__main__":
    main()
