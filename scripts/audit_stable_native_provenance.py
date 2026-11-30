"""Classify all retained non-Qt binaries by exact hash against their source runtime."""
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import sys
from zipfile import ZipFile

import verify_source_stable as stable
import prepare_qt_source_review as source_review


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def index_root(root, wanted):
    index = {}
    if not root.exists():
        return index
    for directory, subdirs, filenames in os.walk(root):
        subdirs[:] = [d for d in subdirs if d not in {"node_modules", ".git"}]
        for filename in filenames:
            key = filename.casefold()
            if key in wanted:
                path = Path(directory) / filename
                try:
                    if path.is_file():
                        index.setdefault(key, []).append(path)
                except OSError:
                    continue
    return index

def classify(name, matches):
    low = name.lower()
    roots = {str(p).lower() for p, _ in matches}
    if low.startswith("api-ms-win-"):
        return "Windows API-set contract (host-provided; removable from app payload)"
    if low.startswith(("msvcp140", "vcruntime140")):
        return "Microsoft Visual C++ runtime (redistribution terms require separate review)"
    if low == "ucrtbase.dll":
        return "Microsoft Universal C Runtime (Windows component)"
    if low == "libffi-8.dll":
        return "libffi 3.4.4 (Python external dependency; include its license)"
    if low in {"python3.dll", "python314.dll"} or low.endswith(".pyd"):
        return "CPython 3.14.10 runtime / standard-library extension"
    return "unclassified native dependency"


