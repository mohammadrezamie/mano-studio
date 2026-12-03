"""Textbook decoder-qualified Mano microoperation acceptance matrix."""
from __future__ import annotations
import re
from pathlib import Path
import pytest
from rtl_translator import translate

ROOT = Path(__file__).resolve().parents[1]

def memory_fragment(decoder: int) -> str:
    blocks = {
        0: ["D0T4: DR ← M[AR]", "D0T5: AC ← AC ∧ DR, SC ← 0"],
        1: ["D1T4: DR ← M[AR]", "D1T5: AC ← AC + DR, E ← Cout, SC ← 0"],
        2: ["D2T4: DR ← M[AR]", "D2T5: AC ← DR, SC ← 0"],
        3: ["D3T4: M[AR] ← AC, SC ← 0"],
        4: ["D4T4: PC ← AR, SC ← 0"],
        5: ["D5T4: M[AR] ← PC, AR ← AR + 1", "D5T5: PC ← AR, SC ← 0"],
        6: ["D6T4: DR ← M[AR]", "D6T5: DR ← DR + 1", "D6T6: M[AR] ← DR, IF (DR = 0) THEN PC ← PC + 1, SC ← 0"],
    }
    return "\n".join(blocks[decoder])

MEMORY_EXPECTED = {0:"AND X",1:"ADD X",2:"LDA X",3:"STA X",4:"BUN X",5:"BSA X",6:"ISZ X"}

@pytest.mark.parametrize("decoder,expected", MEMORY_EXPECTED.items())
def test_all_seven_decoder_qualified_memory_execution_fragments(decoder, expected):
    result = translate(memory_fragment(decoder))
    assert result.ok, result.diagnostics
    assert result.assembly == expected

@pytest.mark.parametrize("decoder", range(7))
def test_decoder_qualified_memory_fragments_accept_space_between_d_and_t(decoder):
    source = re.sub(r"^D([0-6])T", r"D\1 T", memory_fragment(decoder), flags=re.MULTILINE)
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == MEMORY_EXPECTED[decoder]

@pytest.mark.parametrize("mnemonic,rtl", [
    ("CLA","AC ← 0"),("CLE","E ← 0"),("CMA","AC ← AC'"),("CME","E ← E'"),
    ("CIR","AC ← SHR AC, AC(15) ← E, E ← AC(0)"),
    ("CIL","AC ← SHL AC, AC(0) ← E, E ← AC(15)"),
    ("INC","AC ← AC + 1"),("SPA","IF AC(15) = 0 THEN PC ← PC + 1"),
    ("SNA","IF AC(15) = 1 THEN PC ← PC + 1"),("SZA","IF AC = 0 THEN PC ← PC + 1"),
    ("SZE","IF E = 0 THEN PC ← PC + 1"),("HLT","S ← 0"),
])
def test_all_twelve_register_reference_instructions_use_d7_i_complement(mnemonic, rtl):
    result = translate(f"D7 I' T3: {rtl}, SC ← 0")
    assert result.ok, result.diagnostics
    assert result.assembly == mnemonic

@pytest.mark.parametrize("mnemonic,rtl", [
    ("INP","AC(0-7) ← INPR, FGI ← 0"),("OUT","OUTR ← AC(0-7), FGO ← 0"),
    ("SKI","IF FGI = 1 THEN PC ← PC + 1"),("SKO","IF FGO = 1 THEN PC ← PC + 1"),
    ("ION","IEN ← 1"),("IOF","IEN ← 0"),
])
def test_all_six_io_instructions_use_d7_i_control_group(mnemonic, rtl):
    result = translate(f"D7 I T3: {rtl}, SC ← 0")
    assert result.ok, result.diagnostics
    assert result.assembly == mnemonic

@pytest.mark.parametrize("mnemonic,rtl", [
    ("CIR","AC(0-14) ← AC(1-15), AC(15) ← E, E ← AC(0)"),
    ("CIL","AC(1-15) ← AC(0-14), AC(0) ← E, E ← AC(15)"),
])
def test_textbook_register_rotations_accept_parallel_slice_form(mnemonic, rtl):
    result = translate(f"D7 I' T3: {rtl}, SC ← 0")
    assert result.ok, result.diagnostics
    assert result.assembly == mnemonic

