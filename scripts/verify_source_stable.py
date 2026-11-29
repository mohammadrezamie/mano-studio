"""Validate the exact successful Stable job, review-only packages and evidence."""
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import struct
from xml.etree import ElementTree
from zipfile import ZipFile

API = "repos/mohammadrezamie/mano-studio"
RUN = 46307821980
JOB = 141487127166
SOURCE = "69d39a478513b69fe444276653876ba88619b14d"
WORKFLOW = "b67115a2fb909ed1c084516dde44178fdb5196cc"
PACKAGE = (15328554158, "88e98d0e5f5d46c48e208ad8f50b93b722b2823d3bcd4916ba5fcaf6ff23523e")
EVIDENCE = (15328658918, "b2e63be2d70f809ec5c7de7759a6332b8678101f16814d32ad5a3416c315e882")
SETUP = "QT-SOURCE-REVIEW-ONLY-ManoStudio-Setup-v1.0.0-x64.exe"
PORTABLE = "QT-SOURCE-REVIEW-ONLY-ManoStudio-v1.0.0-Windows-x64.zip"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def api(path):
    return subprocess.check_output(["gh", "api", f"{API}/{path}"])


def metadata(path):
    return json.loads(api(path))


def artifact(pin):
    aid, expected = pin
    info = metadata(f"actions/artifacts/{aid}")
    require(info["workflow_run"]["id"] == RUN and not info["expired"]
            and info["digest"] == "sha256:" + expected, "Artifact identity mismatch")
    raw = api(f"actions/artifacts/{aid}/zip")
    require(sha(raw) == expected, "Artifact archive hash mismatch")
    archive = ZipFile(io.BytesIO(raw))
    require(archive.testzip() is None and len(set(archive.namelist())) == len(archive.namelist()), "Invalid artifact ZIP")
    return archive


def read_json(archive, name):
    return json.loads(archive.read(name).decode("utf-8-sig"))


