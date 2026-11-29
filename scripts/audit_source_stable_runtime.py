"""Reconcile source-built runtime notices and frozen native binary provenance."""
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import tarfile
from zipfile import ZipFile

import verify_source_stable as stable
import prepare_qt_source_review as sources


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    out = Path("audit")
    out.mkdir(exist_ok=False)
    stable.main()
    expected_warnings = {
        "No distribution notices discovered: PySide6",
        "No distribution notices discovered: shiboken6",
        "Required build metadata not found: pyside6-essentials",
        "Required build metadata not found: pyside6-addons",
    }
    notice_review = json.loads(Path("verified-stable/notice-review.json").read_text())
    require(set(notice_review["warnings"]) == expected_warnings, "Unexpected distribution notice warning")
    binding_dir = Path("bindings")
    binding_dir.mkdir()
    with sources.artifact("bindings") as z:
        name = [n for n in z.namelist() if n.endswith("qt-pyside-windows-x64-site-packages.7z")]
        require(len(name) == 1, "Missing binding archive")
        archive = binding_dir / "bindings.7z"
        archive.write_bytes(z.read(name[0]))
        require(file_sha(archive) == "40fe439498c6197457b4dfc2f6e4b8efec31a3288ed02b5dd661a7c233064837", "Binding archive hash mismatch")
    seven = Path(os.environ["ProgramFiles"]) / "7-Zip" / "7z.exe"
    subprocess.run([str(seven), "x", "-y", "-bso0", "-obindings/extracted", str(archive)], check=True)
    binding_files = [p for p in (binding_dir / "extracted").rglob("*") if p.is_file() and p.suffix.lower() in {".pyd", ".dll", ".qm"}]
    binding_hashes = {}
    for p in binding_files:
        binding_hashes.setdefault(p.name.casefold(), []).append((p.relative_to(binding_dir / "extracted").as_posix(), file_sha(p)))
    with stable.artifact(stable.PACKAGE) as z:
        portable = z.read(stable.PORTABLE)
    with stable.artifact(stable.EVIDENCE) as z:
        runtime = stable.read_json(z, "runtime-notices.json")
        notices = stable.read_json(z, "source-notices.json")
    modules = {"QtCore": "qtbase", "QtGui": "qtbase", "QtWidgets": "qtbase", "QtNetwork": "qtbase",
               "QtOpenGL": "qtbase", "QtTest": "qtbase", "QtSvg": "qtsvg"}
    mappings, unmatched, other = [], [], []
    with ZipFile(io.BytesIO(portable)) as payload:
        members = payload.namelist()
        for name in members:
            p = PurePosixPath(name)
            if p.suffix.lower() not in {".dll", ".pyd", ".qm"}:
                continue
            is_binding = any(x.casefold() in {"pyside6", "shiboken6"} for x in p.parts)
            is_qt = p.name.casefold().startswith(("qt6", "pyside6", "shiboken6"))
            if not (is_binding or is_qt):
                other.append(name)
                continue
            digest = sha(payload.read(name))
            matches = [origin for origin, h in binding_hashes.get(p.name.casefold(), []) if h == digest]
            if not matches:
                unmatched.append({"path": name, "sha256": digest})
            else:
                mappings.append({"path": name, "sha256": digest, "binding_archive_paths": matches})
        source_matches = []
        with sources.artifact("upstream") as upstream:
            for name, expected in sources.SOURCES.items():
                source_files = [n for n in upstream.namelist() if n.endswith("/" + name) or n == name]
                require(len(source_files) == 1, "Missing exact source archive: " + name)
                data = upstream.read(source_files[0])
                require(sha(data) == expected, "Source archive mismatch: " + name)
                license_members = []
                with tarfile.open(fileobj=io.BytesIO(data), mode="r:xz") as tar:
                    for entry in tar:
                        parts = PurePosixPath(entry.name).parts
                        if not entry.isfile() or len(parts) < 2:
                            continue
                        rel = PurePosixPath(*parts[1:])
                        if "LICENSES" in rel.parts or (len(rel.parts) == 1 and rel.name.upper().startswith(("LICENSE", "COPYING", "NOTICE"))):
                            p = "ManoStudio/third-party-notices/source-runtime/" + name.removesuffix(".tar.xz") + "/" + rel.as_posix()
                            require(p in members, "Missing bundled upstream notice: " + p)
                            stream = tar.extractfile(entry)
                            require(stream is not None and sha(payload.read(p)) == sha(stream.read()), "Upstream notice byte mismatch: " + p)
                            license_members.append(rel.as_posix())
                require(license_members, "No upstream license text for " + name)
                source_matches.append({"archive": name, "sha256": expected, "license_paths": license_members})
    report = {
        "kind": "source-built runtime correspondence audit",
        "source_sha": stable.SOURCE,
        "portable_sha256": sha(portable),
        "known_warnings": sorted(expected_warnings),
        "source_build_recipe": sources.BINDING_RECIPE,
        "selected_binding_modules": ["Core", "Gui", "Widgets", "Svg", "Network", "Test"],
        "binding_runtime_matches": mappings,
        "unmatched_binding_runtime": unmatched,
        "other_native_files_for_separate_review": other,
        "source_license_matches": source_matches,
        "source_notice_count": len(notices["notices"]),
        "runtime_inventory_count": len(runtime["binaries"]),
        "metadata_explanation": "The recorded build uses PySide setup.py install from source with a module subset, not separate Essentials/Addons wheel installations. Generic wheel metadata checks do not establish missing corresponding source. Notice bytes and runtime identity are checked separately.",
        "redistribution_approved": False,
        "public_release_approved": False,
    }
    (out / "runtime-correspondence.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("Matched native runtime files:", len(mappings))
    print("Unmatched runtime files:", json.dumps(unmatched))
    print("Source license files verified:", sum(len(x["license_paths"]) for x in source_matches))
    print("Other native files for separate review:", json.dumps(other))
    require(mappings and not unmatched, "Unmatched source-built binding or Qt native file")


if __name__ == "__main__":
    main()
