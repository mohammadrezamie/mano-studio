import pytest
from mano.translation.asm_to_rtl import reverse_translate
from mano.translation.instruction_catalog import TEMPLATES,build_rtl
from rtl_translator import translate

@pytest.mark.parametrize("mnemonic",list(TEMPLATES))
def test_canonical_roundtrip(mnemonic):
    memory="{a}" in TEMPLATES[mnemonic]
    for indirect in ((False,True) if memory else (False,)):
        rtl=build_rtl(mnemonic,"ABC" if memory else "",indirect)
        result=reverse_translate(translate(rtl).assembly)
        assert result.ok and result.rtl==rtl+"\n"

@pytest.mark.parametrize("text",["ORG 100\nHLT","LABEL, CLA","DEC 3","LDA 1000","HLT 1","LDA ZZZ","ADD 100 X","END","", "CLA\nHEX 1"])
def test_no_lossy_or_partial_import(text):
    result=reverse_translate(text)
    assert not result.ok and not result.rtl

def test_case_comments_and_line_error():
    result=reverse_translate(" ; comment\nlda a i # comment\nhlt / stop")
    assert result.ok and translate(result.rtl).assembly=="LDA 00A I\nHLT"
    result=reverse_translate("CLA\n\nBUN FFFF")
    assert not result.ok and result.errors[0].line==3


def test_reverse_cli_file_roundtrip_and_invalid_output_preservation(tmp_path):
    import subprocess
    import sys

    source = tmp_path / "program.asm"
    rtl = tmp_path / "program.rtl"
    source.write_text("LDA 000\nADD ABC I\nSTA FFF\nCLA\nHLT\n", encoding="utf-8-sig")
    command = [sys.executable, "-m", "mano.translation.asm_to_rtl", str(source), "-o", str(rtl)]
    completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0, completed.stderr
    generated = rtl.read_text(encoding="utf-8")
    forward = translate(generated)
    assert forward.ok
    assert forward.assembly == "LDA 000\nADD ABC I\nSTA FFF\nCLA\nHLT"

    source.write_text("CLA\nLDA 1000\nHLT\n", encoding="utf-8")
    completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 1
    assert rtl.read_text(encoding="utf-8") == generated


def test_reverse_cli_rejects_same_input_and_output(tmp_path):
    import subprocess
    import sys

    source = tmp_path / "same.asm"
    source.write_text("CLA\n", encoding="utf-8")
    completed = subprocess.run(
        [sys.executable, "-m", "mano.translation.asm_to_rtl", str(source), "-o", str(source)],
        capture_output=True, text=True,
    )
    assert completed.returncode == 1
    assert source.read_text(encoding="utf-8") == "CLA\n"
