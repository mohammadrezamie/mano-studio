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


@pytest.mark.parametrize("payload", ["", "  \n\t", "# comment only\n", "// comment only\n", "\ufeff# comment\r\n// comment\r\n"])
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


@pytest.mark.parametrize("payload", [b"\xff\xfe\x00", "AC ← 0\nAR ← PC\nS ← 0\n".encode("utf-8")])
def test_invalid_file_never_replaces_existing_output(isolated_cli, tmp_path, payload):
    source, output = tmp_path / "input.rtl", tmp_path / "result.asm"
    source.write_bytes(payload)
    previous = b"CLA\r\nHLT\r\n"
    output.write_bytes(previous)
    result = run_cli(isolated_cli, source, output)
    assert result.returncode != 0
    assert output.read_bytes() == previous
    assert source.read_bytes() == payload
    output.unlink()
    result = run_cli(isolated_cli, source, output)
    assert result.returncode != 0
    assert not output.exists()


def test_cli_refuses_missing_output_parent(isolated_cli, tmp_path):
    source = tmp_path / "input.rtl"
    source.write_text("AC ← 0", encoding="utf-8")
    destination = tmp_path / "missing" / "result.asm"
    result = run_cli(isolated_cli, source, destination)
    assert result.returncode != 0
    assert not destination.parent.exists()
    assert source.read_text(encoding="utf-8") == "AC ← 0"


def test_cli_refuses_directory_destination(isolated_cli, tmp_path):
    source = tmp_path / "input.rtl"
    source.write_text("AC ← 0", encoding="utf-8")
    destination = tmp_path / "result.asm"
    destination.mkdir()
    marker = destination / "keep.txt"
    marker.write_bytes(b"existing directory contents")
    result = run_cli(isolated_cli, source, destination)
    assert result.returncode != 0
    assert marker.read_bytes() == b"existing directory contents"


def test_cli_replaces_existing_output_via_unicode_path(isolated_cli, tmp_path):
    source, output = tmp_path / "ورودی.rtl", tmp_path / "نتیجه.asm"
    source.write_text("AC ← 0\nS ← 0", encoding="utf-8")
    output.write_bytes(b"old assembly")
    if os.name == "posix":
        output.chmod(0o640)
    result = run_cli(isolated_cli, source, output)
    assert result.returncode == 0, result.stderr
    assert output.read_bytes() == ("CLA" + os.linesep + "HLT" + os.linesep).encode()
    assert not list(tmp_path.glob(".mano-asm-*.tmp"))
    if os.name == "posix":
        assert output.stat().st_mode & 0o777 == 0o640


@pytest.mark.parametrize("operation", ["fsync", "replace"])
@pytest.mark.parametrize("existing", [False, True])
def test_cli_storage_failure_does_not_publish_partial_output(tmp_path, monkeypatch, capsys, operation, existing):
    from rtl_translator import main

    source, output = tmp_path / "input.rtl", tmp_path / "result.asm"
    source.write_text("AC ← 0\nS ← 0", encoding="utf-8")
    old_bytes = b"previous assembly"
    if existing:
        output.write_bytes(old_bytes)

    def fail(*args):
        raise OSError("injected storage failure")

    monkeypatch.setattr(os, operation, fail)
    monkeypatch.setattr(sys, "argv", ["rtl_translator.py", str(source), "-o", str(output)])
    assert main() == 1
    assert "injected storage failure" in capsys.readouterr().err
    assert not list(tmp_path.glob(".mano-asm-*.tmp"))
    if existing:
        assert output.read_bytes() == old_bytes
    else:
        assert not output.exists()
    assert source.read_text(encoding="utf-8") == "AC ← 0\nS ← 0"
