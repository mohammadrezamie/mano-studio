"""Mano Studio — standalone Mano Basic Computer RTL-to-Assembly compiler.

Academic core: this file alone runs on Python 3.10+ and the standard library.
It accepts documented instruction-level RTL shorthand and conservative,
recognizable Basic Computer microoperation sequences. It is not a compiler for
arbitrary hardware microcode.

Pipeline:
  source normalization -> timing/statement tokenization -> parsed RTL IR
  -> structural and semantic analysis -> Mano opcode recognition
  -> validated Assembly + source-mapped diagnostics.

The parser never evaluates input and never invents an effective address.
When the source exposes only IR(0-11), X is used as a documented placeholder.

CLI:
  python rtl_translator.py input.rtl -o output.asm

راهنمای ارائه کلاسی:
این فایل، هسته مستقل تبدیل RTL به Assembly است و هیچ وابستگی به رابط گرافیکی ندارد.
ترتیب توضیح آن در کلاس چنین است:
۱) نرمال‌سازی نمادها و فاصله‌ها؛ ۲) تشخیص پیشوند زمانی و کنترل‌گر D/I؛
۳) ساخت نمایش میانی از ریزعملیات؛ ۴) اعتبارسنجی رجیسترها و آدرس‌ها؛
۵) تشخیص الگوی دقیق دستور مانو؛ ۶) تولید Assembly یا گزارش خطای قابل‌ردیابی.
در تمام مراحل، داده ورودی اجرا نمی‌شود و آدرس نامعلوم با X نمایش داده می‌شود.
"""
from __future__ import annotations

from dataclasses import dataclass
import re


# ---------------------------------------------------------------------------
# Public result records — kept stable for the GUI and the instructor.
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Instruction:
    # توضیح فارسی: این ساختار یک دستور Assembly و شمارهٔ خط مبدأ آن را نگه می‌دارد.
    line: int
    assembly: str


@dataclass(frozen=True)
class Diagnostic:
    # توضیح فارسی: این ساختار محل خطا، کد خطا و توضیح قابل‌نمایش به کاربر را نگه می‌دارد.
    line: int
    column: int
    code: str
    message: str


@dataclass(frozen=True)
class TranslationResult:
    # توضیح فارسی: این ساختار نتیجهٔ نهایی را نگه می‌دارد؛ تا وقتی خطایی وجود داشته باشد، دسترسی به متن Assembly را مسدود می‌کند.
    instructions: tuple[Instruction, ...]
    diagnostics: tuple[Diagnostic, ...]

    @property
    def ok(self) -> bool:
        return not self.diagnostics

    @property
    def assembly(self) -> str:
        if not self.ok:
            raise ValueError("Translation contains errors")
        return "\n".join(item.assembly for item in self.instructions)


# ---------------------------------------------------------------------------
# Language definition and normalization.
# ---------------------------------------------------------------------------

# جدول زیر عرض واقعی رجیسترهای کامپیوتر پایهٔ مانو را تعریف می‌کند؛ اعتبارسنجی بر اساس همین عرض انجام می‌شود.
REGISTER_WIDTHS = {
    "AC": 16, "AR": 12, "DR": 16, "IR": 16, "TR": 16,
    "PC": 12, "E": 1, "SC": 4, "I": 1, "S": 1,
    "IEN": 1, "FGI": 1, "FGO": 1, "INPR": 8, "OUTR": 8,
}
REGISTER_NAMES = frozenset(REGISTER_WIDTHS)
ASSIGNMENT_OPERATORS = ("←", "<-", ":=", "<=", "=")
_SUBSCRIPT_TRANSLATION = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")
# این الگو علاوه بر شمارهٔ T، شناسهٔ Decoder و مکمل I/R را هم استخراج می‌کند؛ هیچ بخش کنترلی دور ریخته نمی‌شود.
_TIMING_PREFIX = re.compile(
    r"^(?:(?P<decoder>D\s*[0-7]\s*'?)\s*)?"
    r"(?:(?P<mode>[IR]\s*'?)\s*)?"
    r"T\s*(?P<timing>\d+)\s*(?::\s*|\s+)(?P<body>.*)$",
    re.IGNORECASE,
)
_ASSIGNMENT = re.compile(r"^(.+?)\s*(←|<-|:=|<=|=)\s*(.*)$", re.IGNORECASE)
_HEX = re.compile(r"^[0-9A-F]+$", re.IGNORECASE)
_MEMORY_DIRECT = re.compile(r"^M\[([0-9A-F]+)\]$", re.IGNORECASE)
_MEMORY_INDIRECT = re.compile(r"^M\[M\[([0-9A-F]+)\]\]$", re.IGNORECASE)
_MEMORY_AR = re.compile(r"^M\[AR\]$", re.IGNORECASE)
_MEMORY_LVALUE = re.compile(
    r"^M\[(?:AR|[0-9A-F]+|M\[[0-9A-F]+\])\]$", re.IGNORECASE
)
_DECODER_ASSIGNMENT = re.compile(
    r"^D0\.\.\.D7\s*(?:←|<-|:=|<=|=)\s*DECODE\s+IR(?:\[12:14\]|\(12-14\))$",
    re.IGNORECASE,
)


def _normalize_decoder_spelling(value: str) -> str:
    # توضیح فارسی: این تابع شکل‌های مختلف نوشتن D0 تا D7 را یکسان می‌کند تا علامت‌های سه‌نقطه و خط تیره با دستور واقعی اشتباه نشوند.
    """Keep the textbook D0, ..., D7 group intact while splitting commas."""
    value = value.replace("′", "'").replace("–", "-").translate(_SUBSCRIPT_TRANSLATION)
    value = re.sub(
        r"\bD\s*0\s*,\s*(?:\.{2,3}|…)\s*,\s*D\s*7\b",
        "D0...D7", value, flags=re.IGNORECASE,
    )
    value = re.sub(r"\bD\s*0\s*-\s*D\s*7\b", "D0...D7", value, flags=re.IGNORECASE)
    return value


