"""Stage a review-only distribution envelope from the frozen Beta 2 bytes.

No compilation, signing, public release or approval. All inputs are pinned.
The original review package remains immutable.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tomllib
import zipfile

from gen2_beta2_review import (
    APP, PREFIX, SETUP, PORTABLE, MANIFEST, VERSION, MIB, json_record,
    bounded_read, review_names, verify_portable, TRUE_FLAGS, FALSE_FLAGS,
)
from gen2_candidate_pair import digest, require, trusted_git

HEAD = "7b92fcf0e783d7f4cce1552331991be463fdec54"
CHECKOUT = "153671c7f69983eab2f162fb77bc0c1760108a30"
TREE = "f488dc5e35bb0cf59fcfa8e145f7fb3f3a00101d"
WRAPPER = "e1b8cd7935c41afce93e39b1d69396901e1aa7cd8ad695b305157195c085640f"
VERDICT_WRAPPER = "8e814c64c6e6a107898da88c5f8a0366c1717a4970b7c6f0e05cdbab019606b8"
SETUP_HASH = "dcb031de810b61587d878beae345bf95b1186855b594e4ba88991d4ec26365d8"
PORTABLE_HASH = "483f637f258c9ce555b888d5902c8f9a4be4f5f02417092b2e384ab0007a2a45"
APP_HASH = "ba42ffbbed02d8b6d0d0b6e346e2455da8a57a8db1be70e44f8905eed570d7a4"
SOURCE = "option-ext-0.2.0.crate"
SOURCE_HASH = "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d"
FINAL_SETUP = "ManoStudio-Setup-v1.1.0-beta.2-x64.exe"
FINAL_PORTABLE = "ManoStudio-v1.1.0-beta.2-Windows-x64.zip"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verified_file(path, expected, limit):
    require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= limit,
            "Missing or out-of-budget input")
    with path.open("rb") as f:
        require(digest(f) == expected, "Pinned input hash mismatch: " + path.name)


def write_portable(destination, files):
    with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_DEFLATED) as z:
        for name, payload in sorted(files.items()):
            z.writestr(zipfile.ZipInfo(name), payload, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(destination) as z:
        require(review_names(z, maximum=128*MIB, entries=4096) == set(files), "New Portable inventory mismatch")
        for name, payload in files.items():
            require(z.read(name) == payload, "New Portable byte readback mismatch")


def stage(args):
    git = trusted_git(args.source_repo)
    require(git("rev-parse", CHECKOUT + "^{tree}").strip().decode() == TREE
            and git("rev-parse", HEAD + "^{tree}").strip().decode() == TREE, "Frozen source mismatch")
    verified_file(args.wrapper, WRAPPER, 512*MIB)
    verified_file(args.verdict, VERDICT_WRAPPER, MIB)
    verified_file(args.source, SOURCE_HASH, MIB)
    with zipfile.ZipFile(args.verdict) as z:
        require(review_names(z, maximum=MIB, entries=1) == {"verified-review.json"}, "Wrong independent verdict archive")
        v = json_record(bounded_read(z, "verified-review.json", 65536))
    require(v["engineering_evidence_verified"] is True and v["source_notice_binding_verified"] is True
            and v["public_release_approved"] is False and v["publisher_authenticity_verified"] is False
            and (v["head"], v["checkout"], v["tree"], v["run"], v["artifact"]) ==
            (HEAD, CHECKOUT, TREE, 48867764657, 16565863601)
            and (v["setup_sha256"],v["portable_sha256"],v["app_sha256"]) ==
            (SETUP_HASH, PORTABLE_HASH, APP_HASH)
            and set(v["reported_hosted_gates"]) == set(TRUE_FLAGS)
            and set(v["unqualified"]) == set(FALSE_FLAGS), "Independent verdict mismatch")
    lock = tomllib.loads(git("cat-file", "blob", CHECKOUT+":nextgen/desktop/src-tauri/Cargo.lock").decode())
    matches = [p for p in lock["package"] if p["name"] == "option-ext" and p["version"] == "0.2.0"]
    require(len(matches) == 1 and matches[0]["checksum"] == SOURCE_HASH
            and matches[0]["source"] == "registry+https://github.com/rust-lang/crates.io-index", "Source crate is not the locked input")
    source = args.source.read_bytes()
    with zipfile.ZipFile(args.wrapper) as z:
        portable = bounded_read(z, PREFIX+PORTABLE, 128*MIB)
        require(sha(portable) == PORTABLE_HASH, "Frozen Portable hash mismatch")
        app = verify_portable(portable, CHECKOUT, TREE, git)
        require(app["sha256"] == APP_HASH, "Frozen app mismatch")
        with zipfile.ZipFile(io.BytesIO(portable)) as p:
            old_manifest = json_record(p.read(MANIFEST))
            files = {f["path"]:p.read(f["path"]) for f in old_manifest["files"]}
        rust = json_record(files["notices/rust/index.json"])
        npm = json.loads(files["notices/npm-production-inventory.json"])
        mpl = [p for p in rust["packages"] if "MPL" in str(p["license_declaration"]).upper()]
        require(any(p["name"]=="option-ext" and p["version"]=="0.2.0" for p in mpl),
                "MPL source expected in actual target inventory")
        # No claim that a license expression parser can approve redistribution.
        # Produce every declaration for human review, including optional choices.
        inventory = {"rust":[{k:p[k] for k in ("name","version","license_declaration")} for p in rust["packages"]],
                     "npm":[{k:p[k] for k in ("name","version","license","path")} for p in npm]}
        files["notices/mpl-source/"+SOURCE] = source
        files["notices/mpl-source/README.txt"] = (
            "Unmodified corresponding source for option-ext 0.2.0 (MPL-2.0).\n"
            "Cargo.lock SHA-256 for the crate: "+SOURCE_HASH+"\n"
            "License: https://www.mozilla.org/en-US/MPL/2.0/\n"
            "The same crate is intended as a separate download with the final release.\n"
            "Engineering review only; additional distribution review is required.\n").encode()
        files["OPEN-FIRST.txt"] += (
            "\nCorresponding source for option-ext 0.2.0 is in notices/mpl-source/.\n"
            "This envelope is for engineering review, not authorized publication.\n").encode()
        manifest = {**old_manifest, "distribution":"engineering_review_only",
                    "original_portable_sha256":PORTABLE_HASH,
                    "files":[{"path":n,"bytes":len(b),"sha256":sha(b)} for n,b in sorted(files.items())]}
        files["release-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
        require(not args.output.exists(), "Use a fresh output directory")
        args.output.mkdir(parents=True)
        setup_path = args.output/FINAL_SETUP
        with z.open(PREFIX+SETUP) as src, setup_path.open("xb") as dest:
            while chunk := src.read(MIB):
                dest.write(chunk)
        verified_file(setup_path, SETUP_HASH, 512*MIB)
    output_portable = args.output/FINAL_PORTABLE
    write_portable(output_portable, files)
    (args.output/SOURCE).write_bytes(source)
    hashes = {}
    for filename in (FINAL_SETUP,FINAL_PORTABLE,SOURCE):
        path = args.output/filename
        with path.open("rb") as f:
            hashes[filename]=digest(f)
        if filename != SOURCE:
            (args.output/(filename+".sha256")).write_text(hashes[filename]+"  "+filename+"\n", encoding="ascii")
    report = {"schema":1,"version":VERSION,"channel":"beta","source_head":HEAD,"source_commit":CHECKOUT,
              "source_tree":TREE,"original_wrapper_sha256":WRAPPER,"original_portable_sha256":PORTABLE_HASH,
              "original_independent_verification_run":48876736342,"app_sha256":APP_HASH,
              "assets":hashes,"source_archive_bound_to_lock":True,"rust_package_count":len(inventory["rust"]),
              "npm_package_count":len(inventory["npm"]),"license_inventory":inventory,
              "mpl_package_candidates":[{"name":p["name"],"version":p["version"],"license":p["license_declaration"]} for p in mpl],
              "public_release_approved":False,"publisher_authenticity_verified":False,
              "redistribution_review_complete":False,"signed_updater_tested":False,
              "final_portable_smoke_passed":False}
    (args.output/"distribution-review.json").write_text(json.dumps(report,indent=2)+"\n", encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if k!="license_inventory"},indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source-repo","wrapper","verdict","source","output"):
        parser.add_argument("--"+name,type=Path,required=True)
    stage(parser.parse_args())


if __name__ == "__main__":
    main()
