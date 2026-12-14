"""Prepare an exact local Beta 4 release payload for review; never publish it.

The review directory is not an approved release. No GitHub writes, installer
execution, publisher assent or automatic updater activation occur here.
"""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile

from scripts.audit_beta4_refresh_review import PINS, PRODUCT, validate_pins
from scripts.audit_beta4_review import check_entries, verify_evidence, verify_candidate
from scripts.audit_guarded_offline_review import decode, flags, need
from scripts.audit_retained_offline_candidate import (
    APP, VENDOR, TERMS, MPL, MAX_ARCHIVE, MAX_SMALL, file_digest,
    require_fields, verify_nsis,
)

AUDIT_NAME = "beta4-refresh-independent-byte-audit.json"
AUDIT_LIMIT = 128 * 1024
AUDIT_BYTES = 2187
AUDIT_SHA256 = "82624a63eb36e6f06cbba4bbb9944e33af7904b8cc975ddae93f5eb98ad70671"
REPORT_BYTES = 6977
REPORT_SHA256 = "e94326c3d97fbab22075e5304a03717791cd2dde478c03bc5892784ccbe97b7e"
AUDIT_RUN = 49412542560
AUDIT_ARTIFACT = 16816504256
SOURCE_HASHES = {"template_blob": "3f5625391e0d3d4a51a605e1036eec18e5e4790a6df1a8974688ec31cab78225",
                 "agreement_blob": "25bf880cb38fb7f4313342f5744ba25bf8787979b684c50d9d5272c880eb06a6"}
UNVERIFIED = ("actual_application_executed", "actual_terms_accepted",
    "publisher_assent_verified", "actual_offline_install_verified", "actual_skip_verified",
    "upgrade_rollback_verified", "publication_approved", "automatic_install_approved")


def validate_report(report, pin):
    require_fields(report, pin)
    require_fields(report, {"schema": 1, "scope": "exact-refreshed-beta4-review-byte-audit-only",
                            "product_source": PRODUCT, "source_hashes": SOURCE_HASHES})
    flags(report, ("archive_and_setup_bytes_verified", "source_tree_verified",
        "cross_artifact_reports_verified", "embedded_member_hashes_verified",
        "fresh_embedded_microsoft_signature_verified"), UNVERIFIED)
    members = report["verified_members"]
    need(set(members) == {APP, VENDOR, TERMS, MPL}, "Independent member inventory changed")
    for name, prefix in ((APP, "exe"), (VENDOR, "runtime")):
        require_fields(members[name], {"bytes": pin[prefix+"_bytes"], "sha256": pin[prefix+"_sha256"]})
    for name, digest in ((TERMS, pin["agreement_sha256"]), (MPL, pin["mpl_sha256"])):
        require_fields(members[name], {"sha256": digest})
        need(type(members[name]["bytes"]) is int and 0 < members[name]["bytes"] <= MAX_SMALL,
             "Unexpected notice or corresponding-source size")
    observations = report["actual_pe_observations"]
    need(set(observations) == {"setup", "application", "runtime"}, "Unexpected PE inventory")
    for role, prefix in (("setup", "setup"), ("application", "exe"), ("runtime", "runtime")):
        require_fields(observations[role], {"bytes": pin[prefix+"_bytes"], "sha256": pin[prefix+"_sha256"],
            "authenticode_status": "Valid" if role == "runtime" else "NotSigned"})
    require_fields(observations["application"], {"machine": "x64", "product_version": pin["version"]})
    require_fields(observations["setup"], {"product_version": pin["version"]})
    need("O=Microsoft Corporation" in observations["runtime"]["signer_subject"], "Unexpected runtime signer")
    return report


def checked_audit(path, pin):
    need(file_digest(path, AUDIT_LIMIT) == (AUDIT_BYTES, AUDIT_SHA256), "Independent audit archive mismatch")
    with zipfile.ZipFile(path) as z:
        check_entries(z, {AUDIT_NAME})
        entry = z.getinfo(AUDIT_NAME)
        need(entry.file_size == REPORT_BYTES, "Independent report size changed")
        raw = z.read(entry)
    need(hashlib.sha256(raw).hexdigest() == REPORT_SHA256, "Independent report digest changed")
    return validate_report(decode(raw), pin), raw


def stage(candidate, evidence, audit, output, seven, pin):
    validate_pins(pin)
    report, raw = checked_audit(audit, pin)
    files, summary = verify_evidence(evidence, pin, SOURCE_HASHES)
    require_fields(report, {"refusal_and_cancellation_evidence": summary})
    need(not output.exists() and not output.is_symlink(), "Output directory already exists")
    output.mkdir()
    marker = output / "INCOMPLETE-DO-NOT-USE.txt"
    marker.write_text("Incomplete review staging. Do not execute or distribute.\n", encoding="utf-8")
    assets = output / "payload-review-only"
    assets.mkdir()
    with tempfile.TemporaryDirectory(prefix="mano-beta4-local-stage-") as tmp:
        work = Path(tmp)
        setup = verify_candidate(candidate, pin, assets, files)
        members = verify_nsis(setup, pin, seven, work)
        require_fields(report, {"verified_members": members})
        for name in (TERMS, MPL):
            source = work / "members" / name
            (assets / name).write_bytes(source.read_bytes())
            need(file_digest(assets / name, MAX_SMALL) == (members[name]["bytes"], members[name]["sha256"]),
                 "Extracted accompanying member changed")
    (assets / (setup.name+".sha256")).write_bytes((pin["setup_sha256"]+"  "+setup.name+"\n").encode("ascii"))
    (output / AUDIT_NAME).write_bytes(raw)
    expected = {setup.name, setup.name+".sha256", TERMS, MPL}
    need({p.name for p in assets.iterdir()} == expected, "Unexpected staged payload")
    inventory = {p.name: {"bytes": n, "sha256": h}
                 for p in sorted(assets.iterdir()) for n,h in [file_digest(p, MAX_ARCHIVE)]}
    result = {"schema": 1, "scope": "local-review-only-not-publication",
              "source": pin["head"], "tree": pin["tree"], "version": pin["version"],
              "candidate_artifact": pin["artifact"], "audit_run": AUDIT_RUN,
              "audit_artifact": AUDIT_ARTIFACT, "audit_json_sha256": REPORT_SHA256,
              "payload": inventory, "publisher_assent_verified": False,
              "ordinary_guest_acceptance_verified": False,
              "publication_approved": False, "automatic_install_approved": False}
    (output / "review-staging-record.json").write_text(json.dumps(result, indent=2)+"\n", encoding="utf-8")
    (output / "REVIEW-ONLY.txt").write_text(
        "Not a public release or an approved guest kit. Do not execute or distribute.\n"
        "The owner decision, public qualification record, and publication workflow are separate.\n",
        encoding="utf-8")
    marker.unlink()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("candidate", "evidence", "audit", "output"):
        parser.add_argument("--"+key, type=Path, required=True)
    parser.add_argument("--seven", required=True, help="Trusted local 7-Zip executable")
    args = parser.parse_args()
    pin = decode(PINS.read_bytes())
    print(json.dumps(stage(args.candidate, args.evidence, args.audit, args.output, args.seven, pin), indent=2))


if __name__ == "__main__":
    main()
