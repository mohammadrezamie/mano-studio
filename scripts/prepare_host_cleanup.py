"""Generate narrow app-private Inno Setup cleanup entries from the verified prune manifest."""
import hashlib
import json
from pathlib import Path
import re
import sys

TLS = (
    "_internal/libcrypto-3-x64.dll", "_internal/libcrypto-3.dll",
    "_internal/libssl-3-x64.dll", "_internal/libssl-3.dll",
    "_internal/_hashlib.pyd", "_internal/_ssl.pyd",
    "_internal/PySide6/plugins/tls/qopensslbackend.dll",
)
CRT = (
    "_internal/MSVCP140.dll", "_internal/MSVCP140_1.dll",
    "_internal/MSVCP140_2.dll", "_internal/VCRUNTIME140.dll",
    "_internal/VCRUNTIME140_1.dll",
    "_internal/PySide6/MSVCP140.dll", "_internal/PySide6/MSVCP140_1.dll",
    "_internal/PySide6/MSVCP140_2.dll", "_internal/PySide6/VCRUNTIME140.dll",
    "_internal/PySide6/VCRUNTIME140_1.dll",
    "_internal/shiboken6/MSVCP140.dll", "_internal/shiboken6/VCRUNTIME140.dll",
    "_internal/shiboken6/VCRUNTIME140_1.dll",
)


def cleanup_paths(report):
    if report["target"] != "Windows 10/11 x64" or report["remaining"]:
        raise ValueError("Invalid host pruning evidence")
    paths = [record["path"] for record in report["removed"]]
    if len(paths) != report["removed_count"] or len(paths) != 43 or len(set(paths)) != 43:
        raise ValueError("Unexpected or duplicate host DLL inventory")
    for path in paths:
        if not re.fullmatch(r"_internal/(?:api-ms-win-(?:core|crt)-[a-z0-9-]+\.dll|ucrtbase\.dll)", path):
            raise ValueError("Unexpected app-private cleanup path: " + path)
    if "_internal/ucrtbase.dll" not in paths:
        raise ValueError("UCRT cleanup evidence missing")
    return sorted(set(paths) | set(TLS) | set(CRT))


def patch(text, paths):
    if text.count("[Files]") != 1 or text.count("[Setup]") != 1:
        raise ValueError("Unexpected Inno Setup layout")
    # The previously checked-in Stable TLS cleanup is conditional. Replace that
    # specific, known block with an unconditional exact cleanup in this build.
    old = re.search(r"(?m)^#ifdef NativeWindowsTls\n\[InstallDelete\]\n(.*?)^#endif\n", text, re.S)
    if old:
        expected = {f'Type: files; Name: "{{app}}\\{p.replace("/", chr(92))}"' for p in TLS}
        if set(old.group(1).strip().splitlines()) != expected:
            raise ValueError("Existing TLS cleanup differs from reviewed paths")
        text = text[:old.start()] + text[old.end():]
    if "[InstallDelete]" in text:
        raise ValueError("Unreviewed existing InstallDelete section")
    entries = [f'Type: files; Name: "{{app}}\\{p.replace("/", chr(92))}"' for p in paths]
    text = text.replace("[Files]", "[InstallDelete]\n" + "\n".join(entries) + "\n[Files]", 1)
    if not re.search(r"(?m)^MinVersion=", text):
        text = text.replace("[Setup]\n", "[Setup]\nMinVersion=10.0\n", 1)
    return text


def main():
    iss, manifest, frozen, output = map(Path, sys.argv[1:])
    report = json.loads(manifest.read_text(encoding="utf-8-sig"))
    paths = cleanup_paths(report)
    for path in paths:
        if frozen.joinpath(*path.split("/")).exists():
            raise ValueError("Cleanup would delete a retained payload file: " + path)
    before = iss.read_text(encoding="utf-8-sig")
    after = patch(before, paths)
    iss.write_text(after, encoding="utf-8", newline="\n")
    output.write_text(json.dumps({
        "kind": "exact-app-private-installer-cleanup",
        "paths": paths,
        "host_count": len(report["removed"]),
        "tls_count": len(TLS),
        "crt_count": len(CRT),
        "original_iss_sha256": hashlib.sha256(before.encode()).hexdigest(),
        "generated_iss_sha256": hashlib.sha256(iss.read_bytes()).hexdigest(),
        "public_release_approved": False,
    }, indent=2) + "\n", encoding="utf-8")
    print("Installer cleanup entries:", len(paths))


if __name__ == "__main__":
    main()
