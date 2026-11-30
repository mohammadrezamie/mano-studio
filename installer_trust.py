"""Fail-closed installer preflight. This module never launches an executable."""
from dataclasses import dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from release_channel import eligible_release
from update_download import Asset, asset_from_release

# Provision reviewed publisher certificate SHA-256 pins before enabling installation.
# Do not populate these from downloaded release metadata or user-editable settings.
TRUSTED_SIGNERS = frozenset()

@dataclass(frozen=True)
class SignatureEvidence:
    status: str
    certificate_sha256: str

def windows_signature(path):
    if sys.platform != "win32":
        raise ValueError("Authenticode validation requires Windows")
    system_root = Path(os.environ.get("SystemRoot", r"C:\Windows"))
    if not system_root.is_absolute():
        raise ValueError("Invalid Windows system root")
    executable = system_root / "System32" / "WindowsPowerShell" / "v1.0" / "powershell.exe"
    script = """
$ErrorActionPreference = 'Stop'
$s = Get-AuthenticodeSignature -LiteralPath $env:MANO_VERIFY_PATH
$hash = ''
if ($null -ne $s.SignerCertificate) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $hash = ([BitConverter]::ToString($sha.ComputeHash($s.SignerCertificate.RawData))).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}
@{status = [string]$s.Status; certificate_sha256 = $hash} | ConvertTo-Json -Compress
"""
    env = dict(os.environ, MANO_VERIFY_PATH=str(path))
    result = subprocess.run([str(executable), "-NoProfile", "-NonInteractive", "-Command", script],
                            env=env, capture_output=True, text=True, timeout=30,
                            check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    data = json.loads(result.stdout)
    return SignatureEvidence(data["status"], data["certificate_sha256"])

def _file_key(info):
    if not stat.S_ISREG(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
        raise ValueError("Installer must be a regular non-reparse file")
    return info.st_dev, info.st_ino, info.st_size


def _timestamps(info):
    return info.st_mtime_ns, info.st_ctime_ns


def _identity(path, asset):
    first_path = path.lstat()
    key = _file_key(first_path)
    if first_path.st_size != asset.size:
        raise ValueError("Installer length mismatch")
    with path.open("rb") as stream:
        before = os.fstat(stream.fileno())
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
        after = os.fstat(stream.fileno())
    if digest != asset.digest:
        raise ValueError("Installer digest mismatch")
    last_path = path.lstat()
    if not key == _file_key(before) == _file_key(after) == _file_key(last_path):
        raise ValueError("Installer changed during verification")
    # Windows can report different cached timestamps through a pathname and
    # an open handle. Compare timestamps within each view of the same file.
    if _timestamps(first_path) != _timestamps(last_path) or _timestamps(before) != _timestamps(after):
        raise ValueError("Installer changed during verification")
    return key, _timestamps(last_path), _timestamps(after)

def verify_installer(path, asset, *, tag, current, prerelease, trusted_signers=TRUSTED_SIGNERS,
                     signature_reader=windows_signature):
    """Return evidence only; caller must secure staging and revalidate before launch."""
    if not isinstance(asset, Asset) or eligible_release(
            {"tag_name":tag, "draft":False, "prerelease":prerelease}, current) is None:
        raise ValueError("Update channel/version rejected")
    expected = asset_from_release(tag, {"name":asset.name, "browser_download_url":asset.url,
                                       "size":asset.size, "digest":"sha256:"+asset.digest})
    if expected != asset:
        raise ValueError("Asset identity rejected")
    if not trusted_signers or any(not isinstance(p, str) or not re.fullmatch(r"[0-9a-f]{64}", p)
                                  for p in trusted_signers):
        raise ValueError("Publisher trust is not provisioned")
    path = Path(os.path.abspath(path))
    if path.name != asset.name:
        raise ValueError("Installer filename mismatch")
    identity = _identity(path, asset)
    signature = signature_reader(path)
    if not isinstance(signature, SignatureEvidence) or signature.status != "Valid":
        raise ValueError("Authenticode signature not valid")
    if signature.certificate_sha256 not in trusted_signers:
        raise ValueError("Signer not trusted")
    if _identity(path, asset) != identity:
        raise ValueError("Installer changed during signature verification")
    return signature