def main():
    stable.main()
    out = Path("native-provenance")
    out.mkdir(exist_ok=False)
    with stable.artifact(stable.EVIDENCE) as evidence:
        audit = stable.read_json(evidence, "runtime-notices.json")
    require_python = audit.get("python_version") == "3.14.10" and audit.get("python_license")
    if not require_python:
        raise ValueError("Missing exact CPython version/license evidence")
    with stable.artifact(stable.PACKAGE) as packages:
        portable_data = packages.read(stable.PORTABLE)
    with ZipFile(io.BytesIO(portable_data)) as portable:
        members = set(portable.namelist())
        paths = [p for p in sorted(members) if p.endswith((".dll", ".pyd", ".exe"))]
        other = [p for p in paths if PurePosixPath(p).name.lower() != "manostudio.exe" and
                 not any(x in p.split("/") for x in ("PySide6", "shiboken6")) and
                 not PurePosixPath(p).name.lower().startswith(("qt6", "pyside6", "shiboken6"))]
        report = []
        unknown = []
        api_set = []
        roots = [
            ("python-3.14.10", Path(sys.base_prefix)),
            ("python-toolcache-parent", Path(sys.base_prefix).parent),
            ("windows-system32", Path(os.environ["WINDIR"]) / "System32"),
            ("windows-syswow64", Path(os.environ["WINDIR"]) / "SysWOW64"),
            ("windows-winsxs", Path(os.environ["WINDIR"]) / "WinSxS"),
            ("windows-kits-redist", Path(os.environ.get("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Windows Kits" / "10" / "Redist"),
            ("windows-kits-bin", Path(os.environ.get("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Windows Kits" / "10" / "bin"),
        ]
        vswhere = Path(os.environ.get("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Microsoft Visual Studio" / "Installer" / "vswhere.exe"
        vs_installations = []
        if vswhere.is_file():
            try:
                paths = subprocess.check_output([str(vswhere), "-all", "-products", "*", "-property", "installationPath"], text=True).splitlines()
                vs_installations = sorted({p.strip() for p in paths if p.strip()})
                for index, installation in enumerate(vs_installations):
                    vsroot = Path(installation)
                    roots.append((f"visual-studio-{index}-vc-redist", vsroot / "VC" / "Redist" / "MSVC"))
                    roots.append((f"visual-studio-{index}-vc-tools", vsroot / "VC" / "Tools" / "MSVC"))
            except (OSError, subprocess.CalledProcessError):
                pass
        binding_dir = out / "binding-site"
        binding_dir.mkdir(parents=True, exist_ok=True)
        with source_review.artifact("bindings") as binding_artifact:
            archives = [n for n in binding_artifact.namelist() if n.endswith("qt-pyside-windows-x64-site-packages.7z")]
            if len(archives) != 1:
                raise ValueError("Missing exact source-built PySide binding artifact")
            binding_archive = out / "qt-pyside-windows-x64-site-packages.7z"
            binding_archive.write_bytes(binding_artifact.read(archives[0]))
        seven = Path(os.environ["ProgramFiles"]) / "7-Zip" / "7z.exe"
        if not seven.is_file():
            raise ValueError("7-Zip is required to inspect the exact PySide binding artifact")
        subprocess.run([str(seven), "x", "-y", f"-o{binding_dir}", str(binding_archive)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
        roots.append(("qt-pyside-source-built-bindings", binding_dir))
        wanted = {PurePosixPath(member).name.casefold() for member in other}
        indexes = [(label, index_root(root, wanted)) for label, root in roots]
        for member in other:
            name = PurePosixPath(member).name
            blob = portable.read(member)
            expected = digest(blob)
            matches = []
            named_candidates = []
            for label, index in indexes:
                for candidate in index.get(name.casefold(), []):
                    actual = file_digest(candidate)
                    named_candidates.append({"origin": label, "path": str(candidate), "sha256": actual, "exact": actual == expected})
                    if actual == expected:
                        matches.append({"origin": label, "path": str(candidate), "sha256": actual})
            category = classify(name, [(Path(m["path"]), m["origin"]) for m in matches])
            record = {"payload_path": member, "sha256": expected, "category": category, "exact_matches": matches, "same_name_candidates": named_candidates}
            if not matches:
                extracted = out / "unmatched" / f"{len(unknown):03d}-{name}"
                extracted.parent.mkdir(parents=True, exist_ok=True)
                extracted.write_bytes(blob)
                record["extracted_path"] = extracted.as_posix()
                unknown.append(record)
            elif category.startswith("Microsoft Visual C++ runtime"):
                extracted = out / "vc-runtime" / f"{len([x for x in report if x['category'].startswith('Microsoft Visual C++ runtime')]):03d}-{name}"
                extracted.parent.mkdir(parents=True, exist_ok=True)
                extracted.write_bytes(blob)
                record["extracted_path"] = extracted.as_posix()
            if name.lower().startswith("api-ms-win-"):
                api_set.append(record)
            report.append(record)
        python_license = next((p for p in members if p.endswith("/Python-LICENSE.txt")), None)
        if python_license is None:
            raise ValueError("Python license is not present in the exact Portable payload")
        python_license_hash = digest(portable.read(python_license))
        expected_python_license = audit["python_license"]["sha256"]
        if python_license_hash != expected_python_license:
            raise ValueError("CPython license hash mismatch")
    signatures = {}
    signature_targets = [item for item in report if item.get("extracted_path")]
    if signature_targets:
        inputs = [{"payload_path": item["payload_path"], "path": item["extracted_path"]} for item in signature_targets]
        input_path = out / "signature-input.json"
        input_path.write_text(json.dumps(inputs, indent=2), encoding="utf-8")
        ps_path = out / "inspect-signatures.ps1"
        ps_path.write_text(r"""
param([string]$ManifestPath)
$items = Get-Content -Raw -LiteralPath $ManifestPath | ConvertFrom-Json
$results = foreach ($item in $items) {
    $signature = Get-AuthenticodeSignature -LiteralPath $item.path
    $version = (Get-Item -LiteralPath $item.path).VersionInfo
    [pscustomobject]@{
        payload_path = $item.payload_path
        status = $signature.Status.ToString()
        signer = if ($signature.SignerCertificate) { $signature.SignerCertificate.Subject } else { $null }
        issuer = if ($signature.SignerCertificate) { $signature.SignerCertificate.Issuer } else { $null }
        thumbprint = if ($signature.SignerCertificate) { $signature.SignerCertificate.Thumbprint } else { $null }
        company_name = $version.CompanyName
        product_name = $version.ProductName
        file_description = $version.FileDescription
        file_version = $version.FileVersion
        original_filename = $version.OriginalFilename
    }
}
ConvertTo-Json -InputObject @($results) -Depth 5 -Compress
""", encoding="utf-8")
        raw = subprocess.check_output(["pwsh", "-NoProfile", "-File", str(ps_path), "-ManifestPath", str(input_path)], text=True)
        parsed = json.loads(raw)
        signatures = {item["payload_path"]: item for item in parsed}
        for item in signature_targets:
            item["authenticode"] = signatures.get(item["payload_path"])
    microsoft_vc_runtime = [item for item in report
                             if item["category"].startswith("Microsoft Visual C++ runtime")]
    result = {
        "kind": "non-Qt native binary provenance",
        "source_sha": stable.SOURCE,
        "portable_sha256": digest(portable_data),
        "python_version": audit["python_version"],
        "python_license": {"path": python_license, "sha256": python_license_hash, "verified": True},
        "native_file_count": len(report),
        "api_set_contract_count": len(api_set),
        "api_set_contracts": api_set,
        "classifications": report,
        "unmatched_native_files": unknown,
        "microsoft_vc_runtime_review_required": microsoft_vc_runtime,
        "visual_studio_installations": vs_installations,
        "binding_artifact": {"run_id": source_review.ARTIFACTS["bindings"][0], "artifact_id": source_review.ARTIFACTS["bindings"][1]},
        "authenticode_review_count": len(signatures),
        "all_native_files_have_exact_hash_match": not unknown,
        "source_license_review": "Microsoft VC runtime is not bundled; Qt/PySide corresponding-source, notice and relinking review remains pending",
        "redistribution_approved": False,
        "public_release_approved": False,
    }
    (out / "native-provenance.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print("Native files:", len(report), "API-set contracts:", len(api_set), "unmatched:", len(unknown))
    for item in report:
        print(item["category"], item["payload_path"], "=>", [m["origin"] for m in item["exact_matches"]])
    if unknown:
        raise ValueError("Unmatched non-Qt native files remain")


if __name__ == "__main__":
    main()