def _normalize_expression(value: str) -> str:
    # توضیح فارسی: این تابع نمادهای معادل، پرانتزها، بازه‌های بیت و فاصله‌های اضافی را استاندارد می‌کند؛ اما حروف جداگانهٔ نام رجیسترها را به هم نمی‌چسباند.
    """Normalize harmless layout/symbol aliases without deleting token content."""
    value = value.replace("′", "'").replace("–", "-").replace("—", "-")
    value = value.translate(_SUBSCRIPT_TRANSLATION).upper().strip()

    # Parenthesized Mano bit ranges and bit indices become a canonical slice.
    value = re.sub(
        r"\b([A-Z][A-Z0-9_]*)\s*\(\s*(\d+)\s*-\s*(\d+)\s*\)",
        r"\1[\2:\3]", value,
    )
    value = re.sub(
        r"\b([A-Z][A-Z0-9_]*)\s*\(\s*(\d+)\s*\)",
        r"\1[\2]", value,
    )

    # Remove whitespace around structural punctuation only. Spaces between
    # identifiers remain significant, so "A C" never becomes "AC".
    value = re.sub(r"\s*\[\s*", "[", value)
    value = re.sub(r"\s*\]\s*", "]", value)
    value = re.sub(r"\s*\(\s*", "(", value)
    value = re.sub(r"\s*\)\s*", ")", value)
    value = re.sub(r"\s*:\s*", ":", value)
    value = re.sub(r"\s*\+\s*", "+", value)
    value = re.sub(r"\s*-\s*", "-", value)
    value = re.sub(r"\bM\s*\[", "M[", value)

    # Supported logical and complement aliases.
    value = value.replace("∧", " AND ").replace("&", " AND ")
    value = re.sub(r"\b(AC|E)\s*'", r"NOT(\1)", value)
    value = re.sub(r"[¬~]\s*(AC|E)\b", r"NOT(\1)", value)
    value = re.sub(r"\bSHR\s+AC\b", "SHR(AC)", value)
    value = re.sub(r"\bSHL\s+AC\b", "SHL(AC)", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value


def _remove_hash_comment(raw: str) -> str:
    # توضیح فارسی: این تابع فقط بخش توضیح خط را حذف می‌کند؛ سمی‌کالن حفظ می‌شود چون در دستورهای بدون زمان می‌تواند جداکنندهٔ عملیات ترتیبی باشد.
    # Both comment styles are ignored; semicolons remain statement separators.
    raw = raw.split("#", 1)[0]
    return raw.split("//", 1)[0]


def _statement_line(raw: str) -> str:
    # توضیح فارسی: این تابع یک خط خام را برای پردازش آماده می‌کند: کامنت را کنار می‌گذارد و زیرنویس‌ها و علامت پرایم را به شکل قابل‌تحلیل تبدیل می‌کند.
    return (
        _remove_hash_comment(raw).replace("′", "'").replace("–", "-")
        .translate(_SUBSCRIPT_TRANSLATION).strip()
    )


def _timing_value(prefix: re.Match[str]) -> int | None:
    # توضیح فارسی: این تابع شمارهٔ T را می‌خواند و محدودیت واقعی شمارندهٔ توالی چهار بیتی مانو، یعنی T0 تا T15، را اعمال می‌کند.
    significant_digits = prefix.group("timing").lstrip("0") or "0"
    if len(significant_digits) > 2:
        return None
    value = int(significant_digits)
    # Mano's sequence counter SC is four bits wide: T0 through T15 only.
    return value if value <= 15 else None


def _looks_like_statement(value: str) -> bool:
    # توضیح فارسی: این تابع تشخیص می‌دهد یک قطعه واقعاً دستور RTL است یا صرفاً متن توضیحی که اتفاقاً علامت پیکان دارد.
    """Distinguish a semicolon statement from prose containing an arrow."""
    value = value.strip()
    assignment = _ASSIGNMENT.match(value)
    if assignment:
        lhs = _normalize_expression(assignment.group(1))
        # Keep unknown-but-well-formed identifiers as statements so the parser
        # can report them. Reject prose-like LHS text such as "note: SC".
        valid_shape = (
            lhs in {"E:AC", "D0...D7"}
            or _MEMORY_LVALUE.fullmatch(lhs)
            or re.fullmatch(r"[A-Z][A-Z0-9_]*(?:\[\d+(?::\d+)?\])?", lhs)
        )
        if valid_shape:
            return True
    return bool(
        re.match(r"^IF\b", value, re.IGNORECASE)
        or re.fullmatch(r"DECODE\s+IR", value, re.IGNORECASE)
    )


def _split_statements(value: str) -> list[tuple[str, int]]:
    # توضیح فارسی: این تابع انتقال‌ها را جدا می‌کند: ویرگول یعنی عملیات هم‌زمان و سمی‌کالن یعنی گروه‌های ترتیبی در ورودی بدون برچسب زمانی.
    """Return (statement, untimed group); commas are parallel, semicolons sequential."""
    value = _normalize_decoder_spelling(value)
    parts: list[tuple[str, int]] = []
    start = 0
    square = round_depth = 0
    group = 0
    index = 0
    follows_comma = False
    while index < len(value):
        char = value[index]
        if char == "[":
            square += 1
        elif char == "]":
            square -= 1
        elif char == "(":
            round_depth += 1
        elif char == ")":
            round_depth -= 1

        if square < 0 or round_depth < 0:
            return [(value.strip(), 0)]
        if square == 0 and round_depth == 0 and char in ",;":
            remainder = value[index + 1:].strip()
            if char == ";" and not _looks_like_statement(remainder):
                head = value[start:index].strip()
                if head or follows_comma:
                    parts.append((head, group))
                return parts
            head = value[start:index].strip()
            if head or char == "," or follows_comma:
                parts.append((head, group))
            if char == ";":
                group += 1
            follows_comma = char == ","
            start = index + 1
        index += 1

    if square or round_depth:
        return [(value.strip(), 0)]
    tail = value[start:].strip()
    if tail or follows_comma:
        parts.append((tail, group))
    return parts


# ---------------------------------------------------------------------------
# Parsed RTL intermediate representation.
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class ControlQualifier:
    # توضیح فارسی: این ساختار معنای پیشوند کنترل D و I/R را نگه می‌دارد تا اطلاعات Decoder در مرحلهٔ تحلیل از بین نرود.
    """Decoded control-function prefix attached to each RTL statement.

    decoder_index is D0..D7; decoder_complement preserves D7' separately.
    mode is the optional I/R control term and mode_complement preserves I'.
    control_group is a semantic classification, not a replacement for source
    spelling: memory, register, io, indirect, or None when unclassified.
    """
    decoder_index: int | None = None
    decoder_complement: bool = False
    mode: str | None = None
    mode_complement: bool = False
    control_group: str | None = None
    source: str = ""


def _control_qualifier(prefix: re.Match[str] | None) -> ControlQualifier | None:
    # توضیح فارسی: این تابع پیشوند کنترل را به اطلاعات مستقل Decoder، مکمل Decoder، بیت I یا R و گروه معنایی دستور تبدیل می‌کند.
    """Convert a timing-prefix match into an explicit Mano control qualifier."""
    if prefix is None:
        return None
    # ابتدا متن خام پیشوند جدا می‌شود تا D7 و D7' یا I و I' قابل تفکیک بمانند.
    decoder_text = prefix.group("decoder")
    mode_text = prefix.group("mode")
    # T4/T5 without a D/I/R term is only a timing label, not a control qualifier.
    if not decoder_text and not mode_text:
        return None
    decoder_match = re.fullmatch(r"D\s*([0-7])\s*('?)", decoder_text or "", re.IGNORECASE)
    mode_match = re.fullmatch(r"([IR])\s*('?)", mode_text or "", re.IGNORECASE)
    decoder_index = int(decoder_match.group(1)) if decoder_match else None
    decoder_complement = bool(decoder_match and decoder_match.group(2))
    mode = mode_match.group(1).upper() if mode_match else None
    mode_complement = bool(mode_match and mode_match.group(2))
    group = None
    if decoder_index is not None and decoder_index < 7 and not decoder_complement and mode is None:
        group = "memory"
    elif decoder_index == 7 and not decoder_complement and mode == "I" and mode_complement:
        group = "register"
    elif decoder_index == 7 and not decoder_complement and mode == "I" and not mode_complement:
        group = "io"
    elif decoder_index == 7 and decoder_complement and mode == "I" and not mode_complement:
        group = "indirect"
    elif decoder_index is None and mode == "R" and not mode_complement:
        # Legacy shorthand accepted by earlier Mano Studio versions.
        group = "register"
    elif decoder_index is None and mode == "R" and mode_complement:
        # R' is the legacy fetch/decode qualifier used by existing RTL files.
        group = "fetch"
    return ControlQualifier(
        decoder_index, decoder_complement, mode, mode_complement, group,
        " ".join(part for part in (decoder_text, mode_text) if part) or "",
    )


@dataclass(frozen=True)
class MicroOperation:
    # توضیح فارسی: این ساختار یک انتقال منفرد RTL به همراه زمان، ترتیب، گروه هم‌زمان و پیشوند کنترل را نگه می‌دارد.
    line: int
    timing: int | None
    lhs: str
    rhs: str
    source: str
    group: int
    order: int
    condition_subject: str | None = None
    condition_value: int | None = None
    qualifier: ControlQualifier | None = None


@dataclass(frozen=True)
class ConditionalSkip:
    # توضیح فارسی: این ساختار شرطی را نگه می‌دارد که در صورت برقرار بودن، PC را افزایش می‌دهد.
    line: int
    timing: int | None
    subject: str
    value: int
    source: str
    group: int
    order: int
    qualifier: ControlQualifier | None = None


@dataclass(frozen=True)
class DecodeMarker:
    # توضیح فارسی: این ساختار عمل Decode مجموعهٔ D0 تا D7 را ثبت می‌کند؛ این عمل با فعال بودن یک خروجی مشخص Decoder فرق دارد.
    line: int
    timing: int | None
    source: str
    group: int
    order: int
    qualifier: ControlQualifier | None = None


@dataclass(frozen=True)
class ParsedBlock:
    # توضیح فارسی: این ساختار نمایش میانی یک بلوک شامل انتقال‌ها، شرط‌ها، نشانگرهای Decode و خطاها است.
    operations: tuple[MicroOperation, ...]
    conditions: tuple[ConditionalSkip, ...]
    decoders: tuple[DecodeMarker, ...]
    diagnostics: tuple[Diagnostic, ...]
    has_timing: bool


def _validate_slices(expression: str, line: int) -> Diagnostic | None:
    # توضیح فارسی: این تابع بررسی می‌کند شمارهٔ بیت و بازهٔ بیت از عرض واقعی رجیستر بیشتر نباشد.
    for match in re.finditer(r"\b([A-Z]+)\[(\d+)(?::(\d+))?\]", expression):
        register, first, second = match.groups()
        if register not in REGISTER_WIDTHS:
            continue
        width = REGISTER_WIDTHS[register]
        positions = [token.lstrip("0") or "0" for token in (first, second) if token is not None]
        if any(len(token) > 2 or int(token) >= width for token in positions):
            return Diagnostic(
                line, match.start() + 1, "MICROOP_INVALID_SLICE",
                f"{register} has {width} bits; slice {match.group(0)} is out of range.",
            )
    return None


def _validate_memory_addresses(expression: str, line: int) -> Diagnostic | None:
    # توضیح فارسی: این تابع آدرس‌های حافظه را به محدودهٔ ۱۲ بیتی معماری مانو، یعنی 000 تا FFF، محدود می‌کند.
    for match in re.finditer(r"M\[([0-9A-F]+)\]", expression):
        address = match.group(1)
        if len(address) > 3:
            return Diagnostic(
                line, match.start(1) + 1, "ADDRESS_RANGE",
                f"Mano effective addresses are 12-bit hexadecimal values (000–FFF); got {address}.",
            )
    return None


def _validate_rhs(rhs: str, line: int) -> Diagnostic | None:
    # توضیح فارسی: این تابع سمت راست انتقال را از نظر رجیسترهای مجاز، عملگرها، پرانتزها، بازه‌ها و آدرس حافظه اعتبارسنجی می‌کند.
    if not rhs:
        return Diagnostic(line, 1, "MICROOP_INCOMPLETE_EXPRESSION",
                          "The assignment has no right-hand expression.")
    if rhs.endswith(("+", "-", "*", "/", "AND", "OR", "XOR")):
        return Diagnostic(line, 1, "MICROOP_INCOMPLETE_EXPRESSION",
                          f"The expression '{rhs}' ends with an incomplete operator.")
    if '"' in rhs:
        return Diagnostic(line, 1, "MICROOP_SYNTAX",
                          "Double quotation marks are not complement operators; use AC' or AC′.")
    if re.search(r"\bOR\b|\bXOR\b|\|", rhs):
        return Diagnostic(line, 1, "MICROOP_UNSUPPORTED_OPERATOR",
                          "OR/XOR is not an operation in Mano's Basic Computer instruction set.")
    if not re.fullmatch(r"[A-Z0-9_+\-*/\[\]():. ]+", rhs, re.IGNORECASE):
        return Diagnostic(line, 1, "MICROOP_SYNTAX",
                          f"Unsupported character or operator in expression '{rhs}'.")
    for opening, closing in (("[", "]"), ("(", ")")):
        if rhs.count(opening) != rhs.count(closing):
            return Diagnostic(line, 1, "MICROOP_SYNTAX",
                              f"Unbalanced {opening}{closing} delimiters in '{rhs}'.")
    slice_error = _validate_slices(rhs, line)
    if slice_error:
        return slice_error
    address_error = _validate_memory_addresses(rhs, line)
    if address_error:
        return address_error

    allowed = REGISTER_NAMES | {
        "M", "AND", "NOT", "SHR", "SHL", "CIR", "CIL", "DECODE", "COUT",
    }
    for word in re.findall(r"\b[A-Z_][A-Z0-9_]*\b", rhs):
        if word in allowed or _HEX.fullmatch(word):
            continue
        return Diagnostic(
            line, 1, "MICROOP_SYNTAX",
            f"Unknown register or function '{word}' in expression '{rhs}'.",
        )
    return None


def _validate_lvalue(lhs: str, line: int) -> Diagnostic | None:
    # توضیح فارسی: این تابع مطمئن می‌شود مقصد انتساب یک رجیستر معتبر یا محل حافظهٔ مجاز باشد.
    if lhs in {"E:AC", "D0...D7"}:
        return None
    if _MEMORY_LVALUE.fullmatch(lhs):
        return _validate_memory_addresses(lhs, line)
    match = re.fullmatch(r"([A-Z][A-Z0-9_]*)(?:\[(\d+)(?::(\d+))?\])?", lhs)
    if not match:
        return Diagnostic(line, 1, "MICROOP_SYNTAX",
                          f"Invalid destination register or memory reference '{lhs}'.")
    register = match.group(1)
    if register not in REGISTER_NAMES:
        return Diagnostic(line, 1, "MICROOP_UNKNOWN_REGISTER",
                          f"Unknown destination register '{register}'.")
    return _validate_slices(lhs, line)


def _strip_outer_parentheses(value: str) -> str:
    # توضیح فارسی: این تابع فقط پرانتزهای کاملاً بیرونی و اضافی شرط را حذف می‌کند و ساختار داخلی عبارت را تغییر نمی‌دهد.
    value = value.strip()
    if not (value.startswith("(") and value.endswith(")")):
        return value
    depth = 0
    for index, char in enumerate(value):
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0 and index != len(value) - 1:
                return value
    return value[1:-1].strip() if depth == 0 else value


def _parse_condition(
    statement: str, line: int, timing: int | None, group: int, order: int,
    qualifier: ControlQualifier | None = None,
) -> tuple[ConditionalSkip | None, Diagnostic | None]:
    # توضیح فارسی: این تابع شرط IF را تحلیل می‌کند و فقط شرط‌هایی را می‌پذیرد که عمل پرش مانو، یعنی افزایش PC، را ایجاد می‌کنند.
    match = re.match(r"^IF\s+(.+?)\s+THEN\s+(.+)$", statement, re.IGNORECASE)
    if not match:
        return None, Diagnostic(
            line, 1, "MICROOP_INVALID_CONDITION",
            "Expected IF (condition) THEN PC ← PC + 1.",
        )
    condition_text = _normalize_expression(_strip_outer_parentheses(match.group(1)))
    branch_text = match.group(2).strip()
    branch = _ASSIGNMENT.match(branch_text)
    if not branch:
        return None, Diagnostic(line, 1, "MICROOP_INVALID_CONDITION",
                                "The IF branch must be a PC ← PC + 1 transfer.")
    branch_lhs = _normalize_expression(branch.group(1))
    branch_rhs = _normalize_expression(branch.group(3))
    if branch_lhs != "PC" or branch_rhs != "PC+1":
        return None, Diagnostic(line, 1, "MICROOP_INVALID_CONDITION",
                                "The only Basic Computer skip action is PC ← PC + 1.")

    condition_match = re.fullmatch(r"(.+?)\s*=\s*([01])", condition_text)
    if not condition_match:
        return None, Diagnostic(
            line, 1, "MICROOP_INVALID_CONDITION",
            f"Unsupported condition '{condition_text}'; expected a register or memory value equal to 0 or 1.",
        )
    subject = _normalize_expression(condition_match.group(1))
    value = int(condition_match.group(2))
    valid_subject = (
        subject in {"AC", "E", "FGI", "FGO", "DR"}
        or re.fullmatch(r"AC\[(?:\d+)(?::\d+)?\]", subject)
        or _MEMORY_LVALUE.fullmatch(subject)
    )
    if not valid_subject:
        return None, Diagnostic(
            line, 1, "MICROOP_INVALID_CONDITION",
            f"'{subject}' is not a supported Mano skip-condition source.",
        )
    slice_error = _validate_slices(subject, line)
    if slice_error:
        return None, slice_error
    address_error = _validate_memory_addresses(subject, line)
    if address_error:
        return None, address_error
    return ConditionalSkip(line, timing, subject, value, statement, group, order, qualifier), None


def _parse_guarded_indirect_fetch(
    statement: str, line: int, timing: int | None, group: int, order: int,
    qualifier: ControlQualifier | None = None,
) -> tuple[MicroOperation | None, Diagnostic | None]:
    # توضیح فارسی: این تابع شکل صریح شرطی واکشی اشاره‌گر را تحلیل می‌کند: اگر I برابر یک بود، AR از حافظهٔ آدرس فعلی خوانده شود.
    """Parse Mano's conditional T3 pointer fetch: if I=1 then AR <- M[AR]."""
    match = re.match(r"^IF\s+(.+?)\s+THEN\s+(.+)$", statement, re.IGNORECASE)
    if not match:
        return None, None
    condition_text = _normalize_expression(_strip_outer_parentheses(match.group(1)))
    condition = re.fullmatch(r"([A-Z][A-Z0-9_]*)\s*=\s*([01])", condition_text)
    branch = _ASSIGNMENT.match(match.group(2).strip())
    if not condition or not branch:
        return None, None
    subject, value = condition.group(1), int(condition.group(2))
    lhs = _normalize_expression(branch.group(1))
    rhs = _normalize_expression(branch.group(3))
    if (subject, value, lhs, rhs) != ("I", 1, "AR", "M[AR]"):
        return None, None
    lvalue_error = _validate_lvalue(lhs, line)
    rhs_error = _validate_rhs(rhs, line)
    if lvalue_error or rhs_error:
        return None, lvalue_error or rhs_error
    return MicroOperation(
        line, timing, lhs, rhs, statement, group, order, subject, value, qualifier
    ), None


def _relocate_diagnostic(error: Diagnostic, raw_line: str, part: str, expression: str | None = None) -> Diagnostic:
    # توضیح فارسی: این تابع محل خطا را از قطعهٔ جداشده به ستون واقعی آن در خط اصلی RTL برمی‌گرداند.
    part_offset = raw_line.find(part)
    if part_offset < 0:
        part_offset = len(raw_line) - len(raw_line.lstrip())
    expression_offset = part.find(expression) if expression else 0
    if expression_offset < 0:
        expression_offset = 0
    return Diagnostic(
        error.line, part_offset + expression_offset + error.column,
        error.code, error.message,
    )


def _parse_block(source: str, line_offset: int = 0) -> ParsedBlock:
    # توضیح فارسی: این تابع خط‌ها را می‌خواند، پیشوند کنترل را نگه می‌دارد، عبارت‌ها را به ریزعملیات تبدیل می‌کند و خطاهای نحوی و تعارض انتساب را ثبت می‌کند.
    operations: list[MicroOperation] = []
    conditions: list[ConditionalSkip] = []
    decoders: list[DecodeMarker] = []
    diagnostics: list[Diagnostic] = []
    previous_timing = -1
    has_timing = False
    order = 0
    next_untimed_group = 0

    # هر خط جداگانه پردازش می‌شود تا شمارهٔ خط واقعی برای گزارش خطا حفظ شود.
    for line_number, raw in enumerate(source.splitlines(), line_offset + 1):
        statement_line = _statement_line(raw)
        if not statement_line:
            continue

        # پیشوند زمانی و کنترل را با هم استخراج می‌کنیم؛ qualifier همراه ریزعملیات ذخیره می‌شود.
        timing = None
        prefix = _TIMING_PREFIX.match(statement_line)
        qualifier = _control_qualifier(prefix)
        if prefix:
            has_timing = True
            timing = _timing_value(prefix)
            if timing is None:
                diagnostics.append(Diagnostic(
                    line_number, len(raw) - len(raw.lstrip()) + prefix.start("timing") + 1,
                    "MICROOP_SYNTAX", "Mano's 4-bit sequence counter supports timing labels T0 through T15 only.",
                ))
                continue
            if timing < previous_timing:
                diagnostics.append(Diagnostic(
                    line_number, 1, "MICRO_TIMING_ORDER",
                    f"T{timing} appears after T{previous_timing}; timing labels must be nondecreasing within an instruction.",
                ))
                continue
            previous_timing = timing
            statement_line = prefix.group("body").strip()
            if not statement_line:
                diagnostics.append(Diagnostic(
                    line_number, 1, "MICROOP_INCOMPLETE_STEP",
                    "A timing label must be followed by a microoperation.",
                ))
                continue

        statement_line = _normalize_decoder_spelling(statement_line)
        parts = _split_statements(statement_line)
        if not parts:
            if timing is not None:
                diagnostics.append(Diagnostic(
                    line_number, 1, "MICROOP_INCOMPLETE_STEP",
                    "A timing label must be followed by a microoperation.",
                ))
            next_untimed_group += 1
            continue

        line_group_base = next_untimed_group
        next_untimed_group += 1 + max(group for _, group in parts)
        for part, local_group in parts:
            group = line_group_base + local_group
            order += 1
            canonical_part = _normalize_expression(part)
            if re.fullmatch(r"DECODE\s+IR", canonical_part, re.IGNORECASE):
                decoders.append(DecodeMarker(line_number, timing, part, group, order, qualifier))
                continue
            if _DECODER_ASSIGNMENT.fullmatch(canonical_part):
                decoders.append(DecodeMarker(line_number, timing, part, group, order))
                continue
            if re.match(r"^IF\b", part, re.IGNORECASE):
                guarded, guarded_error = _parse_guarded_indirect_fetch(
                    part, line_number, timing, group, order, qualifier
                )
                if guarded:
                    operations.append(guarded)
                elif guarded_error:
                    diagnostics.append(_relocate_diagnostic(guarded_error, raw, part))
                else:
                    condition, error = _parse_condition(part, line_number, timing, group, order, qualifier)
                    if error:
                        diagnostics.append(_relocate_diagnostic(error, raw, part))
                    elif condition:
                        conditions.append(condition)
                continue

            assignment = _ASSIGNMENT.match(part)
            if not assignment:
                diagnostics.append(_relocate_diagnostic(Diagnostic(
                    line_number, 1, "MICROOP_SYNTAX",
                    f"Cannot parse '{part}'. Use DESTINATION ← EXPRESSION.",
                ), raw, part))
                continue

            lhs = _normalize_expression(assignment.group(1))
            rhs = _normalize_expression(assignment.group(3))
            lvalue_error = _validate_lvalue(lhs, line_number)
            rhs_error = _validate_rhs(rhs, line_number)
            if lvalue_error:
                diagnostics.append(_relocate_diagnostic(
                    lvalue_error, raw, part, assignment.group(1)
                ))
            elif rhs_error:
                diagnostics.append(_relocate_diagnostic(
                    rhs_error, raw, part, assignment.group(3)
                ))
            else:
                operations.append(MicroOperation(
                    line_number, timing, lhs, rhs, part, group, order,
                    qualifier=qualifier,
                ))

    # Multiple labels for distinct transfers at one time are valid. Conflicting
    # writes to the same destination at the same time are ambiguous.
    writes: dict[tuple[str, int, str], str] = {}
    for operation in operations:
        group_kind = "T" if operation.timing is not None else "G"
        group_value = operation.timing if operation.timing is not None else operation.group
        key = (group_kind, group_value, operation.lhs)
        previous = writes.get(key)
        if previous is not None and previous != operation.rhs:
            group_label = f"T{group_value}" if group_kind == "T" else f"untimed group {group_value}"
            diagnostics.append(Diagnostic(
                operation.line, 1, "MICROOP_CONFLICTING_ASSIGNMENT",
                f"{group_label} assigns {operation.lhs} both '{previous}' and '{operation.rhs}'.",
            ))
        writes[key] = operation.rhs

    return ParsedBlock(
        tuple(operations), tuple(conditions), tuple(decoders),
        tuple(diagnostics), has_timing,
    )


# ---------------------------------------------------------------------------
# Instruction-level shorthand lowering.
# ---------------------------------------------------------------------------

def _address_text(address: str) -> str:
    # توضیح فارسی: این تابع شکل متنی آدرس را برای استفاده در عملوند Assembly مرتب می‌کند.
    return address.upper().zfill(3)


def _memory_operand(expression: str) -> tuple[str, bool] | None:
    # توضیح فارسی: این تابع عملوند خواندن از حافظه را تشخیص می‌دهد و مشخص می‌کند آدرس مستقیم است یا غیرمستقیم.
    indirect = _MEMORY_INDIRECT.fullmatch(expression)
    if indirect:
        return indirect.group(1), True
    direct = _MEMORY_DIRECT.fullmatch(expression)
    if direct:
        return direct.group(1), False
    return None


def _memory_destination(expression: str) -> tuple[str, bool] | None:
    # توضیح فارسی: این تابع مقصدهای نوشتن در حافظه را از انتساب‌های معمولی رجیستر جدا می‌کند.
    return _memory_operand(expression)


def _valid_address(address: str, line: int) -> Diagnostic | None:
    # توضیح فارسی: این تابع یک آدرس متنی را از نظر قالب و محدودهٔ قابل‌نمایش در معماری بررسی می‌کند.
    if not _HEX.fullmatch(address):
        return Diagnostic(line, 1, "MICROOP_SYNTAX",
                          f"Expected a hexadecimal address, got '{address}'.")
    if len(address) > 3:
        return Diagnostic(line, 1, "ADDRESS_RANGE",
                          f"Mano effective addresses are 12-bit hexadecimal values (000–FFF); got {address}.")
    return None


def _recognize_shorthand(block: ParsedBlock) -> tuple[list[Instruction], list[Diagnostic]]:
    # توضیح فارسی: این تابع الگوهای کامل و کوتاه‌شدهٔ RTL را که مستقیماً معادل یک دستور مانو هستند به نام دستور Assembly تبدیل می‌کند.
    operations = list(block.operations)
    conditions = list(block.conditions)
    ordered_instructions: list[tuple[int, Instruction]] = []
    diagnostics: list[Diagnostic] = []
    handled: set[int] = set()
    handled_conditions: set[int] = set()
    instruction_groups: list[tuple[str, int]] = []

    def add(
        source_item: MicroOperation | ConditionalSkip, mnemonic: str,
        operand: str | None = None, indirect: bool = False,
    ):
        address_text = _address_text(operand) if operand is not None else None
        text = mnemonic if operand is None else (
            f"{mnemonic} I {address_text}" if indirect
            else f"{mnemonic} {address_text}"
        )
        ordered_instructions.append((source_item.order, Instruction(source_item.line, text)))
        if source_item.timing is not None:
            instruction_groups.append(("T", source_item.timing))
        else:
            instruction_groups.append(("G", source_item.group))

    # BSA is a paired store/branch template. The return address is stored at
    # the old effective address before the branch target is advanced.
    for index, operation in enumerate(operations):
        destination = _memory_destination(operation.lhs)
        if not destination or operation.rhs != "PC":
            continue
        address, indirect = destination
        expected_target = f"M[{address}]+1" if indirect else f"{address}+1"
        branch_index = next((
            i for i, item in enumerate(operations)
            if i != index and item.lhs == "PC" and item.rhs == expected_target
            and _same_group(operation, item)
        ), None)
        if branch_index is not None:
            add(operation, "BSA", address, indirect)
            handled.update((index, branch_index))

    # ISZ tests the incremented memory word, not the original value.
    for index, operation in enumerate(operations):
        destination = _memory_destination(operation.lhs)
        if not destination or not operation.rhs.endswith("+1"):
            continue
        address, indirect = destination
        expected_word = f"M[M[{address}]]" if indirect else f"M[{address}]"
        if operation.rhs != expected_word + "+1":
            continue
        condition_index = next((
            i for i, condition in enumerate(conditions)
            if condition.subject == expected_word and condition.value == 0
            and _same_group(operation, condition)
        ), None)
        if condition_index is not None:
            add(operation, "ISZ", address, indirect)
            handled.add(index)
            handled_conditions.add(condition_index)

    # Input and output are two-transfer instructions with flag side effects.
    for index, operation in enumerate(operations):
        if operation.lhs in {"AC[0:7]", "AC[7:0]"} and operation.rhs == "INPR":
            flag_index = next((
                i for i, item in enumerate(operations)
                if item.lhs == "FGI" and item.rhs == "0"
                and _same_group(operation, item)
            ), None)
            if flag_index is not None:
                add(operation, "INP")
                handled.update((index, flag_index))
        elif operation.lhs == "OUTR" and operation.rhs in {"AC[0:7]", "AC[7:0]"}:
            flag_index = next((
                i for i, item in enumerate(operations)
                if item.lhs == "FGO" and item.rhs == "0"
                and _same_group(operation, item)
            ), None)
            if flag_index is not None:
                add(operation, "OUT")
                handled.update((index, flag_index))

    # A direct 17-bit rotate shorthand is also a single named instruction.
    for index, operation in enumerate(operations):
        if operation.lhs == "E:AC" and operation.rhs in {"CIR(E:AC)", "CIL(E:AC)"}:
            add(operation, operation.rhs.split("(", 1)[0])
            handled.add(index)

    # Ordinary one-transfer instruction templates.
    for index, operation in enumerate(operations):
        if index in handled:
            continue
        lhs, rhs = operation.lhs, operation.rhs

        if lhs == "AC" and rhs == "0":
            add(operation, "CLA")
        elif lhs == "E" and rhs == "0":
            add(operation, "CLE")
        elif lhs == "AC" and rhs == "NOT(AC)":
            add(operation, "CMA")
        elif lhs == "E" and rhs == "NOT(E)":
            add(operation, "CME")
        elif lhs == "AC" and rhs == "AC+1":
            add(operation, "INC")
        elif lhs == "S" and rhs == "0":
            add(operation, "HLT")
        elif lhs == "IEN" and rhs == "1":
            add(operation, "ION")
        elif lhs == "IEN" and rhs == "0":
            add(operation, "IOF")
        elif lhs == "AC":
            memory = _memory_operand(rhs)
            if memory:
                address, indirect = memory
                add(operation, "LDA", address, indirect)
            else:
                match = re.fullmatch(r"AC\+(M\[.*\])", rhs)
                and_match = re.fullmatch(r"AC AND (M\[.*\])", rhs)
                if match and _memory_operand(match.group(1)):
                    address, indirect = _memory_operand(match.group(1))
                    add(operation, "ADD", address, indirect)
                elif and_match and _memory_operand(and_match.group(1)):
                    address, indirect = _memory_operand(and_match.group(1))
                    add(operation, "AND", address, indirect)
                else:
                    diagnostics.append(Diagnostic(
                        operation.line, 1, "MICROOP_NO_EQUIVALENT",
                        f"'{operation.source}' is not a complete instruction-level Mano RTL template.",
                    ))
        elif lhs == "PC":
            memory = _MEMORY_DIRECT.fullmatch(rhs)
            if memory:
                # PC ← M[address] reads the branch target from memory: indirect BUN.
                add(operation, "BUN", memory.group(1), True)
            elif _MEMORY_INDIRECT.fullmatch(rhs):
                diagnostics.append(Diagnostic(
                    operation.line, 1, "MICROOP_NO_EQUIVALENT",
                    "BUN supports one memory pointer read. This source reads two.",
                ))
            elif _HEX.fullmatch(rhs):
                error = _valid_address(rhs, operation.line)
                if error:
                    diagnostics.append(error)
                else:
                    add(operation, "BUN", rhs)
            else:
                diagnostics.append(Diagnostic(
                    operation.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{operation.source}' is an internal PC transfer, not a standalone branch instruction.",
                ))
        else:
            destination = _memory_destination(lhs)
            if destination and rhs == "AC":
                address, indirect = destination
                error = _valid_address(address, operation.line)
                if error:
                    diagnostics.append(error)
                else:
                    add(operation, "STA", address, indirect)
            elif lhs == "SC" and rhs == "0":
                # SC is a microprogram control register, not an ISA opcode.
                handled.add(index)
            else:
                diagnostics.append(Diagnostic(
                    operation.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{operation.source}' is valid RTL syntax but has no standalone Mano Basic Computer instruction.",
                ))

    for index, condition in enumerate(conditions):
        if index in handled_conditions:
            continue
        mapping = {
            ("AC[15]", 0): "SPA", ("AC[15]", 1): "SNA",
            ("AC", 0): "SZA", ("E", 0): "SZE",
            ("FGI", 1): "SKI", ("FGO", 1): "SKO",
        }
        mnemonic = mapping.get((condition.subject, condition.value))
        if mnemonic:
            add(condition, mnemonic)
        else:
            diagnostics.append(Diagnostic(
                condition.line, 1, "MICROOP_NO_EQUIVALENT",
                f"Condition '{condition.source}' is not a standalone Mano skip instruction.",
            ))

    # A comma/time group is parallel, not a list of independent instructions.
    # If multiple opcodes were inferred from the same group, the RTL is ambiguous.
    instructions = [instruction for _, instruction in sorted(ordered_instructions, key=lambda item: item[0])]
    if len(instructions) > 1 and len(set(instruction_groups)) < len(instruction_groups):
        first_line = min(item.line for item in instructions)
        diagnostics.append(Diagnostic(
            first_line, 1, "MICROOP_AMBIGUOUS_SEQUENCE",
            "One simultaneous RTL group matches multiple independent Mano instructions. Use sequential statement groups or separate microprogram blocks.",
        ))
        return [], diagnostics

    return instructions, diagnostics


# ---------------------------------------------------------------------------
# Timed/untimed microoperation semantic analysis.
# ---------------------------------------------------------------------------

def _first_operation(block: ParsedBlock, lhs: str, rhs: str) -> MicroOperation | None:
    # توضیح فارسی: این تابع اولین ریزعملیات با مبدأ و مقصد مشخص را در بلوک پیدا می‌کند.
    return next(
        (item for item in block.operations if item.lhs == lhs and item.rhs == rhs),
        None,
    )


def _is_fetch_context(block: ParsedBlock) -> bool:
    # توضیح فارسی: این تابع ترتیب چرخهٔ واکشی و رمزگشایی T0 تا T2 را بررسی می‌کند تا انتقال‌های حافظه‌ای بدون زمینهٔ آدرس تفسیر نشوند.
    """Recognize a correctly ordered Mano fetch/address-decode prefix."""
    fetch_ar = _first_operation(block, "AR", "PC")
    instruction_read = _first_operation(block, "IR", "M[AR]")
    pc_increment = _first_operation(block, "PC", "PC+1")
    address_load = _first_operation(block, "AR", "IR[0:11]")
    if not (
        fetch_ar and instruction_read and pc_increment and address_load
        and _step_precedes(fetch_ar, instruction_read)
        and _same_group(instruction_read, pc_increment)
        and _step_precedes(instruction_read, address_load)
    ):
        return False

    decoder_markers = list(block.decoders) + [
        item for item in block.operations
        if item.lhs == "D0...D7" and item.rhs == "DECODE IR[12:14]"
    ]
    if any(
        not _step_precedes(instruction_read, marker)
        or not _same_group(marker, address_load)
        for marker in decoder_markers
    ):
        return False

    i_bit_loads = [
        item for item in block.operations
        if item.lhs == "I" and item.rhs == "IR[15]"
    ]
    if any(
        not _step_precedes(instruction_read, item)
        or not _same_group(item, address_load)
        for item in i_bit_loads
    ):
        return False
    return True


def _is_register_fetch_context(block: ParsedBlock) -> bool:
    # توضیح فارسی: این تابع زمینهٔ واکشی و Decode را برای دستورهای رجیستر و I/O تشخیص می‌دهد؛ این مسیر الزاماً به بارگذاری فیلد آدرس نیاز ندارد.
    """Recognize ordered fetch and decode without requiring an address-field load."""
    fetch_ar = _first_operation(block, "AR", "PC")
    instruction_read = _first_operation(block, "IR", "M[AR]")
    pc_increment = _first_operation(block, "PC", "PC+1")
    decoder_items = list(block.decoders)
    decoder_items.extend(
        item for item in block.operations
        if item.lhs == "D0...D7" and item.rhs == "DECODE IR[12:14]"
    )
    decoder = min(decoder_items, key=lambda item: item.order, default=None)
    return bool(
        fetch_ar and instruction_read and pc_increment and decoder
        and _step_precedes(fetch_ar, instruction_read)
        and _same_group(instruction_read, pc_increment)
        and _step_precedes(instruction_read, decoder)
    )


def _block_operand(block: ParsedBlock) -> str:
    # توضیح فارسی: این تابع عملوند دستور را از آدرس واقعی یا فیلد آدرس IR می‌سازد و اگر آدرس قابل‌استنتاج نباشد X می‌گذارد.
    for operation in block.operations:
        if operation.lhs == "AR" and operation.rhs == "IR[0:11]":
            return "X"
        if operation.lhs == "AR" and _HEX.fullmatch(operation.rhs):
            return operation.rhs
        if operation.lhs == "DR":
            memory = _memory_operand(operation.rhs)
            if memory:
                return memory[0]
    return "X"


def _same_group(first, second) -> bool:
    # توضیح فارسی: این تابع تعیین می‌کند دو انتقال در یک گروه هم‌زمان قرار دارند یا خیر.
    if first.timing is not None or second.timing is not None:
        return (
            first.timing is not None
            and second.timing is not None
            and first.timing == second.timing
        )
    return first.group == second.group


def _step_precedes(first, second) -> bool:
    # توضیح فارسی: این تابع فقط وقتی درست برمی‌گرداند که انتقال اول در یک گام زمانی مستقل زودتر از انتقال دوم انجام شده باشد.
    """True only when the first transfer completes in an earlier microstep."""
    return first.order < second.order and not _same_group(first, second)


def _address_field_load(block: ParsedBlock) -> MicroOperation | None:
    # توضیح فارسی: این تابع انتقال بارگذاری آدرس مؤثر از بیت‌های 0 تا 11 دستور در AR را پیدا می‌کند.
    return _first_operation(block, "AR", "IR[0:11]")


def _indirect_pointer(block: ParsedBlock) -> MicroOperation | None:
    # توضیح فارسی: این تابع واکشی اشاره‌گر غیرمستقیم را فقط با انتقال AR از M[AR] و کنترل معتبر آن تشخیص می‌دهد.
    address_load = _address_field_load(block)
    if address_load is None:
        return None
    i_bit_load = _first_operation(block, "I", "IR[15]")
    return next((
        item for item in block.operations
        if item.lhs == "AR" and item.rhs == "M[AR]"
        and _step_precedes(address_load, item)
        and (
            (
                item.qualifier is not None
                and item.qualifier.control_group == "indirect"
                and item.timing == 3
                and i_bit_load is not None
                and _step_precedes(i_bit_load, item)
            )
            or (
                item.condition_subject == "I" and item.condition_value == 1
                and i_bit_load is not None
                and _step_precedes(i_bit_load, item)
            )
            # Backward-compatible explicit pointer-fetch trace. This legacy
            # form is accepted only when it carries no decoder qualifier.
            or (item.qualifier is None and item.condition_subject is None)
        )
    ), None)


def _has_indirect_pointer(block: ParsedBlock) -> bool:
    # توضیح فارسی: این تابع نتیجهٔ تشخیص واکشی اشاره‌گر را به یک مقدار درست/نادرست تبدیل می‌کند.
    return _indirect_pointer(block) is not None


def _effective_address_ready(block: ParsedBlock) -> MicroOperation | None:
    # توضیح فارسی: این تابع مشخص می‌کند آدرس مؤثر آماده است یا باید ابتدا اشاره‌گر غیرمستقیم خوانده شود.
    address_load = _address_field_load(block)
    if address_load is None:
        return None
    return _indirect_pointer(block) or address_load


def _same_microstep(items: list[MicroOperation]) -> bool:
    # توضیح فارسی: این تابع بررسی می‌کند تمام انتقال‌های داده‌شده در یک گام هم‌زمان مانو قرار دارند.
    if not items:
        return False
    return all(_same_group(items[0], item) for item in items[1:])


_MEMORY_DECODER_MNEMONICS = {
    0: "AND", 1: "ADD", 2: "LDA", 3: "STA",
    4: "BUN", 5: "BSA", 6: "ISZ",
}


def _qualified_memory_fragment(
    block: ParsedBlock,
) -> tuple[list[Instruction], list[Diagnostic]] | None:
    # توضیح فارسی: این تابع ریزبرنامه‌های مستقل D0 تا D6 را با الگوی دقیق T4/T5/T6 تشخیص می‌دهد و به‌هیچ‌وجه از روی یک انتقال منفرد نام دستور را حدس نمی‌زند.
    """Recognize D0..D6 execution fragments without requiring fetch/decode text.

    The decoder output itself proves the opcode. This path is deliberately
    strict about T4/T5/T6 transfers and SC termination, and never guesses the
    instruction from an unqualified datapath operation.
    """
    qualified = [
        item for item in block.operations
        if item.qualifier is not None and item.qualifier.control_group == "memory"
    ]
    qualified_conditions = [
        item for item in block.conditions
        if item.qualifier is not None and item.qualifier.control_group == "memory"
    ]
    if not qualified and not qualified_conditions:
        return None
    if _is_fetch_context(block):
        return None
    if block.decoders:
        marker = block.decoders[0]
        return [], [Diagnostic(
            marker.line, 1, "MICROOP_PARTIAL_SEQUENCE",
            "A decoder marker without the complete fetch/decode context cannot be silently ignored in a D0-D6 execution fragment.",
        )]

    decoder_indices = {
        item.qualifier.decoder_index for item in qualified + qualified_conditions
    }
    if len(decoder_indices) != 1 or None in decoder_indices:
        line = min((item.line for item in qualified + qualified_conditions), default=1)
        return [], [Diagnostic(
            line, 1, "MICROOP_DECODER_MISMATCH",
            "A decoder-qualified memory fragment must use exactly one consistent D0-D6 selector.",
        )]
    decoder = next(iter(decoder_indices))
    mnemonic = _MEMORY_DECODER_MNEMONICS[decoder]

    # این جدول، انتقال‌های مجاز هر خروجی Decoder را مستقیماً از چرخه‌های مانو مشخص می‌کند.
    expected: dict[int, set[tuple[str, str]]] = {
        0: {("DR", "M[AR]"), ("AC", "AC AND DR"), ("SC", "0")},
        1: {("DR", "M[AR]"), ("AC", "AC+DR"), ("E", "COUT"), ("SC", "0")},
        2: {("DR", "M[AR]"), ("AC", "DR"), ("SC", "0")},
        3: {("M[AR]", "AC"), ("SC", "0")},
        4: {("PC", "AR"), ("SC", "0")},
        5: {("M[AR]", "PC"), ("AR", "AR+1"), ("PC", "AR"), ("SC", "0")},
        6: {("DR", "M[AR]"), ("DR", "DR+1"), ("M[AR]", "DR"), ("SC", "0")},
    }
    required_steps: dict[int, dict[tuple[str, str], int]] = {
        0: {("DR", "M[AR]"): 4, ("AC", "AC AND DR"): 5, ("SC", "0"): 5},
        1: {("DR", "M[AR]"): 4, ("AC", "AC+DR"): 5, ("E", "COUT"): 5, ("SC", "0"): 5},
        2: {("DR", "M[AR]"): 4, ("AC", "DR"): 5, ("SC", "0"): 5},
        3: {("M[AR]", "AC"): 4, ("SC", "0"): 4},
        4: {("PC", "AR"): 4, ("SC", "0"): 4},
        5: {("M[AR]", "PC"): 4, ("AR", "AR+1"): 4, ("PC", "AR"): 5, ("SC", "0"): 5},
        6: {("DR", "M[AR]"): 4, ("DR", "DR+1"): 5, ("M[AR]", "DR"): 6, ("SC", "0"): 6},
    }
    expected_conditions = 1 if decoder == 6 else 0
    errors: list[Diagnostic] = []
    seen: set[tuple[str, str]] = set()
    matched: list[MicroOperation] = []

    for operation in block.operations:
        pair = (operation.lhs, operation.rhs)
        required_timing = required_steps[decoder].get(pair)
        if required_timing is None:
            errors.append(Diagnostic(
                operation.line, 1, "MICROOP_DECODER_MISMATCH",
                f"{operation.source!r} does not belong to the D{decoder} ({mnemonic}) microprogram.",
            ))
            continue
        if operation.timing != required_timing:
            errors.append(Diagnostic(
                operation.line, 1, "MICROOP_DECODER_TIMING",
                f"D{decoder} {mnemonic} requires {operation.lhs} ← {operation.rhs} at T{required_timing}, not T{operation.timing}.",
            ))
            continue
        if operation.lhs != "SC" and operation.qualifier is None:
            errors.append(Diagnostic(
                operation.line, 1, "MICROOP_DECODER_MISSING",
                "Every execution transfer in a standalone D0-D6 fragment must carry its decoder-qualified timing prefix.",
            ))
            continue
        if operation.qualifier is not None and (
            operation.qualifier.control_group != "memory"
            or operation.qualifier.decoder_index != decoder
            or operation.qualifier.decoder_complement
        ):
            errors.append(Diagnostic(
                operation.line, 1, "MICROOP_DECODER_MISMATCH",
                "The decoder/control qualifier conflicts with the selected memory-reference instruction.",
            ))
            continue
        if pair in seen:
            errors.append(Diagnostic(
                operation.line, 1, "MICROOP_DUPLICATE_TRANSFER",
                f"{operation.lhs} ← {operation.rhs} is repeated in the D{decoder} microprogram.",
            ))
            continue
        seen.add(pair)
        matched.append(operation)

    for pair, timing in required_steps[decoder].items():
        if pair not in seen:
            line = min((item.line for item in qualified), default=1)
            errors.append(Diagnostic(
                line, 1, "MICROOP_PARTIAL_SEQUENCE",
                f"D{decoder} ({mnemonic}) is incomplete: missing {pair[0]} ← {pair[1]} at T{timing}.",
            ))

    if decoder == 6:
        if len(block.conditions) != expected_conditions:
            line = min((item.line for item in qualified), default=1)
            errors.append(Diagnostic(
                line, 1, "MICROOP_PARTIAL_SEQUENCE",
                "D6 ISZ requires exactly one IF DR = 0 THEN PC ← PC + 1 condition at T6.",
            ))
        else:
            condition = block.conditions[0]
            if (
                condition.subject != "DR" or condition.value != 0
                or condition.timing != 6
                or (
                    condition.qualifier is not None
                    and (
                        condition.qualifier.control_group != "memory"
                        or condition.qualifier.decoder_index != 6
                    )
                )
            ):
                errors.append(Diagnostic(
                    condition.line, 1, "MICROOP_DECODER_MISMATCH",
                    "D6 ISZ requires IF DR = 0 THEN PC ← PC + 1 at T6, after DR is incremented.",
                ))
    elif block.conditions:
        errors.append(Diagnostic(
            block.conditions[0].line, 1, "MICROOP_DECODER_MISMATCH",
            f"D{decoder} ({mnemonic}) does not use a conditional skip operation.",
        ))

    # A qualified fragment must terminate the instruction by clearing SC.
    if not errors:
        terminal_timing = max(required_steps[decoder].values())
        if not any(
            item.lhs == "SC" and item.rhs == "0" and item.timing == terminal_timing
            for item in block.operations
        ):
            errors.append(Diagnostic(
                min(item.line for item in matched), 1, "MICROOP_MISSING_TERMINATOR",
                f"D{decoder} ({mnemonic}) must clear SC at the end of T{terminal_timing}.",
            ))

    # Every assignment in this standalone fragment must be part of the
    # decoder's exact textbook template. This prevents silent extra effects.
    if not errors:
        for operation in block.operations:
            if (operation.lhs, operation.rhs) not in expected[decoder]:
                errors.append(Diagnostic(
                    operation.line, 1, "MICROOP_DECODER_MISMATCH",
                    f"Unexpected transfer {operation.lhs} ← {operation.rhs} in D{decoder} ({mnemonic}).",
                ))
    if errors:
        return [], errors

    instruction_line = min(item.line for item in matched if item.lhs != "SC")
    return [Instruction(instruction_line, f"{mnemonic} X")], []


def _validate_control_qualifiers(
    block: ParsedBlock, instructions: list[Instruction]
) -> list[Diagnostic]:
    # توضیح فارسی: این تابع Decoder و گروه کنترلی را با دستور شناسایی‌شده تطبیق می‌دهد و خطای D اشتباه، گروه I/R اشتباه یا زمان نادرست را رد می‌کند.
    """Reject a recognized opcode whose D/I control group proves another class."""
    qualified_items = [
        item for item in (*block.operations, *block.conditions)
        if item.qualifier is not None
    ]
    if not qualified_items:
        return []
    mnemonics = {item.assembly.split()[0] for item in instructions}
    errors: list[Diagnostic] = []
    # در برنامهٔ کامل نیز زمان دقیق هر انتقال باید با جدول کنترل مانو مطابقت داشته باشد.
    memory_steps = {
        0: {("DR", "M[AR]"): 4, ("AC", "AC AND DR"): 5, ("SC", "0"): 5},
        1: {("DR", "M[AR]"): 4, ("AC", "AC+DR"): 5, ("E", "COUT"): 5, ("SC", "0"): 5},
        2: {("DR", "M[AR]"): 4, ("AC", "DR"): 5, ("SC", "0"): 5},
        3: {("M[AR]", "AC"): 4, ("SC", "0"): 4},
        4: {("PC", "AR"): 4, ("SC", "0"): 4},
        5: {("M[AR]", "PC"): 4, ("AR", "AR+1"): 4, ("PC", "AR"): 5, ("SC", "0"): 5},
        6: {("DR", "M[AR]"): 4, ("DR", "DR+1"): 5, ("M[AR]", "DR"): 6, ("SC", "0"): 6},
    }
    memory_decoders = {
        item.qualifier.decoder_index for item in qualified_items
        if item.qualifier.control_group == "memory"
    }
    if len(memory_decoders) > 1:
        errors.append(Diagnostic(
            min(item.line for item in qualified_items), 1,
            "MICROOP_DECODER_MISMATCH",
            "One instruction block cannot mix multiple D0-D6 memory-reference decoder outputs.",
        ))
    active_memory_decoder = next(iter(memory_decoders), None)

    # If a complete fetch context is present, every execution transfer must
    # carry the same D0-D6 selector; fetch and indirect-cycle controls are separate.
    if active_memory_decoder is not None:
        terminal_timing = max(memory_steps[active_memory_decoder].values())
        if not any(
            operation.lhs == "SC" and operation.rhs == "0"
            and operation.timing == terminal_timing
            for operation in block.operations
        ):
            errors.append(Diagnostic(
                min(item.line for item in qualified_items), 1,
                "MICROOP_MISSING_TERMINATOR",
                f"D{active_memory_decoder} must clear SC at the end of T{terminal_timing}.",
            ))
        fetch_pairs = {
            ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
            ("AR", "IR[0:11]"), ("I", "IR[15]"),
        }
        for operation in block.operations:
            pair = (operation.lhs, operation.rhs)
            if pair in fetch_pairs or (operation.lhs == "SC" and operation.qualifier is None):
                continue
            if operation.qualifier is None:
                errors.append(Diagnostic(
                    operation.line, 1, "MICROOP_DECODER_MISSING",
                    "A memory execution transfer in a decoder-qualified block is missing its D0-D6 control prefix.",
                ))
            elif operation.qualifier.control_group == "indirect" and pair == ("AR", "M[AR]"):
                continue
            elif (
                operation.qualifier.control_group != "memory"
                or operation.qualifier.decoder_index != active_memory_decoder
            ):
                errors.append(Diagnostic(
                    operation.line, 1, "MICROOP_DECODER_MISMATCH",
                    "The memory execution sequence mixes incompatible decoder/control qualifiers.",
                ))
        for condition in block.conditions:
            if (
                condition.qualifier is None
                or condition.qualifier.control_group != "memory"
                or condition.qualifier.decoder_index != active_memory_decoder
            ):
                errors.append(Diagnostic(
                    condition.line, 1, "MICROOP_DECODER_MISSING",
                    "A conditional memory-reference side effect must carry the same D0-D6 selector as its instruction.",
                ))

    checked_control_groups: set[str] = set()
    for item in qualified_items:
        qualifier = item.qualifier
        group = qualifier.control_group
        if group == "memory":
            expected = _MEMORY_DECODER_MNEMONICS.get(qualifier.decoder_index)
            if expected is None or (mnemonics and expected not in mnemonics):
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_DECODER_MISMATCH",
                    f"D{qualifier.decoder_index} qualifies {expected or 'no memory instruction'}, but the RTL operations do not prove that opcode.",
                ))
            if hasattr(item, "subject"):
                expected_timing = (
                    6 if qualifier.decoder_index == 6
                    and item.subject == "DR" and item.value == 0 else None
                )
            else:
                expected_timing = memory_steps.get(qualifier.decoder_index, {}).get(
                    (getattr(item, "lhs", None), getattr(item, "rhs", None))
                )
            if expected_timing is None or item.timing != expected_timing:
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_DECODER_TIMING",
                    f"D{qualifier.decoder_index} has an invalid timing qualifier for this transfer; the Mano control step is T{expected_timing if expected_timing is not None else 'unknown'}.",
                ))
        elif group == "register":
            allowed = {"CLA", "CLE", "CMA", "CME", "CIR", "CIL", "INC",
                       "SPA", "SNA", "SZA", "SZE", "HLT"}
            if mnemonics and not mnemonics.issubset(allowed):
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_CONTROL_GROUP_MISMATCH",
                    "D7 I' T3 is the register-reference control group; an I/O or memory opcode is not valid here.",
                ))
            if item.timing != 3:
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_DECODER_TIMING",
                    "Register-reference operations must be qualified by D7 I' T3.",
                ))
            if group not in checked_control_groups:
                if not any(
                    operation.lhs == "SC" and operation.rhs == "0"
                    and operation.timing == 3 for operation in block.operations
                ):
                    errors.append(Diagnostic(
                        item.line, 1, "MICROOP_MISSING_TERMINATOR",
                        "A decoder-qualified register-reference instruction must clear SC at T3.",
                    ))
                checked_control_groups.add(group)
        elif group == "io":
            allowed = {"INP", "OUT", "SKI", "SKO", "ION", "IOF"}
            if mnemonics and not mnemonics.issubset(allowed):
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_CONTROL_GROUP_MISMATCH",
                    "D7 I T3 is the input/output control group; a register-reference opcode is not valid here.",
                ))
            if item.timing != 3:
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_DECODER_TIMING",
                    "Input/output operations must be qualified by D7 I T3.",
                ))
            if group not in checked_control_groups:
                if not any(
                    operation.lhs == "SC" and operation.rhs == "0"
                    and operation.timing == 3 for operation in block.operations
                ):
                    errors.append(Diagnostic(
                        item.line, 1, "MICROOP_MISSING_TERMINATOR",
                        "A decoder-qualified input/output instruction must clear SC at T3.",
                    ))
                checked_control_groups.add(group)
        elif group == "fetch":
            fetch_pairs = {
                ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
                ("AR", "IR[0:11]"), ("I", "IR[15]"),
            }
            if (getattr(item, "lhs", None), getattr(item, "rhs", None)) not in fetch_pairs:
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_CONTROL_GROUP_MISMATCH",
                    "The legacy R' qualifier is reserved for fetch/decode control transfers.",
                ))
        elif group == "indirect":
            if not (
                getattr(item, "lhs", None) == "AR"
                and getattr(item, "rhs", None) == "M[AR]"
                and item.timing == 3
                and mnemonics
                and mnemonics.issubset(set(_MEMORY_DECODER_MNEMONICS.values()))
            ):
                errors.append(Diagnostic(
                    item.line, 1, "MICROOP_CONTROL_GROUP_MISMATCH",
                    "D7' I T3 is only the indirect-address pointer-fetch cycle of a memory-reference instruction.",
                ))
        else:
            errors.append(Diagnostic(
                item.line, 1, "MICROOP_UNKNOWN_CONTROL_QUALIFIER",
                f"Unsupported or incomplete Mano control qualifier '{qualifier.source}' before T{item.timing}.",
            ))
    return errors


