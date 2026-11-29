"""Verify the exact source-built Beta2 package, bilingual visual gallery and full suite."""
import base64
import hashlib
import io
import json
import struct
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

import verify_source_stable as common

SOURCE = "f743afafe8a0281659ebdf8f783085a7c32f6b28"
VERSION = "1.1.0-beta.2"
RUN = 46307821980
JOB = 141487127406
WORKFLOW = "b67115a2fb909ed1c084516dde44178fdb5196cc"
PACKAGE = (15328858012, "082df1927046173be75a545ed9f8e9807a1430b0a9d0b66c28a4faa2aad73f46")
EVIDENCE = (15329006997, "c404330e6efd84e46610e3c215d62bb1332697fcda1e0e12f966a77beacc631d")
DRAFT_ID = 460607136
SOURCE_BUNDLE_NAME = "Qt-6.12.1-PySide-6.12.0-source-REVIEW-ONLY.zip"
SOURCE_BUNDLE_SHA = "8d823e9af17b762bdeaf9a5bcc89e242f299e4ff718d6ca217fdb9962a432700"
SETUP = "QT-SOURCE-REVIEW-ONLY-ManoStudio-Setup-v1.1.0-beta.2-x64.exe"
PORTABLE = "QT-SOURCE-REVIEW-ONLY-ManoStudio-v1.1.0-beta.2-Windows-x64.zip"

# Reuse Stable's evidence helpers while binding artifact checks to the Beta build run.
common.RUN = RUN


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def api(path):
    return common.api(path)


def metadata(path):
    return common.metadata(path)


def png_dimensions(data):
    return common.png_dimensions(data)


def artifact_for(run_id, pin):
    import io
    aid, expected = pin
    info = metadata(f"actions/artifacts/{aid}")
    require(info["workflow_run"]["id"] == run_id and not info["expired"]
            and info["digest"] == "sha256:" + expected, "Cross-run artifact identity mismatch")
    raw = api(f"actions/artifacts/{aid}/zip")
    require(common.sha(raw) == expected, "Cross-run artifact archive digest mismatch")
    archive = ZipFile(io.BytesIO(raw))
    require(archive.testzip() is None, "Cross-run artifact ZIP integrity failed")
    return archive


def verify_visuals(evidence):
    base = "beta-visuals/"
    route = common.read_json(evidence, base + "route-manifest.json")
    about = common.read_json(evidence, base + "about-manifest.json")
    fonts = common.read_json(evidence, base + "font-preflight.json")
    require(len(route["entries"]) == 88 and len(route["active_states"]) == 38,
            "Beta route/active-state capture matrix incomplete")
    route_records = {}
    for record in route["entries"] + route["active_states"]:
        name = record["image"]
        identity = (record["sha256"], record["width"], record["height"])
        require(name not in route_records or route_records[name] == identity,
                "Conflicting duplicate Beta visual record: " + name)
        route_records[name] = identity
        data = evidence.read(base + name)
        require(common.sha(data) == record["sha256"]
                and png_dimensions(data) == (record["width"], record["height"]),
                "Beta route screenshot integrity mismatch: " + name)
    require(about["source_sha"] == SOURCE and about["version"] == VERSION
            and about["instructor_credit"] == "سیاوش اسحقی"
            and len(about["captures"]) == 2,
            "Beta About/credits source or version mismatch")
    for record in about["captures"]:
        name = record["image"]
        require(record["language"] in ("en", "fa")
                and record["persian_instructor_credit_verified"] is True,
                "Beta About locale/credit evidence mismatch")
        data = evidence.read(base + name)
        require(common.sha(data) == record["sha256"]
                and png_dimensions(data) == (record["width"], record["height"]),
                "Beta About screenshot integrity mismatch: " + name)
    require({x["language"] for x in about["captures"]} == {"en", "fa"},
            "Missing bilingual Beta About capture")
    pngs = [n for n in evidence.namelist() if n.startswith(base) and n.lower().endswith(".png")]
    require(len(pngs) == 232, "Unexpected Beta screenshot count")
    for name in pngs:
        data = evidence.read(name)
        width, height = png_dimensions(data)
        require(width >= 320 and height >= 240, "Invalid Beta screenshot dimensions: " + name)
    require(fonts["qt"] == "6.12.1" and fonts["platform"] == "offscreen"
            and fonts["font_family_count"] >= 1,
            "Beta font preflight metadata mismatch")
    require(all(x["resolved_families"] and x["glyph_count"] == len(x["text"]) for x in fonts["samples"]),
            "Beta font coverage incomplete")
    require(any("فارسی" in x["text"] or "پژ" in x["text"] for x in fonts["samples"]),
            "Persian font coverage sample missing")
    for name in ("index.html", "about-gallery.html"):
        page = evidence.read(base + name).decode("utf-8")
        require("https://" not in page and "<script" not in page.lower(),
                "Beta visual gallery must be offline and script-free")
    return {"route_views": 88, "active_states": 38, "png_images": 232,
            "about_images": 2, "font_families": fonts["font_family_count"]}


