"""Mano Studio — standalone RTL-to-Assembly translator.

Academic core: this file alone runs with Python 3.10+ and the standard library.
It translates the documented instruction-level RTL dialect of Mano's Basic
Computer. It does not assemble binary machine code or execute microoperations.

مسیر اصلی برنامه برای دفاع:
۱. متن RTL از فایل خوانده می‌شود.
۲. خطوط خالی و توضیحات کنار گذاشته می‌شوند.
۳. هر عبارت با الگوهای دستورات مانو تطبیق داده می‌شود.
۴. آدرس حافظه اعتبارسنجی و دستور اسمبلی ساخته می‌شود.
۵. فقط در صورت نبود خطا، خروجی اسمبلی در فایل نوشته می‌شود.

Example: AC ← M[100]  ->  LDA 100
Command: python rtl_translator.py input.rtl -o output.asm
"""
from dataclasses import dataclass  # Lightweight structured result records.
import re  # Regular expressions for syntax matching; never executes input.

# 1. Result types / ساختار نتیجه و خطا


@dataclass(frozen=True)
class Instruction:
    # Keep the original line number so the UI can link RTL and ASM.
    # شماره خط اصلی حتی در حضور توضیحات و خطوط خالی حفظ می‌شود.
    line: int
    assembly: str


@dataclass(frozen=True)
class Diagnostic:
    # A stable error code plus a position and a readable message.
    line: int
    column: int
    code: str
    message: str


@dataclass(frozen=True)
class TranslationResult:
    # Collect all matching instructions and all detected errors.
    instructions: tuple[Instruction, ...]
    diagnostics: tuple[Diagnostic, ...]

    @property
    def ok(self) -> bool:
        return not self.diagnostics

    @property
    def assembly(self) -> str:
        # Never export a partially translated program.
        if not self.ok:
            raise ValueError("Translation contains errors")
        return "\n".join(i.assembly for i in self.instructions)


# 2. Reusable syntax patterns / الگوهای مشترک زبان
# Match full statements, with whitespace only between tokens.
# ASSIGN accepts three equivalent assignment spellings; ADDRESS captures
# hexadecimal digits, and REPEAT requires the same captured spelling.
# فاصله‌ها فقط بین اجزای عبارت مجازند، نه درون نام ثبات یا آدرس.
ASSIGN = r"\s*(?:←|<-|=)\s*"
ADDRESS = r"(?P<address>[0-9A-F]+)"
REPEAT = r"(?P=address)"
PLUS = r"\s*\+\s*"
COMMA = r"\s*,\s*"


def mem(address):
    # Wrap an address pattern in M[...]; nesting models indirect addressing.
    return r"M\s*\[\s*" + address + r"\s*\]"


def skip(condition):
    # Shared IF condition THEN PC ← PC + 1 syntax.
    return r"IF\s+" + condition + r"\s+THEN\s+PC" + ASSIGN + r"PC" + PLUS + "1"


def memory_rules(indirect):
    # 3. Seven memory-reference instructions / هفت دستور حافظه‌ای
    # Example direct M[100], indirect M[M[100]]. The suffix I is emitted later.
    # BSA and ISZ use a backreference to keep repeated addresses consistent.
    target = mem(ADDRESS) if indirect else ADDRESS
    repeated = mem(REPEAT) if indirect else REPEAT
    word = mem(target)
    same_word = mem(repeated)
    return [
        (r"AC" + ASSIGN + word, "LDA"),
        (r"AC" + ASSIGN + r"AC" + PLUS + word, "ADD"),
        (word + ASSIGN + r"AC", "STA"),
        (r"AC" + ASSIGN + r"AC\s*(?:∧|&|AND)\s*" + word, "AND"),
        (r"PC" + ASSIGN + target, "BUN"),
        (word + ASSIGN + "PC" + COMMA + "PC" + ASSIGN + repeated + PLUS + "1", "BSA"),
        (word + ASSIGN + same_word + PLUS + "1" + COMMA + skip(same_word + r"\s*=\s*0"), "ISZ"),
    ]


