"""Only explicit update checks may use the network; never on startup."""
from dataclasses import dataclass
import json
import sys
from release_channel import version_key, channel, eligible_release
from urllib.request import Request, urlopen

RELEASES_URL = "https://api.github.com/repos/mohammadrezamie/mano-studio/releases"
RELEASES_PAGE = "https://github.com/mohammadrezamie/mano-studio/releases"
VERSION = "1.0.0"
CHANNEL = channel(VERSION)


@dataclass(frozen=True)
class ReleaseInfo:
    tag: str
    notes: str
    installer_size: int | None


def windows_tls_payload():
    """Use Windows' own signed-system-location curl with Schannel, never bundled TLS."""
    import ctypes
    from ctypes import wintypes
    from pathlib import Path
    import subprocess

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    get_directory = kernel.GetSystemDirectoryW
    get_directory.argtypes = [wintypes.LPWSTR, wintypes.UINT]
    get_directory.restype = wintypes.UINT
    buffer = ctypes.create_unicode_buffer(32768)
    length = get_directory(buffer, len(buffer))
    if not length or length >= len(buffer):
        raise OSError("Windows system directory unavailable")
    curl = Path(buffer.value) / "curl.exe"
    if not curl.is_file():
        raise OSError("Windows native HTTPS client unavailable")
    options = dict(capture_output=True, check=True, timeout=10,
                   creationflags=subprocess.CREATE_NO_WINDOW)
    version = subprocess.run([str(curl), "-q", "--version"], **options)
    if b"Schannel" not in version.stdout:
        raise OSError("Windows HTTPS client does not use Schannel")
    response = subprocess.run([
        str(curl), "-q", "--fail", "--silent", "--show-error",
        "--proto", "=https", "--max-time", "6", "--max-filesize", "2000000",
        "--header", "Accept: application/vnd.github+json",
        "--user-agent", "ManoStudio-UpdateCheck", RELEASES_URL,
    ], **options)
    return response.stdout


def release_info(*, explicit=False, opener=None):
    if not explicit:
        raise PermissionError("Network access requires an explicit update check")
    if opener is None and sys.platform == "win32" and getattr(sys, "frozen", False):
        payload = windows_tls_payload()
    else:
        request = Request(RELEASES_URL, headers={"Accept": "application/vnd.github+json", "User-Agent": "ManoStudio-UpdateCheck"})
        with (opener or urlopen)(request, timeout=6) as response:
            payload = response.read(2_000_001)
    if len(payload) > 2_000_000:
        raise ValueError("Release response too large")
    data = json.loads(payload)
    if not isinstance(data, list):
        raise ValueError("Invalid release response")
    candidates = []
    for item in data:
        key = eligible_release(item, VERSION)
        if key is None:
            continue
        tag = item["tag_name"]
        notes = item.get("body")
        notes = notes[:8000] if isinstance(notes, str) else ""
        assets = item.get("assets", [])
        size = None
        # Metadata only: never trust a release asset as an executable.
        # A single setup asset gives an indicative download size.
        if isinstance(assets, list):
            setups = [a for a in assets if isinstance(a, dict)
                      and isinstance(a.get("name"), str)
                      and a["name"].lower().startswith("manostudio")
                      and "setup" in a["name"].lower()
                      and a["name"].lower().endswith(".exe")
                      and type(a.get("size")) is int and a["size"] > 0]
            if len(setups) == 1:
                size = setups[0]["size"]
        candidates.append((key, ReleaseInfo(tag, notes, size)))
    return max(candidates, key=lambda candidate: candidate[0])[1] if candidates else None


def check_updates(*, explicit=False, opener=None):
    """Compatibility API for callers needing only the version tag."""
    release = release_info(explicit=explicit, opener=opener)
    return release.tag if release else None

