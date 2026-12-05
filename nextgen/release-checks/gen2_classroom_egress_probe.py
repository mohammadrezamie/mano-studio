"""Exercise an exact Portable preview with browser egress deliberately unavailable.

Windows-only live probe; no system/network settings, remote service, or release
mutation. The existing native smoke bypasses interactive Save dialogs.
"""

import argparse
from dataclasses import dataclass
import ctypes
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "audit"))
from gen2_candidate_pair import exact_names, require


@dataclass(frozen=True)
class Candidate:
    artifact: Path
    sha256: str
    checkout: str
    tree: str


def sha(data):
    return hashlib.sha256(data).hexdigest()


def extract_candidate(candidate, destination):
    require(sha(candidate.artifact.read_bytes()) == candidate.sha256, "Unexpected Portable ZIP digest")
    with zipfile.ZipFile(candidate.artifact) as z:
        names = exact_names(z)
        manifest = json.loads(z.read("preview-manifest.json"))
        require(manifest["schema"] == 1 and manifest["channel"] == "preview"
                and manifest["platform"] == "windows-x64"
                and manifest["source_commit"] == candidate.checkout and manifest["source_tree"] == candidate.tree
                and manifest["requires_system_webview2"] is True
                and manifest["public_release_approved"] is False, "Unexpected Portable source or release state")
        expected = {entry["path"]: entry for entry in manifest["files"]}
        require(len(expected) == len(manifest["files"])
                and names == expected.keys() | {"preview-manifest.json"}
                and {name.lower() for name in names if name.lower().endswith(".exe")} == {"mano-studio-gen2.exe"},
                "Unexpected Portable payload entries")
        for name, entry in expected.items():
            data = z.read(name)
            require(len(data) == entry["bytes"] and sha(data) == entry["sha256"], f"Manifest mismatch: {name}")
        z.extractall(destination)
    return destination / "mano-studio-gen2.exe"


def browser_switches(port):
    return {
        "proxy": f"--proxy-server=http://127.0.0.1:{port}",
        "bypass": "--proxy-bypass-list=localhost;127.0.0.1;ipc.localhost;tauri.localhost",
        "resolver": '--host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE ipc.localhost, EXCLUDE tauri.localhost"',
        "udp": "--disable-quic",
    }


def observed_flags(lines, profile, switches):
    for line in lines:
        if "--user-data-dir" not in line.lower() or profile.name.lower() not in line.lower():
            continue
        if all(s in line for s in (switches["proxy"], switches["bypass"], switches["udp"])) and (
            "--host-resolver-rules" in line and "MAP * ~NOTFOUND" in line
        ):
            return True
    return False


def verify_blocked_proxy(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=2):
            raise ValueError("The denial port unexpectedly accepted a connection")
    except (ConnectionRefusedError, TimeoutError):
        # Windows may silently drop a SYN for an exclusively bound, non-listening socket.
        pass


def probe(executable, folder):
    require(sys.platform == "win32", "The live probe requires Windows and system WebView2")
    profile = folder / f"fresh-webview-{folder.name}"
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as denied:
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            denied.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        denied.bind(("127.0.0.1", 0))
        proxy_port = denied.getsockname()[1]
        # Keep the port exclusively bound but never listen or forward requests.
        verify_blocked_proxy(proxy_port)
        switches = browser_switches(proxy_port)
        env = {k: v for k, v in os.environ.items()
               if k.upper() not in {"GH_TOKEN", "GITHUB_TOKEN", "ACTIONS_RUNTIME_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_TOKEN"}
               and not k.upper().startswith("WEBVIEW2_")}
        env["WEBVIEW2_USER_DATA_FOLDER"] = str(profile)
        env["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = " ".join(switches.values())
        wmi = ["powershell.exe", "-NoLogo", "-NoProfile", "-NonInteractive", "-Command",
               "Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | ForEach-Object CommandLine"]
        proc = subprocess.Popen([str(executable), "--smoke-test"], cwd=executable.parent, env=env)
        try:
            observed = False
            observations = [False] * 6
            deadline = time.monotonic() + 90
            while proc.poll() is None and time.monotonic() < deadline:
                lines = subprocess.check_output(wmi, text=True, encoding="utf-8", errors="replace", timeout=15).splitlines()
                for line in lines:
                    observations[0] |= bool(line.strip())
                    if profile.name.lower() not in line.lower():
                        continue
                    observations[1] = True
                    for index, marker in enumerate((switches["proxy"], switches["bypass"], "MAP * ~NOTFOUND", switches["udp"]), 2):
                        observations[index] |= marker in line
                if observed_flags(lines, profile, switches):
                    observed = True
                    break
                time.sleep(0.1)
            try:
                code = proc.wait(timeout=max(1, deadline - time.monotonic()))
            except subprocess.TimeoutExpired:
                raise ValueError("Native classroom smoke timed out") from None
            if code != 0:
                detail = Path(tempfile.gettempdir()) / f"mano-studio-smoke-failure-{proc.pid}.txt"
                message = detail.read_text(encoding="utf-8", errors="replace")[:1000] if detail.is_file() else ""
                raise ValueError(f"Native classroom smoke failed with code {code}: {message}; WebView2 observations={observations}")
            require(observed, "WebView2 did not expose the requested blocked-egress configuration on a fresh profile "
                    f"(observed any WebView2, fresh profile, proxy, bypass, DNS and QUIC flags: {observations})")
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=10)
    print("PASS: exact native classroom smoke with observed WebView2 DNS and proxy denial")
    print("Scope: WebView2 only, existing system runtime; no disconnected install or interactive Save dialog")


