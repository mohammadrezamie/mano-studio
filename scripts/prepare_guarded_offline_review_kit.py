"""Stage exact reviewed offline candidate inputs; never execute or approve them."""
import argparse
import hashlib
import json
from pathlib import Path
import stat
import zipfile

from scripts.audit_guarded_offline_review import decode, need
from scripts.audit_retained_offline_candidate import (
    PINS, MAX_ARCHIVE, digest_stream, file_digest, require_fields, setup_name, verify_zip
)
from scripts.verify_guarded_offline_guest_pair import verify_manifest

ROOT = Path(__file__).resolve().parents[1]
AUDITS = ROOT / "docs/release-evidence/retained-offline-byte-audit-20261214.json"
PRIORS = ROOT / "docs/release-evidence/guarded-upgrade-prior-pins.json"
AUDIT_LIMIT = 128 * 1024
FIXTURES = {
    "exercise.rtl": "AC ← 0\nS ← 0\n",
    "exercise.asm": "CLA\nHLT\n",
    "source-rtl.mano": json.dumps({"format":"mano-studio","version":1,"kind":"rtl","payload":"AC ← 0\nS ← 0\n"}, ensure_ascii=False) + "\n",
    "source-asm.mano": json.dumps({"format":"mano-studio","version":1,"kind":"asm","payload":"CLA\nHLT\n"}) + "\n",
    "circuit.mano": json.dumps({"format":"mano-project","version":1,"kind":"circuit","payload":{
        "nodes":[{"id":"A","type":"INPUT","x":70,"y":110,"value":1},
                 {"id":"B","type":"INPUT","x":70,"y":250,"value":0},
                 {"id":"X","type":"XOR","x":300,"y":100},
                 {"id":"G","type":"AND","x":300,"y":260},
                 {"id":"SUM","type":"PROBE","x":550,"y":100},
                 {"id":"CARRY","type":"PROBE","x":550,"y":260}],
        "wires":[{"from":"A","to":"X","pin":0},{"from":"B","to":"X","pin":1},
                 {"from":"A","to":"G","pin":0},{"from":"B","to":"G","pin":1},
                 {"from":"X","to":"SUM","pin":0},{"from":"G","to":"CARRY","pin":0}]}}, indent=2) + "\n",
}
# Use a non-ASCII filename and literal UTF-8/CRLF to catch unwanted rewriting.
FIXTURES["تمرین.rtl"] = "AC ← 0\r\nS ← 0\r\n"


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def sha(value):
    return hashlib.sha256(value).hexdigest()


def fixture_hashes():
    return {name: sha(content.encode("utf-8")) for name, content in FIXTURES.items()}


def checked_audit(archive, record, pin):
    need(file_digest(archive, AUDIT_LIMIT) == (record["archive_bytes"], record["archive_sha256"]),
         "Independent audit archive identity mismatch")
    with zipfile.ZipFile(archive) as z:
        entries = z.infolist()
        need(len(entries) == 1, "Audit archive inventory")
        entry = entries[0]
        kind = stat.S_IFMT(entry.external_attr >> 16)
        need(entry.filename == "retained-" + pin["channel"] + "-audit.json" and
             not entry.is_dir() and kind in (0, stat.S_IFREG) and not (entry.flag_bits & 1) and
             0 < entry.file_size <= AUDIT_LIMIT, "Unexpected audit member")
        raw = z.read(entry)
    q = decode(raw)
    require_fields(q, pin)
    require_fields(q, {"schema":1,"archive_and_setup_bytes_verified":True,"source_tree_verified":True,
        "embedded_member_hashes_verified":True,"fresh_authenticode_verification":False,
        "actual_application_executed":False,"actual_terms_accepted":False,"manual_guest_test_authorized":False,
        "offline_gate_approved":False,"publication_approved":False,"automatic_install_approved":False})
    # Exact semantic equality with the durable job-log transcription, retaining bool/int distinction.
    need(json.dumps(q, sort_keys=True) == json.dumps(record["report"], sort_keys=True), "Audit log/artifact mismatch")
    return raw


def draft_manifest(pin):
    # This file MUST fail the existing guest verifier. A reviewer supplies a separate manifest
    # only after the actual external review; do not flip these flags programmatically.
    return {"schema":1,"scope":"draft-not-authorized-for-guest-execution",
        "channel":pin["channel"],"version":pin["version"],"candidate_head":pin["head"],
        "source_tree":pin["tree"],"candidate_artifact_id":pin["artifact"],
        **{k:pin[k] for k in ("setup_sha256","exe_sha256","runtime_sha256","agreement_sha256")},
        "native_package_assertion":pin["channel"]=="beta",
        "review_reference":None,"production_agreement_reviewed":False,
        "manual_guest_test_authorized":False,"publication_approved":False}


