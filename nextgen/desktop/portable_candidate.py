"""Build the Gen 2 Windows x64 no-install preview from a staged application."""

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import struct
import zipfile


EXE = "mano-studio-gen2.exe"
INFO = """Mano Studio Gen 2 Windows x64 no-install preview

Extract the entire ZIP into a writable folder and run mano-studio-gen2.exe.
The Microsoft Edge WebView2 Evergreen Runtime must already be installed.
No WebView2 redistributable or installer is included or started by this ZIP.
It does not promise removable-drive-only settings: WebView2 and the app can
use the normal user profile. This is a preview, not a Stable release.
"""


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_amd64_exe(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a regular application executable")
    data = path.read_bytes()
    if data[:2] != b"MZ" or len(data) < 64:
        raise ValueError("Invalid PE image")
    offset = struct.unpack_from("<I", data, 60)[0]
    if offset + 26 > len(data) or data[offset:offset+6] != b"PE\0\0\x64\x86" or data[offset+24:offset+26] != b"\x0b\x02":
        raise ValueError("Expected Windows x64 (AMD64 PE32+)")
    return data


STABLE_INFO = """Mano Studio {version} - Windows x64 no-install edition

Extract the entire ZIP into a writable folder and run mano-studio-gen2.exe.
The Microsoft Edge WebView2 Evergreen Runtime must already be installed.
If absent, obtain it directly from Microsoft:
https://developer.microsoft.com/microsoft-edge/webview2/#download-section
Core workspaces operate locally. The app is unsigned; verify the official
GitHub release and published SHA-256. Do not disable Windows protections.
Keep existing Gen 1 installations and original documents. This is not a
verified automatic migration. See notices/ for license and source details.
"""


def package(exe, notices, commit, tree, output, *, channel="preview", version=None):
    if channel not in {"preview", "stable"}:
        raise ValueError("Unsupported channel")
    if channel == "stable":
        # Preserve the frozen initial release invocation; subsequent candidates
        # must pass their independently verified application version explicitly.
        version = "1.0.0" if version is None else version
        if not isinstance(version, str) or not re.fullmatch(r"(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}", version) or any(
            int(part) > 65535 for part in version.split(".")
        ):
            raise ValueError("Expected a canonical stable major.minor.patch version")
    elif version is not None:
        raise ValueError("Preview archives cannot declare a stable version")
    if exe.name != EXE or not all(re.fullmatch(r"[a-f0-9]{40}", x) for x in (commit, tree)):
        raise ValueError("Expected application filename, commit and tree")
    if notices.is_symlink() or not notices.is_dir():
        raise ValueError("Expected a staged notice directory")
    payload = {EXE: read_amd64_exe(exe), "OPEN-FIRST.txt": (STABLE_INFO.format(version=version) if channel == "stable" else INFO).encode()}
    seen = set()
    for p in sorted(notices.rglob("*")):
        if p.is_symlink():
            raise ValueError(f"Unexpected symlink: {p.name}")
        if p.is_dir():
            continue
        rel = p.relative_to(notices).as_posix()
        if not p.is_file() or not re.fullmatch(r"[A-Za-z0-9@_. /+-]+", rel) or any(
            x.endswith((".", " ")) or x.casefold().split(".")[0] in {
                "con", "prn", "aux", "nul", *(f"com{i}" for i in range(10)), *(f"lpt{i}" for i in range(10))
            } for x in PurePosixPath(rel).parts
        ) or rel.casefold() in seen:
            raise ValueError(f"Unexpected or ambiguous notice path: {rel}")
        seen.add(rel.casefold())
        payload["notices/" + rel] = p.read_bytes()
    for rel in ("Mano-Studio-LICENSE.txt", "npm-production-inventory.json", "rust/SOURCES.md", "rust/THIRD_PARTY_RUST_NOTICES.txt"):
        if not payload.get("notices/" + rel):
            raise ValueError(f"Missing notice evidence: {rel}")
    if channel == "stable":
        source = payload.get("notices/mpl-source/option-ext-0.2.0.crate", b"")
        if sha(source) != "04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d":
            raise ValueError("Missing or incorrect MPL corresponding source")
        if not payload.get("notices/mpl-source/SOURCES.txt"):
            raise ValueError("Missing MPL source availability notice")
    counts = {}
    for kind, path in (("rust", "rust/index.json"), ("npm", "npm-production-inventory.json")):
        index = json.loads(payload["notices/" + path])
        expected = {}
        if kind == "rust":
            if index["target"] != "x86_64-pc-windows-msvc" or index["package_count"] != len(index["packages"]):
                raise ValueError("Unexpected Rust inventory target or count")
            for package in index["packages"]:
                if not package["files"]:
                    raise ValueError("Rust package has no license text")
                for f in package["files"]:
                    file = "notices/rust/" + f["path"]
                    if file in expected:
                        raise ValueError("Duplicate Rust entry")
                    expected[file] = (f["size_bytes"], f["sha256"])
            if len(expected) != index["license_file_count"]:
                raise ValueError("Rust inventory file count mismatch")
        else:
            for package in index:
                if not package["files"]:
                    raise ValueError("npm package has no license text")
                for file in package["files"]:
                    key = "notices/npm/" + package["path"] + "/" + file
                    if key in expected:
                        raise ValueError("Duplicate npm entry")
                    expected[key] = None
        prefix = "notices/rust/packages/" if kind == "rust" else "notices/npm/"
        if not expected or expected.keys() != {name for name in payload if name.startswith(prefix)}:
            raise ValueError(f"{kind} notice paths differ from the staged inventory")
        for path, digest in expected.items():
            data = payload[path]
            if not data or digest is not None and (len(data), sha(data)) != digest:
                raise ValueError(f"Invalid notice: {path}")
        counts[kind] = len(expected)
    manifest = {
        "schema": 1,
        "channel": channel,
        "platform": "windows-x64",
        "source_commit": commit,
        "source_tree": tree,
        "requires_system_webview2": True,
        "public_release_approved": False,
        "notice_files": counts,
        "files": [{"path": name, "bytes": len(data), "sha256": sha(data)} for name, data in sorted(payload.items())],
    }
    manifest_name = "preview-manifest.json"
    if channel == "stable":
        manifest.pop("public_release_approved")
        manifest["version"] = version
        manifest["publication_authority"] = "Official GitHub release metadata and separate verified release evidence"
        manifest_name = "release-manifest.json"
    payload[manifest_name] = (json.dumps(manifest, indent=2) + "\n").encode()
    created = False
    try:
        with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_DEFLATED) as z:
            created = True
            for name, data in sorted(payload.items()):
                z.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(output) as z:
            if z.namelist() != sorted(payload) or any(sha(z.read(name)) != sha(data) for name, data in payload.items()):
                raise ValueError("Portable archive failed exact-byte readback")
    except Exception:
        if created:
            output.unlink()
        raise
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exe", type=Path, required=True)
    parser.add_argument("--notices", type=Path, required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--tree", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--channel", choices=("preview", "stable"), default="preview")
    parser.add_argument("--version", help="Canonical Stable application version; initial v1.0.0 workflow remains compatible")
    a = parser.parse_args()
    package(a.exe, a.notices, a.commit, a.tree, a.output, channel=a.channel, version=a.version)


if __name__ == "__main__":
    main()
