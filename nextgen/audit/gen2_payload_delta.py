"""Explain a verified Setup/Portable PE byte mismatch, never approve a release."""

import argparse
import hashlib
import json
import re
import struct
from pathlib import Path

MAX_IMAGE_BYTES = 64 * 1024 * 1024
APP = "mano-studio-gen2.exe"
MARKER = b"TAURI_BUNDLE_TYPE_VAR_"
GUID_TAG = b"RSDS"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify_digest(data, evidence):
    require(evidence["name"] == APP and evidence["bytes"] == len(data)
            and hashlib.sha256(data).hexdigest() == evidence["sha256"],
            "Payload filename, size or digest does not match verified evidence")


def inspect(image):
    require(image.startswith(b"MZ") and 64 <= len(image) <= MAX_IMAGE_BYTES, "Invalid PE image size or magic")
    pe = struct.unpack_from("<I", image, 60)[0]
    require(pe >= 64 and image[pe:pe+4] == b"PE\0\0" and pe+24 <= len(image), "Invalid PE header")
    machine, count, _, _, _, opt_size, _ = struct.unpack_from("<HHIIIHH", image, pe+4)
    opt = pe+24
    table = opt+opt_size
    require(machine == 0x8664 and 0 < count <= 96 and opt_size >= 168
            and table+count*40 <= len(image) and struct.unpack_from("<H", image, opt)[0] == 0x20B,
            "Expected a bounded x64 PE32+ image")
    require(struct.unpack_from("<I", image, opt+108)[0] >= 7, "Missing PE data directory")
    require(struct.unpack_from("<II", image, opt+112+4*8) == (0, 0), "Expected unsigned engineering payload")
    sections = {}
    file_ranges = []
    for i in range(count):
        off = table+i*40
        name = image[off:off+8].rstrip(b"\0")
        virtual_size, virtual_address, size, ptr = struct.unpack_from("<IIII", image, off+8)
        require(name and name not in sections and ptr+size <= len(image)
                and (size == 0 or ptr >= table+count*40), "Malformed section table")
        sections[name] = (ptr, size, virtual_address, virtual_size)
        if size:
            file_ranges.append((ptr, ptr+size))
    file_ranges.sort()
    require(all(end <= start for (_, end), (start, _) in zip(file_ranges, file_ranges[1:])), "Overlapping PE sections")
    require(b".text" in sections and sections[b".text"][1] and b".rdata" in sections, "Missing code or read-only data")
    rdata, rsize, rva, _ = sections[b".rdata"]
    debug, nbytes = struct.unpack_from("<II", image, opt+112+6*8)
    require(nbytes % 28 == 0 and nbytes <= 64*28, "Invalid debug directory size")
    require((debug, nbytes) == (0, 0) or (nbytes and rva <= debug and debug+nbytes <= rva+rsize),
            "Invalid debug directory bounds")
    descriptors = []
    if nbytes:
        offset = rdata+debug-rva
        for row in range(offset, offset+nbytes, 28):
            info = struct.unpack_from("<IIHHIIII", image, row)
            _, _, _, _, kind, size, addr, ptr = info
            require(not size or (rdata <= ptr and ptr+size <= rdata+rsize and addr == rva+ptr-rdata),
                    "Invalid debug payload bounds")
            descriptors.append((row, info))
    return pe, sections, descriptors


def compare(setup, portable, evidence):
    require(evidence["schema"] == 1 and evidence["public_release_approved"] is False
            and evidence["source"]["local_git_binding_verified"] is True,
            "Provide the non-release candidate-pair report from exact local verification")
    for field in ("checkout", "tree"):
        require(re.fullmatch(r"[a-f0-9]{40}", evidence["source"][field]), "Invalid verified source identity")
    verify_digest(setup, evidence["setup"]["installed_app"])
    verify_digest(portable, evidence["portable"]["app"])
    a_pe, a_sec, a_debug = inspect(setup)
    b_pe, b_sec, b_debug = inspect(portable)
    require(len(setup) == len(portable) and a_pe == b_pe and a_sec == b_sec, "PE layout differs; no metadata classification")
    kinds = {"coff_timestamp": set(range(a_pe+8, a_pe+12)), "debug_timestamp": set(),
             "codeview_identifier": set(), "tauri_bundle_marker": set()}
    if len(a_debug) == len(b_debug):
        for (off, a), (other_off, b) in zip(a_debug, b_debug):
            if off != other_off or (a[0], a[2:]) != (b[0], b[2:]):
                continue
            kinds["debug_timestamp"].update(range(off+4, off+8))
            ptr = a[7]
            # CodeView carries a 16-byte PDB identity. Age and path are not ignored.
            if a[4] == 2 and a[5] >= 24 and setup[ptr:ptr+4] == portable[ptr:ptr+4] == GUID_TAG:
                kinds["codeview_identifier"].update(range(ptr+4, ptr+20))
    start, size, _, _ = a_sec[b".rdata"]
    lo, hi = start, start+size
    if setup.count(MARKER, lo, hi) == portable.count(MARKER, lo, hi) == 1:
        left, right = setup.find(MARKER, lo, hi), portable.find(MARKER, lo, hi)
        end = left+len(MARKER)
        if left == right and setup[end:end+3] == b"NSS" and portable[end:end+3] == b"UNK":
            kinds["tauri_bundle_marker"].update(range(end, end+3))
    classifications = {}
    categories = dict.fromkeys(kinds, 0)
    for key, offsets in kinds.items():
        for offset in offsets:
            require(offset not in classifications, "Overlapping PE metadata fields")
            classifications[offset] = key
    changed = unknown = 0
    for i, (a, b) in enumerate(zip(setup, portable)):
        if a == b:
            continue
        changed += 1
        key = classifications.get(i)
        if key is None:
            unknown += 1
        else:
            categories[key] += 1
    start, size, _, _ = a_sec[b".text"]
    return {
        "schema": 1, "source_checkout": evidence["source"]["checkout"], "source_tree": evidence["source"]["tree"],
        "changed_bytes": changed, "unclassified_bytes": unknown, "categories": categories,
        "code_section_byte_identical": setup[start:start+size] == portable[start:start+size],
        "payloads_byte_identical": not changed, "public_release_approved": False,
        "publisher_authenticity_verified": False, "native_acceptance_verified": False,
    }


def read_bounded(path, limit):
    with path.open("rb") as stream:
        data = stream.read(limit+1)
    require(len(data) <= limit, "Audit input exceeds size limit")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("setup-app", "portable-app", "verified-pair"):
        parser.add_argument("--"+name, type=Path, required=True)
    args = parser.parse_args()
    try:
        result = compare(read_bounded(args.setup_app, MAX_IMAGE_BYTES),
                         read_bounded(args.portable_app, MAX_IMAGE_BYTES),
                         json.loads(read_bounded(args.verified_pair, 1024*1024)))
    except (OSError, ValueError, TypeError, KeyError, struct.error) as error:
        parser.exit(1, f"Payload delta audit failed: {error}\n")
    print(json.dumps(result, indent=2))
    if result["unclassified_bytes"]:
        parser.exit(1, "Unclassified payload differences require review.\n")


if __name__ == "__main__":
    main()
