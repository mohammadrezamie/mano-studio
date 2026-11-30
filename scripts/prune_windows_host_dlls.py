"""Remove Windows-hosted API-set contracts and UCRT from a Windows 10+ app-local payload."""
import hashlib
import json
from pathlib import Path
import sys


def main(root_arg, report_arg):
    root = Path(root_arg).resolve(strict=True)
    report = Path(report_arg).resolve()
    if not root.is_dir():
        raise ValueError("Frozen application root is not a directory")
    removed = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        name = path.name.casefold()
        if not (name.startswith("api-ms-win-") and name.endswith(".dll")) and name != "ucrtbase.dll":
            continue
        resolved = path.resolve(strict=True)
        if not resolved.is_relative_to(root):
            raise ValueError("Refusing to remove a file outside the application root")
        data_hash = hashlib.sha256(resolved.read_bytes()).hexdigest()
        size = resolved.stat().st_size
        relative = resolved.relative_to(root).as_posix()
        resolved.unlink()
        removed.append({"path": relative, "sha256": data_hash, "bytes": size,
                        "classification": "Windows 10+ host-provided API-set/UCRT component"})
    remaining = [p.relative_to(root).as_posix() for p in root.rglob("*")
                 if p.is_file() and ((p.name.casefold().startswith("api-ms-win-") and p.name.casefold().endswith(".dll"))
                                     or p.name.casefold() == "ucrtbase.dll")]
    if remaining:
        raise ValueError("Windows host-provided DLLs remain: " + ", ".join(remaining))
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(json.dumps({
        "schema": 1,
        "target": "Windows 10/11 x64",
        "removed": removed,
        "removed_count": len(removed),
        "remaining": remaining,
        "public_release_approved": False,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"Removed {len(removed)} Windows-host-provided API-set/UCRT files")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: prune_windows_host_dlls.py FROZEN_APP_DIR REPORT_JSON")
    main(sys.argv[1], sys.argv[2])