# 4. Fixed instructions / دستورات ثباتی و ورودی‌ـ‌خروجی
# 12 register-reference + 6 I/O instructions, no address operand.
# The catalog includes all 25 named instructions. Compound statements are
# instruction-level shorthand, not independently scheduled microoperations.
FIXED_RULES = [
    (r"AC" + ASSIGN + "0", "CLA"),
    (r"E" + ASSIGN + "0", "CLE"),
    (r"AC" + ASSIGN + r"(?:¬|~)\s*AC", "CMA"),
    (r"E" + ASSIGN + r"(?:¬|~)\s*E", "CME"),
    (r"E\s*:\s*AC" + ASSIGN + r"CIR\s*\(\s*E\s*:\s*AC\s*\)", "CIR"),
    (r"E\s*:\s*AC" + ASSIGN + r"CIL\s*\(\s*E\s*:\s*AC\s*\)", "CIL"),
    (r"AC" + ASSIGN + "AC" + PLUS + "1", "INC"),
    (skip(r"AC\s*\[\s*15\s*\]\s*=\s*0"), "SPA"),
    (skip(r"AC\s*\[\s*15\s*\]\s*=\s*1"), "SNA"),
    (skip(r"AC\s*=\s*0"), "SZA"),
    (skip(r"E\s*=\s*0"), "SZE"),
    (r"S" + ASSIGN + "0", "HLT"),
    (r"AC\s*\[\s*7\s*:\s*0\s*\]" + ASSIGN + "INPR" + COMMA + "FGI" + ASSIGN + "0", "INP"),
    (r"OUTR" + ASSIGN + r"AC\s*\[\s*7\s*:\s*0\s*\]" + COMMA + "FGO" + ASSIGN + "0", "OUT"),
    (skip(r"FGI\s*=\s*1"), "SKI"),
    (skip(r"FGO\s*=\s*1"), "SKO"),
    (r"IEN" + ASSIGN + "1", "ION"),
    (r"IEN" + ASSIGN + "0", "IOF"),
]
# 5. Compile rules once / آماده‌سازی الگوها
# 7 direct + 7 indirect + 18 fixed = 32 patterns for 25 mnemonics.
# re.ASCII and IGNORECASE keep English tokens case-insensitive and predictable.
RULES = tuple(
    (re.compile(pattern, re.IGNORECASE | re.ASCII), mnemonic, indirect)
    for indirect, entries in [(False, memory_rules(False)),
                              (True, memory_rules(True)),
                              (False, FIXED_RULES)]
    for pattern, mnemonic in entries
)

# 6. Main translation algorithm / الگوریتم اصلی تبدیل
def _translate_instruction_level(text: str) -> TranslationResult:
    """Translate each non-comment line, preserving its original line number."""
    instructions, diagnostics = [], []
    for number, raw in enumerate(text.splitlines(), 1):
        # Strip inline comments, then preserve indentation for diagnostics.
        statement = re.split(r"[#;]", raw, maxsplit=1)[0]
        offset = len(statement) - len(statement.lstrip())
        statement = statement.strip().replace("′", "'").translate(_SUBSCRIPT_TRANSLATION)
        if not statement:
            continue
        # Accept Mano's parenthesized bit notation and apostrophe complement.
        statement = re.sub(r"\b(AC|E)\s*'", lambda m: "¬" + m.group(1), statement, flags=re.IGNORECASE)
        statement = re.sub(r"\bAC\s*\(\s*15\s*\)", "AC[15]", statement, flags=re.IGNORECASE)
        statement = re.sub(r"\bAC\s*\(\s*0\s*-\s*7\s*\)", "AC[7:0]", statement, flags=re.IGNORECASE)
        statement = re.sub(r"\bAND\b", "∧", statement, flags=re.IGNORECASE)
        # fullmatch means the whole statement must match, not just a substring.
        for pattern, mnemonic, indirect in RULES:
            match = pattern.fullmatch(statement)
            if match is None:
                continue
            # Fixed instructions have no captured address; memory instructions do.
            address = match.groupdict().get("address")
            if address is None:
                instructions.append(Instruction(number, mnemonic))
            # A 12-bit address is at most three hexadecimal digits (000–FFF).
            elif len(address) > 3:
                diagnostics.append(Diagnostic(number, offset + match.start("address") + 1,
                    "ADDRESS_RANGE", "Expected a hexadecimal address (000–FFF)."))
            else:
                # Standard assembly notation appends I for indirect addressing.
                suffix = " I" if indirect else ""
                instructions.append(Instruction(number, f"{mnemonic} {address.upper().zfill(3)}{suffix}"))
            break
        else:
            # Python for/else runs here only if no rule matched (no break).
            diagnostics.append(Diagnostic(number, offset + 1, "UNSUPPORTED_RTL",
                "Unsupported RTL or invalid syntax; expected e.g. AC <- M[100]."))
    return TranslationResult(tuple(instructions), tuple(diagnostics))




