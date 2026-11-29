"""Test the system-TLS transport contract without outbound networking."""
from contextlib import contextmanager
import pytest
import windows_https
from urllib.request import Request


def test_transport_detection(monkeypatch):
    monkeypatch.setattr(windows_https.sys, "platform", "win32")
    monkeypatch.setattr(windows_https.sys, "frozen", True, raising=False)
    assert windows_https.use_windows_transport()
    monkeypatch.setattr(windows_https.sys, "frozen", False)
    assert not windows_https.use_windows_transport()
    monkeypatch.setattr(windows_https.sys, "platform", "linux")
    monkeypatch.setattr(windows_https.sys, "frozen", True)
    assert not windows_https.use_windows_transport()


def test_rejected_target_never_connects(monkeypatch):
    class SessionOnly:
        def WinHttpOpen(self, *args):
            return 1
        def WinHttpSetTimeouts(self, *args):
            return 1
        def WinHttpCloseHandle(self, *args):
            return 1
        def WinHttpConnect(self, *args):
            pytest.fail("Connection attempted to rejected host")
    monkeypatch.setattr(windows_https, "_api", lambda: SessionOnly())
    with pytest.raises(ValueError, match="Untrusted HTTPS URL"):
        with windows_https.open_https(Request("https://evil.example/a"), timeout=6, allowed=lambda url: False):
            pytest.fail("Unexpected response")
