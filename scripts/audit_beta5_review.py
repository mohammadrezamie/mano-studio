"""Read-only exact Beta 5 retained-byte audit. No execution or publication."""
import argparse
import json
from pathlib import Path
from scripts.audit_beta4_review import inspect
from scripts.audit_guarded_offline_review import API, api, decode, need
from scripts.audit_retained_offline_candidate import require_fields

PINS = Path(__file__).resolve().parents[1] / "docs/release-evidence/beta5-review-pins.json"
PRODUCT = "bb12bedaba356dadce90fc23fc7494a83e320a03"
# Independently freeze every pin: a modified ledger cannot silently retarget this audit.
EXACT = {
    "channel": "beta",
    "version": "1.1.0-beta.5",
    "identifier": "io.manostudio.gen2.beta",
    "product_name": "Mano Studio Gen2 Beta",
    "branch": "release/guarded-beta5-review-from-landed",
    "head": "2d3968b461e08c2ebc805102683b0011f577133c",
    "checkout": "40f74e1d867d0fe0cee54f6181697b35dca6fd06",
    "tree": "9d2c38366236fe30df5dd842ded8ccb86b2b51b4",
    "run": 49554851086,
    "run_name": "Beta 5 guarded offline review candidate",
    "artifact": 16886188824,
    "artifact_name": "beta5-guarded-offline-candidate-not-release",
    "archive_bytes": 305284235,
    "archive_sha256": "b9e51c4b2a15d1b1d4238bc997a3e406a4c1c9287dd19eec9b35676132d7754e",
    "evidence_artifact": 16887383901,
    "evidence_name": "beta5-guarded-offline-evidence",
    "evidence_bytes": 9919,
    "evidence_sha256": "5e7ac852d1cd41d46f648832d9e3ab95345c63b8986d61021b12e19cbcb15509",
    "setup_bytes": 305203636,
    "setup_sha256": "997af673c5f65ad99afea4a689d10d2fdc305bc47b2602af563d77d4e2dbd608",
    "runtime_bytes": 295406344,
    "runtime_sha256": "00e9d4b9a1fc262393234092f4aa5ec565479caed2801d2df01634a7429674eb",
    "exe_bytes": 17746432,
    "exe_sha256": "0c876753b76e86acdecf2dcb6ef24fd87d9a6ae2429cee33c9d6b0df8f00b0e3",
    "agreement_sha256": "08700aeeb062d1593e8ad6d4f744bf0b3cf385b7c2b3d5f76d1ab2410088f460",
    "mpl_sha256": "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d",
    "prior": "65da62566e5b12f92a25997e4c4e2db279dc509f",
    "template_blob": "8e9cf9dca06761ac83db64ec348880cf4d07fc46",
    "agreement_blob": "5755abcb42304be8d3a74c543fa81dea1b730d31"
}

def validate_pins(pin):
    require_fields(pin, EXACT)
    need(set(pin) == set(EXACT), "Unexpected Beta 5 pin fields")
    return pin

def verify_parent(pin):
    checkout = api(f"{API}/commits/{pin['checkout']}")
    require_fields(checkout, {"sha": pin["checkout"]})
    require_fields(checkout["commit"]["tree"], {"sha": pin["tree"]})
    need([p["sha"] for p in checkout["parents"]] == [PRODUCT, pin["head"]], "Beta 5 checkout parents differ")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seven", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    pin = validate_pins(decode(PINS.read_bytes()))
    verify_parent(pin)
    result = inspect(pin, args.seven)
    result["scope"] = "exact-beta5-review-byte-audit-only"
    result["product_source"] = PRODUCT
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result, out, indent=2)
        out.write("\n")

if __name__ == "__main__":
    main()
