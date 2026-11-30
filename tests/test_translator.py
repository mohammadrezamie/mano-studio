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


@pytest.mark.parametrize("rtl", ["AR=PC", "A C=0", "AC=M[1 0]", "AC=M[GGG]", "AC=M[1000]", "AC=AC+2", "AC=M[100] junk", "AC=M[-1]"])
def test_rejection(rtl):
    result = translate(rtl)
    assert not result.ok
    with pytest.raises(ValueError):
        _ = result.assembly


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


def test_timed_single_fetch_block_cannot_encode_add_and_sta():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: AC ← AC + DR, E ← Cout
T5: M[AR] ← AC
T6: SC ← 0
"""
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in result.diagnostics)


def test_untimed_microoperation_sequence_has_same_translation():
    source = """AR <- PC
IR = M [ AR ], PC = PC + 1
AR ← IR ( 0 - 11 )
DR ← M[AR]
AC ← AC + DR, E ← Cout
SC ← 0
AR <- PC
IR = M [ AR ], PC = PC + 1
AR ← IR ( 0 - 11 )
M [ AR ] ← AC
SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X\nSTA X"


def test_timing_prefix_without_colon_and_textual_and_are_accepted():
    source = """T0 AR = PC
T1 IR = M[AR], PC = PC+1
T2 AR = IR(0-11)
T3 DR = M[AR]
T4 AC = AC AND DR
T5 SC = 0
T0 AR = PC
T1 IR = M[AR], PC = PC+1
T2 AR = IR(0-11)
T4 M[AR] = AC
T5 SC = 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "AND X\nSTA X"


def test_indirect_microoperation_sequence_lowers_with_prefix_I_marker():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11), I ← IR(15)
T3: AR ← M[AR]
T4: DR ← M[AR]
T5: AC ← AC + DR, E ← Cout
T6: SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD I X"


def test_microoperation_add_requires_carry_out_in_the_same_microstep():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T4: DR ← M[AR]
T5: AC ← AC + DR
T6: E ← Cout, SC ← 0
"""
    result = translate(source)
    assert not result.ok
    assert not any(item.assembly.startswith("ADD ") for item in result.instructions)
    assert any(item.code in {"MICROOP_PARTIAL_SEQUENCE", "MICROOP_NO_EQUIVALENT"}
               for item in result.diagnostics)


def test_add_carry_transfer_is_parallel_and_order_independent():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T4: DR ← M[AR]
T5: E ← Cout, AC ← AC + DR, SC ← 0
"""
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "ADD X"


def test_memory_read_and_consumer_cannot_share_a_microstep():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T4: DR ← M[AR], AC ← AC + DR, E ← Cout, SC ← 0
"""
    result = translate(source)
    assert not result.ok
    assert not any(item.assembly.startswith("ADD ") for item in result.instructions)


def test_microoperation_isz_sequence():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: DR ← DR + 1
T5: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1
T6: SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ISZ X"


def test_microoperation_bsa_sequence():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: M[AR] ← PC, AR ← AR + 1
T4: PC ← AR
T5: SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "BSA X"


def test_valid_microoperations_without_isa_equivalent_are_explained_not_misparsed():
    source = """AC ← 0
DR ← AC
AC ← AC + DR
AC ← AC AND DR
PC ← PC + 1
AR ← IR(0-11)
E ← AC(15)
"""
    result = translate(source)
    assert not result.ok
    assert result.diagnostics
    assert all(item.code == "MICROOP_NO_EQUIVALENT" for item in result.diagnostics)
    assert not any(item.code == "UNSUPPORTED_RTL" for item in result.diagnostics)
    assert any("no standalone Mano Basic Computer assembly instruction" in item.message
               for item in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


def test_microoperation_syntax_error_has_specific_diagnostic():
    result = translate("T0: DR ← UNKNOWN_REGISTER")
    assert not result.ok
    assert result.diagnostics[0].code == "MICROOP_SYNTAX"


def test_microoperation_timing_must_not_go_backwards():
    result = translate("T2: AR ← PC\nT1: IR ← M[AR]")
    assert not result.ok
    assert result.diagnostics[0].code == "MICRO_TIMING_ORDER"


def test_timed_instruction_level_shorthand_still_works():
    result = translate("T0: AC ← AC + M[100]")
    assert result.ok
    assert result.assembly == "ADD 100"


def test_single_instruction_level_cla_still_works_without_timing():
    result = translate("AC ← 0")
    assert result.ok
    assert result.assembly == "CLA"


def test_full_isa_example_still_translates_all_25_mnemonics():
    root = Path(__file__).resolve().parents[1]
    source = (root / "examples" / "full_isa.rtl").read_text(encoding="utf-8")
    result = translate(source)
    assert result.ok
    assert result.assembly.splitlines() == [
        "AND 100", "ADD 100", "LDA 100", "STA 100", "BUN 100",
        "BSA 100", "ISZ 100", "CLA", "CLE", "CMA", "CME", "CIR",
        "CIL", "INC", "SPA", "SNA", "SZA", "SZE", "HLT", "INP",
        "OUT", "SKI", "SKO", "ION", "IOF",
    ]


def test_untimed_parallel_register_clears_are_ambiguous_not_two_instructions():
    result = translate("AC ← 0, E ← 0")
    assert not result.ok
    assert result.instructions == ()
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in result.diagnostics)


def test_textual_and_in_instruction_level_rtl_is_accepted():
    result = translate("AC ← AC AND M[100]")
    assert result.ok
    assert result.assembly == "AND 100"


def test_standalone_internal_transfer_is_recognized_as_microoperation():
    result = translate("AR ← PC")
    assert not result.ok
    assert result.diagnostics[0].code == "MICROOP_NO_INSTRUCTION"
    assert "internal fetch/control" in result.diagnostics[0].message