def test_decoder_qualified_register_and_io_groups_cannot_be_confused():
    a = translate("D7 I T3: AC ← 0, SC ← 0")
    b = translate("D7 I' T3: IEN ← 1, SC ← 0")
    assert not a.ok and any(d.code == "MICROOP_CONTROL_GROUP_MISMATCH" for d in a.diagnostics)
    assert not b.ok and any(d.code == "MICROOP_CONTROL_GROUP_MISMATCH" for d in b.diagnostics)

def _full_memory_program(decoder: int, indirect: bool) -> str:
    lines = [
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
    ]
    if indirect:
        lines.append("D7' I T3: AR ← M[AR]")
    lines.extend(memory_fragment(decoder).splitlines())
    return "\n".join(lines)

@pytest.mark.parametrize("decoder", range(7))
@pytest.mark.parametrize("indirect", [False, True])
def test_complete_fetch_decode_and_memory_execution_direct_and_indirect(decoder, indirect):
    result = translate(_full_memory_program(decoder, indirect))
    assert result.ok, result.diagnostics
    expected = MEMORY_EXPECTED[decoder].replace(" X", " I X") if indirect else MEMORY_EXPECTED[decoder]
    assert result.assembly == expected

def test_i_bit_alone_does_not_make_a_memory_instruction_indirect():
    result = translate(_full_memory_program(2, False))
    assert result.ok, result.diagnostics
    assert result.assembly == "LDA X"

@pytest.mark.parametrize("prefix", ["D2T4","D2 T4","d2t4","D₂T₄","D2T4 "])
def test_decoder_prefix_whitespace_case_and_unicode_subscript_variants(prefix):
    result = translate(f"{prefix}: DR ← M [ AR ]\nD2T5: AC←DR, SC<=0")
    assert result.ok, result.diagnostics
    assert result.assembly == "LDA X"

def test_decoder_prefix_supports_tabs_unicode_prime_and_comments():
    result = translate("d7\tI′\tT3:\tAC ← 0, SC ← 0 // register-reference group")
    assert result.ok, result.diagnostics
    assert result.assembly == "CLA"

def test_separate_physical_lines_with_same_decoder_timing_are_parallel():
    result = translate("\n".join([
        "D1T4: DR ← M[AR]", "D1T5: AC ← AC + DR",
        "D1T5: E ← Cout", "D1T5: SC ← 0",
    ]))
    assert result.ok, result.diagnostics
    assert result.assembly == "ADD X"

@pytest.mark.parametrize("source", [
    "D0T4: DR ← M[AR]\nD1T5: AC ← AC AND DR, SC ← 0",
    "D0T4: DR ← M[AR]\nD0T5: AC ← AC + DR, E ← Cout, SC ← 0",
    "D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0",
    "D5T4: M[AR] ← PC\nD5T5: AR ← AR + 1, PC ← AR, SC ← 0",
    "D6T4: DR ← M[AR]\nD6T5: DR ← DR + 1, M[AR] ← DR\nD6T6: IF DR = 0 THEN PC ← PC + 1, SC ← 0",
    "D0T4: DR ← M[AR]\nD0T5: AC ← AC AND DR",
])
def test_invalid_or_incomplete_decoder_microprograms_never_export_assembly(source):
    result = translate(source)
    assert not result.ok
    with pytest.raises(ValueError, match="Translation contains errors"):
        _ = result.assembly

