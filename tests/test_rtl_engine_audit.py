"""Comprehensive acceptance tests for the standalone Mano RTL compiler.

These expectations are literal and independent of the GUI instruction catalog.
"""
from __future__ import annotations

import itertools
import random
import re
from pathlib import Path

import pytest

from rtl_translator import translate


FETCH = (
    "AR ← PC",
    "IR ← M[AR], PC ← PC + 1",
    "D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
)


def _label(step: int, timed: bool) -> str:
    return f"T{step}: " if timed else ""


def _memory_program(kind: str, indirect: bool, timed: bool) -> str:
    lines = [
        _label(0, timed) + FETCH[0],
        _label(1, timed) + FETCH[1],
        _label(2, timed) + FETCH[2],
    ]
    if indirect:
        lines.append(_label(3, timed) + "AR ← M[AR]")

    if kind == "AND":
        lines += [
            _label(4, timed) + "DR ← M[AR]",
            _label(5, timed) + "AC ← AC AND DR, SC ← 0",
        ]
    elif kind == "ADD":
        lines += [
            _label(4, timed) + "DR ← M[AR]",
            _label(5, timed) + "AC ← AC + DR, E ← Cout, SC ← 0",
        ]
    elif kind == "LDA":
        lines += [
            _label(4, timed) + "DR ← M[AR]",
            _label(5, timed) + "AC ← DR, SC ← 0",
        ]
    elif kind == "STA":
        lines.append(_label(4, timed) + "M[AR] ← AC, SC ← 0")
    elif kind == "BUN":
        lines.append(_label(4, timed) + "PC ← AR, SC ← 0")
    elif kind == "BSA":
        lines += [
            _label(4, timed) + "M[AR] ← PC, AR ← AR + 1",
            _label(5, timed) + "PC ← AR, SC ← 0",
        ]
    elif kind == "ISZ":
        lines += [
            _label(4, timed) + "DR ← M[AR]",
            _label(5, timed) + "DR ← DR + 1",
            _label(6, timed) + "M[AR] ← DR, if (DR = 0) then PC ← PC + 1, SC ← 0",
        ]
    else:
        raise AssertionError(kind)
    return "\n".join(lines)


MEMORY_CASES = [
    pytest.param("AND", False, "AND X", id="TEST-001-direct-AND"),
    pytest.param("ADD", False, "ADD X", id="TEST-002-direct-ADD"),
    pytest.param("LDA", False, "LDA X", id="TEST-003-direct-LDA"),
    pytest.param("STA", False, "STA X", id="TEST-004-direct-STA"),
    pytest.param("BUN", False, "BUN X", id="TEST-005-direct-BUN"),
    pytest.param("BSA", False, "BSA X", id="TEST-006-direct-BSA"),
    pytest.param("ISZ", False, "ISZ X", id="TEST-007-direct-ISZ"),
    pytest.param("AND", True, "AND I X", id="TEST-001B-indirect-AND"),
    pytest.param("LDA", True, "LDA I X", id="TEST-008-indirect-LDA"),
    pytest.param("ADD", True, "ADD I X", id="TEST-009-indirect-ADD"),
    pytest.param("STA", True, "STA I X", id="TEST-010-indirect-STA"),
    pytest.param("BUN", True, "BUN I X", id="TEST-011-indirect-BUN"),
    pytest.param("BSA", True, "BSA I X", id="TEST-012-indirect-BSA"),
    pytest.param("ISZ", True, "ISZ I X", id="TEST-013-indirect-ISZ"),
]


@pytest.mark.parametrize("kind,indirect,expected", MEMORY_CASES)
@pytest.mark.parametrize("timed", [True, False], ids=["T-labeled", "untimed"])
def test_mano_memory_reference_microprograms(kind, indirect, expected, timed):
    result = translate(_memory_program(kind, indirect, timed))
    assert result.ok, result.diagnostics
    assert result.assembly == expected


REGISTER_CASES = [
    pytest.param("AC ← 0, SC ← 0", "CLA", id="TEST-014-CLA"),
    pytest.param("E ← 0, SC ← 0", "CLE", id="TEST-015-CLE"),
    pytest.param("AC ← AC', SC ← 0", "CMA", id="TEST-016-CMA"),
    pytest.param("E ← E', SC ← 0", "CME", id="TEST-017-CME"),
    pytest.param("E ← AC(0), AC ← shr AC, AC(15) ← E, SC ← 0", "CIR", id="TEST-018-CIR"),
    pytest.param("E ← AC(15), AC ← shl AC, AC(0) ← E, SC ← 0", "CIL", id="TEST-019-CIL"),
    pytest.param("AC ← AC + 1, SC ← 0", "INC", id="TEST-020-INC"),
    pytest.param("if (AC(15) = 0) then PC ← PC + 1, SC ← 0", "SPA", id="TEST-021-SPA"),
    pytest.param("if (AC(15) = 1) then PC ← PC + 1, SC ← 0", "SNA", id="TEST-022-SNA"),
    pytest.param("if (AC = 0) then PC ← PC + 1, SC ← 0", "SZA", id="TEST-023-SZA"),
    pytest.param("if (E = 0) then PC ← PC + 1, SC ← 0", "SZE", id="TEST-024-SZE"),
    pytest.param("S ← 0, SC ← 0", "HLT", id="TEST-025-HLT"),
]


def _register_program(operation: str, timed: bool) -> str:
    return "\n".join(
        [
            _label(0, timed) + FETCH[0],
            _label(1, timed) + FETCH[1],
            _label(2, timed) + FETCH[2],
            _label(3, timed) + operation,
        ]
    )


