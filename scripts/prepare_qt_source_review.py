"""Assemble pinned source archives and actual build recipes for review, not approval."""
import base64
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED
from urllib.request import Request, urlopen

API = "repos/mohammadrezamie/mano-studio"
QT_RECIPE = "fdffbfa4d00a325eab332d450c42ac45d545a743"
BINDING_RECIPE = "c3d5934ee717889163598c5f3b9ab7ea290f6050"
FREEZE_RECIPE = "cc475a8aae469ba331596480dc81e1517f82308d"
ARTIFACTS = {
    "upstream": (46221633427, 15294356327, "9b631934dbc79f41a083ae74bbada81efa75d7f135e59ce4ec3c8f5dd397df99"),
    "qt-build": (46221633427, 15293959942, "df68987817ce407ba2c4de29651ac0b8b2bedaaa34c3484b01c74946d91cbba2"),
    "bindings": (46224568538, 15295546343, "8f6f43cbeeb8539e3f41ca983b4b18b52002743a573d10e9905c3df29a774a85"),
}
SOURCES = {
    "qtbase-everywhere-src-6.12.1.tar.xz": "cd837bb9fd631e20439a04eaa0c2f252f19ad92fdf5adf10229d0fbc2fab2d53",
    "qtsvg-everywhere-src-6.12.1.tar.xz": "6a7157a9a0556a129ae6582c7fbe57a0d6c0b83083cfcbd38d5d4a93b30c46e1",
    "qtimageformats-everywhere-src-6.12.1.tar.xz": "20a40732228cf0734c5b2335d4a816c1cab97dcdcc6d13073c0b1065e1c6c608",
    "qttranslations-everywhere-src-6.12.1.tar.xz": "5d537a0b849df9a0586fb20435ce232bc3e21e95025134f6ea8f5cc19622158a",
    "pyside-setup-everywhere-src-6.12.0.tar.xz": "099c1a597cf33c1b000e11cf68a0b82d216fb802bf81726efc720394f10c7751",
}
RECIPES = {
    "qt-build": (QT_RECIPE, [".github/workflows/qt-source-runtime-pilot.yml", "scripts/acquire_qt_runtime_sources.py"]),
    "bindings": (BINDING_RECIPE, [".github/workflows/qt-bindings-from-prefix.yml", "scripts/pyside6-optional-designer.patch", "scripts/qt-windows-prefix-input.json"]),
    "freeze": (FREEZE_RECIPE, [".github/workflows/qt-source-frozen-smoke.yml", "scripts/qt-pyside-windows-input.json", "scripts/qt-windows-prefix-input.json", "scripts/windows-candidate-constraints.txt", "scripts/prune_windows_host_dlls.py", "scripts/prepare_host_cleanup.py", "scripts/test_prepare_host_cleanup.py", "scripts/collect_python_runtime_licenses.py", "scripts/capture_stable_about.py"]),
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def need(ok, message):
    if not ok:
        raise ValueError(message)


def api(path):
    return subprocess.check_output(["gh", "api", f"{API}/{path}"])


def artifact(name):
    run, aid, digest = ARTIFACTS[name]
    record = json.loads(api(f"actions/artifacts/{aid}"))
    need(record["workflow_run"]["id"] == run and not record["expired"] and record["digest"] == "sha256:" + digest, "Artifact identity mismatch")
    raw = api(f"actions/artifacts/{aid}/zip")
    need(sha(raw) == digest, "Artifact digest mismatch")
    z = ZipFile(io.BytesIO(raw))
    need(z.testzip() is None and len(set(z.namelist())) == len(z.namelist()), "Invalid artifact")
    return z


def main():
    directory = Path("source-review")
    directory.mkdir(exist_ok=False)
    files = {}
    with artifact("upstream") as z:
        for name, expected in SOURCES.items():
            paths = [n for n in z.namelist() if PurePosixPath(n).name == name]
            need(len(paths) == 1, "Missing or duplicate upstream archive: " + name)
            data = z.read(paths[0])
            need(sha(data) == expected, "Source hash mismatch: " + name)
            files["upstream/" + name] = data
    for label, (ref, paths) in RECIPES.items():
        for path in paths:
            item = json.loads(api(f"contents/{path}?ref={ref}"))
            files[f"recipes/{label}/{path}"] = base64.b64decode(item["content"])
    runtime_sources = {
        "CPython-3.14.10": {
            "repository": "python/cpython",
            "commit": "b703b2c5e704341d61e367b9b940b77ed11dded0",
            "path": "LICENSE",
        },
        "libffi-3.4.4": {
            "repository": "python/cpython-source-deps",
            "commit": "73b247f34ef3ae1859b8c2c34d321d34ebc5db15",
            "path": "LICENSE",
        },
    }
    for component, source in runtime_sources.items():
        url = "https://raw.githubusercontent.com/" + source["repository"] + "/" + source["commit"] + "/" + source["path"]
        request = Request(url, headers={"User-Agent": "ManoStudio-source-review/1.0"})
        with urlopen(request, timeout=30) as response:
            if response.status != 200:
                raise ValueError("Runtime license source unavailable: " + component)
            data = response.read(1_000_001)
        if not data or len(data) > 1_000_000:
            raise ValueError("Unexpected runtime license size: " + component)
        files["third-party-licenses/" + component + "-LICENSE.txt"] = data
    # Include only actual non-binary build metadata; never republish compiled prefixes here.
    for label in ("qt-build", "bindings"):
        with artifact(label) as z:
            for name in z.namelist():
                leaf = PurePosixPath(name).name
                if leaf.endswith(("CMakeCache.txt", ".sha256")) or leaf in ("upstream-sources.json", "pyside6-optional-designer.patch"):
                    key = f"build-evidence/{label}/{leaf}"
                    need(key not in files, "Duplicate build evidence")
                    files[key] = z.read(name)
    need(any(n.endswith("qtbase-CMakeCache.txt") for n in files), "Missing actual Qt build configuration")
    files["documentation/RELINKING.md"] = Path("docs/RELINKING.md").read_bytes()
    manifest = {
        "kind": "corresponding-source review candidate",
        "redistribution_approved": False,
        "durable_public_source_delivery_verified": False,
        "sources": SOURCES,
        "artifacts": ARTIFACTS,
        "recipe_commits": {k: v[0] for k, v in RECIPES.items()},
        "application_sources": {"stable": "69d39a478513b69fe444276653876ba88619b14d", "beta": "f743afafe8a0281659ebdf8f783085a7c32f6b28"},
        "runtime_license_sources": runtime_sources,
        "files": {name: sha(data) for name, data in sorted(files.items())},
        "remaining": ["review completeness against exact retained binaries and notices", "verify compatible replacement/relink", "review license obligations and durable public source availability"],
    }
    files["MANIFEST.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    files["README.txt"] = b"REVIEW ONLY. Published upstream sources, the recorded packaging patch and exact build recipes. This archive is not a redistribution approval. See MANIFEST.json for remaining gates.\n"
    out = directory / "Qt-6.12.1-PySide-6.12.0-source-REVIEW-ONLY.zip"
    with ZipFile(out, "w", compression=ZIP_DEFLATED) as z:
        for name, data in sorted(files.items()):
            z.writestr(name, data)
    with out.open("rb") as stream:
        checksum = hashlib.file_digest(stream, "sha256").hexdigest()
    (directory / (out.name + ".sha256")).write_text(checksum + "  " + out.name + "\n", encoding="ascii")


if __name__ == "__main__":
    main()