def test_invalid_indirect_control_qualifier_is_not_treated_as_pointer_fetch():
    source = "\n".join([
        "T0: AR ← PC", "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
        "D7' I' T3: AR ← M[AR]", "D2T4: DR ← M[AR]", "D2T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    assert any(d.code in {"MICROOP_UNKNOWN_CONTROL_QUALIFIER","MICROOP_CONTROL_GROUP_MISMATCH"} for d in result.diagnostics)

def test_decoder_qualified_fixture_matches_expected_assembly():
    source = (ROOT / "examples/textbook_decoder_qualified.rtl").read_text(encoding="utf-8-sig")
    expected = (ROOT / "examples/textbook_decoder_qualified.asm").read_text(encoding="utf-8-sig").strip()
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == expected


def test_adjacent_decoder_execution_fragments_split_on_decoder_change():
    source = "\n".join([
        "D3T4: M[AR] ← AC, SC ← 0",
        "D4T4: PC ← AR, SC ← 0",
    ])
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "STA X\nBUN X"


def test_complete_fetch_memory_sequence_rejects_wrong_decoder_identity():
    source = _full_memory_program(0, False).replace("D0T5: AC", "D1T5: AC")
    result = translate(source)
    assert not result.ok
    assert any(d.code == "MICROOP_DECODER_MISMATCH" for d in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


def test_complete_fetch_memory_sequence_rejects_wrong_decoder_timing():
    source = _full_memory_program(0, False).replace("D0T5: AC", "D0T4: AC")
    result = translate(source)
    assert not result.ok
    assert any(d.code == "MICROOP_DECODER_TIMING" for d in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


def test_complete_fetch_memory_sequence_rejects_unqualified_execution_transfer():
    source = _full_memory_program(0, False).replace(
        "D0T5: AC ← AC ∧ DR, SC ← 0",
        "T5: AC ← AC ∧ DR, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert any(d.code == "MICROOP_DECODER_MISSING" for d in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize("source", [
    _full_memory_program(0, False).replace(
        "D0T5: AC ← AC ∧ DR, SC ← 0", "D0T5: AC ← AC ∧ DR"
    ),
    _full_memory_program(3, False).replace(
        "D3T4: M[AR] ← AC, SC ← 0", "D3T4: M[AR] ← AC"
    ),
])
def test_complete_decoder_qualified_memory_program_requires_sc_termination(source):
    result = translate(source)
    assert not result.ok
    assert any(d.code == "MICROOP_MISSING_TERMINATOR" for d in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize(
    "source",
    [
        "D7 I' T3: AC ← 0",
        "D7 I T3: IEN ← 1",
    ],
)
def test_decoder_qualified_register_and_io_fragments_require_sc_termination(source):
    result = translate(source)
    assert not result.ok
    assert any(d.code == "MICROOP_MISSING_TERMINATOR" for d in result.diagnostics)
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize("source", [
    "D7IT3: AC ← M[100]",
    "D7I'T3: M[100] ← AC",
    "R'T0: PC ← 100",
    "R'T1: AC ← AC + M[100]",
    "R'T0: AC ← AC + M[M[100]]",
    "R'T0: AC ← AC + M[100], SC ← 0",
    "D7'IT3: PC ← M[100]",
    "IT3: AC ← AC + M[100]",
    "D7T3: AC ← M[100]",
    "D7IT4: PC ← 100",
])
def test_control_qualifiers_never_fall_back_to_literal_shorthand(source):
    result = translate(source)
    assert not result.ok
    assert not result.instructions
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize(("source", "expected"), [
    ("T4: AC ← M[100]", "LDA 100"),
    ("T0: PC ← 100", "BUN 100"),
    ("r' t0 : ac <- ac + m[00E]", "ADD 00E"),
    ("D7IT3: IEN ← 1, SC ← 0", "ION"),
    ("D7I'T3: AC ← 0, SC ← 0", "CLA"),
    ("D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0", "LDA X"),
])
def test_shorthand_and_genuine_control_sequences_remain_recognized(source, expected):
    result = translate(source)
    assert result.ok
    assert result.assembly == expected


@pytest.mark.parametrize("decoder", ["Decode IR", "D0...D7 ← Decode IR(12-14)"])
@pytest.mark.parametrize("prefix", ["D7IT2", "D7'IT2", "D2T2", "RT2", "IT2", "R'T1"])
def test_fetch_decode_marker_rejects_execution_or_mistimed_qualifier(prefix, decoder):
    result = translate(
        f"T0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\n"
        f"{prefix}: {decoder}\nD7I'T3: AC ← 0, SC ← 0"
    )
    assert not result.ok
    assert result.instructions == ()
    assert [(entry.line, entry.code) for entry in result.diagnostics] == [
        (3, "MICROOP_CONTROL_GROUP_MISMATCH" if prefix != "R'T1" else "MICROOP_DECODER_TIMING")
    ]


@pytest.mark.parametrize("decoder", ["Decode IR", "D0...D7 ← Decode IR(12-14)"])
@pytest.mark.parametrize("prefix", ["T2", "R'T2", "R′T₂"])
def test_fetch_decode_marker_accepts_plain_and_legacy_prefixes(prefix, decoder):
    result = translate(
        f"T0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\n"
        f"{prefix}: {decoder}\nD7I'T3: AC ← 0, SC ← 0"
    )
    assert result.ok
    assert result.assembly == "CLA"
