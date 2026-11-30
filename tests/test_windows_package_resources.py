import ast
import struct

from installer.build_icon import SIZES, encode_ico, render_frames, version_resource
from ui.credits import COPYRIGHT


def test_classroom_icon_has_all_branded_explorer_sizes():
    icon = encode_ico(render_frames())
    assert struct.unpack_from("<HHH", icon) == (0, 1, len(SIZES))
    for index, size in enumerate(SIZES):
        width, height, _, _, planes, depth, length, offset = struct.unpack_from(
            "<BBBBHHII", icon, 6 + 16 * index
        )
        assert (width or 256, height or 256, planes, depth) == (size, size, 1, 32)
        assert offset + length <= len(icon)
        assert struct.unpack_from("<Iii", icon, offset) == (40, size, size * 2)


def test_windows_metadata_preserves_prerelease_version_and_copyright():
    resource = version_resource("0.3.0-dev.1", "0.3.0.1")
    ast.parse(resource, mode="eval")
    assert "filevers=(0, 3, 0, 1), prodvers=(0, 3, 0, 1)" in resource
    assert "StringStruct('FileVersion', '0.3.0-dev.1')" in resource
    assert "StringStruct('ProductVersion', '0.3.0-dev.1')" in resource
    assert f"StringStruct('LegalCopyright', {COPYRIGHT!r})" in resource