_SUBSCRIPT_TRANSLATION = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")
_TIMING_PREFIX = re.compile(
    r"^(?:(?:D\s*[0-7]\s*'?|R\s*'?|I\s*'?)\s*)*T\s*(\d+)\s*(?::\s*|\s+)",
    re.IGNORECASE,
)


# 7. Mano microoperation input / ورودی ریزعملیات زمان‌بندی‌شده
# This parser accepts textbook-style T0: ... and the same transfers without
# timing labels. It deliberately emits only instruction sequences whose
# architectural meaning is known; arbitrary datapath transfers are not
# silently guessed as Basic Computer opcodes.


@dataclass(frozen=True)
class MicroOperation:
    line: int
    timing: int | None
    lhs: str
    rhs: str
    source: str


_MICRO_REGISTERS = {
    "AC", "AR", "DR", "IR", "TR", "PC", "E", "SC", "I", "S",
    "IEN", "FGI", "FGO", "INPR", "OUTR", "M", "CIR", "CIL", "COUT", "DECODE", "D",
    "AND", "OR", "XOR", "NOT", "SHL", "SHR", "X",
}
_MICRO_LVALUE = re.compile(
    r"(?:E:AC|D0\.{2,3}D7|"
    r"(?:AC|AR|DR|IR|TR|PC|E|SC|I|S|IEN|FGI|FGO|INPR|OUTR)"
    r"(?:\(\d+(?:-\d+)?\)|\[\d+(?::\d+)?\])?|"
    r"M\[(?:AR|(?:0X)?[0-9A-F]+)\])",
    re.ASCII,
)


def _compact_micro_expression(value: str) -> str:
    """Canonicalize spacing and common textual/symbolic ALU operators."""
    result = re.sub(r"\s+", "", value.replace("′", "'").translate(_SUBSCRIPT_TRANSLATION).upper()).replace("–", "-").replace("—", "-")
    for old, new in (
        ("'", "NOT"),
        ("∧", "AND"), ("&", "AND"),
        ("∨", "OR"), ("|", "OR"),
        ("⊕", "XOR"), ("^", "XOR"),
        ("¬", "NOT"), ("~", "NOT"),
    ):
        result = result.replace(old, new)
    return result


def _valid_micro_rhs(value: str) -> bool:
    """Accept only the small, safe RTL expression alphabet; never eval input."""
    value = value.replace("′", "'").translate(_SUBSCRIPT_TRANSLATION)
    words = re.findall(r"[A-Z_]+", value.upper(), re.ASCII)
    compact = re.sub(r"\s+", "", value.upper())
    if not compact or not re.fullmatch(r"[A-Z0-9_()+\-\[\]:*/&|^~¬∧∨'–—]+", compact, re.ASCII):
        return False
    stack = []
    pairs = {")": "(", "]": "["}
    for char in value:
        if char in "([":
            stack.append(char)
        elif char in ")]":
            if not stack or stack.pop() != pairs[char]:
                return False
    if stack:
        return False
    return all(word in _MICRO_REGISTERS for word in words)


