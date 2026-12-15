"""Check the shape and fixture invariants of strict RTL source anchors.

These are physical input rows, not cycle positions or a semantic proof.
"""
from collections import Counter, defaultdict
import re


class SourceAnchorAudit:
    def __init__(self):
        self.counts = Counter()
        self.timed = defaultdict(dict)
        self.failure_count = 0
        self.examples = []

    def refuse(self, case, reason):
        self.failure_count += 1
        if len(self.examples) < 40:
            self.examples.append({"id": case, "reason": reason})

    def add(self, case, category, source, result):
        if not result["ok"]:
            self.counts["diagnostic_cases"] += 1
            diagnostics = result.get("diagnostics")
            if not isinstance(diagnostics, list) or not diagnostics or any(
                not isinstance(d, dict) or not isinstance(d.get("code"), str) or not d["code"]
                or type(d.get("line")) is not int or d["line"] < 1
                or type(d.get("column")) is not int or d["column"] < 1
                for d in diagnostics
            ):
                self.refuse(case, "missing or invalid native diagnostic")
            return

        self.counts["accepted_cases"] += 1
        rows = re.split(r"\r\n|\r|\n", source)
        anchors = result.get("lines")
        if not isinstance(anchors, list) or not anchors or len(anchors) != len(result["asm"].splitlines()):
            self.refuse(case, "expected one source anchor for each instruction row")
            return

        self.counts["mapped_instruction_rows"] += len(anchors)
        if any(type(n) is not int or not 1 <= n <= len(rows) or not rows[n-1].lstrip("\ufeff").strip() for n in anchors):
            self.refuse(case, "source anchor does not identify a nonempty physical row")
            return
        if anchors != sorted(anchors):
            self.refuse(case, "source anchors are not in source order")

        if category in {"address", "commutative"}:
            self.counts["single_line_address_cases"] += 1
            if anchors != [1]:
                self.refuse(case, "single-line instruction must anchor to row one")
        if case == "alias-13":
            self.counts["long_listing_rows"] += len(anchors)
            if anchors != list(range(1, 4097)):
                self.refuse(case, "the 4096 independent lines must map one-to-one")
        if case == "alias-14" and anchors != [1, 1]:
            self.refuse(case, "the two sequential semicolon instructions share a physical row")

        variant = re.fullmatch(r"timed-(\d+)-([0-4])", case)
        if variant:
            group, form = variant.groups()
            self.timed[group][form] = anchors

    def summary(self):
        counts = dict(self.counts)
        counts["timed_spelling_groups"] = len(self.timed)
        examples = list(self.examples)
        failures = self.failure_count
        for group, variants in self.timed.items():
            reference = variants.get("0")
            if set(variants) != set("01234") or any(anchors != reference for anchors in variants.values()):
                failures += 1
                if len(examples) < 40:
                    examples.append({"id": f"timed-{group}", "reason": "spelling-only variants must share the same physical anchors"})
        return {"counts": counts, "failure_count": failures, "examples": examples, "passed": failures == 0}
