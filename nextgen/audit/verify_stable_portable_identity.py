"""Read-only Stable Portable version check. It never signs, installs or publishes."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import tomllib

APP = "mano-studio-gen2"
IDENTIFIER = "io.manostudio.gen2"
KEY = "VS_VERSION_INFO\0".encode("utf-16le")


def unpack(fmt: str, data: bytes, offset: int) -> tuple:
    if offset < 0 or offset + struct.calcsize(fmt) > len(data):
        raise ValueError("Truncated executable or resource")
    return struct.unpack_from(fmt, data, offset)


def fixed_versions(resource: bytes) -> tuple[tuple[int, ...], tuple[int, ...]]:
    length, value_length, value_type = unpack("<HHH", resource, 0)
    value_at = (6 + len(KEY) + 3) & ~3
    if not value_at + 52 <= length <= len(resource) or value_length != 52 or value_type != 0:
        raise ValueError("Invalid VS_VERSION_INFO header")
    if resource[6:6 + len(KEY)] != KEY:
        raise ValueError("Missing VS_VERSION_INFO key")
    signature, structure, file_hi, file_lo, product_hi, product_lo = unpack("<6I", resource, value_at)
    if signature != 0xFEEF04BD or structure != 0x00010000:
        raise ValueError("Invalid VS_FIXEDFILEINFO")
    return ((file_hi >> 16, file_hi & 65535, file_lo >> 16, file_lo & 65535),
            (product_hi >> 16, product_hi & 65535, product_lo >> 16, product_lo & 65535))


def executable_versions(data: bytes) -> list[tuple[tuple[int, ...], tuple[int, ...]]]:
    if not data.startswith(b"MZ"):
        raise ValueError("Expected a Windows executable")
    pe, = unpack("<I", data, 60)
    if data[pe:pe + 4] != b"PE\0\0":
        raise ValueError("Missing PE signature")
    machine, count = unpack("<HH", data, pe + 4)
    optional_size, = unpack("<H", data, pe + 20)
    optional = pe + 24
    magic, = unpack("<H", data, optional)
    if machine != 0x8664 or magic != 0x20B or not 1 <= count <= 96 or optional_size < 136:
        raise ValueError("Expected an AMD64 PE32+ image with a resource table")
    # In PE32+ the third data directory describes the resource table.
    directories, = unpack("<I", data, optional + 108)
    resource_rva, resource_size = unpack("<II", data, optional + 128)
    if directories < 3 or not resource_rva or not 16 <= resource_size <= 8 * 1024 * 1024:
        raise ValueError("Missing or oversized resource directory")

    headers = optional + optional_size
    sections = [unpack("<4I", data, headers + i * 40 + 8) for i in range(count)]

    def file_offset(rva: int, size: int) -> int:
        offsets = [
            raw + rva - start for _, start, raw_size, raw in sections
            if 0 <= rva - start and rva - start + size <= raw_size
        ]
        if len(offsets) != 1 or offsets[0] + size > len(data):
            raise ValueError("Resource points outside a unique mapped file range")
        return offsets[0]

    base = file_offset(resource_rva, resource_size)
    table = data[base:base + resource_size]

    def entries(at: int) -> list[tuple[int, int]]:
        named, numeric = unpack("<HH", table, at + 12)
        if named + numeric > 256:
            raise ValueError("Resource directory has too many entries")
        return [unpack("<II", table, at + 16 + i * 8) for i in range(named + numeric)]

    def subdir(pointer: int) -> list[tuple[int, int]]:
        if not pointer & 0x80000000:
            raise ValueError("Expected a version resource directory")
        return entries(pointer & 0x7FFFFFFF)

    # RT_VERSION (16) uses type → name → language → data entries.
    version_roots = [ptr for name, ptr in entries(0) if name == 16]
    if len(version_roots) != 1:
        raise ValueError("Expected one RT_VERSION directory")
    versions = []
    for _, name_directory in subdir(version_roots[0]):
        for _, leaf in subdir(name_directory):
            if leaf & 0x80000000:
                raise ValueError("Expected a version resource data entry")
            rva, size, _, _ = unpack("<4I", table, leaf)
            if not resource_rva <= rva or rva + size > resource_rva + resource_size or not 52 <= size <= 65535:
                raise ValueError("Version resource is outside its table")
            start = file_offset(rva, size)
            versions.append(fixed_versions(data[start:start + size]))
            if len(versions) > 16:
                raise ValueError("Too many executable version resources")
    if not versions:
        raise ValueError("No version resource entries")
    return versions


def verify_identity(source: Path, portable: Path, version: str) -> dict:
    if not re.fullmatch(r"(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}", version):
        raise ValueError("Expected a canonical stable major.minor.patch version")
    parts = tuple(map(int, version.split("."))) + (0,)
    if max(parts) > 65535:
        raise ValueError("Version part exceeds the Windows resource limit")
    desktop = source / "nextgen/desktop/src-tauri"
    package = tomllib.loads((desktop / "Cargo.toml").read_text(encoding="utf-8"))["package"]
    lock = tomllib.loads((desktop / "Cargo.lock").read_text(encoding="utf-8"))
    locked = [p.get("version") for p in lock["package"] if p.get("name") == APP]
    config = json.loads((desktop / "tauri.conf.json").read_text(encoding="utf-8"))
    if package.get("name") != APP or package.get("version") != version or locked != [version]:
        raise ValueError("Cargo package and lock must declare the reviewed version")
    windows = [w for w in config["app"]["windows"] if w.get("label") == "main"]
    if (config.get("identifier") != IDENTIFIER or config.get("version") != version or
            len(windows) != 1 or windows[0].get("title") != f"Mano Studio — {version}"):
        raise ValueError("Tauri identifier, version or main window title does not match")

    manifest = json.loads((portable / "release-manifest.json").read_text(encoding="utf-8"))
    if type(manifest.get("schema")) is not int or (
            manifest["schema"], manifest.get("channel"), manifest.get("platform"), manifest.get("version")) != (
            1, "stable", "windows-x64", version):
        raise ValueError("Portable manifest does not declare the reviewed Stable version")
    filename = APP + ".exe"
    path = portable / filename
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 64 * 1024 * 1024:
        raise ValueError("Expected a regular bounded Portable executable")
    data = path.read_bytes()
    actual_hash = hashlib.sha256(data).hexdigest()
    rows = [r for r in manifest["files"] if r.get("path") == filename]
    if len(rows) != 1 or rows[0].get("bytes") != len(data) or rows[0].get("sha256") != actual_hash:
        raise ValueError("Portable executable does not match its manifest size and digest")
    resources = executable_versions(data)
    if any(file != parts or product != parts for file, product in resources):
        raise ValueError("Executable FileVersion or ProductVersion does not match the reviewed version")
    return {"version": version, "identifier": IDENTIFIER, "executable_sha256": actual_hash,
            "version_resources_checked": len(resources)}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Reviewed Stable source checkout")
    parser.add_argument("--portable", type=Path, required=True, help="Extracted Portable directory")
    parser.add_argument("--version", required=True, help="Reviewed Stable semantic version without the v prefix")
    args = parser.parse_args()
    try:
        result = verify_identity(args.source, args.portable, args.version)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        parser.exit(1, f"Stable identity check failed: {error}\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
