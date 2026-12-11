"""Read-only, fail-closed Beta 2 engineering artifact review.

Use actual GitHub API snapshots/job logs and a trusted local Git clone.
Passing never authorizes publication or verifies publisher authenticity.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import re
import zipfile

from gen2_candidate_pair import (
    APP, check_artifact, check_checkout_log, check_git_source, check_run,
    digest, exact_names, pe_asset, require, trusted_git,
)

WORKFLOW = ".github/workflows/gen2-beta2-review.yml"
ARTIFACT = "gen2-beta2-unsigned-engineering-review"
VERSION = "1.1.0-beta.2"
PREFIX = "beta2-review-output/"
SETUP = "ManoStudio-Setup-v1.1.0-beta.2-x64-REVIEW.exe"
PORTABLE = "ManoStudio-v1.1.0-beta.2-Windows-x64-REVIEW.zip"
REPORT = PREFIX + "beta2-review-evidence.json"
INSTALLED = "evidence/installed-app.json"
MANIFEST = "beta-review-manifest.json"
MIB = 1024 * 1024
STABLE_HASH = "9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0"
BETA1_HASH = "51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa"
TRUE_FLAGS = ("upgrade_beta1_to_beta2_passed", "portable_exact_installer_exe_smoke_passed",
              "stable_coexistence_passed", "manual_uninstall_reinstall_rollback_passed",
              "external_document_sentinel_preserved", "cleanup_passed")
FALSE_FLAGS = ("public_release_approved", "publisher_authenticity_verified", "disconnected_vm_performed",
               "missing_runtime_bootstrap_performed", "settings_isolation_verified",
               "gen1_migration_performed", "signed_updater_tested")


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON property")
        result[key] = value
    return result


def json_record(data):
    value = json.loads(data.decode("utf-8-sig"), object_pairs_hook=unique_object)
    require(isinstance(value, dict), "Expected JSON object")
    return value


def bounded_read(z, name, maximum):
    size = z.getinfo(name).file_size
    require(0 < size <= maximum, "Unexpected archive member size: " + name)
    with z.open(name) as f:
        data = f.read(maximum + 1)
    require(len(data) == size, "Archive member length mismatch: " + name)
    return data


def review_names(z, *, maximum, entries):
    require(len(z.infolist()) <= entries, "Too many archive members")
    names = exact_names(z)
    require(sum(x.file_size for x in z.infolist()) <= maximum, "Archive expanded size exceeds review budget")
    for x in z.infolist():
        require((x.external_attr >> 16) & 0o170000 not in (0o120000, 0o060000, 0o020000, 0o010000), "Unsafe archive member")
        for part in x.filename.split("/"):
            stem = part.split(".")[0].lower()
            require(stem not in {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(1,10)), *(f"lpt{i}" for i in range(1,10))}, "Reserved Windows path")
    return names


def verify_source_notices(z, git, checkout, rust, npm):
    """Tie staged text and production dependency inventory to reviewed source.
    This is not a full binary SBOM or a determination of license compliance.
    """
    def source(path):
        return git("cat-file", "blob", f"{checkout}:{path}")

    def lf(data):
        return data.replace(b"\r\n", b"\n")

    cargo = source("nextgen/desktop/src-tauri/Cargo.lock")
    require(rust["cargo_lock_sha256_lf"] == hashlib.sha256(lf(cargo)).hexdigest(),
            "Rust notice index belongs to a different lock")
    lock = json_record(source("nextgen/workbench/package-lock.json"))
    expected = {p: m["version"] for p, m in lock["packages"].items() if p and not m.get("dev", False)}
    actual = {p["path"]: p["version"] for p in npm}
    require(len(actual) == len(npm) and actual == expected, "npm notice inventory differs from source lock")
    for archive_name, source_path in (
        ("notices/Mano-Studio-LICENSE.txt", "LICENSE"),
        ("notices/webview2-sdk/LICENSE.txt", "nextgen/desktop/third-party/webview2-sdk/LICENSE.txt"),
        ("notices/webview2-sdk/NOTICE.txt", "nextgen/desktop/third-party/webview2-sdk/NOTICE.txt"),
        ("notices/webview2-sdk/SOURCES.md", "nextgen/desktop/third-party/webview2-sdk/SOURCES.md"),
    ):
        require(lf(bounded_read(z, archive_name, 2*MIB)) == lf(source(source_path)),
                "Source notice text mismatch: " + archive_name)


def verify_portable(payload, checkout, tree, git):
    with zipfile.ZipFile(io.BytesIO(payload)) as z:
        names = review_names(z, maximum=128*MIB, entries=4096)
        manifest = json_record(bounded_read(z, MANIFEST, 2*MIB))
        require(manifest["schema"] == 1 and manifest["version"] == VERSION and manifest["channel"] == "beta"
                and manifest["platform"] == "windows-x64" and manifest["distribution"] == "engineering_review_only"
                and manifest["source_commit"] == checkout and manifest["source_tree"] == tree
                and manifest["public_release_approved"] is False and manifest["requires_system_webview2"] is True,
                "Unexpected Portable identity or approval")
        files = manifest["files"]
        entries = {item["path"]: item for item in files}
        require(len(files) == len(entries) and names == entries.keys() | {MANIFEST}, "Unexpected or duplicated Portable inventory")
        require({n for n in names if n.lower().endswith(".exe")} == {APP}, "Unexpected executable")
        for required in ("OPEN-FIRST.txt", "notices/Mano-Studio-LICENSE.txt",
                         "notices/rust/index.json", "notices/rust/SOURCES.md",
                         "notices/rust/THIRD_PARTY_RUST_NOTICES.txt",
                         "notices/npm-production-inventory.json", "notices/webview2-sdk/LICENSE.txt",
                         "notices/webview2-sdk/NOTICE.txt"):
            require(required in entries and z.getinfo(required).file_size > 0, "Missing notice or prerequisite: " + required)
        for name, entry in entries.items():
            require(type(entry["bytes"]) is int and entry["bytes"] == z.getinfo(name).file_size
                    and re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]), "Invalid manifest entry")
            with z.open(name) as f:
                require(digest(f) == entry["sha256"], "Portable member hash mismatch: " + name)
        require(b"not approved for public release" in bounded_read(z, "OPEN-FIRST.txt", 16384),
                "Missing engineering-only disclosure")
        rust = json_record(bounded_read(z, "notices/rust/index.json", 2*MIB))
        npm = json.loads(bounded_read(z, "notices/npm-production-inventory.json", 2*MIB), object_pairs_hook=unique_object)
        require(rust["target"] == "x86_64-pc-windows-msvc" and rust["package_count"] == len(rust["packages"]),
                "Unexpected Rust inventory")
        expected_rust = {}
        for package in rust["packages"]:
            require(bool(package["files"]), "Empty Rust notice package")
            for f in package["files"]:
                path = "notices/rust/" + f["path"]
                require(path not in expected_rust, "Duplicate Rust notice")
                expected_rust[path] = (f["size_bytes"], f["sha256"])
        expected_npm = set()
        for package in npm:
            require(bool(package["files"]), "Empty npm notice package")
            for f in package["files"]:
                path = "notices/npm/" + package["path"] + "/" + f
                require(path not in expected_npm, "Duplicate npm notice")
                expected_npm.add(path)
        require(bool(expected_rust) and bool(expected_npm)
                and rust["license_file_count"] == len(expected_rust)
                and manifest["notice_files"] == {"rust": len(expected_rust), "npm": len(expected_npm)}
                and set(expected_rust) == {n for n in names if n.startswith("notices/rust/packages/")}
                and expected_npm == {n for n in names if n.startswith("notices/npm/")}, "Notice inventory mismatch")
        for path, (size, sha) in expected_rust.items():
            require(size > 0 and entries[path]["bytes"] == size and entries[path]["sha256"] == sha, "Rust notice digest mismatch")
        require(all(entries[p]["bytes"] > 0 for p in expected_npm), "Empty npm notice")
        verify_source_notices(z, git, checkout, rust, npm)
        return pe_asset(z, APP, {"x64"})


def verify(args, meta):
    require(all(re.fullmatch(r"[a-f0-9]{40}", x) for x in (args.head, args.base, args.checkout, args.tree)), "Full Git IDs required")
    git = trusted_git(args.source_repo)
    kind = check_git_source(git, args.head, args.checkout, args.tree)
    headers = git("cat-file", "commit", args.checkout).split(b"\n\n", 1)[0].split(b"\n")
    head_tree = git("rev-parse", args.head + "^{tree}").strip().decode("ascii")
    require(head_tree == args.tree, "Reviewed head and tested checkout trees differ")
    require(kind == "pr_merge_of_expected_head" and
            [x[7:].decode("ascii") for x in headers if x.startswith(b"parent ")] == [args.base, args.head],
            "Unexpected tested merge base")
    run = meta["run"]
    check_run(run, WORKFLOW, args.head)
    require(0 < args.artifact.stat().st_size <= 512*MIB, "Unexpected wrapper length")
    check_artifact(meta["artifact"], ARTIFACT, run, args.artifact)
    require(0 < args.job_log.stat().st_size <= 32*MIB, "Unexpected job log size")
    check_checkout_log(args.job_log.read_bytes(), args.checkout, "Beta 2 review")
    with zipfile.ZipFile(args.artifact) as z:
        require(review_names(z, maximum=640*MIB, entries=6) ==
                {PREFIX+SETUP, PREFIX+PORTABLE, PREFIX+SETUP+".sha256",
                 PREFIX+PORTABLE+".sha256", REPORT, INSTALLED}, "Unexpected review wrapper inventory")
        report = json_record(bounded_read(z, REPORT, 65536))
        installed = json_record(bounded_read(z, INSTALLED, 4096))
        require(report["schema"] == 1 and report["channel"] == "beta" and report["version"] == VERSION
                and report["pr_head"] == args.head and report["source_commit"] == args.checkout
                and report["source_tree"] == args.tree, "Review source mismatch")
        require(all(report[k] is True for k in TRUE_FLAGS) and all(report[k] is False for k in FALSE_FLAGS),
                "Missing review gate or inflated approval claim")
        require(report["stable_setup_sha256"] == STABLE_HASH and report["beta1_setup_sha256"] == BETA1_HASH,
                "Published predecessor hash mismatch")
        setup = pe_asset(z, PREFIX+SETUP, {"x86", "x64"})
        payload = bounded_read(z, PREFIX+PORTABLE, 128*MIB)
        portable_hash = hashlib.sha256(payload).hexdigest()
        app = verify_portable(payload, args.checkout, args.tree, git)
        for name, sha in ((SETUP, setup["sha256"]), (PORTABLE, portable_hash)):
            require(bounded_read(z, PREFIX+name+".sha256", 1024).decode("ascii").split() == [sha, name],
                    "Checksum sidecar mismatch")
        require(report["candidate_setup_sha256"] == setup["sha256"]
                and report["candidate_portable_sha256"] == portable_hash
                and report["candidate_exe_sha256"] == app["sha256"], "Candidate report hash mismatch")
        require(installed == {"schema": 1, "setup_sha256": setup["sha256"], "name": APP,
                              "bytes": app["bytes"], "sha256": app["sha256"]}, "Installed/Portable executable evidence mismatch")
        require(not setup["certificate_table_present"] and not app["certificate_table_present"],
                "Unexpected certificate table: this verifier is for unsigned review only")
    return {"schema": 1, "engineering_evidence_verified": True,
            "public_release_approved": False, "publisher_authenticity_verified": False,
            "head": args.head, "checkout": args.checkout, "tree": args.tree,
            "run": run["id"], "artifact": meta["artifact"]["id"], "setup_sha256": setup["sha256"],
            "portable_sha256": portable_hash, "app_sha256": app["sha256"],
            "source_notice_binding_verified": True,
            "reported_hosted_gates": list(TRUE_FLAGS), "unqualified": list(FALSE_FLAGS)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source-repo", "artifact", "metadata", "job-log"):
        parser.add_argument("--"+name, type=Path, required=True)
    for name in ("head", "base", "checkout", "tree"):
        parser.add_argument("--"+name, required=True)
    args = parser.parse_args()
    try:
        require(args.metadata.stat().st_size <= 2*MIB, "Metadata exceeds budget")
        print(json.dumps(verify(args, json_record(args.metadata.read_bytes())), indent=2))
    except (OSError, ValueError, TypeError, KeyError, AttributeError, zipfile.BadZipFile) as e:
        parser.exit(1, f"Beta 2 review verification failed: {e}\n")


if __name__ == "__main__":
    main()