def test_cli_translates_timed_microoperation_file(tmp_path):
    script = Path(__file__).resolve().parents[1] / "rtl_translator.py"
    source, output = tmp_path / "micro.rtl", tmp_path / "micro.asm"
    source.write_text(
        "T0: AR ← PC\n"
        "T1: IR ← M[AR], PC ← PC + 1\n"
        "T2: AR ← IR(0-11)\n"
        "T3: DR ← M[AR]\n"
        "T4: AC ← AC + DR, E ← Cout\n"
        "T5: SC ← 0\n"
        "T0: AR ← PC\n"
        "T1: IR ← M[AR], PC ← PC + 1\n"
        "T2: AR ← IR(0-11)\n"
        "T4: M[AR] ← AC\n"
        "T5: SC ← 0\n",
        encoding="utf-8",
    )
    command = [sys.executable, str(script), str(source), "-o", str(output)]
    completed = subprocess.run(command, capture_output=True, timeout=15)
    assert completed.returncode == 0, completed.stderr
    assert output.read_text(encoding="utf-8") == "ADD X\nSTA X\n"


def test_textbook_fetch_decode_and_add_sequence_includes_carry():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: D0...D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)
T4: DR ← M[AR]
T5: AC ← AC + DR, E ← Cout, SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X"


@pytest.mark.parametrize("execution,expected", [
    ("T4: DR ← M[AR]\nT5: AC ← AC AND DR, SC ← 0\n", "AND X"),
    ("T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0\n", "LDA X"),
    ("T4: M[AR] ← AC, SC ← 0\n", "STA X"),
    ("T4: PC ← AR, SC ← 0\n", "BUN X"),
])
def test_textbook_memory_reference_microoperation_patterns(execution, expected):
    fetch = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: D0...D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)
"""
    result = translate(fetch + execution)
    assert result.ok
    assert result.assembly == expected


def test_decoding_i_bit_without_pointer_fetch_stays_direct():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: D0...D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)
T4: DR ← M[AR]
T5: AC ← AC + DR, E ← Cout, SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X"


@pytest.mark.parametrize("source,expected", [
    ("T3: AC ← 0, SC ← 0", "CLA"),
    ("T3: E ← 0, SC ← 0", "CLE"),
    ("T3: AC ← AC', SC ← 0", "CMA"),
    ("T3: E ← E', SC ← 0", "CME"),
    ("T3: AC ← AC + 1, SC ← 0", "INC"),
    ("T3: IF AC(15) = 0 THEN PC ← PC + 1, SC ← 0", "SPA"),
    ("T3: IF AC(15) = 1 THEN PC ← PC + 1, SC ← 0", "SNA"),
    ("T3: IF AC = 0 THEN PC ← PC + 1, SC ← 0", "SZA"),
    ("T3: IF E = 0 THEN PC ← PC + 1, SC ← 0", "SZE"),
    ("T3: S ← 0, SC ← 0", "HLT"),
    ("T3: AC(0-7) ← INPR, FGI ← 0, SC ← 0", "INP"),
    ("T3: OUTR ← AC(0-7), FGO ← 0, SC ← 0", "OUT"),
    ("T3: IF FGI = 1 THEN PC ← PC + 1, SC ← 0", "SKI"),
    ("T3: IF FGO = 1 THEN PC ← PC + 1, SC ← 0", "SKO"),
    ("T3: IEN ← 1, SC ← 0", "ION"),
    ("T3: IEN ← 0, SC ← 0", "IOF"),
    ("T3: AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0", "CIR"),
    ("T3: AC ← SHL AC, AC(0) ← E, E ← AC(15), SC ← 0", "CIL"),
])
def test_register_reference_and_io_microoperations(source, expected):
    result = translate(source)
    assert result.ok
    assert result.assembly == expected


def test_multiple_timed_microprograms_restart_after_sc_clear():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T4: DR ← M[AR]
T5: AC ← AC + DR, E ← Cout, SC ← 0
T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T4: DR ← M[AR]
T5: AC ← DR, SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X\nLDA X"
    assert [item.line for item in result.instructions] == [5, 10]


def test_multiple_untimed_microprograms_restart_after_sc_clear():
    source = """AR ← PC
IR ← M[AR], PC ← PC + 1
AR ← IR(0-11)
DR ← M[AR]
AC ← AC + DR, E ← Cout, SC ← 0
DR ← M[200]
AC ← DR, SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X\nLDA 200"


def test_exact_mano_control_labels_subscripts_and_decoder_ellipsis():
    source = """R′T₀: AR ← PC
R′T₁: IR ← M[AR], PC ← PC + 1
R′T₂: D₀, ..., D₇ ← Decode IR(12–14), AR ← IR(0–11), I ← IR(15)
D₁T₄: DR ← M[AR]
D₁T₅: AC ← AC + DR, E ← Cout, SC ← 0
"""
    result = translate(source)
    assert result.ok
    assert result.assembly == "ADD X"


@pytest.mark.parametrize("source", [
    "AC(15) ← E",
    "AC ← SHR AC",
    "AC(0-7) ← INPR",
    "D0, ..., D7 ← Decode IR(12-14)",
    "AR ← M[AR]",
    "I ← IR(15)",
    "E ← Cout",
])
def test_untimed_partial_mano_microoperations_are_recognized(source):
    result = translate(source)
    assert not result.ok
    assert result.diagnostics
    assert all(item.code == "MICROOP_NO_EQUIVALENT" for item in result.diagnostics)


def test_single_unicode_prime_timing_label_on_instruction_shorthand():
    result = translate("R′T₀: AC ← AC + M[100]")
    assert result.ok
    assert result.assembly == "ADD 100"
