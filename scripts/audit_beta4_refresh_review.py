"""Read-only audit entry point for the refreshed, not-yet-public Beta 4 review.

Requires a separately recorded exact pin ledger. Never populates it from a
candidate's claims, executes Setup, or authorizes distribution.
"""
import argparse
import json
from pathlib import Path

from scripts.audit_beta4_review import inspect
from scripts.audit_guarded_offline_review import API, api, decode, hexstr, need
from scripts.audit_retained_offline_candidate import require_fields, MAX_ARCHIVE

PINS = Path(__file__).resolve().parents[1] / "docs/release-evidence/beta4-refresh-review-pins.json"
PRODUCT = "73333d28db0bbb0eeabb4eb17ea7d3f94e64eb2f"
FIXED = {
    "channel": "beta",
    "version": "1.1.0-beta.4",
    "identifier": "io.manostudio.gen2.beta",
    "product_name": "Mano Studio Gen2 Beta",
    "branch": "release/guarded-beta4-refresh-candidate",
    "head": "8e07b9eaf2b44eb99c1013739e120d8932dcb827",
    "checkout": "e062986382179ef127d6c5045c7ae8f291847a0e",
    "run": 49409339706,
    "run_name": "Beta 4 refreshed guarded offline review candidate",
    "artifact_name": "beta4-refresh-guarded-offline-candidate-not-release",
    "evidence_name": "beta4-refresh-guarded-offline-evidence",
    "runtime_bytes": 295406344,
    "runtime_sha256": "00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb",
    "agreement_sha256": "08700aeeb062d1593e8ad6d4f744bf0b3cf385b7c2b3d5f76d1ab2410088f460",
    "mpl_sha256": "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d",
    "prior": "65da62566e5b12f92a25997e4c4e2db279dc509f",
    "template_blob": "8e9cf9dca06761ac83db64ec348880cf4d07fc46",
    "agreement_blob": "5755abcb42304be8d3a74c543fa81dea1b730d31",
}
VARIABLES = {"tree", "artifact", "archive_bytes", "archive_sha256", "evidence_artifact",
             "evidence_bytes", "evidence_sha256", "setup_bytes", "setup_sha256",
             "exe_bytes", "exe_sha256"}


def validate_pins(pin):
    require_fields(pin, FIXED)
    need(set(pin) == set(FIXED) | VARIABLES, "Unexpected or incomplete pin ledger")
    need(hexstr(pin["tree"], 40), "Missing exact tree pin")
    for key in ("archive_sha256", "evidence_sha256", "setup_sha256", "exe_sha256"):
        need(hexstr(pin[key]) and pin[key] != "0"*64, "Missing digest: " + key)
    for key in ("artifact", "evidence_artifact"):
        need(type(pin[key]) is int and pin[key] > 0, "Invalid archive ID")
    need(pin["artifact"] != pin["evidence_artifact"], "Duplicate artifact ID")
    for key, limit in (("archive_bytes", MAX_ARCHIVE), ("setup_bytes", MAX_ARCHIVE),
                       ("exe_bytes", MAX_ARCHIVE), ("evidence_bytes", 2*1024*1024)):
        need(type(pin[key]) is int and 0 < pin[key] <= limit, "Invalid size: " + key)
    need(pin["runtime_bytes"] < pin["setup_bytes"] and pin["exe_bytes"] < pin["setup_bytes"],
         "Missing complete offline Setup or application")
    return pin


def verify_product_parent(pin):
    checkout = api(f"{API}/commits/{pin['checkout']}")
    require_fields(checkout, {"sha": pin["checkout"]})
    require_fields(checkout["commit"]["tree"], {"sha": pin["tree"]})
    need([p["sha"] for p in checkout["parents"]] == [PRODUCT, pin["head"]],
         "Refreshed review checkout parent mismatch")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seven", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    pin = validate_pins(decode(PINS.read_bytes()))
    verify_product_parent(pin)
    result = inspect(pin, args.seven)
    result["scope"] = "exact-refreshed-beta4-review-byte-audit-only"
    result["product_source"] = PRODUCT
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result, out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()