def _recognize_micro_block(block: ParsedBlock) -> tuple[list[Instruction], list[Diagnostic]]:
    # توضیح فارسی: این تابع ریزعملیات یک بلوک را کنار هم می‌گذارد و فقط وقتی همهٔ اثرهای جانبی لازم ثابت شدند یک دستور Assembly می‌سازد.
    if block.diagnostics:
        return [], list(block.diagnostics)

    # Decoder-qualified execution fragments are self-identifying: D0..D6
    # determines the memory opcode even when fetch/decode text is omitted.
    qualified_fragment = _qualified_memory_fragment(block)
    if qualified_fragment is not None:
        return qualified_fragment

    operations = list(block.operations)
    conditions = list(block.conditions)
    instructions: list[Instruction] = []
    diagnostics: list[Diagnostic] = []
    handled: set[int] = set()
    handled_conditions: set[int] = set()

    fetch_context = _is_fetch_context(block)
    register_fetch_context = _is_register_fetch_context(block)

    address = _block_operand(block)
    indirect = _has_indirect_pointer(block) or any(
        item.lhs == "DR" and (_memory_operand(item.rhs) or (None, False))[1]
        for item in operations
    )
    address_ready = _effective_address_ready(block)

    def add(line: int, mnemonic: str, with_operand: bool = False):
        text = (
            f"{mnemonic} I {address}" if with_operand and indirect
            else f"{mnemonic} {address}" if with_operand
            else mnemonic
        )
        instructions.append(Instruction(line, text))

    # A timed instruction-level shorthand remains supported, e.g.
    # T0: AC ← AC + M[100]. Do not use this escape hatch for isolated
    # datapath transfers such as DR ← AC or PC ← PC + 1.
    if len(operations) == 1 and not conditions and not block.decoders:
        only = operations[0]
        direct_candidate = ParsedBlock((only,), (), (), (), block.has_timing)
        direct, direct_errors = _recognize_shorthand(direct_candidate)
        memory_lvalue = _memory_destination(only.lhs)
        literal_memory_lvalue = bool(memory_lvalue and memory_lvalue[0] != "AR")
        literal_memory_rhs = bool(
            _memory_operand(only.rhs)
            or re.search(r"M\[(?:M\[[0-9A-F]{1,3}\]|[0-9A-F]{1,3})\]", only.rhs)
        )
        register_shorthand = (
            only.lhs in {"AC", "E", "S", "IEN"}
            and only.rhs in {"0", "1", "NOT(AC)", "NOT(E)", "AC+1"}
        )
        direct_branch = only.lhs == "PC" and (
            _HEX.fullmatch(only.rhs) or bool(_memory_operand(only.rhs))
        )
        if direct and not direct_errors and (
            literal_memory_lvalue or literal_memory_rhs or direct_branch
            or (
                register_shorthand and only.qualifier is None
                and (only.timing is None or only.timing == 3)
            )
        ):
            return direct, []

    # Find operand reads and arithmetic operations in source order.
    dr_reads = [
        i for i, item in enumerate(operations)
        if item.lhs == "DR" and (item.rhs == "M[AR]" or _memory_operand(item.rhs))
    ]
    dr_read = dr_reads[0] if dr_reads else None

    for index, operation in enumerate(operations):
        if operation.lhs != "AC" or dr_read is None or dr_read >= index:
            continue
        # A symbolic AR read requires the fetch/decode address context. A
        # literal M[address] read is self-contained and can be lowered alone.
        if operations[dr_read].rhs == "M[AR]":
            if not fetch_context or address_ready is None or not _step_precedes(address_ready, operations[dr_read]):
                continue
        elif fetch_context or register_fetch_context:
            # Do not turn a literal read into an unrelated IR-derived operand.
            continue
        # The memory read must finish after effective-address resolution and
        # before the ALU/load step. Parallel transfers consume old register values.
        if _same_group(operations[dr_read], operation):
            continue
        if operation.rhs == "AC+DR":
            # Mano ADD updates E with the carry-out in the same microstep.
            # Without that side effect the sequence is incomplete, not ADD.
            carry_index = next((
                i for i, item in enumerate(operations)
                if item.lhs == "E" and item.rhs == "COUT"
                and _same_group(operation, item)
            ), None)
            if carry_index is not None:
                add(operation.line, "ADD", True)
                handled.update((index, dr_read, carry_index))
        elif operation.rhs == "AC AND DR":
            add(operation.line, "AND", True)
            handled.update((index, dr_read))
        elif operation.rhs == "DR":
            add(operation.line, "LDA", True)
            handled.update((index, dr_read))

    # Store and branch memory-reference instructions need a decoded AR.
    if fetch_context and address_ready is not None:
        has_bsa_shape = (
            any(item.lhs == "M[AR]" and item.rhs == "PC" for item in operations)
            and any(item.lhs == "AR" and item.rhs == "AR+1" for item in operations)
        )
        for index, operation in enumerate(operations):
            if (
                operation.lhs == "M[AR]" and operation.rhs == "AC"
                and _step_precedes(address_ready, operation)
            ):
                add(operation.line, "STA", True)
                handled.add(index)
            elif (
                operation.lhs == "PC" and operation.rhs == "AR" and not has_bsa_shape
                and _step_precedes(address_ready, operation)
            ):
                add(operation.line, "BUN", True)
                handled.add(index)

    # BSA: store the old PC at the old AR, increment AR in that same step,
    # then load the incremented AR into PC in a later step.
    store_index = next((
        i for i, item in enumerate(operations)
        if item.lhs == "M[AR]" and item.rhs == "PC"
    ), None) if fetch_context else None
    if store_index is not None and address_ready is not None:
        increment_index = next((
            i for i, item in enumerate(operations)
            if item.lhs == "AR" and item.rhs == "AR+1"
            and _same_group(item, operations[store_index])
        ), None)
        branch_index = next((
            i for i, item in enumerate(operations)
            if item.lhs == "PC" and item.rhs == "AR"
            and i > max(store_index, increment_index if increment_index is not None else store_index)
            and _step_precedes(
                operations[increment_index] if increment_index is not None else operations[store_index],
                item,
            )
        ), None)
        if (
            increment_index is not None
            and _step_precedes(address_ready, operations[store_index])
            and branch_index is not None
        ):
            add(operations[store_index].line, "BSA", True)
            handled.update((store_index, increment_index, branch_index))

    # ISZ: DR must be read, incremented, written back, then tested for zero.
    read_index = next((
        i for i, item in enumerate(operations)
        if item.lhs == "DR" and item.rhs == "M[AR]"
    ), None) if fetch_context else None
    increment_index = next((
        i for i, item in enumerate(operations)
        if item.lhs == "DR" and item.rhs == "DR+1"
    ), None) if fetch_context else None
    write_index = next((
        i for i, item in enumerate(operations)
        if item.lhs == "M[AR]" and item.rhs == "DR"
    ), None) if fetch_context else None
    zero_condition_index = next((
        i for i, item in enumerate(conditions)
        if item.subject == "DR" and item.value == 0
    ), None) if fetch_context else None
    if (
        read_index is not None and increment_index is not None and write_index is not None
        and zero_condition_index is not None and address_ready is not None
        and read_index < increment_index < write_index
        and _step_precedes(address_ready, operations[read_index])
        and _step_precedes(operations[read_index], operations[increment_index])
        and _step_precedes(operations[increment_index], operations[write_index])
        and _same_group(operations[write_index], conditions[zero_condition_index])
    ):
        add(operations[increment_index].line, "ISZ", True)
        handled.update((read_index, increment_index, write_index))
        handled_conditions.add(zero_condition_index)

    # Register-reference and I/O execution is valid at T3, or after a complete
    # fetch/decode prefix when labels have been omitted. A lone T3 operation is
    # also a valid partial instruction-level shorthand used in the editor.
    non_control = [
        (i, item) for i, item in enumerate(operations)
        if (item.lhs, item.rhs) not in {
            ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
            ("AR", "IR[0:11]"), ("I", "IR[15]"),
            ("D0...D7", "DECODE IR[12:14]"), ("SC", "0"),
            ("AR", "M[AR]"),
        }
    ]
    fetch_orders = [
        item.order for item in operations
        if (item.lhs, item.rhs) in {
            ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
            ("AR", "IR[0:11]"), ("I", "IR[15]"),
            ("D0...D7", "DECODE IR[12:14]"),
        }
    ] + [item.order for item in block.decoders]
    fetch_end_order = max(fetch_orders, default=0)
    implicit_single_execution = (
        any(item.lhs == "SC" and item.rhs == "0" for item in operations)
        and len(non_control) + len(conditions) == 1
        and not fetch_context
    )

    fetch_boundary_items = [
        item for item in operations
        if item.order in fetch_orders
    ] + list(block.decoders)

    def is_execution_step(item) -> bool:
        if item.timing is not None:
            if item.timing != 3:
                return False
            if fetch_context or register_fetch_context:
                return item.order > fetch_end_order and not any(
                    _same_group(item, boundary) for boundary in fetch_boundary_items
                )
            return True
        if fetch_context or register_fetch_context:
            return item.order > fetch_end_order and not any(
                _same_group(item, boundary) for boundary in fetch_boundary_items
            )
        return implicit_single_execution

    register_context = (
        fetch_context or register_fetch_context
        or any(is_execution_step(item) for _, item in non_control)
        or any(is_execution_step(item) for item in conditions)
    )

    # Textbook RTL spells CIR/CIL as three parallel slice transfers:
    # CIR: AC(0-14) <- AC(1-15), AC(15) <- E, E <- AC(0)
    # CIL: AC(1-15) <- AC(0-14), AC(0) <- E, E <- AC(15)
    # All three assignments sample the old AC/E values in the same microstep.
    if register_context:
        for index, operation in enumerate(operations):
            if not is_execution_step(operation):
                continue
            if (operation.lhs, operation.rhs) == ("AC[0:14]", "AC[1:15]"):
                required_pairs = {("AC[15]", "E"), ("E", "AC[0]")}
                mnemonic = "CIR"
            elif (operation.lhs, operation.rhs) == ("AC[1:15]", "AC[0:14]"):
                required_pairs = {("AC[0]", "E"), ("E", "AC[15]")}
                mnemonic = "CIL"
            else:
                continue
            required = [
                (i, item) for i, item in enumerate(operations)
                if (item.lhs, item.rhs) in required_pairs
            ]
            if (
                len(required) == 2
                and all(is_execution_step(item) for _, item in required)
                and _same_microstep([operation] + [item for _, item in required])
            ):
                add(operation.line, mnemonic)
                handled.add(index)
                handled.update(i for i, _ in required)

    # Compact SHR/SHL notation is also accepted, but the bit-slice form above
    # is the canonical textbook representation.
    # CIR/CIL are simultaneous transfers. The shift and both carry-bit writes
    # must be one microstep (old AC/E values are sampled together).
    if register_context:
        for index, operation in enumerate(operations):
            if (
                operation.lhs != "AC" or operation.rhs not in {"SHR(AC)", "SHL(AC)"}
                or not is_execution_step(operation)
            ):
                continue
            if operation.rhs == "SHR(AC)":
                required = [
                    (i, item) for i, item in enumerate(operations)
                    if (item.lhs, item.rhs) in {("E", "AC[0]"), ("AC[15]", "E")}
                ]
                mnemonic = "CIR"
            else:
                required = [
                    (i, item) for i, item in enumerate(operations)
                    if (item.lhs, item.rhs) in {("E", "AC[15]"), ("AC[0]", "E")}
                ]
                mnemonic = "CIL"
            if (
                len(required) == 2
                and all(is_execution_step(item) for _, item in required)
                and _same_microstep([operation] + [item for _, item in required])
            ):
                add(operation.line, mnemonic)
                handled.add(index)
                handled.update(i for i, _ in required)

    if register_context:
        for index, operation in enumerate(operations):
            if index in handled:
                continue
            mapping = {
                ("AC", "0"): "CLA",
                ("E", "0"): "CLE",
                ("AC", "NOT(AC)"): "CMA",
                ("E", "NOT(E)"): "CME",
                ("AC", "AC+1"): "INC",
                ("S", "0"): "HLT",
                ("IEN", "1"): "ION",
                ("IEN", "0"): "IOF",
            }
            mnemonic = mapping.get((operation.lhs, operation.rhs))
            if mnemonic and is_execution_step(operation):
                add(operation.line, mnemonic)
                handled.add(index)

        # INP and OUT require their paired flag clear.
        for index, operation in enumerate(operations):
            if index in handled:
                continue
            if (
                operation.lhs in {"AC[0:7]", "AC[7:0]"} and operation.rhs == "INPR"
                and is_execution_step(operation)
            ):
                flag_index = next((
                    i for i, item in enumerate(operations)
                    if item.lhs == "FGI" and item.rhs == "0"
                    and is_execution_step(item) and _same_group(operation, item)
                ), None)
                if flag_index is not None:
                    add(operation.line, "INP")
                    handled.update((index, flag_index))
            elif (
                operation.lhs == "OUTR" and operation.rhs in {"AC[0:7]", "AC[7:0]"}
                and is_execution_step(operation)
            ):
                flag_index = next((
                    i for i, item in enumerate(operations)
                    if item.lhs == "FGO" and item.rhs == "0"
                    and is_execution_step(item) and _same_group(operation, item)
                ), None)
                if flag_index is not None:
                    add(operation.line, "OUT")
                    handled.update((index, flag_index))

        skip_map = {
            ("AC[15]", 0): "SPA", ("AC[15]", 1): "SNA",
            ("AC", 0): "SZA", ("E", 0): "SZE",
            ("FGI", 1): "SKI", ("FGO", 1): "SKO",
        }
        for index, condition in enumerate(conditions):
            mnemonic = skip_map.get((condition.subject, condition.value))
            if mnemonic and is_execution_step(condition):
                add(condition.line, mnemonic)
                handled_conditions.add(index)

    # Control plumbing is ignored only as part of a recognizable instruction
    # block. The I bit alone does not imply indirect addressing.
    consumed_decoder = None
    if fetch_context or register_fetch_context:
        fetch_pairs = {("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1")}
        if fetch_context:
            fetch_pairs.update({("AR", "IR[0:11]"), ("I", "IR[15]")})
        for index, operation in enumerate(operations):
            pair = operation.lhs, operation.rhs
            if pair in fetch_pairs:
                handled.add(index)
                fetch_pairs.remove(pair)
            elif operation.lhs == "SC" and operation.rhs == "0":
                handled.add(index)
            elif operation is address_ready and operation.rhs == "M[AR]" and any(
                len(item.assembly.split()) > 1 for item in instructions
            ):
                handled.add(index)
        decoder_operations = [
            (index, operation) for index, operation in enumerate(operations)
            if (operation.lhs, operation.rhs) == ("D0...D7", "DECODE IR[12:14]")
        ]
        decoder_items = list(block.decoders) + [operation for _, operation in decoder_operations]
        if decoder_items:
            consumed_decoder = min(decoder_items, key=lambda item: item.order)
            handled.update(index for index, operation in decoder_operations if operation is consumed_decoder)

    if not instructions and not diagnostics:
        control_only = {
            ("AR", "PC"), ("IR", "M[AR]"), ("PC", "PC+1"),
            ("AR", "IR[0:11]"), ("I", "IR[15]"),
            ("D0...D7", "DECODE IR[12:14]"), ("SC", "0"),
        }
        pairs = {(item.lhs, item.rhs) for item in operations}
        is_fetch_prefix = (
            ("AR", "PC") in pairs and ("IR", "M[AR]") in pairs
            and ("PC", "PC+1") in pairs
        )
        is_single_fetch_setup = (
            len(operations) == 1 and operations[0].lhs == "AR"
            and operations[0].rhs == "PC"
        )
        if (
            operations and all((item.lhs, item.rhs) in control_only for item in operations)
            and (is_fetch_prefix or is_single_fetch_setup)
        ):
            diagnostics.append(Diagnostic(
                operations[0].line, 1, "MICROOP_NO_INSTRUCTION",
                "This is an internal fetch/control transfer, not an executable Mano instruction.",
            ))
        else:
            for marker in block.decoders:
                diagnostics.append(Diagnostic(
                    marker.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{marker.source}' is a valid decode operation but not a standalone Mano instruction.",
                ))
            for index, operation in enumerate(operations):
                if index not in handled:
                    if (
                        operation.lhs == "DR" and operation.rhs == "M[AR]"
                        and (not fetch_context or not address_ready)
                    ):
                        diagnostics.append(Diagnostic(
                            operation.line, 1, "MICROOP_PARTIAL_SEQUENCE",
                            "DR is read through AR, but the complete fetch/decode and effective-address sequence is missing; no Assembly instruction was generated.",
                        ))

                    else:
                        diagnostics.append(Diagnostic(
                            operation.line, 1, "MICROOP_NO_EQUIVALENT",
                            f"'{operation.source}' is valid RTL, but has no standalone Mano Basic Computer assembly instruction; no complete Mano instruction equivalent is proven for this transfer.",
                        ))
            for index, condition in enumerate(conditions):
                if index not in handled_conditions:
                    diagnostics.append(Diagnostic(
                        condition.line, 1, "MICROOP_NO_EQUIVALENT",
                        f"'{condition.source}' is not part of a complete recognized Mano instruction sequence.",
                    ))
    else:
        # Do not discard an otherwise valid but unconsumed transfer.
        for marker in block.decoders:
            if marker is not consumed_decoder:
                diagnostics.append(Diagnostic(
                    marker.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{marker.source}' is not part of the recognized instruction's fetch/decode sequence.",
                ))
        for index, operation in enumerate(operations):
            if index in handled:
                continue
            if operation.lhs == "SC" and operation.rhs == "0":
                continue
            if operation.lhs == "DR" and operation.rhs == "M[AR]" and fetch_context:
                diagnostics.append(Diagnostic(
                    operation.line, 1, "MICROOP_PARTIAL_SEQUENCE",
                    "The memory word is read into DR but no matching Mano instruction consumes it.",
                ))
            else:
                diagnostics.append(Diagnostic(
                    operation.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{operation.source}' is not consumed by a complete recognized Mano instruction sequence.",
                ))
        for index, condition in enumerate(conditions):
            if index not in handled_conditions:
                diagnostics.append(Diagnostic(
                    condition.line, 1, "MICROOP_NO_EQUIVALENT",
                    f"'{condition.source}' is not part of a complete recognized Mano instruction sequence.",
                ))

    if len(instructions) > 1:
        first_line = min(item.line for item in instructions)
        diagnostics.append(Diagnostic(
            first_line, 1, "MICROOP_AMBIGUOUS_SEQUENCE",
            "One SC-terminated microprogram block matches multiple independent Mano instructions. Separate instructions into distinct blocks.",
        ))
        return [], diagnostics

    diagnostics.extend(_validate_control_qualifiers(block, instructions))
    instructions.sort(key=lambda item: item.line)
    return instructions, diagnostics


