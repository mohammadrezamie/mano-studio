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

@pytest.mark.parametrize("text",["ORG 100\nHLT","LABEL, CLA","DEC 3","LDA 1000","HLT 1","LDA 1G","ADD 100 X","ADD AR","END","", "CLA\nHEX 1"])
def test_no_lossy_or_partial_import(text):
    result=reverse_translate(text)
    assert not result.ok and not result.rtl

def test_case_comments_and_line_error():
    result=reverse_translate(" ; comment\nlda a i # comment\nhlt / stop")
    assert result.ok and translate(result.rtl).assembly=="LDA 00A I\nHLT"
    result=reverse_translate("CLA\n\nBUN FFFF")
    assert not result.ok and result.errors[0].line==3


@pytest.mark.parametrize("assembly", ["ADD X", "STA X", "LDA LOOP", "BUN START", "ISZ COUNT"])
def test_symbolic_operand_roundtrip(assembly):
    result = reverse_translate(assembly)
    assert result.ok
    forward = translate(result.rtl)
    assert forward.ok
    assert forward.assembly == assembly


def test_symbolic_operands_roundtrip_through_file_cli(tmp_path):
    import subprocess
    import sys

    source = tmp_path / "symbols.asm"
    output = tmp_path / "symbols.rtl"
    source.write_text("ADD X\nSTA X\n", encoding="utf-8")
    command = [sys.executable, "-m", "mano.translation.asm_to_rtl", str(source), "-o", str(output)]
    completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0, completed.stderr
    assert translate(output.read_text(encoding="utf-8")).assembly == "ADD X\nSTA X"


def test_reverse_cli_preserves_existing_output_on_error(tmp_path):
    import subprocess
    import sys

    source = tmp_path / "invalid.asm"
    output = tmp_path / "existing.rtl"
    source.write_text("CLA\nLDA 1000\nHLT\n", encoding="utf-8")
    output.write_text("keep this\n", encoding="utf-8")
    completed = subprocess.run(
        [sys.executable, "-m", "mano.translation.asm_to_rtl", str(source), "-o", str(output)],
        capture_output=True, text=True,
    )
    assert completed.returncode == 1
    assert output.read_text(encoding="utf-8") == "keep this\n"


def test_mixed_full_isa_program_roundtrips_both_directions():
    assembly = """AND 000 I
ADD ABC
LDA FFF I
STA 100
BUN LOOP
BSA START I
ISZ COUNT
CLA
CLE
CMA
CME
CIR
CIL
INC
SPA
SNA
SZA
SZE
HLT
INP
OUT
SKI
SKO
ION
IOF
"""
    reverse = reverse_translate(assembly)
    assert reverse.ok
    forward = translate(reverse.rtl)
    assert forward.ok
    assert forward.assembly == assembly.rstrip()


def test_reverse_cli_rejects_same_input_output_path(tmp_path):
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


def test_indirect_symbolic_operand_roundtrip():
    assembly = "ADD LOOP I"
    reverse = reverse_translate(assembly)
    assert reverse.ok
    assert reverse.rtl == "AC ← AC + M[M[LOOP]]\n"
    assert translate(reverse.rtl).assembly == assembly