@pytest.mark.parametrize("operation,expected", REGISTER_CASES)
@pytest.mark.parametrize("timed", [True, False], ids=["T-labeled", "untimed"])
def test_mano_register_reference_microprograms(operation, expected, timed):
    result = translate(_register_program(operation, timed))
    assert result.ok, result.diagnostics
    assert result.assembly == expected


IO_CASES = [
    pytest.param("AC(0-7) ← INPR, FGI ← 0, SC ← 0", "INP", id="TEST-026-INP"),
    pytest.param("OUTR ← AC(0-7), FGO ← 0, SC ← 0", "OUT", id="TEST-027-OUT"),
    pytest.param("if (FGI = 1) then PC ← PC + 1, SC ← 0", "SKI", id="TEST-028-SKI"),
    pytest.param("if (FGO = 1) then PC ← PC + 1, SC ← 0", "SKO", id="TEST-029-SKO"),
    pytest.param("IEN ← 1, SC ← 0", "ION", id="TEST-030-ION"),
    pytest.param("IEN ← 0, SC ← 0", "IOF", id="TEST-031-IOF"),
]


@pytest.mark.parametrize("operation,expected", IO_CASES)
@pytest.mark.parametrize("timed", [True, False], ids=["T-labeled", "untimed"])
def test_mano_input_output_microprograms(operation, expected, timed):
    result = translate(_register_program(operation, timed))
    assert result.ok, result.diagnostics
    assert result.assembly == expected


@pytest.mark.parametrize("timed", [True, False], ids=["T-labeled", "untimed"])
def test_multiline_program_keeps_three_instruction_boundaries(timed):
    blocks = []
    for kind, execution in [
        ("LDA", ["DR ← M[AR]", "AC ← DR, SC ← 0"]),
        ("ADD", ["DR ← M[AR]", "AC ← AC + DR, E ← Cout, SC ← 0"]),
        ("STA", ["M[AR] ← AC, SC ← 0"]),
    ]:
        block = [
            _label(0, timed) + FETCH[0],
            _label(1, timed) + FETCH[1],
            _label(2, timed) + FETCH[2],
        ]
        block.extend(_label(4 + i, timed) + item for i, item in enumerate(execution))
        blocks.append("\n".join(block))
    result = translate("\n".join(blocks))
    assert result.ok, result.diagnostics
    # IR(0-11) carries no distinct symbol in the supplied source. X is the
    # documented placeholder; inventing Y and Z from instruction order is invalid.
    assert result.assembly == "LDA X\nADD X\nSTA X"


@pytest.mark.parametrize("timed", [True, False], ids=["T-labeled", "untimed"])
def test_multiline_register_sequence_is_not_merged(timed):
    first = _register_program("AC ← 0, SC ← 0", timed)
    second = _register_program("AC ← AC + 1, SC ← 0", timed)
    result = translate(first + "\n" + second)
    assert result.ok, result.diagnostics
    assert result.assembly == "CLA\nINC"


def test_TEST_033_accepts_decode_ir_shorthand_and_preserves_order():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: Decode IR
T3: AC ← 0, SC ← 0