# ---------------------------------------------------------------------------
# Mode detection, block boundaries and public entry point.
# ---------------------------------------------------------------------------

def _looks_like_microprogram(text: str) -> bool:
    # توضیح فارسی: این تابع تصمیم می‌گیرد ورودی باید با تحلیل ریزعملیات پردازش شود یا با مسیر قالب‌های کوتاه‌شدهٔ RTL.
    """Distinguish timing/datapath RTL from complete instruction templates."""
    for raw in text.splitlines():
        statement = _statement_line(raw)
        if not statement:
            continue
        if _TIMING_PREFIX.match(statement):
            return True
        upper = statement.upper()

        # An IF/THEN PC increment is a named skip instruction unless its
        # condition explicitly depends on an internal DR value.
        if re.search(r"\bIF\s*\(?\s*DR\s*=", upper):
            return True
        non_condition = re.split(r"\bIF\b", upper, maxsplit=1)[0]
        if re.match(r"^IF\b", upper):
            continue

        if re.search(r"\b(?:AR|DR|IR|TR|SC|I)\s*(?:←|<-|:=|<=|=)", upper):
            return True
        if re.search(r"\bPC\s*(?:←|<-|:=|<=|=)\s*(?:PC\s*\+\s*1|AR)\b", non_condition):
            return True
        if re.search(r"\bM\s*\[\s*AR\s*\]", upper):
            return True
        if re.search(r"\bD\s*0\s*(?:-|\.{2,3}|,)", upper):
            return True
        if re.search(r"\bDECODE\s+IR\b", upper):
            return True
        if re.search(r"\bAC\s*(?:←|<-|:=|<=|=)\s*AC\s*(?:AND|∧|&)\s*DR\b", upper):
            return True
        if re.search(r"\bAC\s*(?:←|<-|:=|<=|=)\s*AC\s*\+\s*DR\b", upper):
            return True
        if re.search(r"\bE\s*(?:←|<-|:=|<=|=)\s*AC\s*[\[(]", upper):
            return True
        if re.search(r"\bAC\s*[\[(]\s*\d+\s*\]\s*(?:←|<-|:=|<=|=)", upper):
            if not re.search(r"\bAC\s*[\[(]\s*0\s*[-:]\s*7\s*[\])]\s*(?:←|<-|:=|<=|=)\s*INPR\b", upper):
                return True
        if re.search(r"\bAR\s*(?:←|<-|:=|<=|=)\s*IR\s*[\[(]", upper):
            return True
        if re.search(r"\b(?:SHR|SHL)\b", upper):
            return True
        if re.search(r"\bE\s*(?:←|<-|:=|<=|=)\s*COUT\b", upper):
            return True
    return False


