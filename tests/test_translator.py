import subprocess
import sys
from pathlib import Path

import pytest
from rtl_translator import translate


@pytest.mark.parametrize("rtl,asm", [
    ("AC ← M[100]", "LDA 100"),
    ("AC=AC+M[101]", "ADD 101"),
    ("M[102] <- AC", "STA 102"),
    ("AC ← AC ∧ M[100]", "AND 100"),
    ("AC=AC&M[a]", "AND 00A"),
    ("AC=0", "CLA"),
    ("AC=AC+1", "INC"),
    ("AC=¬AC", "CMA"),
    ("AC=~AC", "CMA"),
    ("PC=fff", "BUN FFF"),
    ("S=0", "HLT"),
    ("  ac   <-  m [ 0 ]  ; comment", "LDA 000"),
])
def test_rules(rtl, asm):
    result = translate(rtl)
    assert result.ok and result.assembly == asm


@pytest.mark.parametrize("rtl", ["AR=PC", "A C=0", "AC=M[1 0]", "AC=M[1G]", "AC=M[1000]", "AC=AC+2", "AC=M[100] junk", "AC=M[-1]"])
def test_rejection(rtl):
    result = translate(rtl)
    assert not result.ok
    with pytest.raises(ValueError):
        _ = result.assembly



@pytest.mark.parametrize("prefix", ["", "T0: ", "t 0 : ", "T1: "])
def test_timing_prefix_is_optional(prefix):
    result = translate(prefix + "AC ← 0")
    assert result.ok
    assert result.assembly == "CLA"


def test_add_store_microprogram_with_timing_labels():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: AC ← AC + DR
T5: M[AR] ← AC
T6: SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X\nSTA X"


def test_add_store_microprogram_without_timing_labels():
    source = """AR ← PC
IR ← M[AR], PC ← PC + 1
AR ← IR(0-11)
DR ← M[AR]
AC ← AC + DR
M[AR] ← AC
SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X\nSTA X"


def test_timing_label_does_not_hide_invalid_rtl():
    result = translate("T0: AR ← PC")
    assert not result.ok
    assert result.diagnostics[0].code == "UNSUPPORTED_MICROOP"



def test_forward_reverse_forward_roundtrip_mixed_program():
    from mano.translation.asm_to_rtl import reverse_translate
    assembly = """LDA 000
ADD ABC I
STA FFF
BUN 010
BSA 011 I
ISZ 012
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


def test_reverse_rejects_partial_program_atomically():
    from mano.translation.asm_to_rtl import reverse_translate
    result = reverse_translate("CLA\nLDA 1000\nHLT")
    assert not result.ok
    assert result.rtl == ""
    assert result.errors[0].line == 2


def test_roundtrip_all_memory_instructions_and_address_boundaries():
    from mano.translation.asm_to_rtl import reverse_translate
    for mnemonic in ("AND", "ADD", "LDA", "STA", "BUN", "BSA", "ISZ"):
        for address in ("000", "001", "ABC", "FFF"):
            for indirect in (False, True):
                suffix = " I" if indirect else ""
                source = f"{mnemonic} {address}{suffix}"
                reverse = reverse_translate(source)
                assert reverse.ok, source
                forward = translate(reverse.rtl)
                assert forward.ok, source
                assert forward.assembly == source



def test_mapping_and_error_position():
    result = translate("# header\r\nAC=0\r\n\r\n  AC=M[1000]\nS=0")
    assert [i.line for i in result.instructions] == [2, 5]
    error = result.diagnostics[0]
    assert (error.line, error.column, error.code) == (4, 8, "ADDRESS_RANGE")


def test_empty():
    assert translate("\n# comment\n; comment").assembly == ""


def test_cli(tmp_path):
    script = Path(__file__).resolve().parents[1] / "rtl_translator.py"
    source, output = tmp_path / "input.rtl", tmp_path / "output.asm"
    source.write_text("AC ← M[100]\nAC=AC+M[101]\nM[102]=AC\nS=0", encoding="utf-8-sig")
    command = [sys.executable, str(script), str(source), "-o", str(output)]
    assert subprocess.run(command, capture_output=True).returncode == 0
    expected = "LDA 100\nADD 101\nSTA 102\nHLT\n"
    assert output.read_text() == expected
    source.write_text("AR=PC", encoding="utf-8")
    assert subprocess.run(command, capture_output=True).returncode == 1
    assert output.read_text() == expected
    assert subprocess.run([sys.executable, str(script), str(source), "-o", str(source)], capture_output=True).returncode == 1


def test_add_store_microprogram_keeps_real_source_line_mapping():
    source = """# comment

T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: AC ← AC + DR
T5: M[AR] ← AC
T6: SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert [(item.line, item.assembly) for item in result.instructions] == [
        (7, "ADD X"), (8, "STA X")
    ]


@pytest.mark.parametrize("rtl", [
    "DR ← AC",
    "AC ← AC + DR",
    "AC ← AC AND DR",
    "PC ← PC + 1",
    "AR ← IR(0-11)",
    "E ← AC(15)",
])
def test_internal_microoperations_get_specific_diagnostic(rtl):
    result = translate(rtl)
    assert not result.ok
    assert result.diagnostics[0].code == "UNSUPPORTED_MICROOP"
    assert "not a standalone" in result.diagnostics[0].message


@pytest.mark.parametrize("rtl,assembly", [
    ("AC ← M[X]", "LDA X"),
    ("AC ← AC + M[LOOP]", "ADD LOOP"),
    ("M[VALUE] ← AC", "STA VALUE"),
    ("PC ← START", "BUN START"),
    ("M[COUNT] ← M[COUNT] + 1, IF M[COUNT] = 0 THEN PC ← PC + 1", "ISZ COUNT"),
])
def test_symbolic_rtl_operands(rtl, assembly):
    result = translate(rtl)
    assert result.ok
    assert result.assembly == assembly


def test_symbolic_labels_are_distinct_from_overwidth_hex_addresses():
    valid = translate("AC ← M[LOOP]")
    assert valid.ok and valid.assembly == "LDA LOOP"
    for token in ("1000", "FFFF", "FACE"):
        invalid = translate(f"AC ← M[{token}]")
        assert not invalid.ok
        assert invalid.diagnostics[0].code == "ADDRESS_RANGE"