def _split_micro_statements(value: str) -> list[str]:
    """Split simultaneous transfers on commas outside register slices/brackets."""
    parts, start, square, round_depth = [], 0, 0, 0
    for index, char in enumerate(value):
        if char == "[":
            square += 1
        elif char == "]":
            square -= 1
        elif char == "(":
            round_depth += 1
        elif char == ")":
            round_depth -= 1
        elif char == "," and square == 0 and round_depth == 0:
            parts.append(value[start:index].strip())
            start = index + 1
        if square < 0 or round_depth < 0:
            return [value]
    if square or round_depth:
        return [value]
    parts.append(value[start:].strip())
    return [part for part in parts if part]


def _looks_like_microoperation_program(text: str) -> bool:
    """Keep instruction-level RTL unchanged unless timing/internal transfers appear."""
    for raw in text.splitlines():
        statement = re.split(r"[#;]", raw, maxsplit=1)[0].replace("′", "'").translate(_SUBSCRIPT_TRANSLATION)
        if _TIMING_PREFIX.match(statement.strip()):
            return True
        if re.search(r"\b(?:DR|IR|TR|SC|FGI|FGO|IEN|I)\s*(?:←|<-|=)", statement, re.IGNORECASE):
            return True
        if re.search(r"\bAR\s*(?:←|<-|=)\s*(?:PC|IR\s*[\[(]|M\s*\[\s*AR)", statement, re.IGNORECASE):
            return True
        if re.search(r"\bPC\s*(?:←|<-|=)\s*PC\s*\+\s*1", statement, re.IGNORECASE):
            return True
        if re.search(r"\bE\s*(?:←|<-|=)\s*AC\s*[\[(]", statement, re.IGNORECASE):
            return True
        if re.search(r"\bD0\s*,\s*(?:\.{2,3}|…)\s*,\s*D7\s*(?:←|<-|=)", statement, re.IGNORECASE):
            return True
        if re.search(r"\bD0\.{2,3}D7\s*(?:←|<-|=)", statement, re.IGNORECASE):
            return True
        if re.search(r"\b(?:AC|IR)\s*[\[(]\s*\d", statement, re.IGNORECASE):
            return True
        if re.search(r"\b(?:AC|E)\s*'", statement, re.IGNORECASE):
            return True
        if re.search(r"\b(?:SHR|SHL)\b", statement, re.IGNORECASE):
            return True
        if re.search(r"\bE\s*(?:←|<-|=)\s*COUT\b", statement, re.IGNORECASE):
            return True
        if re.search(r"\bM\s*\[\s*AR\s*\]\s*(?:←|<-|=)", statement, re.IGNORECASE):
            return True
        if re.search(r"\bAC\s*(?:←|<-|=)\s*AC\s*(?:AND|∧|&)\s*DR\b", statement, re.IGNORECASE):
            return True
        if re.search(r"\bAC\s*(?:←|<-|=)\s*AC\s*\+\s*DR\b", statement, re.IGNORECASE):
            return True
        if "," in statement and len(_split_micro_statements(statement)) > 1:
            return True
    return False


