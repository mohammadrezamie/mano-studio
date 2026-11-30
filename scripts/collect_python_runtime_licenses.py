"""Attach exact upstream CPython/libffi source licenses and retain toolcache license separately."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.request import Request, urlopen

SOURCES = {
    "CPython-3.14.10": {
        "url": "https://raw.githubusercontent.com/python/cpython/b703b2c5e704341d61e367b9b940b77ed11dded0/LICENSE",
        "repository": "python/cpython",
        "commit": "b703b2c5e704341d61e367b9b940b77ed11dded0",
        "path": "LICENSE",
        "destination": "source-runtime/third-party/cpython-3.14.10/LICENSE",
    },
    "libffi-3.4.4": {
        "url": "https://raw.githubusercontent.com/python/cpython-source-deps/73b247f34ef3ae1859b8c2c34d321d34ebc5db15/LICENSE",
        "repository": "python/cpython-source-deps",
        "commit": "73b247f34ef3ae1859b8c2c34d321d34ebc5db15",
        "path": "LICENSE",
        "destination": "source-runtime/third-party/libffi-3.4.4/LICENSE",
    },
}


def fetch(url):
    request = Request(url, headers={"User-Agent": "ManoStudio-license-evidence/1.0"})
    with urlopen(request, timeout=30) as response:
        if response.status != 200:
            raise ValueError("Upstream license download failed")
        data = response.read(1_000_001)
        if not data or len(data) > 1_000_000:
            raise ValueError("Unexpected license size")
        return data


def main(target):
    root = Path(target).resolve()
    if not root.is_dir():
        raise ValueError("Notice directory does not exist")
    records = []
    for name, source in SOURCES.items():
        data = fetch(source["url"])
        digest = hashlib.sha256(data).hexdigest()
        destination = root.joinpath(*Path(source["destination"]).parts)
        destination.parent.mkdir(parents=True, exist_ok=True)
        if destination.exists() and destination.read_bytes() != data:
            raise ValueError("Conflicting supplemental license file")
        destination.write_bytes(data)
        records.append({"component": name, "repository": source["repository"],
                        "commit": source["commit"], "source_path": source["path"],
                        "upstream_url": source["url"],
                        "bundled_path": destination.relative_to(root).as_posix(),
                        "sha256": digest, "bytes": len(data)})
    distribution_license = root / "Python-LICENSE.txt"
    if not distribution_license.is_file():
        raise ValueError("Python distribution license is missing")
    distribution_bytes = distribution_license.read_bytes()
    records.append({
        "component": "CPython-3.14.10-toolcache-distribution",
        "repository": "actions/setup-python hosted toolcache",
        "commit": None,
        "source_path": "Python distribution LICENSE.txt",
        "upstream_url": None,
        "bundled_path": "Python-LICENSE.txt",
        "sha256": hashlib.sha256(distribution_bytes).hexdigest(),
        "bytes": len(distribution_bytes),
    })
    manifest = {"kind": "pinned-runtime-license-supplement", "review_complete": False,
                "redistribution_approved": False, "files": records}
    (root / "supplemental-runtime-licenses.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print("Verified pinned runtime license files:", ", ".join(x["component"] for x in records))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: collect_python_runtime_licenses.py NOTICE_DIRECTORY")
    main(sys.argv[1])
