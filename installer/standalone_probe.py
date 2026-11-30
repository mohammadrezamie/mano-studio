"""Record the actual runtime loaded by a frozen Windows application."""
import ctypes
import json
from pathlib import Path
import sys


def verify_paths(root, modules, required):
    root = Path(root).resolve()
    if not required or not set(required).issubset(modules):
        raise ValueError("Missing required private runtime module")
    result = {}
    for name, value in modules.items():
        path = Path(value).resolve()
        if not path.is_file() or not path.is_relative_to(root):
            raise ValueError("Runtime module outside application: " + name)
        result[name] = path.relative_to(root).as_posix()
    return result


def loaded_path(name):
    from ctypes import wintypes
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    handle = kernel.GetModuleHandleW
    handle.argtypes = [wintypes.LPCWSTR]
    handle.restype = wintypes.HMODULE
    filename = kernel.GetModuleFileNameW
    filename.argtypes = [wintypes.HMODULE, wintypes.LPWSTR, wintypes.DWORD]
    filename.restype = wintypes.DWORD
    loaded = handle(name)
    if not loaded:
        return None
    buffer = ctypes.create_unicode_buffer(32768)
    length = filename(loaded, buffer, len(buffer))
    if not length or length >= len(buffer):
        raise OSError("Cannot locate loaded module: " + name)
    return buffer.value


def write_report(path):
    if sys.platform != "win32" or not getattr(sys, "frozen", False):
        raise ValueError("Expected frozen Windows application")
    from PySide6.QtWidgets import QApplication
    app = QApplication.instance() or QApplication([sys.argv[0]])
    required = (f"python{sys.version_info.major}{sys.version_info.minor}.dll",
                "Qt6Core.dll", "Qt6Gui.dll", "Qt6Widgets.dll")
    optional = ("libcrypto-3.dll", "libssl-3.dll", "libcrypto-3-x64.dll", "libssl-3-x64.dll")
    modules = {name: value for name in required + optional if (value := loaded_path(name))}
    if any(n in modules for n in optional):
        raise ValueError("Unexpected loaded OpenSSL module")
    private = verify_paths(Path(sys.executable).parent, modules, required)
    # Compatible OS/shared C runtimes may legitimately be used; record, don't modify.
    shared = {name: value for name in ("vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll")
              if (value := loaded_path(name))}
    Path(path).write_text(json.dumps({"kind": "standalone-runtime-probe", "private": private,
        "shared_runtime_paths": shared, "python": sys.version.split()[0], "ssl": "not bundled; system Schannel for explicit updates",
        "clean_vm_verified": False, "public_release_approved": False}, indent=2) + "\n", encoding="utf-8")
    return 0


def write_update_report(path):
    """Explicit network QA command, never run during ordinary startup or offline smoke."""
    from update_service import release_info
    from windows_https import use_windows_transport
    if not use_windows_transport():
        raise ValueError("Expected frozen Windows native HTTPS transport")
    release = release_info(explicit=True)
    forbidden = ("libssl-3.dll", "libcrypto-3.dll", "libssl-3-x64.dll", "libcrypto-3-x64.dll")
    if any(loaded_path(name) for name in forbidden):
        raise ValueError("Unexpected OpenSSL runtime during update metadata request")
    winhttp = loaded_path("winhttp.dll")
    if not winhttp:
        raise ValueError("WinHTTP was not loaded")
    Path(path).write_text(json.dumps({
        "kind": "explicit-native-update-metadata-probe",
        "result": "PASS", "winhttp": winhttp,
        "eligible_release": release.tag if release else None,
        "downloaded": False, "installed": False,
        "public_release_approved": False,
    }, indent=2) + "\n", encoding="utf-8")
    return 0


def write_inventory_report(path):
    """Offline review of the installed generic build; not a native-TLS-only test."""
    if sys.platform != "win32" or not getattr(sys, "frozen", False):
        raise ValueError("Expected frozen Windows application")
    from PySide6.QtWidgets import QApplication
    from installer.verify_installed import digest
    app = QApplication.instance() or QApplication([sys.argv[0]])
    root = Path(sys.executable).parent
    required = (f"python{sys.version_info.major}{sys.version_info.minor}.dll",
                "Qt6Core.dll", "Qt6Gui.dll", "Qt6Widgets.dll")
    tls_names = ("libcrypto-3.dll", "libssl-3.dll", "libcrypto-3-x64.dll", "libssl-3-x64.dll")
    before = [name for name in tls_names if loaded_path(name)]
    # An explicit local SSL probe is not a network request or the native update transport.
    try:
        import ssl
        import _ssl
    except ImportError:
        ssl_version = None
        ssl_status = "unavailable"
    else:
        ssl.create_default_context()
        ssl_version = ssl.OPENSSL_VERSION
        ssl_status = "available"
        required += (Path(_ssl.__file__).name,)
    modules = {name: value for name in required + tls_names if (value := loaded_path(name))}
    private = verify_paths(root, modules, required)
    if ssl_status == "available" and not (
        any(name.startswith("libcrypto-") for name in modules)
        and any(name.startswith("libssl-") for name in modules)
    ):
        raise ValueError("Missing loaded SSL binary evidence")
    report = {
        "kind": "installed-runtime-inventory",
        "python": sys.version.split()[0],
        "ssl_status": ssl_status, "ssl_version": ssl_version,
        "openssl_loaded_before_explicit_probe": before,
        "private": {name: {"path": relative, "sha256": digest(root / relative)}
                    for name, relative in private.items()},
        "native_update_transport_verified": False,
        "clean_vm_verified": False,
        "public_release_approved": False,
    }
    Path(path).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return 0
