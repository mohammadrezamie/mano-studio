from pathlib import Path
from importlib.metadata import Distribution as InstalledDistribution
import json
import pytest
from installer.collect_notices import collect, notice_path, sha256


class Distribution:
    def __init__(self, name, root, files):
        self.metadata = {"Name": name}
        self.version = "1.2.3"
        self.root = root
        self.files = files

    def locate_file(self, file):
        return self.root / file

    def read_text(self, filename):
        if filename == "METADATA":
            return f"Name: {self.metadata['Name']}\nVersion: {self.version}\n"


def test_preserves_unusual_vendor_metadata_verbatim(tmp_path):
    metadata = "Name: PyInstaller\nVersion: 6.0\n\nFirst line.\n:Documentation: https://pyinstaller.org/\n"

    class Wheel(InstalledDistribution):
        def read_text(self, filename):
            return metadata if filename == "METADATA" else None

        def locate_file(self, filename):
            return tmp_path / filename

    target = tmp_path / "notices"
    collect(target, [Wheel()], tmp_path, tmp_path)
    assert (target / "PyInstaller" / "METADATA.txt").read_bytes() == metadata.encode()


def test_inventory_preserves_relative_notices_and_hashes(tmp_path):
    site = tmp_path / "site"
    paths = ["PySide6-1.dist-info/licenses/a/LICENSE", "PySide6-1.dist-info/licenses/b/LICENSE"]
    for i, rel in enumerate(paths):
        p = site / rel
        p.parent.mkdir(parents=True)
        p.write_text(str(i))
    runtime = tmp_path / "python"
    runtime.mkdir()
    (runtime / "LICENSE.txt").write_text("python license fixture")
    root = tmp_path / "dist"
    root.mkdir()
    (root / "Qt6Core.dll").write_bytes(b"fixture")
    target = root / "third-party-notices"
    r = collect(target, [Distribution("PySide6", site, paths)], runtime, root)
    assert not r["review_complete"]
    assert len(r["packages"][0]["notices"]) == 2
    assert len({n["sha256"] for n in r["packages"][0]["notices"]}) == 2
    assert r["binaries"][0]["sha256"] == sha256(root / "Qt6Core.dll")
    assert (target / r["python_license"]["path"]).is_file()
    assert json.loads((target / "inventory.json").read_text()) == r
    assert r["warnings"]  # Partial fixture is not compliance evidence.


@pytest.mark.parametrize("value", ["../a.dist-info/LICENSE", "/a.dist-info/LICENSE", "C:/a.dist-info/LICENSE", "a.dist-info/METADATA", "x/LICENSE"])
def test_unsafe_or_unrelated_paths_rejected(value):
    assert notice_path(value) is None


def test_missing_notices_reported(tmp_path):
    r = collect(tmp_path / "notices", [Distribution("Shiboken6", tmp_path, ["s.dist-info/LICENSE"])], tmp_path, tmp_path / "absent")
    assert any("Missing listed" in w for w in r["warnings"])
    assert any("Python runtime" in w for w in r["warnings"])
    assert any("No frozen binaries" in w for w in r["warnings"])


def test_duplicate_metadata_rejected(tmp_path):
    with pytest.raises(ValueError, match="Duplicate"):
        collect(tmp_path / "notices", [Distribution("PySide6", tmp_path, []), Distribution("pyside6", tmp_path, [])], tmp_path, tmp_path)