def _translate_microoperation_program(text: str, line_offset: int = 0) -> TranslationResult:
    """Parse timed or untimed Mano transfers and lower known sequences to ISA."""
    operations: list[MicroOperation] = []
    instructions: list[Instruction] = []
    diagnostics: list[Diagnostic] = []
    previous_timing = -1

    def error(line: int, code: str, message: str) -> None:
        diagnostics.append(Diagnostic(line, 1, code, message))

    for line_number, raw in enumerate(text.splitlines(), line_offset + 1):
        statement = re.split(r"[#;]", raw, maxsplit=1)[0].strip().replace("′", "'").translate(_SUBSCRIPT_TRANSLATION)
        if not statement:
            continue
        timing = None
        prefix = _TIMING_PREFIX.match(statement)
        if prefix:
            timing = int(prefix.group(1))
            if timing < previous_timing:
                error(line_number, "MICRO_TIMING_ORDER",
                      f"T{timing} appears after T{previous_timing}; timing labels must be nondecreasing.")
                continue
            previous_timing = timing
            statement = statement[prefix.end():].strip()
            if not statement:
                error(line_number, "MICROOP_SYNTAX", "A timing label must be followed by one or more register transfers.")
                continue

        # Mano prints the decoder outputs as D0, ..., D7. Normalize that
        # grouped destination before splitting simultaneous transfers.
        statement = re.sub(
            r"\bD\s*0\s*,\s*(?:\.{2,3}|…)\s*,\s*D\s*7\s*(←|<-|=)",
            r"D0...D7 \1", statement, flags=re.IGNORECASE,
        )
        # Keep canonical instruction-level forms working, including compound
        # BSA/ISZ/INP/OUT statements. The textual AND spelling is normalized.
        candidate = re.sub(r"\bAND\b", "∧", statement, flags=re.IGNORECASE)
        direct = _translate_instruction_level(candidate)
        if direct.ok:
            instructions.extend(Instruction(line_number, item.assembly) for item in direct.instructions)
            continue

        for part in _split_micro_statements(statement):
            # Simultaneous transfers may each be an ordinary ISA template.
            part_candidate = re.sub(r"\bAND\b", "∧", part, flags=re.IGNORECASE)
            part_direct = _translate_instruction_level(part_candidate)
            if part_direct.ok:
                instructions.extend(Instruction(line_number, item.assembly) for item in part_direct.instructions)
                continue

            # The ISZ zero test is a control condition, not an assignment.
            if re.fullmatch(
                r"IF\s+DR\s*=\s*0\s+THEN\s+PC\s*(?:←|<-|=)\s*PC\s*\+\s*1",
                part, re.IGNORECASE,
            ):
                operations.append(MicroOperation(line_number, timing, "IFDR0", "PC+1", part))
                continue

            match = re.fullmatch(r"(.+?)\s*(?:←|<-|=)\s*(.+)", part)
            if not match:
                error(line_number, "MICROOP_SYNTAX",
                      f"Cannot parse microoperation '{part}'. Use DESTINATION ← EXPRESSION, optionally after T0:.")
                continue
            lhs_raw, rhs_raw = match.groups()
            lhs = _compact_micro_expression(lhs_raw)
            rhs = _compact_micro_expression(rhs_raw)
            if not _MICRO_LVALUE.fullmatch(lhs) or not _valid_micro_rhs(rhs_raw):
                error(line_number, "MICROOP_SYNTAX",
                      f"Invalid register or expression in '{part}'. Check register names, brackets and operators.")
                continue
            operations.append(MicroOperation(line_number, timing, lhs, rhs, part))

    if diagnostics:
        return TranslationResult(tuple(instructions), tuple(diagnostics))
    if not operations:
        if instructions:
            return TranslationResult(tuple(instructions), ())
        # This function is selected only when timing/internal syntax exists.
        return TranslationResult((), (Diagnostic(
            1, 1, "MICROOP_NO_INSTRUCTION",
            "No complete Mano instruction or supported microoperation sequence was found.",
        ),))

    def has(lhs: str, rhs: str) -> bool:
        return any(op.lhs == lhs and op.rhs == rhs for op in operations)

    def latest_dr_source(index: int) -> str | None:
        for previous in reversed(operations[:index]):
            if previous.lhs == "DR":
                return previous.rhs
        return None

    def operand_for(line: int) -> str:
        operand = "X"
        for op in operations:
            if op.lhs == "AR" and op.rhs in ("IR(0-11)", "IR[0:11]", "IR[0-11]"):
                operand = "X"
            elif op.lhs == "AR" and re.fullmatch(r"(?:0X)?[0-9A-F]+", op.rhs):
                operand = op.rhs[2:] if op.rhs.startswith("0X") else op.rhs
            elif op.lhs == "DR" and re.fullmatch(r"M\[(?:0X)?[0-9A-F]+\]", op.rhs):
                operand = op.rhs[2:-1] if op.rhs.startswith("M[0X") else op.rhs[2:-1]
        if operand != "X":
            operand = operand.upper()
            if len(operand) > 3:
                error(line, "ADDRESS_RANGE", "The Mano effective address must be 000–FFF (hexadecimal).")
                return operand
            operand = operand.zfill(3)
        return operand

    has_fetch = (
        has("AR", "PC") or has("IR", "M[AR]") or
        has("AR", "IR(0-11)") or has("AR", "IR[0:11]")
    )
    # Loading I from IR(15) alone does not prove an indirect access.
    # The pointer fetch AR <- M[AR] is the observable indirect-address path.
    indirect = has("AR", "M[AR]")
    operand = operand_for(operations[0].line)
    suffix = " I" if indirect else ""
    handled: set[int] = set()

    # The memory read into DR is the operand fetch for ADD/AND/LDA/ISZ.
    # Lower only if DR still contains that memory word at the point of use.
    # Mano's three-transfer rotate forms are simultaneous register-reference operations.
    for index, op in enumerate(operations):
        if op.lhs != "AC" or op.rhs not in ("SHRAC", "SHLAC"):
            continue
        if op.rhs == "SHRAC":
            companion_a = next((i for i, item in enumerate(operations)
                                if item.lhs == "AC(15)" and item.rhs == "E"), None)
            companion_e = next((i for i, item in enumerate(operations)
                                if item.lhs == "E" and item.rhs == "AC(0)"), None)
            mnemonic = "CIR"
        else:
            companion_a = next((i for i, item in enumerate(operations)
                                if item.lhs == "AC(0)" and item.rhs == "E"), None)
            companion_e = next((i for i, item in enumerate(operations)
                                if item.lhs == "E" and item.rhs == "AC(15)"), None)
            mnemonic = "CIL"
        if companion_a is not None and companion_e is not None:
            instructions.append(Instruction(op.line, mnemonic))
            handled.update((index, companion_a, companion_e))

    # Input/output register-reference operations are paired transfers.
    for index, op in enumerate(operations):
        if op.lhs in ("AC[7:0]", "AC(0-7)") and op.rhs == "INPR":
            flag = next((i for i, item in enumerate(operations)
                         if item.lhs == "FGI" and item.rhs == "0"), None)
            if flag is not None:
                instructions.append(Instruction(op.line, "INP"))
                handled.update((index, flag))
        elif op.lhs == "OUTR" and op.rhs in ("AC[7:0]", "AC(0-7)"):
            flag = next((i for i, item in enumerate(operations)
                         if item.lhs == "FGO" and item.rhs == "0"), None)
            if flag is not None:
                instructions.append(Instruction(op.line, "OUT"))
                handled.update((index, flag))

    for index, op in enumerate(operations):
        if op.lhs == "AC" and op.rhs in ("AC+DR", "ACANDDR", "DR"):
            if latest_dr_source(index) in ("M[AR]",) or (
                latest_dr_source(index) and re.fullmatch(r"M\[(?:0X)?[0-9A-F]+\]", latest_dr_source(index))
            ):
                mnemonic = {"AC+DR": "ADD", "ACANDDR": "AND", "DR": "LDA"}[op.rhs]
                instructions.append(Instruction(op.line, f"{mnemonic} {operand}{suffix}"))
                handled.add(index)

    # BSA is a three-transfer operation; do not mistake its store for STA.
    bsa_store = next((i for i, op in enumerate(operations)
                      if op.lhs == "M[AR]" and op.rhs == "PC"), None)
    if bsa_store is not None:
        inc_ar = next((i for i, op in enumerate(operations)
                       if i > bsa_store and op.lhs == "AR" and op.rhs == "AR+1"), None)
        branch_ar = next((i for i, op in enumerate(operations)
                          if i > bsa_store and op.lhs == "PC" and op.rhs == "AR"), None)
        if inc_ar is not None and branch_ar is not None:
            instructions.append(Instruction(operations[bsa_store].line, f"BSA {operand}{suffix}"))
            handled.update((bsa_store, inc_ar, branch_ar))

    # ISZ increments the fetched word, writes it back, then skips if zero.
    dr_read = next((i for i, op in enumerate(operations)
                    if op.lhs == "DR" and op.rhs == "M[AR]"), None)
    dr_inc = next((i for i, op in enumerate(operations)
                   if op.lhs == "DR" and op.rhs == "DR+1"), None)
    dr_write = next((i for i, op in enumerate(operations)
                     if op.lhs == "M[AR]" and op.rhs == "DR"), None)
    dr_skip = next((i for i, op in enumerate(operations) if op.lhs == "IFDR0"), None)
    if dr_read is not None and dr_inc is not None and dr_write is not None and (
        dr_read < dr_inc < dr_write and (dr_skip is None or dr_write < dr_skip)
    ):
        instructions.append(Instruction(operations[dr_inc].line, f"ISZ {operand}{suffix}"))
        handled.update((dr_read, dr_inc, dr_write))
        if dr_skip is not None:
            handled.add(dr_skip)

    # Remaining directly expressible transfers and fetch/control plumbing.
    fetch_ops = {
        ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
        ("AR", "IR(0-11)"), ("AR", "IR[0:11]"),
        ("I", "IR(15)"), ("I", "IR[15]"), ("SC", "0"),
        ("AR", "M[AR]"),
    }
    for index, op in enumerate(operations):
        if index in handled:
            continue
        if op.lhs == "SC" and op.rhs == "0":
            handled.add(index)
            continue
        if op.lhs == "E" and op.rhs == "COUT" and any(
            prior.lhs == "AC" and prior.rhs == "AC+DR"
            and latest_dr_source(i) == "M[AR]"
            for i, prior in enumerate(operations) if i < index
        ):
            handled.add(index)
            continue
        if op.lhs == "D0...D7" and op.rhs == "DECODEIR(12-14)" and has_fetch:
            handled.add(index)
            continue
        if (op.lhs, op.rhs) in fetch_ops and has_fetch:
            handled.add(index)
            continue
        if op.lhs == "DR" and (
            op.rhs == "M[AR]" or re.fullmatch(r"M\[(?:0X)?[0-9A-F]+\]", op.rhs)
        ):
            handled.add(index)
            continue
        if op.lhs == "M[AR]" and op.rhs == "AC":
            instructions.append(Instruction(op.line, f"STA {operand}{suffix}"))
            handled.add(index)
            continue
        if op.lhs == "PC" and op.rhs == "AR":
            instructions.append(Instruction(op.line, f"BUN {operand}{suffix}"))
            handled.add(index)
            continue

    # Constant-propagate simple register values across sequential microoperations.
    # This is deliberately conservative: it only removes transfers proven redundant
    # after an earlier architectural instruction (e.g. CLA), never guesses an opcode.
    known_values: dict[str, int] = {}
    for index, op in enumerate(operations):
        if any(item.assembly == "CLA" and item.line < op.line for item in instructions):
            known_values.setdefault("AC", 0)
        if index in handled:
            continue
        if op.lhs == "DR" and op.rhs == "AC" and "AC" in known_values:
            known_values["DR"] = known_values["AC"] & 0xFFFF
            handled.add(index)
        elif op.lhs == "AC" and op.rhs == "AC+DR" and {"AC", "DR"} <= known_values.keys():
            known_values["AC"] = (known_values["AC"] + known_values["DR"]) & 0xFFFF
            handled.add(index)
        elif op.lhs == "AC" and op.rhs == "ACANDDR" and {"AC", "DR"} <= known_values.keys():
            known_values["AC"] = known_values["AC"] & known_values["DR"]
            handled.add(index)
        elif op.lhs == "E" and op.rhs == "AC(15)" and "AC" in known_values:
            known_values["E"] = (known_values["AC"] >> 15) & 1
            handled.add(index)

    # Report every transfer that was parsed but has no proven ISA lowering.
    for index, op in enumerate(operations):
        if index in handled:
            continue
        if op.lhs == "IFDR0":
            error(op.line, "MICROOP_NO_EQUIVALENT",
                  "The DR=0 skip condition is only representable as part of the complete ISZ microoperation sequence.")
        else:
            error(op.line, "MICROOP_NO_EQUIVALENT",
                  f"'{op.source}' is valid RTL microoperation syntax, but it has no standalone Mano Basic Computer assembly instruction. It must be part of a recognized complete instruction sequence.")
    if diagnostics:
        return TranslationResult(tuple(instructions), tuple(diagnostics))
    if not instructions:
        return TranslationResult((), (Diagnostic(
            operations[0].line, 1, "MICROOP_NO_INSTRUCTION",
            "The transfers are valid and recognized, but they describe only internal fetch/control activity, not an executable Mano instruction.",
        ),))
    return TranslationResult(tuple(sorted(instructions, key=lambda item: item.line)), ())