T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: Decode IR
T3: AC ← AC + 1, SC ← 0
"""
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "CLA\nINC"


def test_TEST_034_reverse_reference_fixture_round_trips_numeric_operands():
    from mano.translation.asm_to_rtl import reverse_translate

    assembly = "LDA 100\nADD 101\nCMA\nINC\nSTA 102\nHLT\n"
    reverse = reverse_translate(assembly)
    assert reverse.ok, reverse.diagnostics
    forward = translate(reverse.rtl)
    assert forward.ok, forward.diagnostics
    assert forward.assembly.splitlines() == assembly.strip().splitlines()


CLA_FORMATS = [
    pytest.param("AC ← 0", id="01-spaced-unicode-arrow"),
    pytest.param("AC←0", id="02-no-spaces"),
    pytest.param("AC    ←    0", id="03-many-spaces"),
    pytest.param("AC\t←\t0", id="04-tabs"),
    pytest.param("T3: AC ← 0", id="05-t-label"),
    pytest.param("T 3 : AC ← 0", id="06-spaced-label"),
    pytest.param("T3 :AC←0", id="07-spaced-colon"),
    pytest.param("T3:AC    ←0", id="08-mixed-spacing"),
    pytest.param("t3: ac <- 0", id="09-lowercase-ascii-arrow"),
    pytest.param("T3: AC := 0", id="10-colon-equals"),
    pytest.param("T3: AC <= 0", id="11-less-equals-alias"),
    pytest.param("T3 : AC    ←    0  , SC ← 0", id="12-spaced-parallel-control"),
    pytest.param("T3: AC ← 0\nT3: SC ← 0", id="13-duplicate-time-step"),
    pytest.param("AC ← 0 ; SC ← 0", id="14-semicolon-separator"),
    pytest.param("AC ← 0    ,    SC ← 0", id="15-spaced-comma"),
]


@pytest.mark.parametrize("source", CLA_FORMATS)
def test_CLA_formatting_aliases_and_separators(source):
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "CLA"


@pytest.mark.parametrize(
    "source,expected",
    [
        ("AC ← AC + 1", "INC"),
        ("AC←AC+1", "INC"),
        ("AC    ←    AC    +    1", "INC"),
        ("AC\t←\tAC\t+\t1", "INC"),
        ("ac <- ac + 1", "INC"),
        ("AC := AC + 1", "INC"),
        ("AC <= AC + 1", "INC"),
        ("AC ← AC'", "CMA"),
        ("AC ← AC′", "CMA"),
        ("E ← 0", "CLE"),
        ("E←0", "CLE"),
        ("E := 0", "CLE"),
    ],
)
def test_instruction_shorthand_spacing_and_alias_matrix(source, expected):
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == expected


@pytest.mark.parametrize("source", ["AC => 0", "AC -> 0", "AC ⟵ 0", 'AC ← AC"'])
def test_unsupported_arrow_and_quotation_forms_are_rejected(source):
    result = translate(source)
    assert not result.ok
    assert result.diagnostics


@pytest.mark.parametrize(
    "source,expected",
    [
        ("AC ← M[100]", "LDA 100"),
        ("AC←M [ 100 ]", "LDA 100"),
        ("AC ← M [ M [ 100 ] ]", "LDA I 100"),
        ("AC ← AC AND M[100]", "AND 100"),
        ("AC ← AC AND M[M[100]]", "AND I 100"),
        ("AC ← AC ∧ M[M[100]]", "AND I 100"),
        ("AC ← AC ∧ M[100]", "AND 100"),
        ("AC ← AC & M[100]", "AND 100"),
        ("PC ← M [ 100 ]", "BUN I 100"),
    ],
)
def test_memory_symbol_and_operator_spacing(source, expected):
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == expected


@pytest.mark.parametrize("line_ending", ["\n", "\r\n"])
def test_line_endings_blank_lines_and_trailing_whitespace(line_ending):
    source = line_ending.join(
        [
            "  AC ← M [ 100 ]   ",
            "",
            "\tAC ← AC + M [ 101 ]\t",
            "  M [ 102 ] ← AC  ",
            "S ← 0",
            "",
        ]
    )
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "LDA 100\nADD 101\nSTA 102\nHLT"


def test_deterministic_whitespace_fuzz_for_CLA():
    spaces = ["", " ", "  ", "\t"]
    arrows = ["←", "<-", ":=", "<=", "="]
    cases = (
        f"{left}AC{middle}{arrow}{right}0{tail}"
        for left, middle, arrow, right, tail in itertools.product(
            spaces, spaces, arrows, spaces, spaces
        )
    )
    for source in cases:
        result = translate(source)
        assert result.ok, (source, result.diagnostics)
        assert result.assembly == "CLA"


@pytest.mark.parametrize(
    "source,code",
    [
        ("AC ← UNKNOWN", "MICROOP_SYNTAX"),
        ("AC ← AC +", "MICROOP_INCOMPLETE_EXPRESSION"),
        ("AR ← IR(0-20)", "MICROOP_INVALID_SLICE"),
        ("XYZ ← PC", "MICROOP_UNKNOWN_REGISTER"),
        ("AC ← AC OR DR", "MICROOP_UNSUPPORTED_OPERATOR"),
        ("DR ←", "MICROOP_INCOMPLETE_EXPRESSION"),
        ("M[AR] ←", "MICROOP_INCOMPLETE_EXPRESSION"),
        ("if AC then PC ← PC + 1", "MICROOP_INVALID_CONDITION"),
        ("T3:", "MICROOP_INCOMPLETE_STEP"),
    ],
)
def test_invalid_and_incomplete_rtl_has_specific_diagnostics(source, code):
    result = translate(source)
    assert not result.ok
    assert any(item.code == code for item in result.diagnostics), result.diagnostics
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize(
    "source",
    [
        "AR ← PC",
        "PC ← PC + 1",
        "AR ← IR(0-11)",
        "DR ← M[AR]",
        "AC ← AC + DR",
        "AC ← AC AND DR",
        "M[AR] ← AC",
    ],
)
def test_isolated_microoperations_do_not_become_fabricated_assembly(source):
    result = translate(source)
    assert not result.ok
    assert result.diagnostics
    assert not result.instructions or result.assembly == ""


def test_isolated_AC_clear_inside_incomplete_microprogram_is_not_assumed_to_be_CLA():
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
    assert any(item.code in {"MICROOP_PARTIAL_SEQUENCE", "MICROOP_NO_EQUIVALENT"} for item in result.diagnostics)


def test_out_of_order_timing_is_reported_but_gaps_are_allowed():
    valid = translate("T0: AR ← PC\nT2: IR ← M[AR]\nT10: PC ← PC + 1")
    assert not valid.ok  # Partial fetch/control sequence, not a syntax failure.
    assert all(item.code != "MICRO_TIMING_ORDER" for item in valid.diagnostics)

    invalid = translate("T2: AR ← PC\nT1: IR ← M[AR]")
    assert not invalid.ok
    assert any(item.code == "MICRO_TIMING_ORDER" for item in invalid.diagnostics)


def test_decoder_group_variants_and_spaces_are_accepted():
    variants = [
        "D0-D7 ← Decode IR(12-14)",
        "D0...D7 ← Decode IR(12-14)",
        "D0, ..., D7 ← Decode IR(12-14)",
        "D₀, ..., D₇ ← Decode IR(12–14)",
    ]
    for decoder in variants:
        source = "\n".join(
            [
                "T0: AR ← PC",
                "T1: IR ← M[AR], PC ← PC + 1",
                f"T2: {decoder}, AR ← IR ( 0 - 11 ), I ← IR(15)",
                "T4: DR ← M [ AR ]",
                "T5: AC ← AC + DR, E ← Cout, SC ← 0",
            ]
        )
        result = translate(source)
        assert result.ok, (decoder, result.diagnostics)
        assert result.assembly == "ADD X"


def test_CIR_and_CIL_are_recognized_as_simultaneous_old_value_rotates():
    cir = translate("T3: E ← AC(0), AC ← SHR AC, AC(15) ← E, SC ← 0")
    cil = translate("T3: E ← AC(15), AC ← SHL AC, AC(0) ← E, SC ← 0")
    assert cir.ok and cir.assembly == "CIR"
    assert cil.ok and cil.assembly == "CIL"


@pytest.mark.parametrize("language", ["en", "fa"])
def test_workspace_uses_same_engine_for_bilingual_import_translate_export(
    language, tmp_path, monkeypatch
):
    pytest.importorskip("PySide6")
    from PySide6.QtCore import QCoreApplication, QEvent, QSettings
    from PySide6.QtWidgets import QApplication, QFileDialog
    from shiboken6 import isValid
    from ui.workspace import Workspace

    app = QApplication.instance() or QApplication([])
    settings = QSettings(str(tmp_path / f"{language}.ini"), QSettings.Format.IniFormat)
    window = Workspace(settings)
    try:
        window.languages.setCurrentIndex(1 if language == "fa" else 0)
        source = tmp_path / f"{language}.rtl"
        output = tmp_path / f"{language}.asm"
        source.write_text("T0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\nT2: AR ← IR(0-11)\nT4: DR ← M[AR]\nT5: AC ← AC + DR, E ← Cout, SC ← 0\n", encoding="utf-8-sig")
        monkeypatch.setattr(QFileDialog, "getOpenFileName", lambda *args: (str(source), ""))
        window.open_file()
        window.run_translation()
        assert window.output.toPlainText() == "ADD X"
        monkeypatch.setattr(QFileDialog, "getSaveFileName", lambda *args: (str(output), ""))
        window.export_file()
        assert output.read_text(encoding="utf-8") == "ADD X\n"

        invalid = Path(__file__).resolve().parents[1] / "examples/non_equivalent_microoperations.rtl"
        window.editor.setPlainText(invalid.read_text(encoding="utf-8"))
        assert window.output.toPlainText() == ""
        assert not window.export_button.isEnabled()
        window.run_translation()
        assert not window.result.ok and window.result.instructions == ()
        assert window.table.rowCount() == len(window.result.diagnostics)
        row = next(index for index, error in enumerate(window.result.diagnostics) if error.line == 8)
        assert window.table.item(row, 0).text() == "8"
        assert int(window.table.item(row, 1).text()) >= 1
        assert window.table.item(row, 2).text() == "MICROOP_NO_EQUIVALENT"
        help_text = window.table.item(row, 3).text()
        from ui.strings import HELP

        diagnostic = window.result.diagnostics[row]
        assert help_text == diagnostic.message + "\n" + HELP[diagnostic.code][language == "fa"]
        if language == "fa":
            assert "ریزعملیات" in help_text
        else:
            assert "no standalone Basic Computer instruction" in help_text
    finally:
        window.editor.document().setModified(False)
        window.close()
        window.deleteLater()
        QCoreApplication.sendPostedEvents(window, QEvent.Type.DeferredDelete)
        assert not isValid(window)
        app.processEvents()


def _with_fetch(*execution_lines):
    return "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
        *execution_lines,
    ])


def test_ISZ_rejects_read_and_increment_in_the_same_microstep():
    source = _with_fetch(
        "T4: DR ← M[AR], DR ← DR + 1",
        "T5: M[AR] ← DR, if (DR = 0) then PC ← PC + 1, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert any(item.code == "MICROOP_CONFLICTING_ASSIGNMENT" for item in result.diagnostics)


def test_ISZ_rejects_increment_and_write_in_the_same_microstep():
    source = _with_fetch(
        "T4: DR ← M[AR]",
        "T5: DR ← DR + 1, M[AR] ← DR",
        "T6: if (DR = 0) then PC ← PC + 1, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_ISZ_accepts_parallel_write_and_zero_test_in_either_text_order():
    source = _with_fetch(
        "T4: DR ← M[AR]",
        "T5: DR ← DR + 1",
        "T6: if (DR = 0) then PC ← PC + 1, M[AR] ← DR, SC ← 0",
    )
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "ISZ X"


def test_BSA_rejects_branch_in_the_same_microstep_as_AR_increment():
    source = _with_fetch(
        "T4: M[AR] ← PC, AR ← AR + 1, PC ← AR, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_BSA_requires_a_later_branch_microstep():
    source = _with_fetch(
        "T4: M[AR] ← PC, AR ← AR + 1",
        "T5: PC ← AR, SC ← 0",
    )
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "BSA X"


def test_fetch_and_address_decode_must_precede_execution():
    source = "\n".join([
        "T0: IR ← M[AR], PC ← PC + 1",
        "T1: AR ← PC",
        "T2: AR ← IR(0-11)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_memory_read_cannot_share_the_address_load_microstep():
    source = _with_fetch(
        "T2: DR ← M[AR]",
        "T4: AC ← DR, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_indirect_pointer_must_be_resolved_before_memory_read():
    source = _with_fetch(
        "T3: DR ← M[AR]",
        "T4: AR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    )
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_untimed_parallel_writes_to_same_destination_are_rejected():
    result = translate("AC ← 0, AC ← 1")
    assert not result.ok
    assert any(item.code == "MICROOP_CONFLICTING_ASSIGNMENT" for item in result.diagnostics)


def test_indirect_assembly_operand_uses_prefix_I_convention():
    result = translate("AC ← M[M[100]]")
    assert result.ok
    assert result.assembly == "LDA I 100"


def test_untimed_semicolon_creates_a_sequential_group_not_parallel_assignments():
    result = translate("AC ← 0 ; AC ← 1")
    assert not result.ok
    assert all(item.code != "MICROOP_CONFLICTING_ASSIGNMENT" for item in result.diagnostics)


def test_semicolon_comment_containing_SC_does_not_end_a_microprogram():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: AR ← IR(0-11)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR ; explanatory comment: SC ← 0",
        "T6: SC ← 0",
    ])
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "LDA X"


def test_time_label_overrides_semicolon_groups_for_parallel_microoperations():
    source = _with_fetch(
        "T4: DR ← M[AR]",
        "T5: DR ← DR + 1",
        "T6: if (DR = 0) then PC ← PC + 1 ; M[AR] ← DR, SC ← 0",
    )
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "ISZ X"


def test_deterministic_malformed_input_fuzz_never_crashes_the_engines():
    from mano.architecture.assembler import assemble
    from mano.translation.asm_to_rtl import reverse_translate

    rng = random.Random(20261130)
    alphabet = (
        "ACDRPIMSEFGT0123456789XYZ_ ←<-:=,;[]()'′∧&+*/-#"
        " \t\n\rفارسی₀₁₂₃—"
    )
    for _ in range(600):
        source = "".join(rng.choice(alphabet) for _ in range(rng.randrange(0, 120)))
        result = translate(source)
        assert isinstance(result.ok, bool)
        asm_result = assemble(source)
        assert isinstance(asm_result.ok, bool)
        reverse_result = reverse_translate(source)
        assert isinstance(reverse_result.ok, bool)


def test_many_instruction_blocks_preserve_order_without_merging():
    blocks = []
    expected = []
    for index in range(40):
        mnemonic = "CLA" if index % 2 == 0 else "INC"
        rtl = "AC ← 0" if mnemonic == "CLA" else "AC ← AC + 1"
        blocks.append("\n".join([
            "T0: AR ← PC",
            "T1: IR ← M[AR], PC ← PC + 1",
            "T2: Decode IR",
            f"T3: {rtl}, SC ← 0",
        ]))
        expected.append(mnemonic)
    result = translate("\n".join(blocks))
    assert result.ok, result.diagnostics
    assert result.assembly.splitlines() == expected


def test_one_microprogram_block_cannot_encode_multiple_independent_opcodes():
    source = "T3: AC ← 0, E ← 0, SC ← 0"
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in result.diagnostics)


def test_two_register_reference_instructions_need_two_microprogram_blocks():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: Decode IR",
        "T3: AC ← 0, SC ← 0",
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: Decode IR",
        "T3: E ← 0, SC ← 0",
    ])
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "CLA\nCLE"


def test_instruction_level_comma_does_not_create_two_parallel_opcodes():
    parallel = translate("AC ← 0, E ← 0")
    assert not parallel.ok
    assert parallel.instructions == ()
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in parallel.diagnostics)

    sequential = translate("AC ← 0 ; E ← 0")
    assert sequential.ok, sequential.diagnostics
    assert sequential.assembly == "CLA\nCLE"


def test_memory_decode_marker_must_share_address_decode_microstep():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: AR ← IR(0-11)",
        "T3: D0-D7 ← Decode IR(12-14)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_I_bit_load_must_share_address_decode_microstep():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11)",
        "T3: I ← IR(15)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


@pytest.mark.parametrize(
    "source",
    [
        "PC ← PC + 1", "pc<-pc+1", "PC := PC+1", "PC\t<=\tPC\t+\t1",
        "AR ← IR(0-11)", "ar<-ir ( 0 - 11 )", "AR := IR[0:11]", "AR\t<=\tIR\t[\t0:11\t]",
        "DR ← M[AR]", "dr<-m [ ar ]", "DR := M [ AR ]", "DR\t<=\tM\t[\tAR\t]",
        "AC ← AC AND DR", "ac<-ac and dr", "AC := AC ∧ DR", "AC\t<=\tAC\t&\tDR",
        "M[AR] ← AC", "M [ AR ] <- AC", "M[AR] := AC", "M\t[\tAR\t]\t<=\tAC",
    ],
)
def test_internal_transfer_format_variants_are_never_promoted_to_opcodes(source):
    result = translate(source)
    assert not result.ok, (source, result.assembly if result.ok else result.diagnostics)
    assert result.instructions == ()


def test_out_of_order_time_labels_are_reported_without_guessing_assembly():
    result = translate("T3: AC ← 0\nT2: SC ← 0")
    assert not result.ok
    assert result.instructions == ()
    assert any(item.code == "MICRO_TIMING_ORDER" for item in result.diagnostics)


@pytest.mark.parametrize("label", ["T10", "T 10", "t10", "T 0", "T1"])
def test_noncanonical_time_label_spellings_are_parsed_not_misread_as_syntax(label):
    result = translate(f"{label}: AR ← PC")
    assert not result.ok
    assert result.instructions == ()
    assert all(item.code != "MICROOP_SYNTAX" for item in result.diagnostics)


def test_partial_fetch_prefix_without_T0_is_not_promoted_to_an_instruction():
    source = "\n".join([
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: AR ← IR(0-11)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert result.instructions == ()
    assert any(item.code == "MICROOP_PARTIAL_SEQUENCE" for item in result.diagnostics)


def test_same_time_operations_after_SC_on_another_line_remain_one_instruction_block():
    source = "T3: AC ← 0, SC ← 0\n\n# still the same T3 microstep\nT3: E ← 0"
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in result.diagnostics)


@pytest.mark.parametrize(
    "source",
    [
        "E ← AC(0); AC ← shr AC; AC(15) ← E; SC ← 0",
        "E ← AC(15); AC ← shl AC; AC(0) ← E; SC ← 0",
    ],
)
def test_circular_shift_transfers_must_be_one_parallel_group(source):
    result = translate(source)
    assert not result.ok
    assert result.instructions == ()


def test_documented_add_store_examples_use_separate_instruction_blocks():
    root = Path(__file__).resolve().parents[1]
    for name in ("add_store_timed.rtl", "add_store_untimed.rtl"):
        result = translate((root / "examples" / name).read_text(encoding="utf-8"))
        assert result.ok, (name, result.diagnostics)
        assert result.assembly == "ADD X\nSTA X"


def test_full_isa_documentation_example_translates_all_25_instruction_families():
    root = Path(__file__).resolve().parents[1]
    source = (root / "examples" / "full_isa.rtl").read_text(encoding="utf-8")
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly.splitlines() == [
        "AND 100", "ADD 100", "LDA 100", "STA 100", "BUN 100",
        "BSA 100", "ISZ 100", "CLA", "CLE", "CMA", "CME", "CIR",
        "CIL", "INC", "SPA", "SNA", "SZA", "SZE", "HLT", "INP",
        "OUT", "SKI", "SKO", "ION", "IOF",
    ]


def test_simple_add_program_example_preserves_instruction_order_and_halt():
    root = Path(__file__).resolve().parents[1]
    source = (root / "examples" / "add.rtl").read_text(encoding="utf-8")
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly.splitlines() == ["LDA 100", "ADD 101", "STA 102", "HLT"]


def test_non_equivalent_microoperations_example_never_fabricates_opcodes():
    root = Path(__file__).resolve().parents[1]
    source = (root / "examples" / "non_equivalent_microoperations.rtl").read_text(encoding="utf-8")
    result = translate(source)
    assert result.instructions == ()
    assert result.diagnostics


@pytest.mark.parametrize(
    "source,expected",
    [
        ("AC ← 0; M[100] ← PC, PC ← 100 + 1", "CLA\nBSA 100"),
        ("IF E = 0 THEN PC ← PC+1; AC ← 0", "SZE\nCLA"),
        ("AC ← 0; M[100] ← M[100]+1, IF M[100]=0 THEN PC←PC+1", "CLA\nISZ 100"),
        ("AC ← 0; AC(0-7) ← INPR, FGI ← 0", "CLA\nINP"),
        ("E ← 0; E:AC ← CIR(E:AC)", "CLE\nCIR"),
    ],
)
def test_sequential_shorthand_keeps_physical_order_on_the_same_line(source, expected):
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == expected


@pytest.mark.parametrize(
    "source,error_line",
    [
        ("PC ← M[M[123]]", 1),
        ("T3: PC ← M[M[123]]", 1),
        (_with_fetch("T3: PC ← PC+1", "T4: DR ← M[AR]", "T5: AC ← DR, SC ← 0"), 4),
        (_with_fetch("T3: AR ← M[AR]", "T4: AR ← M[AR]", "T5: DR ← M[AR]", "T6: AC ← DR, SC ← 0"), 5),
        (_with_fetch("T3: AR ← M[AR], AC ← 0, SC ← 0"), 4),
        (_with_fetch("T4: DR ← M[123]", "T5: AC ← DR, SC ← 0"), 4),
        ("T0: Decode IR, AC ← M[100]", 1),
    ],
)
def test_extra_machine_side_effects_or_unbound_context_cannot_be_exported(source, error_line):
    result = translate(source)
    assert not result.ok
    assert any(item.line == error_line for item in result.diagnostics)
    with pytest.raises(ValueError, match="contains errors"):
        result.assembly


@pytest.mark.parametrize("source", ["AC ← 0,", "AC ← 0,,E←0", "AC ← 0, ; trailing comment", "T3: ,AC ← 0"])
def test_a_comma_must_separate_two_transfers(source):
    result = translate(source)
    assert not result.ok
    assert any(item.code == "MICROOP_SYNTAX" and item.line == 1 for item in result.diagnostics)


@pytest.mark.parametrize("source,code", [
    ("T" + "9" * 5000 + ": AC←0", "MICROOP_SYNTAX"),
    ("AC(" + "9" * 5000 + ")←0", "MICROOP_INVALID_SLICE"),
])
def test_oversized_decimal_tokens_return_a_diagnostic(source, code):
    result = translate(source)
    assert not result.ok
    assert any(item.code == code and item.line == 1 and item.column > 0 for item in result.diagnostics)


def test_unicode_timing_labels_share_boundaries_and_utf8_bom_is_accepted():
    assert translate("\ufeffT₃: AC ← 0").assembly == "CLA"
    result = translate("T3: AC ← 0, SC ← 0\nT₃: E ← 0")
    assert not result.ok
    assert any(item.code == "MICROOP_AMBIGUOUS_SEQUENCE" for item in result.diagnostics)


@pytest.mark.parametrize(
    "operand_rtl,expected_word",
    [
        ("AC←AC AND M[{mem}]", 0x0000),
        ("AC←AC+M[{mem}]", 0x1000),
        ("AC←M[{mem}]", 0x2000),
        ("M[{mem}]←AC", 0x3000),
        ("PC←{target}", 0x4000),
        ("M[{mem}]←PC,PC←{target}+1", 0x5000),
        ("M[{mem}]←M[{mem}]+1,IF M[{mem}]=0 THEN PC←PC+1", 0x6000),
    ],
)
@pytest.mark.parametrize("address", ["000", "a2f", "FFF"])
@pytest.mark.parametrize("indirect", [False, True])
def test_memory_templates_assemble_to_literal_mano_words(operand_rtl, expected_word, address, indirect):
    from mano.architecture.assembler import assemble

    operand = f"M[{address}]" if indirect else address
    source = operand_rtl.format(mem=operand, target=operand)
    result = translate(source)
    assert result.ok, result.diagnostics
    assembled = assemble(result.assembly)
    assert assembled.ok, assembled.errors
    assert assembled.words == {0: expected_word | int(address, 16) | (0x8000 if indirect else 0)}
    assert (" I " in result.assembly) == indirect


def test_documented_opcodes_encode_and_explicit_label_resolves_the_placeholder():
    from mano.architecture.assembler import assemble

    root = Path(__file__).resolve().parents[1]
    source = (root / "examples" / "full_isa.rtl").read_text(encoding="utf-8")
    result = translate(source)
    expected = [
        0x0100, 0x1100, 0x2100, 0x3100, 0x4100, 0x5100, 0x6100,
        0x7800, 0x7400, 0x7200, 0x7100, 0x7080, 0x7040, 0x7020,
        0x7010, 0x7008, 0x7004, 0x7002, 0x7001, 0xF800, 0xF400,
        0xF200, 0xF100, 0xF080, 0xF040,
    ]
    assert assemble(result.assembly).words == dict(enumerate(expected))
    source = _memory_program("LDA", indirect=True, timed=True)
    result = translate(source)
    assert result.assembly == "LDA I X"
    assert not assemble(result.assembly).ok
    assert assemble(result.assembly + "\nORG 321\nX, HEX 0007").words == {0: 0xA321, 0x321: 7}


def test_mixed_timing_uses_source_order_without_assuming_parallelism():
    source = "T0: AR←PC\nT1: IR←M[AR], PC←PC+1\nAR←IR(0-11)\nT4: DR←M[AR]\nAC←DR, SC←0"
    assert translate(source).assembly == "LDA X"


def test_exact_classroom_read_add_store_example_diagnoses_unproven_conversion():
    source = """T0: AR ← PC
