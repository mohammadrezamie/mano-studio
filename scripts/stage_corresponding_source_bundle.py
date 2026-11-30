"""Stage the verified corresponding-source bundle on both private release drafts."""
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import urlencode
from zipfile import ZipFile

REPO = "mohammadrezamie/mano-studio"
SOURCE_RUN = 46261562205
SOURCE_ARTIFACT = (15310306430, "4063ca7e97e897b166730744b12d4add2a78d3ab41a5c70aeacfd8d2ae50e1bc")
DRAFTS = (460598745, 460607136)
SOURCE_NAME = "Qt-6.12.1-PySide-6.12.0-source-with-CPython-libffi-licenses-build46260948717-REVIEW-ONLY.zip"
EXPECTED_SOURCES = {
    "qtbase-everywhere-src-6.12.1.tar.xz": "cd837bb9fd631e20439a04eaa0c2f252f19ad92fdf5adf10229d0fbc2fab2d53",
    "qtsvg-everywhere-src-6.12.1.tar.xz": "6a7157a9a0556a129ae6582c7fbe57a0d6c0b83083cfcbd38d5d4a93b30c46e1",
    "qtimageformats-everywhere-src-6.12.1.tar.xz": "20a40732228cf0734c5b2335d4a816c1cab97dcdcc6d13073c0b1065e1c6c608",
    "qttranslations-everywhere-src-6.12.1.tar.xz": "5d537a0b849df9a0586fb20435ce232bc3e21e95025134f6ea8f5cc19622158a",
    "pyside-setup-everywhere-src-6.12.0.tar.xz": "099c1a597cf33c1b000e11cf68a0b82d216fb802bf81726efc720394f10c7751",
}
EXPECTED_LICENSES = {
    "CPython-3.14.10": ("python/cpython", "b703b2c5e704341d61e367b9b940b77ed11dded0"),
    "libffi-3.4.4": ("python/cpython-source-deps", "73b247f34ef3ae1859b8c2c34d321d34ebc5db15"),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def api(path):
    return subprocess.check_output(["gh", "api", f"repos/{REPO}/{path}"])


def artifact():
    aid, expected = SOURCE_ARTIFACT
    info = json.loads(api(f"actions/artifacts/{aid}"))
    require(info["workflow_run"]["id"] == SOURCE_RUN and not info["expired"]
            and info["digest"] == "sha256:" + expected, "Source artifact identity mismatch")
    raw = api(f"actions/artifacts/{aid}/zip")
    require(sha(raw) == expected, "Source artifact archive digest mismatch")
    return ZipFile(io.BytesIO(raw))


def upload(release_id, name, data):
    record = json.loads(api(f"releases/{release_id}"))
    require(record["draft"] is True, "Refusing to upload to a public release")
    existing = {x["name"]: x for x in record["assets"]}
    expected = "sha256:" + sha(data)
    if name in existing:
        require(existing[name]["digest"] == expected, "Existing staged source asset differs")
        return existing[name]["id"]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / name
        path.write_bytes(data)
        target = f"https://uploads.github.com/repos/{REPO}/releases/{release_id}/assets?" + urlencode({"name": name})
        result = json.loads(subprocess.check_output([
            "gh", "api", "--method", "POST", target,
            "--input", str(path), "--header", "Content-Type: application/octet-stream",
        ]))
    require(result["name"] == name and result["digest"] == expected, "Uploaded source asset digest mismatch")
    return result["id"]


def main():
    with artifact() as outer:
        candidates = [n for n in outer.namelist() if n.endswith(".zip") and n.endswith("Qt-6.12.1-PySide-6.12.0-source-REVIEW-ONLY.zip")]
        require(len(candidates) == 1, "Expected one corresponding-source archive")
        nested = outer.read(candidates[0])
        checksum_name = candidates[0] + ".sha256"
        expected_nested = outer.read(checksum_name).decode("ascii").split()[0]
        require(sha(nested) == expected_nested, "Nested source bundle checksum mismatch")
    with ZipFile(io.BytesIO(nested)) as source:
        require(source.testzip() is None, "Source bundle ZIP failed integrity check")
        manifest = json.loads(source.read("MANIFEST.json"))
        require(manifest["redistribution_approved"] is False
                and manifest["durable_public_source_delivery_verified"] is False,
                "Source review must remain explicitly unapproved")
        require(manifest["sources"] == EXPECTED_SOURCES, "Qt/PySide source pins mismatch")
        require({k: (v["repository"], v["commit"]) for k, v in manifest["runtime_license_sources"].items()} == EXPECTED_LICENSES,
                "CPython/libffi license source pins mismatch")
        for name, expected in manifest["files"].items():
            require(sha(source.read(name)) == expected, "Source bundle file hash mismatch: " + name)
    checksum = (sha(nested) + "  " + SOURCE_NAME + "\n").encode("ascii")
    evidence = json.dumps({
        "source_run": SOURCE_RUN, "source_artifact": SOURCE_ARTIFACT,
        "source_bundle_sha256": sha(nested), "sources": EXPECTED_SOURCES,
        "runtime_license_sources": EXPECTED_LICENSES,
        "redistribution_approved": False, "public_release_approved": False,
    }, indent=2).encode("utf-8")
    staged = {}
    for release_id in DRAFTS:
        record = json.loads(api(f"releases/{release_id}"))
        require(record["draft"] is True, "Draft changed to public; refusing to stage")
        staged[str(release_id)] = {
            SOURCE_NAME: upload(release_id, SOURCE_NAME, nested),
            SOURCE_NAME + ".sha256": upload(release_id, SOURCE_NAME + ".sha256", checksum),
            "QT-SOURCE-REVIEW-ONLY-corresponding-source-manifest-build46260948717.json": upload(
                release_id, "QT-SOURCE-REVIEW-ONLY-corresponding-source-manifest-build46260948717.json", evidence),
        }
    Path("source-bundle-stage-evidence.json").write_text(json.dumps({
        "staged": staged, "source_bundle_sha256": sha(nested),
        "public_release_approved": False,
    }, indent=2), encoding="utf-8")
    print(json.dumps(staged, indent=2))


if __name__ == "__main__":
    main()
