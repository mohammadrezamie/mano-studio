"""Classroom acceptance: literal expected ASM, independent of the UI catalog."""
import subprocess
import sys
from pathlib import Path

import pytest

from rtl_translator import translate

## Expected strings follow the documented canonical Mano Studio output.
# The reverse translator accepts legacy trailing I as a separate input alias.
CASES = (
    ("AC ← AC ∧ M[ABC]", "AND ABC"),
    ("AC ← AC + M[001]", "ADD 001"),
    ("AC ← M[000]", "LDA 000"),
    ("M[FFF] ← AC", "STA FFF"),
    ("PC ← 120", "BUN 120"),
    ("M[120] ← PC, PC ← 120 + 1", "BSA 120"),
    ("M[123] ← M[123] + 1, IF M[123] = 0 THEN PC ← PC + 1", "ISZ 123"),
    ("AC ← AC ∧ M[M[ABC]]", "AND I ABC"),
    ("AC ← AC + M[M[001]]", "ADD I 001"),
    ("AC ← M[M[000]]", "LDA I 000"),
    ("M[M[FFF]] ← AC", "STA I FFF"),
    ("PC ← M[120]", "BUN I 120"),
    ("M[M[120]] ← PC, PC ← M[120] + 1", "BSA I 120"),
    ("M[M[123]] ← M[M[123]] + 1, IF M[M[123]] = 0 THEN PC ← PC + 1", "ISZ I 123"),
    ("AC ← 0", "CLA"),
    ("E ← 0", "CLE"),
    ("AC ← ¬AC", "CMA"),
    ("E ← ¬E", "CME"),
    ("E:AC ← CIR(E:AC)", "CIR"),
    ("E:AC ← CIL(E:AC)", "CIL"),
    ("AC ← AC + 1", "INC"),
    ("IF AC[15] = 0 THEN PC ← PC + 1", "SPA"),
    ("IF AC[15] = 1 THEN PC ← PC + 1", "SNA"),
    ("IF AC = 0 THEN PC ← PC + 1", "SZA"),
    ("IF E = 0 THEN PC ← PC + 1", "SZE"),
    ("S ← 0", "HLT"),
    ("AC[7:0] ← INPR, FGI ← 0", "INP"),
    ("OUTR ← AC[7:0], FGO ← 0", "OUT"),
    ("IF FGI = 1 THEN PC ← PC + 1", "SKI"),
    ("IF FGO = 1 THEN PC ← PC + 1", "SKO"),
    ("IEN ← 1", "ION"),
    ("IEN ← 0", "IOF"),
)


@pytest.mark.parametrize("source,expected", CASES)
@pytest.mark.parametrize("ascii_input", [False, True])
def test_classroom_literal_instruction(source, expected, ascii_input):
    if ascii_input:
        source = source.lower().replace("←", "<-").replace("∧", "&").replace("¬", "~")
    result = translate("# classroom example\n\n  " + source + " # comment")
    assert result.ok, result.diagnostics
    assert result.assembly == expected
    assert result.instructions[0].line == 3


def test_all_classroom_instructions_in_one_real_file(tmp_path):
    source = tmp_path / "input.txt"
    output = tmp_path / "result.asm"
    script = Path(__file__).resolve().parents[1] / "rtl_translator.py"
    source.write_bytes(("\r\n".join(rtl for rtl, _ in CASES) + "\r\n").encode("utf-8-sig"))
    command = [sys.executable, "-I", "-S", str(script), str(source), "-o", str(output)]
    completed = subprocess.run(command, cwd=tmp_path, capture_output=True, timeout=15)
    assert completed.returncode == 0, completed.stderr
    expected = "\n".join(asm for _, asm in CASES) + "\n"
    assert output.read_text(encoding="utf-8") == expected
    original = output.read_bytes()
    source.write_text("AC ← 0\nAR ← PC\nS ← 0\n", encoding="utf-8")
    completed = subprocess.run(command, cwd=tmp_path, capture_output=True, timeout=15)
    assert completed.returncode != 0
    assert completed.stderr
    assert output.read_bytes() == original