def verify_installed_inventory(payload, report):
    """Match the exact canonical installed-payload comparison, not a minimum file count."""
    inventory = {}
    seen = set()
    for entry in payload.infolist():
        name = entry.filename
        if entry.is_dir():
            continue
        require(name.startswith("ManoStudio/"), "File outside the portable application root")
        relative = name.removeprefix("ManoStudio/")
        require(relative and not any(p in {"", ".", ".."} for p in relative.split("/"))
                and "\\" not in relative and relative.casefold() not in seen,
                "Invalid or duplicate portable file path")
        seen.add(relative.casefold())
        data = payload.read(entry)
        inventory[relative] = {"size": len(data), "sha256": sha(data)}
    require("ManoStudio.exe" in inventory, "Missing application executable")
    canonical = json.dumps(inventory, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    require(report["result"] == "PASS" and report["files"] == len(inventory)
            and report["payload_sha256"] == sha(canonical.encode("utf-8")),
            "Installed file inventory differs from the exact Portable bytes")
    return {"files": len(inventory), "payload_sha256": report["payload_sha256"]}


def verify_cleanup_evidence(evidence, source):
    """Independently verify the exact app-local cleanup recipe, not just its count."""
    import base64
    import re
    host = read_json(evidence, "pruned-windows-host-dlls.json")
    cleanup = read_json(evidence, "installer-cleanup.json")
    tls = {
        "_internal/libcrypto-3-x64.dll", "_internal/libcrypto-3.dll",
        "_internal/libssl-3-x64.dll", "_internal/libssl-3.dll",
        "_internal/_hashlib.pyd", "_internal/_ssl.pyd",
        "_internal/PySide6/plugins/tls/qopensslbackend.dll",
    }
    crt = {
        "_internal/MSVCP140.dll", "_internal/MSVCP140_1.dll",
        "_internal/MSVCP140_2.dll", "_internal/VCRUNTIME140.dll",
        "_internal/VCRUNTIME140_1.dll",
        "_internal/PySide6/MSVCP140.dll", "_internal/PySide6/MSVCP140_1.dll",
        "_internal/PySide6/MSVCP140_2.dll", "_internal/PySide6/VCRUNTIME140.dll",
        "_internal/PySide6/VCRUNTIME140_1.dll",
        "_internal/shiboken6/MSVCP140.dll", "_internal/shiboken6/VCRUNTIME140.dll",
        "_internal/shiboken6/VCRUNTIME140_1.dll",
    }
    removed = host["removed"]
    paths = {r["path"] for r in removed}
    require(host["target"] == "Windows 10/11 x64" and host["removed_count"] == 43
            and len(removed) == len(paths) == 43 and not host["remaining"]
            and "_internal/ucrtbase.dll" in paths, "Host DLL pruning inventory mismatch")
    require(all(re.fullmatch(r"_internal/(?:api-ms-win-(?:core|crt)-[a-z0-9-]+\.dll|ucrtbase\.dll)", r["path"])
                and re.fullmatch(r"[a-f0-9]{64}", r["sha256"]) and r["bytes"] > 0
                for r in removed), "Unexpected host DLL deletion record")
    expected = sorted(paths | tls | crt)
    require(cleanup["kind"] == "exact-app-private-installer-cleanup"
            and cleanup["paths"] == expected and cleanup["host_count"] == 43
            and cleanup["tls_count"] == 7 and cleanup["crt_count"] == 13
            and cleanup["public_release_approved"] is False,
            "Installer cleanup does not match exact host and TLS inventory")
    raw = evidence.read("generated-mano-studio.iss")
    require(sha(raw) == cleanup["generated_iss_sha256"], "Generated installer recipe hash mismatch")
    original_record = metadata(f"contents/installer/mano-studio.iss?ref={source}")
    original = base64.b64decode(original_record["content"]).decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    require(sha(original.encode("utf-8")) == cleanup["original_iss_sha256"], "Installer recipe source mismatch")
    # Compare against a separately reconstructed recipe. Only the exact obsolete
    # DLL entries and minimum OS are allowed to change.
    expected_lines = ['Type: files; Name: "{app}\\' + path.replace("/", "\\") + '"' for path in expected]
    legacy = re.search(r"(?m)^#ifdef NativeWindowsTls\n\[InstallDelete\]\n(.*?)^#endif\n", original, re.S)
    if legacy:
        require(set(legacy.group(1).strip().splitlines()) ==
                {'Type: files; Name: "{app}\\' + path.replace("/", "\\") + '"' for path in tls},
                "Unexpected old TLS cleanup section")
        original = original[:legacy.start()] + original[legacy.end():]
    require("[InstallDelete]" not in original and original.count("[Files]") == 1
            and original.count("[Setup]") == 1, "Unexpected original installer layout")
    expected_recipe = original.replace("[Files]", "[InstallDelete]\n" + "\n".join(expected_lines) + "\n[Files]", 1)
    if not re.search(r"(?m)^MinVersion=", expected_recipe):
        expected_recipe = expected_recipe.replace("[Setup]\n", "[Setup]\nMinVersion=10.0\n", 1)
    require(raw.decode("utf-8") == expected_recipe and "MinVersion=10.0\n" in expected_recipe,
            "Generated installer recipe contains unexpected changes")
    return {"paths": expected, "generated_iss_sha256": sha(raw), "host_count": 43, "tls_count": 7}


def png_dimensions(data):
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("Invalid instructor PNG")
    return struct.unpack(">II", data[16:24])


def verify_visual_evidence(evidence, source, version):
    base = "instructor/"
    manifest = read_json(evidence, base + "manifest.json")
    about = read_json(evidence, base + "about-manifest.json")
    require(manifest["version"] == version and len(manifest["captures"]) == 36,
            "Stable classroom capture matrix is incomplete")
    require(manifest["evidence"] == "actual Qt offscreen; native visual acceptance pending",
            "Classroom capture evidence label mismatch")
    seen = set()
    for record in manifest["captures"]:
        name = record["image"]
        if name in seen:
            raise ValueError("Duplicate classroom screenshot: " + name)
        seen.add(name)
        data = evidence.read(base + name)
        require(sha(data) == record["sha256"] and png_dimensions(data) == (record["width"], record["height"]),
                "Classroom screenshot integrity mismatch: " + name)
    require(about["source_sha"] == source and about["version"] == version
            and about["instructor_credit"] == "سیاوش اسحقی"
            and len(about["captures"]) == 2,
            "Bilingual About/credits evidence mismatch")
    for record in about["captures"]:
        name = record["image"]
        if name in seen or record["language"] not in ("en", "fa"):
            raise ValueError("Duplicate or invalid About screenshot: " + name)
        seen.add(name)
        require(record["persian_instructor_credit_verified"] is True,
                "Instructor credit was not verified")
        data = evidence.read(base + name)
        require(sha(data) == record["sha256"] and png_dimensions(data) == (record["width"], record["height"]),
                "About screenshot integrity mismatch: " + name)
    require({x["language"] for x in about["captures"]} == {"en", "fa"} and len(seen) == 38,
            "Expected 36 classroom and two About screenshots")
    for name in ("index.html", "about-gallery.html"):
        html = evidence.read(base + name).decode("utf-8")
        require("https://" not in html and "<script" not in html.lower(),
                "Visual gallery must be offline and script-free")
    return {"classroom_images": 36, "about_images": 2, "source_sha": source}


def main():
    run = metadata(f"actions/runs/{RUN}")
    job = metadata(f"actions/jobs/{JOB}")
    require(run["head_sha"] == WORKFLOW and job["run_id"] == RUN and job["conclusion"] == "success",
            "Exact Stable job did not pass")
    target = Path("verified-stable")
    target.mkdir(exist_ok=False)
    with artifact(PACKAGE) as packages, artifact(EVIDENCE) as evidence:
        require(evidence.read("commit.txt").decode("utf-8-sig").strip() == SOURCE, "App source mismatch")
        for name in ("smoke-test.txt", "mano-smoke.txt"):
            require(evidence.read(name).decode("utf-8-sig").strip() == "PASS", "Smoke missing: " + name)
        installed = read_json(evidence, "mano-installed-payload.json")
        require(installed["result"] == "PASS", "Installed payload mismatch")
        host_pruned = read_json(evidence, "pruned-windows-host-dlls.json")
        require(host_pruned["target"] == "Windows 10/11 x64" and host_pruned["removed_count"] >= 40
                and not host_pruned["remaining"], "Windows host-provided API-set/UCRT pruning evidence missing")
        cleanup = verify_cleanup_evidence(evidence, SOURCE)
        crt = read_json(evidence, "pruned-vc-runtime.json")
        crt_names = {"MSVCP140.dll", "MSVCP140_1.dll", "MSVCP140_2.dll", "VCRUNTIME140.dll", "VCRUNTIME140_1.dll"}
        require(crt["source_sha"] == SOURCE and crt["track"] == "stable"
                and crt["minimum_runtime"] == "14.51.36247.0"
                and crt["redistribution_of_microsoft_crt_required"] is False
                and crt["app_local_runtime_files_remaining"] == []
                and {x["name"] for x in crt["removed_app_local_files"]} == crt_names
                and {x["name"] for x in crt["verified_system_files"]} == crt_names
                and all(x["signature_status"] == "Valid" and "Microsoft" in x["signer"] for x in crt["removed_app_local_files"] + crt["verified_system_files"]),
                "Microsoft CRT was not safely moved to the documented system prerequisite")
        visual = verify_visual_evidence(evidence, SOURCE, "1.0.0")
        regression = ElementTree.fromstring(evidence.read("full-regression.xml"))
        suites = [regression] if regression.tag == "testsuite" else list(regression.findall("testsuite"))
        require(suites and sum(int(s.attrib["tests"]) for s in suites) >= 1588
                and sum(int(s.attrib.get("skipped", 0)) for s in suites) == 0
                and all(int(s.attrib["failures"]) == 0 and int(s.attrib["errors"]) == 0 for s in suites),
                "Full regression evidence incomplete")
        blobs = {}
        for name in (SETUP, PORTABLE):
            blob = packages.read(name)
            require(sha(blob) == packages.read(name + ".sha256").decode("utf-8-sig").split()[0],
                    "Inner package digest mismatch: " + name)
            blobs[name] = blob
        require(blobs[SETUP].startswith(b"MZ"), "Not a Setup PE")
        with ZipFile(io.BytesIO(blobs[PORTABLE])) as payload:
            require(payload.testzip() is None, "Invalid Portable ZIP")
            installed_inventory = verify_installed_inventory(payload, installed)
            members = payload.namelist()
            require(len(set(n.casefold() for n in members)) == len(members), "Duplicate portable paths")
            forbidden = ("libssl", "libcrypto", "_ssl.pyd", "_hashlib.pyd", "qopensslbackend.dll", "api-ms-win-", "ucrtbase.dll", "msvcp140", "vcruntime140")
            require(not any(PurePosixPath(n).name.lower().startswith(forbidden) for n in members), "Unexpected TLS or Windows host DLL payload")
            notices = read_json(evidence, "source-notices.json")
            require(notices["review_complete"] is False and notices["notices"], "Missing source notices")
            for record in notices["notices"]:
                require(sha(payload.read("ManoStudio/" + record["path"])) == record["sha256"], "Source notice mismatch")
            runtime = read_json(evidence, "runtime-notices.json")
            for binary in runtime["binaries"]:
                require(sha(payload.read("ManoStudio/" + binary["path"])) == binary["sha256"], "Runtime binary mismatch")
            supplemental = read_json(evidence, "supplemental-runtime-licenses.json")
            require(supplemental["review_complete"] is False and supplemental["redistribution_approved"] is False,
                    "Supplemental license review must remain explicitly pending")
            expected_runtime_sources = {
                "CPython-3.14.10": ("python/cpython", "b703b2c5e704341d61e367b9b940b77ed11dded0"),
                "libffi-3.4.4": ("python/cpython-source-deps", "73b247f34ef3ae1859b8c2c34d321d34ebc5db15"),
            }
            source_records = {x["component"]: (x["repository"], x["commit"]) for x in supplemental["files"]
                              if x["component"] in expected_runtime_sources}
            require(source_records == expected_runtime_sources, "Supplemental runtime source pins mismatch")
            distribution_record = next((x for x in supplemental["files"]
                                        if x["component"] == "CPython-3.14.10-toolcache-distribution"), None)
            require(distribution_record is not None and distribution_record["commit"] is None
                    and distribution_record["repository"] == "actions/setup-python hosted toolcache"
                    and distribution_record["sha256"] == runtime["python_license"]["sha256"],
                    "Python toolcache distribution license evidence mismatch")
            for record in supplemental["files"]:
                path = "ManoStudio/third-party-notices/" + record["bundled_path"]
                data = payload.read(path)
                require(sha(data) == record["sha256"] and len(data) == record["bytes"],
                        "Supplemental runtime license bytes mismatch")
            apphash = sha(payload.read("ManoStudio/ManoStudio.exe"))
            core = [n for n in members if n.endswith("/rtl_translator.py")]
            require(len(core) == 1, "Expected exactly one standalone translator")
            source_bytes = api(f"contents/rtl_translator.py?ref={SOURCE}")
            import base64
            translator_source = base64.b64decode(json.loads(source_bytes)["content"])
            require(payload.read(core[0]) == translator_source, "Academic source mismatch")
            core_source_blobs = {}
            for source_path in ("mano_isa.py", "assembler.py"):
                source_item = json.loads(api(f"contents/{source_path}?ref={SOURCE}"))
                core_source_blobs[source_path] = source_item["sha"]
        (target / SETUP).write_bytes(blobs[SETUP])
        (target / "rtl_translator.py").write_bytes(translator_source)
        (target / "pin.json").write_text(json.dumps({"source_sha": SOURCE, "workflow_sha": WORKFLOW,
            "build_run": RUN, "job": JOB, "setup_sha256": sha(blobs[SETUP]),
            "portable_sha256": sha(blobs[PORTABLE]), "application_sha256": apphash,
            "rtl_translator_sha256": sha(translator_source), "core_source_blobs": core_source_blobs,
            "visual_evidence": visual, "installed_inventory": installed_inventory, "installer_cleanup": cleanup, "public_release_approved": False}, indent=2), encoding="utf-8")
        (target / "notice-review.json").write_text(json.dumps({"source_notice_count": len(notices["notices"]),
            "runtime_binary_count": len(runtime["binaries"]), "supplemental_license_count": len(supplemental["files"]), "warnings": runtime["warnings"],
            "redistribution_approved": False}, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
