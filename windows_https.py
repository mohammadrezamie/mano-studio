"""Windows system TLS for frozen update metadata and approved download URLs."""
from contextlib import contextmanager
import ctypes
from ctypes import wintypes
import sys
from time import monotonic
from urllib.parse import urljoin, urlsplit

HANDLE = ctypes.c_void_p
LPDWORD = ctypes.POINTER(wintypes.DWORD)
DWORD = wintypes.DWORD
STRING = wintypes.LPCWSTR
BOOL = wintypes.BOOL
POINTER = ctypes.c_void_p
AUTOMATIC_PROXY = 4
SECURE = 0x00800000
DISABLE_FEATURES = 63
DISABLE_COOKIES_AND_AUTH = 0x1 | 0x4
REDIRECT_POLICY = 88
REDIRECT_NEVER = 0
STATUS_CODE = 19 | 0x20000000  # WINHTTP_QUERY_FLAG_NUMBER
LOCATION = 33
REDIRECTS = {301, 302, 303, 307, 308}


def use_windows_transport():
    return sys.platform == "win32" and getattr(sys, "frozen", False)


def _api():
    library = ctypes.WinDLL("winhttp.dll", use_last_error=True, winmode=0x00000800)
    signatures = {
        "Open": (HANDLE, STRING, DWORD, STRING, STRING, DWORD),
        "Connect": (HANDLE, HANDLE, STRING, wintypes.WORD, DWORD),
        "OpenRequest": (HANDLE, HANDLE, STRING, STRING, STRING, STRING, POINTER, DWORD),
        "SetTimeouts": (BOOL, HANDLE, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int),
        "SetOption": (BOOL, HANDLE, DWORD, POINTER, DWORD),
        "SendRequest": (BOOL, HANDLE, STRING, DWORD, POINTER, DWORD, DWORD, ctypes.c_size_t),
        "ReceiveResponse": (BOOL, HANDLE, POINTER),
        "QueryHeaders": (BOOL, HANDLE, DWORD, STRING, POINTER, LPDWORD, LPDWORD),
        "ReadData": (BOOL, HANDLE, POINTER, DWORD, LPDWORD),
        "CloseHandle": (BOOL, HANDLE),
    }
    for name, (result, *arguments) in signatures.items():
        function = getattr(library, "WinHttp" + name)
        function.restype = result
        function.argtypes = arguments
    return library


def _checked(result):
    if not result:
        raise ctypes.WinError(ctypes.get_last_error())
    return result


@contextmanager
def _handle(api, value):
    handle = _checked(value)
    try:
        yield handle
    finally:
        api.WinHttpCloseHandle(handle)


class _Response:
    def __init__(self, api, handle, url, timeout):
        self.api = api
        self.handle = handle
        self.url = url
        self.timeout = timeout

    def geturl(self):
        return self.url

    def read(self, count):
        """Read at most count bytes, returning short only at EOF."""
        data = bytearray()
        deadline = monotonic() + self.timeout
        while len(data) < count:
            if monotonic() >= deadline:
                raise TimeoutError('HTTPS read timed out')
            buffer = ctypes.create_string_buffer(min(65536, count - len(data)))
            actual = DWORD()
            _checked(self.api.WinHttpReadData(self.handle, buffer, len(buffer), ctypes.byref(actual)))
            if not actual.value:
                break
            data.extend(buffer.raw[:actual.value])
        return bytes(data)


def _option(api, handle, name, setting):
    value = DWORD(setting)
    _checked(api.WinHttpSetOption(handle, name, ctypes.byref(value), ctypes.sizeof(value)))


@contextmanager
def open_https(request, *, timeout, allowed, max_redirects=0):
    """Open only validated HTTPS URLs. Check each redirect before connecting."""
    url = request.full_url
    api = _api()
    millis = int(timeout * 1000)
    accept = request.get_header("Accept")
    headers = f"Accept: {accept}\r\n" if accept else None
    with _handle(api, api.WinHttpOpen("ManoStudio", AUTOMATIC_PROXY, None, None, 0)) as session:
        _checked(api.WinHttpSetTimeouts(session, millis, millis, millis, millis))
        for redirect_count in range(max_redirects + 1):
            if not allowed(url):
                raise ValueError("Untrusted HTTPS URL")
            parts = urlsplit(url)
            resource = parts.path or "/"
            if parts.query:
                resource += "?" + parts.query
            with _handle(api, api.WinHttpConnect(session, parts.hostname, 443, 0)) as connection:
                with _handle(
                    api, api.WinHttpOpenRequest(connection, "GET", resource, None, None, None, SECURE)
                ) as response:
                    _option(api, response, REDIRECT_POLICY, REDIRECT_NEVER)
                    _option(api, response, DISABLE_FEATURES, DISABLE_COOKIES_AND_AUTH)
                    _checked(api.WinHttpSendRequest(response, headers, len(headers or ""), None, 0, 0, 0))
                    _checked(api.WinHttpReceiveResponse(response, None))
                    status = DWORD()
                    size = DWORD(ctypes.sizeof(status))
                    _checked(api.WinHttpQueryHeaders(response, STATUS_CODE, None, ctypes.byref(status),
                                                     ctypes.byref(size), None))
                    if status.value == 200:
                        yield _Response(api, response, url, timeout)
                        return
                    if status.value not in REDIRECTS or redirect_count == max_redirects:
                        raise OSError(f"Unexpected HTTPS status: {status.value}")
                    location = ctypes.create_unicode_buffer(8192)
                    size = DWORD(ctypes.sizeof(location))
                    _checked(api.WinHttpQueryHeaders(response, LOCATION, None, location, ctypes.byref(size), None))
                    url = urljoin(url, location.value)