def _split_micro_blocks(text: str) -> list[tuple[int, str]]:
    # توضیح فارسی: این تابع متن را در نقاط پایان SC به بلوک‌های دستور جدا می‌کند و خطوط هم‌زمان با برچسب زمانی یکسان را کنار هم نگه می‌دارد.
    """End at SC ← 0, but keep following lines with the same explicit T label."""
    blocks: list[tuple[int, str]] = []
    current: list[str] = []
    start_line = 1
    pending_end_timing: int | None = None
    pending_end_qualifier: tuple | None = None

    for line_number, raw in enumerate(text.splitlines(), 1):
        visible = _statement_line(raw)
        prefix = _TIMING_PREFIX.match(visible)
        timing = _timing_value(prefix) if prefix else None
        qualifier = _control_qualifier(prefix)
        qualifier_signature = (
            None if qualifier is None else (
                qualifier.decoder_index, qualifier.decoder_complement,
                qualifier.mode, qualifier.mode_complement,
            )
        )
        if prefix:
            visible = prefix.group("body").strip()

        # Blank and comment-only lines do not break a pending same-T group.
        if pending_end_timing is not None and not visible:
            current.append(raw)
            continue

        # An explicit repeated T label denotes the same parallel microstep,
        # even when SC ← 0 appeared earlier on another physical source line.
        if pending_end_timing is not None and (
            timing != pending_end_timing
            or qualifier_signature != pending_end_qualifier
        ):
            if any(item.strip() for item in current):
                blocks.append((start_line, "\n".join(current)))
            current = []
            start_line = line_number
            pending_end_timing = None
            pending_end_qualifier = None

        current.append(raw)
        terminates = False
        for part, _group in _split_statements(visible):
            assignment = _ASSIGNMENT.match(part)
            if assignment and (
                _normalize_expression(assignment.group(1)) == "SC"
                and _normalize_expression(assignment.group(3)) == "0"
            ):
                terminates = True
                break

        if terminates:
            if timing is not None:
                pending_end_timing = timing
                pending_end_qualifier = qualifier_signature
            else:
                if any(item.strip() for item in current):
                    blocks.append((start_line, "\n".join(current)))
                current = []
                start_line = line_number + 1
                pending_end_timing = None
                pending_end_qualifier = None

    if any(item.strip() for item in current):
        blocks.append((start_line, "\n".join(current)))
    return blocks