def _split_microoperation_blocks(text: str) -> list[tuple[int, str]]:
    """Split complete microprograms at SC reset so repeated T0..Tn cycles are valid."""
    blocks: list[tuple[int, str]] = []
    current: list[str] = []
    start_line = 1
    for line_number, raw in enumerate(text.splitlines(), 1):
        current.append(raw)
        statement = re.split(r"[#;]", raw, maxsplit=1)[0]
        if re.search(r"\bSC\s*(?:←|<-|=)\s*0\b", statement, re.IGNORECASE):
            if any(item.strip() for item in current):
                blocks.append((start_line, "\n".join(current)))
            current = []
            start_line = line_number + 1
    if any(item.strip() for item in current):
        blocks.append((start_line, "\n".join(current)))
    return blocks


def translate(text: str) -> TranslationResult:
    """Translate instruction-level RTL or recognized timed/untimed microoperations."""
    if not _looks_like_microoperation_program(text):
        return _translate_instruction_level(text)
    blocks = _split_microoperation_blocks(text)
    if len(blocks) <= 1:
        return _translate_microoperation_program(text)
    instructions: list[Instruction] = []
    diagnostics: list[Diagnostic] = []
    for line_offset, block in blocks:
        result = _translate_microoperation_program(block, line_offset=line_offset - 1)
        instructions.extend(result.instructions)
        diagnostics.extend(result.diagnostics)
    return TranslationResult(
        tuple(sorted(instructions, key=lambda item: item.line)),
        tuple(diagnostics),
    )



# 8. Standalone file input/output / اجرای مستقل از رابط گرافیکی
def main() -> int:
    """Command line: python rtl_translator.py input.rtl -o output.asm."""
    import argparse
    from pathlib import Path
    import sys

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.input.resolve() == args.output.resolve():
            raise ValueError("Input and output must be different files")
        result = translate(args.input.read_text(encoding="utf-8-sig"))
        if not result.ok:
            for error in result.diagnostics:
                print(f"{error.line}:{error.column}: {error.code}: {error.message}", file=sys.stderr)
            return 1
        args.output.write_text(result.assembly + ("\n" if result.instructions else ""), encoding="utf-8")
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


# Importing this module from the GUI does not run its command-line interface.
if __name__ == "__main__":
    raise SystemExit(main())
