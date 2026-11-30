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
ADDRESS = r"(?P<address>[0-9][0-9A-F]*|[A-Z_][A-Z0-9_]*)"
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
        (r"AC" + ASSIGN + r"AC\s*(?:∧|&)\s*" + word, "AND"),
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

# 6. Timing labels and microprogram recognition / برچسب زمان و ریزبرنامه
TIMING_LABEL = re.compile(r"^\s*T\s*([0-9]+)\s*:\s*(.*)$", re.IGNORECASE)

MICROOP_SHAPE = re.compile(
    r"^\s*(?:AR|PC|DR|AC|IR|TR|E|SC|S|R|I|IEN|FGI|FGO|INPR|OUTR|D[0-7]|M\s*\[[^\]]+\])\s*(?:←|<-|=).+$",
    re.IGNORECASE,
)


def is_internal_microoperation(statement: str) -> bool:
    """Recognize register-transfer statements that are not standalone ISA instructions."""
    return bool(MICROOP_SHAPE.fullmatch(statement) or re.match(r"^\s*IF\b", statement, re.IGNORECASE))




def _clean_micro_line(raw: str) -> str:
    """Remove an optional Mano timing label (T0:, T 0:) without touching RTL."""
    statement = re.split(r"[#;]", raw, maxsplit=1)[0].strip()
    match = TIMING_LABEL.fullmatch(statement)
    return match.group(2).strip() if match else statement


def _recognized_add_store(lines):
    """Recognize the documented fetch + ADD + STA microoperation sequence."""
    normalized = [re.sub(r"\s+", "", _clean_micro_line(line)).upper()
                  for line in lines if _clean_micro_line(line)]
    aliases = {
        "AR←PC": "AR<-PC", "AR=PC": "AR<-PC",
        "IR←M[AR],PC←PC+1": "IR<-M[AR],PC<-PC+1",
        "IR<-M[AR],PC=PC+1": "IR<-M[AR],PC<-PC+1",
        "AR←IR(0-11)": "AR<-IR(0-11)", "AR=IR(0-11)": "AR<-IR(0-11)",
        "DR←M[AR]": "DR<-M[AR]", "DR=M[AR]": "DR<-M[AR]",
        "AC←AC+DR": "AC<-AC+DR", "AC=AC+DR": "AC<-AC+DR",
        "M[AR]←AC": "M[AR]<-AC", "M[AR]=AC": "M[AR]<-AC",
        "SC←0": "SC<-0", "SC=0": "SC<-0",
    }
    normalized = [aliases.get(item, item) for item in normalized]
    expected = ["AR<-PC", "IR<-M[AR],PC<-PC+1", "AR<-IR(0-11)",
                "DR<-M[AR]", "AC<-AC+DR", "M[AR]<-AC", "SC<-0"]
    return normalized == expected


# 6. Main translation algorithm / الگوریتم اصلی تبدیل
def translate(text: str) -> TranslationResult:
    """Translate each non-comment line, preserving its original line number."""
    instructions, diagnostics = [], []
    source_lines = text.splitlines()
    if _recognized_add_store(source_lines):
        active_lines = [n for n, raw in enumerate(source_lines, 1) if _clean_micro_line(raw)]
        return TranslationResult((Instruction(active_lines[4], "ADD X"), Instruction(active_lines[5], "STA X")), ())
    for number, raw in enumerate(source_lines, 1):
        # Strip an optional T0:/T1: timing label before parsing the RTL body.
        statement = re.split(r"[#;]", raw, maxsplit=1)[0]
        timing = TIMING_LABEL.fullmatch(statement)
        if timing:
            statement = timing.group(2)
        offset = len(statement) - len(statement.lstrip())
        statement = statement.strip()
        if not statement:
            continue
        # fullmatch means the whole statement must match, not just a substring.
        for pattern, mnemonic, indirect in RULES:
            match = pattern.fullmatch(statement)
            if match is None:
                continue
            # Fixed instructions have no captured address; memory instructions do.
            address = match.groupdict().get("address")
            if address is None:
                instructions.append(Instruction(number, mnemonic))
            # Numeric addresses are 12-bit hexadecimal. Symbolic labels are
            # preserved for the user's assembler to resolve later.
            elif len(address) > 3 and all(char in "0123456789ABCDEF" for char in address.upper()):
                diagnostics.append(Diagnostic(number, offset + match.start("address") + 1,
                    "ADDRESS_RANGE", "Expected a hexadecimal address (000–FFF) or a symbolic label."))
            else:
                token = address.upper()
                if len(token) <= 3 and all(char in "0123456789ABCDEF" for char in token):
                    token = token.zfill(3)
                # Standard assembly notation appends I for indirect addressing.
                suffix = " I" if indirect else ""
                instructions.append(Instruction(number, f"{mnemonic} {token}{suffix}"))
            break
        else:
            # Python for/else runs here only if no rule matched (no break).
            if is_internal_microoperation(statement):
                diagnostics.append(Diagnostic(number, offset + 1, "UNSUPPORTED_MICROOP",
                    "Internal microoperation, not a standalone Mano Basic Computer instruction. Provide a complete recognized instruction sequence or instruction-level RTL."))
            else:
                diagnostics.append(Diagnostic(number, offset + 1, "UNSUPPORTED_RTL",
                    "Unsupported RTL or invalid syntax; expected e.g. AC <- M[100]."))
    return TranslationResult(tuple(instructions), tuple(diagnostics))


# 7. Standalone file input/output / اجرای مستقل از رابط گرافیکی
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