def _translate_instruction_level(text: str) -> TranslationResult:
    # توضیح فارسی: این تابع مسیر تبدیل قالب‌های سطح دستور را اجرا می‌کند و در صورت ناقص بودن ورودی، تشخیص مشخص برمی‌گرداند.
    parsed = _parse_block(text)
    instructions, diagnostics = _recognize_shorthand(parsed)
    if parsed.diagnostics:
        return TranslationResult(
            tuple(instructions), tuple(parsed.diagnostics) + tuple(diagnostics)
        )
    if diagnostics:
        return TranslationResult(tuple(instructions), tuple(diagnostics))
    if not instructions and (parsed.operations or parsed.conditions):
        first_line = parsed.operations[0].line if parsed.operations else parsed.conditions[0].line
        return TranslationResult((), (Diagnostic(
            first_line, 1, "UNSUPPORTED_RTL",
            "No complete instruction-level Mano RTL template was recognized.",
        ),))
    return TranslationResult(tuple(instructions), ())


def translate(text: str) -> TranslationResult:
    # تنها API عمومی موتور است؛ رابط دسکتاپ و رابط محلی وب باید همین تابع را صدا بزنند.
    # توضیح فارسی: این تابع درگاه عمومی موتور است: BOM را حذف می‌کند، نوع ورودی را بررسی می‌کند، مسیر تحلیل را انتخاب می‌کند و نتیجهٔ نهایی را می‌سازد.
    """Compile instruction-level RTL or conservative timed/untimed microprograms."""
    if not isinstance(text, str):
        return TranslationResult((), (Diagnostic(
            1, 1, "INPUT_TYPE", "RTL input must be a text string.",
        ),))
    text = text.removeprefix("\ufeff")
    if not text.strip():
        return TranslationResult((), ())

    if not _looks_like_microprogram(text):
        return _translate_instruction_level(text)

    results: list[Instruction] = []
    diagnostics: list[Diagnostic] = []
    for line_offset, block_source in _split_micro_blocks(text):
        parsed = _parse_block(block_source, line_offset - 1)
        block_instructions, block_diagnostics = _recognize_micro_block(parsed)
        results.extend(block_instructions)
        diagnostics.extend(block_diagnostics)

    results.sort(key=lambda item: item.line)
    return TranslationResult(tuple(results), tuple(diagnostics))


