"""The development installer preserves unusual wheel metadata verbatim."""
from importlib.metadata import Distribution
import sys

from installer import collect_notices


def test_read_vendor_metadata_without_serializing_email_headers(tmp_path, monkeypatch):
    metadata = "Name: PyInstaller\nVersion: 6.0\n\nFirst line.\n:Documentation: https://pyinstaller.org/\n"

    class InstalledWheel(Distribution):
        def read_text(self, filename):
            return metadata if filename == "METADATA" else None

        def locate_file(self, path):
            return tmp_path / path

    monkeypatch.setattr(collect_notices, "distributions", lambda: [InstalledWheel()])
    monkeypatch.setattr(sys, "argv", ["collect_notices.py", str(tmp_path)])
    collect_notices.main()
    assert (tmp_path / "PyInstaller" / "METADATA.txt").read_bytes() == metadata.encode("utf-8")