def check_fixtures(directory):
    need(directory.is_dir() and not directory.is_symlink(), "Invalid fixture directory")
    entries = list(directory.iterdir())
    need({p.name for p in entries} == set(FIXTURES) and len(entries) == len(FIXTURES),
         "Fixture inventory changed")
    result = {}
    for name, expected in fixture_hashes().items():
        size, digest = file_digest(directory / name, 1024 * 1024)
        need(digest == expected and size == len(FIXTURES[name].encode("utf-8")), "Fixture changed: " + name)
        result[name] = digest
    return result


def stage(candidate, audit, prior_setup, out, pin, record, prior):
    # Validate small evidence and prior bytes before creating any output.
    raw = checked_audit(audit, record, pin)
    prior_size, prior_hash = file_digest(prior_setup, MAX_ARCHIVE)
    need(prior_size > 0 and prior_hash == prior["setup_sha256"], "Prior public Setup mismatch")
    need(not out.exists() and not out.is_symlink(), "Output directory already exists")
    out.mkdir()
    marker = out / "INCOMPLETE.txt"
    marker.write_text("Incomplete staging; do not execute any file.\n", encoding="utf-8")
    setup = verify_zip(candidate, pin, out)
    prior_name = "ManoStudio-Setup-v" + prior["version"] + "-x64.exe"
    with prior_setup.open("rb") as src, (out / prior_name).open("xb") as dst:
        need(digest_stream(src, MAX_ARCHIVE, dst) == (prior_size, prior_hash), "Prior Setup changed during copy")
    draft = encoded(draft_manifest(pin))
    try:
        verify_manifest(draft)
    except ValueError:
        pass
    else:
        raise ValueError("Draft must never be accepted as a reviewed manifest")
    (out / "manifest-DRAFT-DO-NOT-RUN.json").write_bytes(draft)
    (out / "independent-byte-audit.json").write_bytes(raw)
    fixtures = out / "fixtures"
    fixtures.mkdir()
    for name, content in FIXTURES.items():
        (fixtures / name).write_bytes(content.encode("utf-8"))
    actual = check_fixtures(fixtures)
    result = {"schema":1,"scope":"review-staging-not-authorization",
        "channel":pin["channel"],"candidate_version":pin["version"],"candidate_head":pin["head"],
        "source_checkout":pin["checkout"],"source_tree":pin["tree"],"candidate_artifact_id":pin["artifact"],
        "candidate_setup":setup.name,"candidate_setup_sha256":pin["setup_sha256"],
        "prior_version":prior["version"],"prior_setup":prior_name,"prior_setup_sha256":prior_hash,
        "prior_exe_sha256":prior["exe_sha256"],"prior_requires_runtime_present":prior["requires_runtime_present"],
        "independent_audit_artifact_id":record["artifact_id"],"independent_audit_json_sha256":sha(raw),
        "draft_manifest_sha256":sha(draft),"fixtures":actual,"staging_complete":True,
        "manual_guest_test_authorized":False,"actual_install_verified":False,
        "upgrade_verified":False,"publication_approved":False,"automatic_install_approved":False}
    (out / "staging-record.json").write_bytes(encoded(result))
    (out / "REVIEW-ONLY.txt").write_text(
        "Not a release. Unsigned engineering candidates. Do not execute on a normal workstation.\n"
        "The draft manifest is intentionally unusable. Obtain a separately reviewed authorization record.\n"
        "Use only isolated disposable offline Windows guests; never accept terms automatically.\n"
        "See docs/GEN2_GUARDED_OFFLINE_HANDOFF.md for clean, upgrade and rollback observations.\n",
        encoding="utf-8")
    marker.unlink()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", choices=("stable","beta"), required=True)
    for k in ("candidate","audit","prior-setup","output"):
        parser.add_argument("--"+k, type=Path, required=True)
    args = parser.parse_args()
    pins, audits, priors = (decode(p.read_bytes()) for p in (PINS,AUDITS,PRIORS))
    need(set(pins)==set(audits["channels"])==set(priors)=={"stable","beta"}, "Wrong channel inventory")
    result = stage(args.candidate,args.audit,args.prior_setup,args.output,pins[args.channel],
                   audits["channels"][args.channel],priors[args.channel])
    print(encoded(result).decode("utf-8"))


if __name__ == "__main__":
    main()