# ---------------------------------------------------------------------------
# Standalone file interface — no GUI, simulator or project imports.
# ---------------------------------------------------------------------------

def main() -> int:
    # CLI فقط پوستهٔ فایل است؛ منطق تبدیل در translate باقی می‌ماند.
    # توضیح فارسی: این تابع رابط خط فرمان است؛ فایل RTL را می‌خواند، خطاها را با شمارهٔ خط چاپ می‌کند و فقط در صورت موفقیت کامل فایل Assembly می‌نویسد.
    """CLI: python rtl_translator.py input.rtl -o output.asm."""
    import argparse
    from pathlib import Path
    import sys

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        if (
            args.input.resolve() == args.output.resolve()
            or (args.output.exists() and args.input.samefile(args.output))
        ):
            raise ValueError("Input and output must be different files")
        result = translate(args.input.read_text(encoding="utf-8-sig"))
        if not result.ok:
            for error in result.diagnostics:
                print(
                    f"{error.line}:{error.column}: {error.code}: {error.message}",
                    file=sys.stderr,
                )
            return 1
        # خروجی خالی نباید فایل اسمبلی قبلی را پاک کند.
        if not result.instructions or not result.assembly.strip():
            raise ValueError("MICROOP_NO_INSTRUCTION: No Assembly instructions to export")
        args.output.write_text(result.assembly + "\n", encoding="utf-8")
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