def run_candidate(candidate):
    with tempfile.TemporaryDirectory(prefix="mano-classroom-probe-", ignore_cleanup_errors=True) as working:
        folder = Path(working)
        exe = extract_candidate(candidate, folder / "portable")
        probe(exe, folder)


def elevated():
    return sys.platform == "win32" and bool(ctypes.windll.shell32.IsUserAnAdmin())


def run_with_basic_user_token(candidate):
    # WebView2 intentionally ignores browser flags from an elevated application.
    # Use Windows' built-in Basic User trust level; no account or credential is used.
    with tempfile.TemporaryDirectory(prefix="mano-classroom-result-") as working:
        result = Path(working) / "result.json"
        args = [sys.executable, str(Path(__file__).resolve()), "--portable", str(candidate.artifact.resolve()),
                "--sha256", candidate.sha256, "--checkout", candidate.checkout, "--tree", candidate.tree,
                "--restricted-result", str(result)]
        launcher = Path(os.environ["SystemRoot"]) / "System32" / "runas.exe"
        proc = subprocess.run([str(launcher), "/trustlevel:0x20000", subprocess.list2cmdline(args)],
                              capture_output=True, text=True, timeout=20)
        require(proc.returncode == 0, f"Basic User launch failed with code {proc.returncode}: {proc.stdout[-500:]}")
        deadline = time.monotonic() + 120
        while not result.is_file() and time.monotonic() < deadline:
            time.sleep(0.2)
        require(result.is_file(), "Basic User child did not produce smoke evidence")
        evidence = json.loads(result.read_text(encoding="utf-8"))
        require(evidence["pass"] is True, evidence.get("message", "Basic User smoke failed"))
        print("PASS: exact native classroom smoke with observed WebView2 DNS and proxy denial under Basic User")
        print("Scope: WebView2 only, existing system runtime; no disconnected install or interactive Save dialog")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--portable", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--checkout", required=True)
    parser.add_argument("--tree", required=True)
    parser.add_argument("--restricted-result", type=Path, help=argparse.SUPPRESS)
    a = parser.parse_args()
    candidate = Candidate(a.portable, a.sha256, a.checkout, a.tree)
    try:
        if a.restricted_result:
            require(not elevated(), "Basic User child unexpectedly retained an elevated token")
            run_candidate(candidate)
            temporary = a.restricted_result.with_suffix(".tmp")
            temporary.write_text('{"pass": true}', encoding="utf-8")
            temporary.replace(a.restricted_result)
        elif elevated():
            run_with_basic_user_token(candidate)
        else:
            run_candidate(candidate)
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile, subprocess.SubprocessError) as e:
        if a.restricted_result:
            temporary = a.restricted_result.with_suffix(".tmp")
            temporary.write_text(json.dumps({"pass": False, "message": str(e)}), encoding="utf-8")
            temporary.replace(a.restricted_result)
        parser.exit(1, f"Classroom probe failed: {e}\n")


if __name__ == "__main__":
    main()
