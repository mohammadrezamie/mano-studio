import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import compare_rtl

from rtl_source_anchors import SourceAnchorAudit


def translated(lines, asm="CLA"):
    return {"ok": True, "asm": asm, "lines": lines}


class SourceAnchorTest(unittest.TestCase):
    def test_engine_agreement_cannot_hide_a_bad_anchor_from_the_gate(self):
        same_assembly = translated([2])
        self.assertEqual(compare_rtl.classification(same_assembly, "CLA"), "correct")
        with tempfile.TemporaryDirectory() as output, contextlib.redirect_stdout(io.StringIO()), \
             patch("sys.argv", ["compare_rtl", "--stable", "one", "--beta", "two", "--rust", "three", "--output", output]), \
             patch.object(compare_rtl, "load"), \
             patch.object(compare_rtl, "corpus", return_value=[("compact", "alias_program", "AC ← 0", "CLA")]), \
             patch.object(compare_rtl, "python_result", return_value=(translated([1]), 0)), \
             patch.object(compare_rtl, "rust_result", return_value=(same_assembly, 0)), \
             patch.object(compare_rtl.subprocess, "Popen") as process:
            process.return_value.__enter__.return_value.wait.return_value = 0
            self.assertEqual(compare_rtl.main(), 1)
            summary = json.loads((Path(output) / "summary.json").read_text())
            self.assertFalse(summary["gate_pass"])
            self.assertEqual(summary["regressions"], 0)
            self.assertEqual(summary["unsafe"], 0)
            self.assertEqual(summary["source_anchors"]["failure_count"], 1)

    def test_refuses_plausible_exact_assembly_with_a_bad_source_anchor(self):
        for lines in ([], [0], [2], [True], [1, 1]):
            with self.subTest(lines=lines):
                audit = SourceAnchorAudit()
                audit.add("compact", "alias_program", "AC ← 0", translated(lines))
                self.assertFalse(audit.summary()["passed"])

    def test_physical_row_bounds_skip_real_blank_lines_and_keep_duplicate_semicolon_anchors(self):
        audit = SourceAnchorAudit()
        audit.add("alias-14", "alias_program", "\ufeffAC ← 0; E ← 0\r\n", translated([1, 1], "CLA\nCLE"))
        self.assertTrue(audit.summary()["passed"])
        audit.add("blank", "alias_program", "AC ← 0\r\n\t\rE ← 0", translated([2]))
        audit.add("backward", "alias_program", "AC ← 0\rE ← 0", translated([2, 1], "CLA\nCLE"))
        self.assertEqual(audit.summary()["failure_count"], 2)

    def test_consistent_timed_aliases_and_shifted_variant(self):
        audit = SourceAnchorAudit()
        for v in range(5):
            audit.add(f"timed-0-{v}", "timed", "T0: AR ← PC\r\nT3: AC ← 0", translated([2]))
        self.assertTrue(audit.summary()["passed"])
        audit.add("timed-0-4", "timed", "T0: AR ← PC\nT3: AC ← 0", translated([1]))
        self.assertEqual(audit.summary()["failure_count"], 1)

    def test_missing_timed_spelling_is_not_full_evidence(self):
        audit = SourceAnchorAudit()
        audit.add("timed-0-0", "timed", "T3: AC ← 0", translated([1]))
        self.assertFalse(audit.summary()["passed"])

    def test_diagnostics_need_a_code_and_positive_coordinates(self):
        audit = SourceAnchorAudit()
        audit.add("invalid-0", "invalid", "A C ← 0", {"ok": False, "diagnostics": [
            {"line": 1, "column": 1, "code": "RTL_PARSE"},
        ]})
        self.assertTrue(audit.summary()["passed"])
        audit.add("invalid-1", "invalid", "AC ← 1 +", {"ok": False, "diagnostics": [
            {"line": 1, "column": 0, "code": "RTL_PARSE"},
        ]})
        self.assertFalse(audit.summary()["passed"])