def main():
    run = metadata(f"actions/runs/{RUN}")
    job = metadata(f"actions/jobs/{JOB}")
    require(run["head_sha"] == WORKFLOW and job["run_id"] == RUN and job["conclusion"] == "success",
            "Exact Beta2 build job did not pass")
    with common.artifact(PACKAGE) as packages, common.artifact(EVIDENCE) as evidence:
        require(evidence.read("commit.txt").decode("utf-8-sig").strip() == SOURCE,
                "Beta evidence source SHA mismatch")
        for name in ("smoke-test.txt", "mano-smoke.txt"):
            require(evidence.read(name).decode("utf-8-sig").strip() == "PASS",
                    "Beta smoke evidence missing: " + name)
        installed = common.read_json(evidence, "mano-installed-payload.json")
        require(installed["result"] == "PASS",
                "Beta installed payload acceptance failed")
        host_pruned = common.read_json(evidence, "pruned-windows-host-dlls.json")
        require(host_pruned["target"] == "Windows 10/11 x64" and host_pruned["removed_count"] >= 40
                and not host_pruned["remaining"], "Beta Windows host API-set/UCRT pruning evidence missing")
        cleanup = common.verify_cleanup_evidence(evidence, SOURCE)
        crt = common.read_json(evidence, "pruned-vc-runtime.json")
        crt_names = {"MSVCP140.dll", "MSVCP140_1.dll", "MSVCP140_2.dll", "VCRUNTIME140.dll", "VCRUNTIME140_1.dll"}
        require(crt["source_sha"] == SOURCE and crt["track"] == "beta"
                and crt["minimum_runtime"] == "14.51.36247.0"
                and crt["redistribution_of_microsoft_crt_required"] is False
                and crt["app_local_runtime_files_remaining"] == []
                and {x["name"] for x in crt["removed_app_local_files"]} == crt_names
                and {x["name"] for x in crt["verified_system_files"]} == crt_names
                and all(x["signature_status"] == "Valid" and "Microsoft" in x["signer"] for x in crt["removed_app_local_files"] + crt["verified_system_files"]),
                "Microsoft CRT was not safely moved to the documented system prerequisite")
        update_probe = common.read_json(evidence, "native-update-probe.json")
        require(update_probe["kind"] == "explicit-native-update-metadata-probe" and update_probe["result"] == "PASS"
                and update_probe["winhttp"].lower().replace(chr(92), "/").endswith("/system32/winhttp.dll")
                and update_probe["downloaded"] is False and update_probe["installed"] is False
                and update_probe["public_release_approved"] is False, "Frozen Beta WinHTTP update metadata probe failed")
        pruned = common.read_json(evidence, "pruned-openssl.json")
        require(len(pruned["removed"]) == 4, "Expected exact OpenSSL prune evidence")
        focused = ElementTree.fromstring(evidence.read("regression.xml"))
        suites = [focused] if focused.tag == "testsuite" else list(focused.findall("testsuite"))
        require(suites and sum(int(x.attrib["tests"]) for x in suites) >= 150
                and sum(int(x.attrib.get("skipped", 0)) for x in suites) == 0
                and all(int(x.attrib["failures"]) == 0 and int(x.attrib["errors"]) == 0 for x in suites),
                "Beta focused regression incomplete")
        runtime = common.read_json(evidence, "runtime-notices.json")
        notices = common.read_json(evidence, "source-notices.json")
        supplemental = common.read_json(evidence, "supplemental-runtime-licenses.json")
        require(runtime["python_version"] == "3.14.10" and runtime["python_license"]["sha256"],
                "Beta Python runtime license evidence missing")
        require(notices["review_complete"] is False and notices["notices"],
                "Beta source notices missing or incorrectly approved")
        expected_sources = {
            "CPython-3.14.10": ("python/cpython", "b703b2c5e704341d61e367b9b940b77ed11dded0"),
            "libffi-3.4.4": ("python/cpython-source-deps", "73b247f34ef3ae1859b8c2c34d321d34ebc5db15"),
        }
        source_records = {x["component"]: (x["repository"], x["commit"]) for x in supplemental["files"]
                          if x["component"] in expected_sources}
        require(source_records == expected_sources, "Beta CPython/libffi source license pins mismatch")
        distribution = next((x for x in supplemental["files"]
                             if x["component"] == "CPython-3.14.10-toolcache-distribution"), None)
        require(distribution and distribution["sha256"] == runtime["python_license"]["sha256"],
                "Beta Python toolcache license mismatch")
        visual = verify_visuals(evidence)
        setup_blob = packages.read(SETUP)
        portable_blob = packages.read(PORTABLE)
        for name, blob in ((SETUP, setup_blob), (PORTABLE, portable_blob)):
            expected = packages.read(name + ".sha256").decode("utf-8-sig").split()[0]
            require(common.sha(blob) == expected, "Beta package checksum mismatch: " + name)
        require(setup_blob.startswith(b"MZ"), "Beta Setup is not a PE executable")
        with ZipFile(io.BytesIO(portable_blob)) as payload:
            require(payload.testzip() is None, "Beta Portable ZIP is invalid")
            installed_inventory = common.verify_installed_inventory(payload, installed)
            members = payload.namelist()
            require(len({x.casefold() for x in members}) == len(members),
                    "Duplicate Beta Portable paths")
            forbidden = ("libssl", "libcrypto", "_ssl.pyd", "_hashlib.pyd", "qopensslbackend.dll", "api-ms-win-", "ucrtbase.dll", "msvcp140", "vcruntime140")
            require(not any(x.rsplit("/", 1)[-1].lower().startswith(forbidden) for x in members),
                    "Obsolete TLS or Windows host DLL remains in Beta Portable")
            app_hash = common.sha(payload.read("ManoStudio/ManoStudio.exe"))
            source_blobs = {}
            translator_source = None
            for source_path in ("rtl_translator.py", "mano_isa.py", "assembler.py"):
                item = json.loads(api(f"contents/{source_path}?ref={SOURCE}"))
                expected = base64.b64decode(item["content"])
                source_blobs[source_path] = item["sha"]
                if source_path == "rtl_translator.py":
                    translator_source = expected
            translator_files = [n for n in members if n.endswith("/rtl_translator.py")]
            require(len(translator_files) == 1
                    and payload.read(translator_files[0]) == translator_source,
                    "Standalone RTL-to-ASM converter source mismatch")
            for binary in runtime["binaries"]:
                require(common.sha(payload.read("ManoStudio/" + binary["path"])) == binary["sha256"],
                        "Beta runtime binary hash mismatch: " + binary["path"])
            for notice in notices["notices"]:
                path = "ManoStudio/" + notice["path"]
                require(common.sha(payload.read(path)) == notice["sha256"],
                        "Beta source notice hash mismatch: " + notice["path"])
            for record in supplemental["files"]:
                path = "ManoStudio/third-party-notices/" + record["bundled_path"]
                data = payload.read(path)
                require(common.sha(data) == record["sha256"] and len(data) == record["bytes"],
                        "Beta supplemental license mismatch: " + record["component"])
        full = ElementTree.fromstring(evidence.read("full-regression.xml"))
        full_suites = [full] if full.tag == "testsuite" else list(full.findall("testsuite"))
        full_tests = sum(int(x.attrib["tests"]) for x in full_suites)
        require(full_suites and full_tests >= 1588
                and sum(int(x.attrib.get("skipped", 0)) for x in full_suites) == 0
                and all(int(x.attrib["failures"]) == 0 and int(x.attrib["errors"]) == 0 for x in full_suites),
                "Beta exact-source full regression incomplete")
    output = Path("verified-beta")
    output.mkdir(exist_ok=False)
    (output / SETUP).write_bytes(setup_blob)
    (output / PORTABLE).write_bytes(portable_blob)
    (output / "rtl_translator.py").write_bytes(translator_source)
    pin = {
        "source_sha": SOURCE, "workflow_sha": WORKFLOW, "build_run": RUN, "job": JOB,
        "setup_sha256": common.sha(setup_blob), "portable_sha256": common.sha(portable_blob),
        "application_sha256": app_hash, "rtl_translator_sha256": common.sha(translator_source),
        "core_source_blobs": source_blobs, "visual_evidence": visual,
        "installed_inventory": installed_inventory, "installer_cleanup": cleanup,
        "native_update_probe": update_probe,
        "full_regression_run": RUN, "full_regression_tests": full_tests,
        "full_regression_shards": 1, "source_bundle_sha256": SOURCE_BUNDLE_SHA,
        "public_release_approved": False,
        "redistribution_approved": False,
    }
    (output / "pin.json").write_text(json.dumps(pin, indent=2), encoding="utf-8")
    (output / "notice-review.json").write_text(json.dumps({
        "source_notice_count": len(notices["notices"]),
        "runtime_binary_count": len(runtime["binaries"]),
        "supplemental_license_count": len(supplemental["files"]),
        "warnings": runtime["warnings"],
        "redistribution_approved": False,
    }, indent=2), encoding="utf-8")
    print(json.dumps(pin, indent=2))


if __name__ == "__main__":
    main()
