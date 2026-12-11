"""Read-only final envelope review. No executable launch or publication."""
import argparse
import io
import json
from pathlib import Path
import zipfile

from gen2_beta2_distribution import (
    HEAD, CHECKOUT, TREE, WRAPPER, SETUP_HASH, PORTABLE_HASH, APP_HASH,
    SOURCE, SOURCE_HASH, FINAL_SETUP, FINAL_PORTABLE, sha, verified_file,
)
from gen2_beta2_review import APP, PREFIX, PORTABLE, MANIFEST, MIB, json_record, bounded_read, review_names
from gen2_candidate_pair import require, pe_asset

FINAL_WRAPPER = "a51d3bfa427ad7563711cbdbc337cde282ca445e197593044e5aeb8a1df794b4"
FINAL_ZIP = "cf3cdd1e70272f4e888d4a9aa390caa94f16790a16258ae226d597e40ccd18e9"
FINAL_ASSETS = {FINAL_SETUP:SETUP_HASH, FINAL_PORTABLE:FINAL_ZIP, SOURCE:SOURCE_HASH}


def verify(original, final):
    verified_file(original, WRAPPER, 512*MIB)
    verified_file(final, FINAL_WRAPPER, 512*MIB)
    with zipfile.ZipFile(original) as old, zipfile.ZipFile(final) as new:
        require(review_names(new, maximum=640*MIB, entries=6) ==
                set(FINAL_ASSETS) | {FINAL_SETUP+".sha256", FINAL_PORTABLE+".sha256", "distribution-review.json"},
                "Unexpected final wrapper inventory")
        report = json_record(bounded_read(new,"distribution-review.json",2*MIB))
        require(report["schema"] == 1 and report["version"] == "1.1.0-beta.2" and report["channel"] == "beta"
                and (report["source_head"],report["source_commit"],report["source_tree"]) == (HEAD,CHECKOUT,TREE)
                and report["assets"] == FINAL_ASSETS and report["app_sha256"] == APP_HASH
                and report["original_wrapper_sha256"] == WRAPPER and report["original_portable_sha256"] == PORTABLE_HASH
                and report["original_independent_verification_run"] == 48876736342
                and report["source_archive_bound_to_lock"] is True and report["final_portable_smoke_passed"] is True,
                "Final report differs from exact candidate")
        require(all(report[k] is False for k in ("public_release_approved","publisher_authenticity_verified",
                "redistribution_review_complete","signed_updater_tested")), "Inflated release approval")
        setup = pe_asset(new,FINAL_SETUP,{"x86","x64"})
        require(setup["sha256"] == SETUP_HASH and not setup["certificate_table_present"], "Setup identity changed")
        src = bounded_read(new,SOURCE,MIB)
        require(sha(src) == SOURCE_HASH,"Corresponding source mismatch")
        for name in (FINAL_SETUP,FINAL_PORTABLE):
            require(bounded_read(new,name+".sha256",1024).decode("ascii").split() ==
                    [FINAL_ASSETS[name],name],"Checksum sidecar mismatch")
        first = bounded_read(old,PREFIX+PORTABLE,128*MIB)
        last = bounded_read(new,FINAL_PORTABLE,128*MIB)
        require(sha(first)==PORTABLE_HASH and sha(last)==FINAL_ZIP,"Portable archive mismatch")
        with zipfile.ZipFile(io.BytesIO(first)) as p, zipfile.ZipFile(io.BytesIO(last)) as q:
            old_names = review_names(p,maximum=128*MIB,entries=4096)
            new_names = review_names(q,maximum=128*MIB,entries=4096)
            added = {"notices/mpl-source/"+SOURCE,"notices/mpl-source/README.txt","release-manifest.json"}
            require(new_names == (old_names-{MANIFEST}) | added,"Unexpected Portable change")
            for name in old_names-{MANIFEST,"OPEN-FIRST.txt"}:
                require(q.read(name)==p.read(name),"Existing member changed: "+name)
            require(q.read("OPEN-FIRST.txt").startswith(p.read("OPEN-FIRST.txt")),"Original disclosure removed")
            require(q.read("notices/mpl-source/"+SOURCE)==src,"Nested corresponding source mismatch")
            m=json_record(q.read("release-manifest.json"))
            prior=json_record(p.read(MANIFEST))
            require({k:v for k,v in m.items() if k not in ("files","original_portable_sha256")} ==
                    {k:v for k,v in prior.items() if k!="files"} and m["original_portable_sha256"]==PORTABLE_HASH,
                    "Unexpected manifest identity change")
            entries={f["path"]:f for f in m["files"]}
            require(len(entries)==len(m["files"]) and set(entries)==new_names-{"release-manifest.json"},"Manifest inventory mismatch")
            for name,f in entries.items():
                data=q.read(name)
                require(len(data)==f["bytes"] and sha(data)==f["sha256"],"Manifest member mismatch: "+name)
            require(pe_asset(q,APP,{"x64"})["sha256"]==APP_HASH,"Application identity changed")
            rust=json_record(q.read("notices/rust/index.json"))
            npm=json.loads(q.read("notices/npm-production-inventory.json"))
            inventory={"rust":[{k:p[k] for k in ("name","version","license_declaration")} for p in rust["packages"]],
                       "npm":[{k:p[k] for k in ("name","version","license","path")} for p in npm]}
            require(report["license_inventory"]==inventory and len(inventory["rust"])==190 and len(inventory["npm"])==14,
                    "Declared license inventory mismatch")
    # Print declarations, not license clearance. Include per-package identities
    # for the legacy and copyleft expressions requiring an explicit choice.
    groups={}
    for p in inventory["rust"]:
        groups.setdefault(str(p["license_declaration"]),[]).append(p["name"]+"@"+p["version"])
    return {"schema":1,"exact_final_envelope_verified":True,"unchanged_setup_and_app":True,
            "corresponding_source_verified":True,"source_tree":TREE,"assets":FINAL_ASSETS,
            "rust_license_groups":groups,"npm_license_inventory":inventory["npm"],
            "public_release_approved":False,"redistribution_review_complete":False}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--original",type=Path,required=True)
    parser.add_argument("--final",type=Path,required=True)
    args=parser.parse_args()
    print(json.dumps(verify(args.original,args.final),indent=2))
