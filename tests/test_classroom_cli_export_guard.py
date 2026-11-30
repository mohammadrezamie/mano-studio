"""Exercise the actual isolated classroom CLI and its file safety contract."""
from pathlib import Path
import os
import shutil
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def isolated_cli(tmp_path):
    script = tmp_path / "rtl_translator.py"
    shutil.copyfile(ROOT / script.name, script)
    return [sys.executable, "-I", "-S", str(script)]


def run_cli(command, source, output):
    return subprocess.run(
        [*command, str(source), "-o", str(output)],
        cwd=source.parent, capture_output=True, timeout=15,
    )


@pytest.mark.parametrize("payload", ["", "  \n\t", "# comment only\n", "// comment only\n"])
def test_empty_cli_never_overwrites_existing_output(isolated_cli, tmp_path, payload):
    source, output = tmp_path / "input.rtl", tmp_path / "result.asm"
    source.write_text(payload, encoding="utf-8")
    output.write_bytes(b"CLA\nHLT\n")
    result = run_cli(isolated_cli, source, output)
    assert result.returncode != 0
    assert b"MICROOP_NO_INSTRUCTION" in result.stderr
    assert output.read_bytes() == b"CLA\nHLT\n"
    output.unlink()
    result = run_cli(isolated_cli, source, output)
    assert result.returncode != 0
    assert not output.exists()


def test_actual_textbook_fixture_cli_bom_crlf(isolated_cli, tmp_path):
    source, output = tmp_path / "input.rtl", tmp_path / "result.asm"
    text = (ROOT / "examples/textbook_decoder_qualified.rtl").read_text(encoding="utf-8-sig")
    expected = (ROOT / "examples/textbook_decoder_qualified.asm").read_text(encoding="utf-8-sig")
    source.write_bytes(text.replace("\n", "\r\n").encode("utf-8-sig"))
    result = run_cli(isolated_cli, source, output)
    assert result.returncode == 0, result.stderr
    assert output.read_text(encoding="utf-8").splitlines() == expected.splitlines()
    previous = output.read_bytes()
    source.write_text("D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0", encoding="utf-8")
    result = run_cli(isolated_cli, source, output)
    assert result.returncode != 0
    assert output.read_bytes() == previous


def test_cli_refuses_same_file_and_hardlinked_output(isolated_cli, tmp_path):
    source, alias = tmp_path / "input.rtl", tmp_path / "alias.asm"
    original = "AC ← 0\nS ← 0\n".encode("utf-8")
    source.write_bytes(original)
    result = run_cli(isolated_cli, source, source)
    assert result.returncode != 0
    assert source.read_bytes() == original
    os.link(source, alias)
    result = run_cli(isolated_cli, source, alias)
    assert result.returncode != 0
    assert b"Input and output must be different files" in result.stderr
    assert source.read_bytes() == alias.read_bytes() == original
