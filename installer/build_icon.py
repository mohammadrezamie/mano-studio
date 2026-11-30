"""Generate the Windows icon and version resource from shared app metadata."""
import argparse
import os
from pathlib import Path
import struct

SIZES = (16, 24, 32, 48, 64, 128, 256)


def version_resource(version, numeric_version):
    from ui.credits import COPYRIGHT

    fields = {
        "CompanyName": "Mano Studio contributors",
        "FileDescription": "Mano Studio",
        "FileVersion": version,
        "InternalName": "ManoStudio",
        "LegalCopyright": COPYRIGHT,
        "OriginalFilename": "ManoStudio.exe",
        "ProductName": "Mano Studio",
        "ProductVersion": version,
    }
    parts = tuple(int(part) for part in numeric_version.split("."))
    if len(parts) != 4 or any(not 0 <= part <= 65535 for part in parts):
        raise ValueError("Windows file version requires four 16-bit components")
    strings = ",\n            ".join(
        f"StringStruct({key!r}, {value!r})" for key, value in fields.items()
    )
    return f"""VSVersionInfo(
    ffi=FixedFileInfo(filevers={parts}, prodvers={parts}, mask=0x3f,
        flags=0x2, OS=0x40004, fileType=0x1, subtype=0x0, date=(0, 0)),
    kids=[
        StringFileInfo([StringTable('040904B0', [
            {strings}
        ])]),
        VarFileInfo([VarStruct('Translation', [1033, 1200])])
    ]
)
"""


def encode_ico(frames):
    """Pack top-down RGBA into 32-bit bottom-up ICO DIBs and AND masks."""
    if tuple(frames) != SIZES:
        raise ValueError("Expected all seven ordered icon resolutions")
    directory, payloads = [], []
    offset = 6 + 16 * len(SIZES)
    for size in SIZES:
        rgba = frames[size]
        if len(rgba) != size * size * 4:
            raise ValueError("Invalid RGBA frame size")
        mask_stride = ((size + 31) // 32) * 4
        xor = bytearray()
        mask = bytearray()
        for y in reversed(range(size)):
            row = bytearray(mask_stride)
            for x in range(size):
                i = 4 * (y * size + x)
                r, g, b, a = rgba[i:i+4]
                xor.extend((b, g, r, a))
                if a == 0:
                    row[x // 8] |= 1 << (7 - x % 8)
            mask.extend(row)
        header = struct.pack("<IiiHHIIiiII", 40, size, size*2, 1, 32, 0, len(xor), 0, 0, 0, 0)
        payload = header + xor + mask
        dimension = size if size < 256 else 0
        directory.append(struct.pack("<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(payload), offset))
        payloads.append(payload)
        offset += len(payload)
    return struct.pack("<HHH", 0, 1, len(SIZES)) + b"".join(directory + payloads)


def render_frames():
    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    from PySide6.QtGui import QImage
    from PySide6.QtWidgets import QApplication
    from ui.brand import brand_icon
    app = QApplication.instance() or QApplication([])
    icon = brand_icon("dark", True)
    frames = {}
    for size in SIZES:
        image = icon.pixmap(size, size).toImage().convertToFormat(QImage.Format.Format_RGBA8888)
        if image.width() != size or image.height() != size or image.bytesPerLine() != size*4:
            raise ValueError("Unexpected rendered icon dimensions")
        frames[size] = bytes(image.constBits())
        alpha = frames[size][3::4]
        if not min(alpha) == 0 or not max(alpha) == 255:
            raise ValueError("Icon must contain transparent and opaque pixels")
    return frames


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("icon", type=Path)
    parser.add_argument("resource", type=Path)
    parser.add_argument("version")
    parser.add_argument("numeric_version")
    args = parser.parse_args()
    data = encode_ico(render_frames())
    resource = version_resource(args.version, args.numeric_version)
    args.icon.parent.mkdir(parents=True, exist_ok=True)
    args.resource.parent.mkdir(parents=True, exist_ok=True)
    args.icon.write_bytes(data)
    args.resource.write_text(resource, encoding="utf-8")


if __name__ == "__main__":
    main()