T1: IR ← M[AR], PC ← PC + 1
T2: AR ← IR(0-11)
T3: DR ← M[AR]
T4: AC ← AC + DR
T5: M[AR] ← AC
T6: SC ← 0"""
    result = translate(source)
    assert not result.ok
    assert {(error.line, error.code) for error in result.diagnostics} >= {
        (4, "MICROOP_PARTIAL_SEQUENCE"), (5, "MICROOP_NO_EQUIVALENT")
    }
    with pytest.raises(ValueError, match="contains errors"):
        result.assembly


def _textbook_memory_program(mnemonic: str, indirect: bool = True) -> str:
    prefix = [
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
    ]
    if indirect:
        prefix.append("T3: IF I = 1 THEN AR ← M[AR]")
    if mnemonic == "AND":
        body = ["T4: DR ← M[AR]", "T5: AC ← AC AND DR, SC ← 0"]
    elif mnemonic == "ADD":
        body = ["T4: DR ← M[AR]", "T5: AC ← AC + DR, E ← Cout, SC ← 0"]
    elif mnemonic == "LDA":
        body = ["T4: DR ← M[AR]", "T5: AC ← DR, SC ← 0"]
    elif mnemonic == "STA":
        body = ["T4: M[AR] ← AC, SC ← 0"]
    elif mnemonic == "BUN":
        body = ["T4: PC ← AR, SC ← 0"]
    elif mnemonic == "BSA":
        body = ["T4: M[AR] ← PC, AR ← AR + 1", "T5: PC ← AR, SC ← 0"]
    elif mnemonic == "ISZ":
        body = [
            "T4: DR ← M[AR]",
            "T5: DR ← DR + 1",
            "T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0",
        ]
    else:
        raise AssertionError(mnemonic)
    return "\n".join(prefix + body)


@pytest.mark.parametrize("mnemonic", ["AND", "ADD", "LDA", "STA", "BUN", "BSA", "ISZ"])
def test_textbook_conditional_indirect_pointer_fetch_for_all_memory_instructions(mnemonic):
    result = translate(_textbook_memory_program(mnemonic, indirect=True))
    assert result.ok, result.diagnostics
    assert result.assembly == f"{mnemonic} I X"


@pytest.mark.parametrize("mnemonic", ["AND", "ADD", "LDA", "STA", "BUN", "BSA", "ISZ"])
def test_textbook_direct_path_does_not_fetch_indirect_pointer(mnemonic):
    result = translate(_textbook_memory_program(mnemonic, indirect=False))
    assert result.ok, result.diagnostics
    assert result.assembly == f"{mnemonic} X"


def test_conditional_indirect_fetch_requires_instruction_i_bit_load():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11)",
        "T3: IF I = 1 THEN AR ← M[AR]",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize("condition", ["I = 0", "I = 1"])
def test_guarded_pointer_fetch_only_accepts_i_equal_one(condition):
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
        f"T3: IF {condition} THEN AR ← M[AR]",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    if condition == "I = 1":
        assert translate(source).ok
    else:
        result = translate(source)
        assert not result.ok
        assert result.instructions == ()


def test_guarded_indirect_pointer_fetch_must_follow_address_and_i_loads():
    source = "\n".join([
        "T0: AR ← PC",
        "T1: IR ← M[AR], PC ← PC + 1",
        "T2: IF I = 1 THEN AR ← M[AR]",
        "T3: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
        "T4: DR ← M[AR]",
        "T5: AC ← DR, SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize("mnemonic", ["AND", "ADD", "LDA", "STA", "BUN", "BSA", "ISZ"])
def test_textbook_conditional_indirect_pointer_fetch_without_timing_labels(mnemonic):
    source = re.sub(
        r"^T\d+:\s*", "", _textbook_memory_program(mnemonic, indirect=True),
        flags=re.MULTILINE,
    )
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == f"{mnemonic} I X"


def test_conditional_indirect_fetch_accepts_parentheses_spacing_and_ascii_arrow():
    source = "\n".join([
        "T0 : AR <- PC",
        "T1 : IR <- M [ AR ] , PC <- PC + 1",
        "T2 : D0-D7 <- Decode IR ( 12 - 14 ) , AR <- IR ( 0 - 11 ) , I <- IR ( 15 )",
        "T3 : IF ( I = 1 ) THEN AR <- M [ AR ]",
        "T4 : DR <- M [ AR ]",
        "T5 : AC <- DR , SC <- 0",
    ])
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == "LDA I X"


@pytest.mark.parametrize(
    "mnemonic,transfers",
    [
        ("CIR", ["AC(0-14) ← AC(1-15)", "AC(15) ← E", "E ← AC(0)"]),
        ("CIL", ["AC(1-15) ← AC(0-14)", "AC(0) ← E", "E ← AC(15)"]),
    ],
)
@pytest.mark.parametrize("timed", [True, False])
def test_mano_textbook_cir_cil_slice_microoperations(mnemonic, transfers, timed):
    prefix = [
        "AR ← PC",
        "IR ← M[AR], PC ← PC + 1",
        "D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)",
    ]
    if timed:
        source = "\n".join([
            "T0: " + prefix[0],
            "T1: " + prefix[1],
            "T2: " + prefix[2],
            "T3: " + ", ".join(transfers + ["SC ← 0"]),
        ])
    else:
        source = "\n".join(prefix + [", ".join(transfers + ["SC ← 0"])])
    result = translate(source)
    assert result.ok, result.diagnostics
    assert result.assembly == mnemonic


@pytest.mark.parametrize(
    "transfers",
    [
        ["AC(0-14) ← AC(1-15)", "AC(15) ← E", "E ← AC(0)"],
        ["AC(1-15) ← AC(0-14)", "AC(0) ← E", "E ← AC(15)"],
    ],
)
def test_mano_cir_cil_reject_sequential_slice_assignments(transfers):
    source = "\n".join([
        "T3: " + transfers[0],
        "T4: " + transfers[1],
        "T5: " + transfers[2] + ", SC ← 0",
    ])
    result = translate(source)
    assert not result.ok
    with pytest.raises(ValueError):
        _ = result.assembly


def test_timing_labels_respect_mano_four_bit_sequence_counter():
    valid_boundary = translate("T15: AC ← 0")
    assert all(item.code != "MICROOP_SYNTAX" for item in valid_boundary.diagnostics)

    invalid = translate("T16: AC ← 0")
    assert not invalid.ok
    assert invalid.diagnostics[0].code == "MICROOP_SYNTAX"
    assert "T0 through T15" in invalid.diagnostics[0].message

    leading_zero_boundary = translate("T00015: AC ← 0")
    assert all(item.code != "MICROOP_SYNTAX" for item in leading_zero_boundary.diagnostics)


@pytest.mark.parametrize(("source", "column"), [
    ("  ſ ← 0", 3),
    ("  ıen ← 1", 3),
    ("T3: ſ ← 0, SC ← 0", 5),
    ("AC ← 0; ſ ← 0", 9),
    ("D7ıT3: IEN ← 1, SC ← 0", 3),
])
def test_unicode_case_lookalikes_never_become_mano_code(source, column):
    result = translate(source)
    assert not result.ok
    assert (result.diagnostics[0].line, result.diagnostics[0].column) == (1, column)
    assert result.diagnostics[0].code == "MICROOP_SYNTAX"
    with pytest.raises(ValueError):
        _ = result.assembly


def test_literal_unicode_notation_and_comments_remain_supported():
    result = translate("d₇i′t₃: ac <- 0, SC ← 0 ; comment ſ ı فارسی")
    assert result.ok
    assert result.assembly == "CLA"


@pytest.mark.parametrize(("source", "column"), [
    ("PC ← AC", 6),
    ("  T4: PC <- e", 13),
    ("AC ← M[AC]", 8),
    ("M[E] ← AC", 3),
    ("AC ← M[M[E]]", 10),
    ("PC ← M[AC]", 8),
    ("AC ← M [ e ]", 10),
])
def test_register_names_are_not_converted_to_absolute_addresses(source, column):
    result = translate(source)
    assert not result.ok
    assert (result.diagnostics[0].line, result.diagnostics[0].column) == (1, column)
    assert result.diagnostics[0].code == "MICROOP_SYNTAX"
    assert "zero-padded" in result.diagnostics[0].message
    with pytest.raises(ValueError):
        _ = result.assembly


@pytest.mark.parametrize(("source", "expected"), [
    ("PC ← 0AC", "BUN 0AC"),
    ("T4: PC <- 00e", "BUN 00E"),
    ("AC ← M[0AC]", "LDA 0AC"),
    ("M[00E] ← AC", "STA 00E"),
    ("AC ← M[M[00E]]", "LDA I 00E"),
    ("PC ← M[0AC]", "BUN I 0AC"),
    ("PC ← A", "BUN 00A"),
    ("PC ← DE", "BUN 0DE"),
])
def test_zero_padded_register_like_addresses_and_other_short_hex_remain_usable(source, expected):
    result = translate(source)
    assert result.ok
    assert result.assembly == expected
