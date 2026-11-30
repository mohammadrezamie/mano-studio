"""Offline installer preflight contracts; no execution, real signing, or network."""
import hashlib
import os
from types import SimpleNamespace
import pytest
from update_download import Asset
from installer_trust import SignatureEvidence, verify_installer

PIN = "a"*64

def candidate(tmp_path, tag="v1.0.1"):
    name = "ManoStudio-Setup-"+tag+"-x64.exe"
    path = tmp_path/name
    path.write_bytes(b"fixture, not an executable")
    asset = Asset("https://github.com/mohammadrezamie/mano-studio/releases/download/"+tag+"/"+name,
                  name, path.stat().st_size, hashlib.sha256(path.read_bytes()).hexdigest())
    return path,asset

def verify(path, asset, **kw):
    options = dict(tag="v1.0.1", current="1.0.0", prerelease=False,
                   trusted_signers={PIN}, signature_reader=lambda _:SignatureEvidence("Valid",PIN))
    options.update(kw)
    return verify_installer(path,asset,**options)

def test_valid_contract(tmp_path):
    p,a=candidate(tmp_path)
    assert verify(p,a).certificate_sha256 == PIN

def test_stable_timestamps_can_differ_between_path_and_handle(tmp_path, monkeypatch):
    p, a = candidate(tmp_path)
    original_fstat = os.fstat

    def handle_stat(fd):
        info = original_fstat(fd)
        return SimpleNamespace(
            st_dev=info.st_dev, st_ino=info.st_ino, st_size=info.st_size,
            st_mode=info.st_mode, st_mtime_ns=info.st_mtime_ns + 100,
            st_ctime_ns=info.st_ctime_ns,
        )

    monkeypatch.setattr(os, "fstat", handle_stat)
    assert verify(p, a).certificate_sha256 == PIN

def test_replaced_file_with_same_digest_is_rejected(tmp_path):
    p, a = candidate(tmp_path)
    replacement = p.with_suffix(".replacement")
    replacement.write_bytes(p.read_bytes())

    def reader(path):
        replacement.replace(path)
        return SignatureEvidence("Valid", PIN)

    with pytest.raises(ValueError, match="changed during signature"):
        verify(p, a, signature_reader=reader)

def test_no_trust_is_fail_closed(tmp_path):
    p,a=candidate(tmp_path)
    with pytest.raises(ValueError,match="not provisioned"):
        verify(p,a,trusted_signers=set(),signature_reader=lambda _:pytest.fail("signature"))

@pytest.mark.parametrize("status,signer",[("NotSigned",PIN),("HashMismatch",PIN),("Valid","b"*64)])
def test_signature_rejection(tmp_path,status,signer):
    p,a=candidate(tmp_path)
    with pytest.raises(ValueError):
        verify(p,a,signature_reader=lambda _:SignatureEvidence(status,signer))

def test_modified_file(tmp_path):
    p,a=candidate(tmp_path)
    p.write_bytes(b"x"*a.size)
    with pytest.raises(ValueError,match="digest"):
        verify(p,a)

def test_changed_during_signature(tmp_path):
    p,a=candidate(tmp_path)
    def reader(path):
        path.write_bytes(b"x"*a.size)
        return SignatureEvidence("Valid",PIN)
    with pytest.raises(ValueError):
        verify(p,a,signature_reader=reader)

@pytest.mark.parametrize("current,pre",[("1.0.1",False),("1.1.0-beta.1",False),("1.0.0",True)])
def test_wrong_channel_or_not_newer(tmp_path,current,pre):
    p,a=candidate(tmp_path)
    with pytest.raises(ValueError,match="channel/version"):
        verify(p,a,current=current,prerelease=pre)

def test_beta_channel(tmp_path):
    p,a=candidate(tmp_path,"v1.1.0-beta.2")
    assert verify(p,a,tag="v1.1.0-beta.2",current="1.1.0-beta.1",prerelease=True)
