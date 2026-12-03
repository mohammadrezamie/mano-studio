"""موتور مستقل تبدیل RTL به زبان اسمبلی کامپیوتر پایهٔ موریس مانو.

این ماژول، ورودی متنی RTL را تحلیل می‌کند و در صورت اثبات کامل الگوی یک دستور،
معادل اسمبلی آن را تولید می‌کند. منطق تبدیل در همین فایل قرار دارد و برای اجرا
به کتابخانه‌های جانبی یا رابط گرافیکی وابسته نیست؛ Python 3.10 و کتابخانهٔ
استاندارد پایتون کافی است.

دو شکل ورودی پشتیبانی می‌شود:
۱) قالب سطح دستور؛ یعنی نوشتار کوتاه‌شده‌ای که مستقیماً یک دستور مانو را توصیف می‌کند.
۲) ریزبرنامهٔ RTL؛ یعنی انتقال‌های رجیستری و حافظه‌ای همراه با زمان T و پیشوندهای
   کنترلی رمزگشا و بیت I/R، با امکان نوشتن عملیات هم‌زمان یا ترتیبی.

مراحل پردازش:
۱) یکسان‌سازی نمادها و فاصله‌های نوشتاری؛
۲) جداسازی برچسب‌های زمانی، پیشوندهای کنترلی و انتقال‌ها؛
۳) ساخت نمایش میانی از ریزعملیات، شرط‌ها و نشانگرهای رمزگشایی؛
۴) اعتبارسنجی رجیسترها، بازهٔ بیت‌ها، آدرس‌ها و ترتیب زمانی؛
۵) تطبیق ساختار ورودی با الگوهای معتبر دستورهای کامپیوتر پایهٔ مانو؛
۶) تولید اسمبلی یا گزارش خطای دقیق همراه با شمارهٔ خط و ستون.

ورودی هرگز به‌عنوان کد اجرا نمی‌شود. موتور از روی اطلاعات ناموجود، آدرس مؤثر
حدس نمی‌زند؛ اگر فقط فیلد IR(0-11) در دسترس باشد، عملوند نامعلوم با X مشخص می‌شود.
همچنین، هر ریزعملیات معتبر لزوماً یک دستور اسمبلی مستقل نیست؛ تنها توالی کامل
و قابل اثبات به دستور اسمبلی تبدیل می‌شود.

اجرای مستقل از خط فرمان:
    python rtl_translator.py input.rtl -o output.asm
"""
from __future__ import annotations

from dataclasses import dataclass
import re


# ---------------------------------------------------------------------------
# ساختارهای نتیجه و پیام‌های تشخیصی
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Instruction:
    """
    این ساختار یک دستور اسمبلیِ تولیدشده را همراه با شمارهٔ خطی نگه می‌دارد که دستور از آن
    در ورودی RTL شناسایی شده است.
    """
    line: int
    assembly: str


@dataclass(frozen=True)
class Diagnostic:
    """
    این ساختار یک خطای قابل‌ردیابی را توصیف می‌کند؛ شمارهٔ خط و ستون محل خطا، کد خطا و پیام
    توضیحی در آن ذخیره می‌شوند.
    """
    line: int
    column: int
    code: str
    message: str


@dataclass(frozen=True)
class TranslationResult:
    """
    این ساختار نتیجهٔ نهایی تبدیل را نگه می‌دارد. دستورهای اسمبلی و خطاهای تشخیصی جدا از هم
    ذخیره می‌شوند تا خروجی فقط در صورت موفقیت کامل در دسترس باشد.
    """
    instructions: tuple[Instruction, ...]
    diagnostics: tuple[Diagnostic, ...]

    @property
    def ok(self) -> bool:
        """
        مشخص می‌کند تبدیل بدون خطا انجام شده است یا نه. وجود حتی یک پیام تشخیصی به معنی ناموفق
        بودن نتیجه است.
        """
        return not self.diagnostics

    @property
    def assembly(self) -> str:
        """
        دستورهای شناسایی‌شده را به صورت متن اسمبلی و با قرار دادن هر دستور در یک خط برمی‌گرداند.
        در صورت وجود خطا، تولید خروجی متوقف می‌شود.
        """
        if not self.ok:
            raise ValueError("Translation contains errors")
        return "\n".join(item.assembly for item in self.instructions)


# ---------------------------------------------------------------------------
# تعریف زبان ورودی و یکسان‌سازی نمادها
# ---------------------------------------------------------------------------

# عرض هر رجیستر بر حسب بیت مشخص شده است؛ اعتبارسنجی شمارهٔ بیت‌ها از همین مقادیر استفاده می‌کند.
REGISTER_WIDTHS = {
    "AC": 16, "AR": 12, "DR": 16, "IR": 16, "TR": 16,
    "PC": 12, "E": 1, "SC": 4, "I": 1, "S": 1,
    "IEN": 1, "FGI": 1, "FGO": 1, "INPR": 8, "OUTR": 8,
}
REGISTER_NAMES = frozenset(REGISTER_WIDTHS)
ASSIGNMENT_OPERATORS = ("←", "<-", ":=", "<=", "=")
_SUBSCRIPT_TRANSLATION = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")
# الگوی پیشوند، شمارهٔ گام T و اجزای کنترلی D و I/R را جداگانه استخراج می‌کند.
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
    """
    شکل‌های نوشتاری مجموعهٔ خروجی‌های رمزگشای D0 تا D7 را یکسان می‌کند. این کار باعث می‌شود
    ویرگول‌های داخل نماد D0...D7 به‌اشتباه جداکنندهٔ ریزعملیات تلقی نشوند.
    """
    value = value.replace("′", "'").replace("–", "-").translate(_SUBSCRIPT_TRANSLATION)
    value = re.sub(
        r"\bD\s*0\s*,\s*(?:\.{2,3}|…)\s*,\s*D\s*7\b",
        "D0...D7", value, flags=re.IGNORECASE,
    )
    value = re.sub(r"\bD\s*0\s*-\s*D\s*7\b", "D0...D7", value, flags=re.IGNORECASE)
    return value


def _normalize_expression(value: str) -> str:
    """
    نمادهای معادل، فاصله‌ها، زیرنویس‌ها و بازه‌های بیت را به یک نمایش استاندارد تبدیل
    می‌کند. فاصلهٔ میان حروف شناسه‌ها حفظ می‌شود تا نام‌های نادرستی مانند «A C» به رجیستر
    «AC» تبدیل نشوند.
    """
    value = value.replace("′", "'").replace("–", "-").replace("—", "-")
    value = value.translate(_SUBSCRIPT_TRANSLATION).upper().strip()

    # بازه‌ها و شماره‌های بیت که با پرانتز نوشته شده‌اند، به نمایش استاندارد کروشه تبدیل می‌شوند.
    value = re.sub(
        r"\b([A-Z][A-Z0-9_]*)\s*\(\s*(\d+)\s*-\s*(\d+)\s*\)",
        r"\1[\2:\3]", value,
    )
    value = re.sub(
        r"\b([A-Z][A-Z0-9_]*)\s*\(\s*(\d+)\s*\)",
        r"\1[\2]", value,
    )

    # فاصله‌های اطراف نشانه‌های ساختاری حذف می‌شوند؛ اما فاصلهٔ میان شناسه‌ها
    # حفظ می‌شود تا عبارتی مانند «A C» به‌اشتباه به نام رجیستر «AC» تبدیل نشود.
    value = re.sub(r"\s*\[\s*", "[", value)
    value = re.sub(r"\s*\]\s*", "]", value)
    value = re.sub(r"\s*\(\s*", "(", value)
    value = re.sub(r"\s*\)\s*", ")", value)
    value = re.sub(r"\s*:\s*", ":", value)
    value = re.sub(r"\s*\+\s*", "+", value)
    value = re.sub(r"\s*-\s*", "-", value)
    value = re.sub(r"\bM\s*\[", "M[", value)

    # نمادهای معادل عملگر AND و مکمل‌گیری به شکل داخلی یکسان تبدیل می‌شوند.
    value = value.replace("∧", " AND ").replace("&", " AND ")
    value = re.sub(r"\b(AC|E)\s*'", r"NOT(\1)", value)
    value = re.sub(r"[¬~]\s*(AC|E)\b", r"NOT(\1)", value)
    value = re.sub(r"\bSHR\s+AC\b", "SHR(AC)", value)
    value = re.sub(r"\bSHL\s+AC\b", "SHL(AC)", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value


def _remove_hash_comment(raw: str) -> str:
    """
    بخش توضیحی انتهای خط را که با # یا // آغاز شده است حذف می‌کند. نقطه‌ویرگول حذف نمی‌شود،
    چون در ورودی بدون برچسب زمانی برای جدا کردن عملیات ترتیبی کاربرد دارد.
    """
    # هر دو شیوهٔ نوشتن توضیح نادیده گرفته می‌شوند؛ نقطه‌ویرگول همچنان جداکنندهٔ دستورهاست.
    raw = raw.split("#", 1)[0]
    return raw.split("//", 1)[0]


def _statement_line(raw: str) -> str:
    """
    یک خط خام از ورودی را برای تحلیل آماده می‌کند: توضیحات انتهای خط را کنار می‌گذارد و
    نمادهای نوشتاری را به شکل قابل‌پردازش تبدیل می‌کند.
    """
    return (
        _remove_hash_comment(raw).replace("′", "'").replace("–", "-")
        .translate(_SUBSCRIPT_TRANSLATION).strip()
    )


def _timing_value(prefix: re.Match[str]) -> int | None:
    """
    عدد برچسب زمانی را از پیشوند استخراج می‌کند و محدودهٔ شمارندهٔ چهار بیتی مانو، یعنی T0
    تا T15، را کنترل می‌کند. مقدار خارج از این محدوده معتبر نیست.
    """
    significant_digits = prefix.group("timing").lstrip("0") or "0"
    if len(significant_digits) > 2:
        return None
    value = int(significant_digits)
    # شمارندهٔ توالی SC چهار بیت دارد؛ بنابراین برچسب زمانی معتبر از T0 تا T15 است.
    return value if value <= 15 else None


def _looks_like_statement(value: str) -> bool:
    """
    بررسی می‌کند که یک قطعه واقعاً شکل یک دستور انتساب RTL را دارد یا فقط متنی توضیحی است که
    به‌طور اتفاقی علامت پیکان در آن دیده می‌شود.
    """
    value = value.strip()
    assignment = _ASSIGNMENT.match(value)
    if assignment:
        lhs = _normalize_expression(assignment.group(1))
        # شناسه‌ای که از نظر شکل نوشتاری درست است، حتی اگر ناشناخته باشد، برای گزارش خطای دقیق
        # به مرحلهٔ تجزیه فرستاده می‌شود؛ اما متن توضیحی مانند «note: SC» دستور محسوب نمی‌شود.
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
    """
    یک خط را به ریزعملیات جداگانه تقسیم می‌کند. ویرگول، انتقال‌های هم‌زمان را جدا می‌کند و
    نقطه‌ویرگول گروه‌های ترتیبی را؛ جداکننده‌های داخل پرانتز و کروشه نادیده گرفته می‌شوند.
    """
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
# ساختارهای نمایش میانی RTL پس از تجزیه
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class ControlQualifier:
    """
    اطلاعات پیشوند کنترلی همراه یک ریزعملیات را نگه می‌دارد. شماره و مکمل خروجی رمزگشا، بیت
    I یا R و گروه معنایی کنترل از هم جدا ذخیره می‌شوند تا هنگام تشخیص دستور، اطلاعات کنترلی
    از بین نرود.
    """
    decoder_index: int | None = None
    decoder_complement: bool = False
    mode: str | None = None
    mode_complement: bool = False
    control_group: str | None = None
    source: str = ""


def _control_qualifier(prefix: re.Match[str] | None) -> ControlQualifier | None:
    """
    پیشوند استخراج‌شده از ابتدای ریزعملیات را به اجزای مستقل تبدیل می‌کند: خروجی رمزگشا،
    علامت مکمل، بیت I یا R و گروه کنترلی مانند حافظه‌ای، رجیستری یا ورودی/خروجی.
    """
    if prefix is None:
        return None
    # ابتدا متن خام پیشوند جدا می‌شود تا D7 و D7' یا I و I' قابل تفکیک بمانند.
    decoder_text = prefix.group("decoder")
    mode_text = prefix.group("mode")
    # پیشوندی مانند T4 یا T5 به‌تنهایی فقط زمان را مشخص می‌کند و پیشوند کنترلی محسوب نمی‌شود.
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
        # این شکل کوتاه برای سازگاری با فایل‌های ساخته‌شده در نسخه‌های قبلی برنامه پذیرفته می‌شود.
        group = "register"
    elif decoder_index is None and mode == "R" and mode_complement:
        # نماد R' شکل قدیمی پیشوند کنترل چرخهٔ واکشی و رمزگشایی در برخی فایل‌های RTL است.
        group = "fetch"
    return ControlQualifier(
        decoder_index, decoder_complement, mode, mode_complement, group,
        " ".join(part for part in (decoder_text, mode_text) if part) or "",
    )


@dataclass(frozen=True)
class MicroOperation:
    """
    نمایش میانی یک انتقال RTL است. مقصد و عبارت مبدأ، زمان اجرا، گروه هم‌زمانی، ترتیب ورود
    در متن و پیشوند کنترلی در این ساختار نگه‌داری می‌شوند.
    """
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
    """
    یک شرط پرش را نمایش می‌دهد. اگر شرط برقرار باشد، اثر آن افزایش یک‌واحدی شمارندهٔ برنامه،
    یعنی PC، است.
    """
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
    """
    نشان می‌دهد فیلد opcode دستور از IR رمزگشایی شده است. این نشانگر با فعال شدن یک خروجی
    مشخص رمزگشا مانند D2 تفاوت دارد.
    """
    line: int
    timing: int | None
    source: str
    group: int
    order: int
    qualifier: ControlQualifier | None = None


@dataclass(frozen=True)
class ParsedBlock:
    """
    نمایش میانی یک بلوک RTL پس از تجزیه است و ریزعملیات، شرط‌ها، نشانگرهای رمزگشایی، خطاها و
    وجود یا نبود برچسب زمانی را در خود نگه می‌دارد.
    """
    operations: tuple[MicroOperation, ...]
    conditions: tuple[ConditionalSkip, ...]
    decoders: tuple[DecodeMarker, ...]
    diagnostics: tuple[Diagnostic, ...]
    has_timing: bool


def _validate_slices(expression: str, line: int) -> Diagnostic | None:
    """
    شمارهٔ بیت‌ها و بازه‌های بیتی استفاده‌شده در عبارت را با عرض واقعی رجیستر مقصد یا مبدأ
    مقایسه می‌کند. دسترسی خارج از محدوده با خطای مشخص رد می‌شود.
    """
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
    """
    آدرس‌های صریح حافظه را کنترل می‌کند. چون آدرس در کامپیوتر پایهٔ مانو ۱۲ بیتی است، مقدار
    هگزادسیمال نباید از FFF بزرگ‌تر باشد.
    """
    for match in re.finditer(r"M\s*\[\s*([0-9A-F]+)\s*\]", expression, re.IGNORECASE):
        error = _valid_address(match.group(1), line, match.start(1) + 1)
        if error is not None:
            return error
    return None


def _validate_rhs(rhs: str, line: int, source: str | None = None) -> Diagnostic | None:
    """
    عبارت سمت راست انتساب را از نظر کامل بودن، نمادهای مجاز، عملگرها، پرانتزها، بازهٔ بیت و
    ارجاع حافظه بررسی می‌کند. عبارت ناشناخته یا ناقص پیش از مرحلهٔ تشخیص دستور رد می‌شود.
    """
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
    address_error = _validate_memory_addresses(source if source is not None else rhs, line)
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


def _validate_lvalue(lhs: str, line: int, source: str | None = None) -> Diagnostic | None:
    """
    مقصد سمت چپ انتساب را بررسی می‌کند تا فقط رجیستر شناخته‌شده، بخش معتبر یک رجیستر یا محل
    مجاز حافظه قابل نوشتن باشد.
    """
    if lhs in {"E:AC", "D0...D7"}:
        return None
    if _MEMORY_LVALUE.fullmatch(lhs):
        return _validate_memory_addresses(source if source is not None else lhs, line)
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
    """
    فقط یک جفت پرانتز بیرونی را حذف می‌کند؛ آن هم زمانی که تمام عبارت داخل همان جفت قرار
    گرفته باشد. پرانتزهای داخلی و ساختار شرط دست‌نخورده می‌مانند.
    """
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
    """
    ساختار IF ... THEN را تحلیل می‌کند و شرط را فقط زمانی می‌پذیرد که شاخهٔ آن دقیقاً انتقال
    PC ← PC + 1 باشد. سپس منبع شرط و مقدار صفر یا یک را ثبت می‌کند.
    """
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
    """
    شکل شرطی چرخهٔ آدرس‌دهی غیرمستقیم مانو را تشخیص می‌دهد: اگر I برابر یک باشد، مقدار M[AR]
    در AR قرار می‌گیرد. این انتقال به‌عنوان یک ریزعملیات شرطی ثبت می‌شود.
    """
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
    """
    ستون خطا را از قطعهٔ جداشده به موقعیت واقعی آن در خط اصلی ورودی برمی‌گرداند تا پیام خطا
    دقیقاً به محل نوشتار کاربر اشاره کند.
    """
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


def _ascii_lookalike(value: str) -> int | None:
    """Find a non-ASCII letter that Unicode case conversion turns into ASCII."""
    return next((
        index for index, char in enumerate(value)
        if not char.isascii() and char.isalpha() and char.upper().isascii()
    ), None)


def _parse_block(source: str, line_offset: int = 0) -> ParsedBlock:
    """
    متن RTL را خط‌به‌خط تجزیه می‌کند، پیشوندهای زمانی و کنترلی را استخراج می‌کند، انتساب‌ها
    را به ریزعملیات تبدیل می‌کند و خطاهای نحوی یا تعارض در نوشتن رجیسترها را ثبت می‌کند.
    """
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
        if prefix and (lookalike := _ascii_lookalike(statement_line[:prefix.start("body")])) is not None:
            diagnostics.append(Diagnostic(
                line_number, len(raw) - len(raw.lstrip()) + lookalike + 1,
                "MICROOP_SYNTAX", "Use ASCII letters for RTL control labels.",
            ))
            continue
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
            if (lookalike := _ascii_lookalike(part)) is not None:
                diagnostics.append(_relocate_diagnostic(Diagnostic(
                    line_number, lookalike + 1, "MICROOP_SYNTAX",
                    "Use ASCII letters for RTL registers and keywords.",
                ), raw, part))
                continue
            canonical_part = _normalize_expression(part)
            if (
                re.fullmatch(r"DECODE\s+IR", canonical_part, re.IGNORECASE)
                or _DECODER_ASSIGNMENT.fullmatch(canonical_part)
            ):
                if qualifier is not None and qualifier.control_group != "fetch":
                    diagnostics.append(_relocate_diagnostic(Diagnostic(
                        line_number, 1, "MICROOP_CONTROL_GROUP_MISMATCH",
                        "Decoding IR belongs to fetch/decode; use T2 or the legacy R'T2 prefix.",
                    ), raw, part))
                elif qualifier is not None and timing != 2:
                    diagnostics.append(_relocate_diagnostic(Diagnostic(
                        line_number, 1, "MICROOP_DECODER_TIMING",
                        "The legacy R' prefix decodes IR at T2.",
                    ), raw, part))
                else:
                    decoders.append(DecodeMarker(line_number, timing, part, group, order, qualifier))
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
            lvalue_error = _validate_lvalue(lhs, line_number, assignment.group(1))
            rhs_error = _validate_rhs(rhs, line_number, assignment.group(3))
            if rhs_error is None and lhs == "PC" and rhs in REGISTER_NAMES and _HEX.fullmatch(rhs):
                rhs_error = _valid_address(rhs, line_number)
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

    # چند انتقال متفاوت می‌توانند برچسب زمانی یکسان داشته باشند؛ اما نوشتن دو مقدار متفاوت
    # در یک زمان واحد روی یک مقصد، تعارض محسوب می‌شود و قابل قبول نیست.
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
# تبدیل قالب‌های کوتاه‌شدهٔ سطح دستور
# ---------------------------------------------------------------------------

def _address_text(address: str) -> str:
    """
    آدرس هگزادسیمال را برای نمایش در عملوند اسمبلی به حروف بزرگ تبدیل می‌کند و در صورت نیاز
    از سمت چپ با صفر تا سه رقم کامل می‌کند.
    """
    return address.upper().zfill(3)


def _memory_operand(expression: str) -> tuple[str, bool] | None:
    """
    ارجاع حافظه در سمت راست یک عبارت را تشخیص می‌دهد و آدرس آن را همراه با مشخص کردن مستقیم
    یا غیرمستقیم بودن دسترسی برمی‌گرداند.
    """
    indirect = _MEMORY_INDIRECT.fullmatch(expression)
    if indirect:
        return indirect.group(1), True
    direct = _MEMORY_DIRECT.fullmatch(expression)
    if direct:
        return direct.group(1), False
    return None


def _memory_destination(expression: str) -> tuple[str, bool] | None:
    """
    ارجاع حافظه در سمت چپ انتساب را به‌عنوان مقصد نوشتن تشخیص می‌دهد و آن را از مقصدهای
    رجیستری جدا می‌کند.
    """
    return _memory_operand(expression)


def _valid_address(address: str, line: int, column: int = 1) -> Diagnostic | None:
    """
    قالب هگزادسیمال و محدودهٔ ۱۲ بیتی یک آدرس را کنترل می‌کند و در صورت نامعتبر بودن، پیام
    تشخیصی مناسب می‌سازد.
    """
    if not _HEX.fullmatch(address):
        return Diagnostic(line, column, "MICROOP_SYNTAX",
                          f"Expected a hexadecimal address, got '{address}'.")
    if address.upper() in REGISTER_NAMES:
        return Diagnostic(
            line, column, "MICROOP_SYNTAX",
            f"'{address}' names a register; use the zero-padded hexadecimal address '{_address_text(address)}' for a fixed address.",
        )
    if len(address) > 3:
        return Diagnostic(line, column, "ADDRESS_RANGE",
                          f"Mano effective addresses are 12-bit hexadecimal values (000–FFF); got {address}.")
    return None


def _recognize_shorthand(block: ParsedBlock) -> tuple[list[Instruction], list[Diagnostic]]:
    """
    الگوهای کامل و کوتاه‌شدهٔ RTL را بررسی می‌کند و فقط در صورت تطبیق با اثرهای لازم یک
    دستور مشخص کامپیوتر پایهٔ مانو، نام اسمبلی آن را تولید می‌کند.
    """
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
        """
        دستور شناسایی‌شده را با شمارهٔ خط مبدأ به فهرست خروجی اضافه می‌کند. اگر دستور عملوند
        حافظه‌ای داشته باشد، آدرس و نوع آدرس‌دهی مستقیم یا غیرمستقیم نیز به متن اسمبلی افزوده
        می‌شود.
        """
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

    # دستور BSA یک الگوی ترکیبی ذخیره و پرش دارد: آدرس بازگشت در محل آدرس مؤثر ذخیره می‌شود
    # و سپس آدرس مقصد برای ورود به زیرروال یک واحد افزایش می‌یابد.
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

    # در دستور ISZ، شرط صفر بودن پس از افزایش و نوشتن دوبارهٔ کلمهٔ حافظه بررسی می‌شود، نه پیش از آن.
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

    # دستورهای ورودی و خروجی علاوه بر انتقال داده، پرچم آماده‌بودن دستگاه را نیز تغییر می‌دهند.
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

    # نمایش فشردهٔ چرخش ۱۷ بیتی AC و E نیز در صورت کامل بودن، یک دستور مستقل محسوب می‌شود.
    for index, operation in enumerate(operations):
        if operation.lhs == "E:AC" and operation.rhs in {"CIR(E:AC)", "CIL(E:AC)"}:
            add(operation, operation.rhs.split("(", 1)[0])
            handled.add(index)

    # الگوهای ساده‌ای که با یک انتقال کامل قابل شناسایی هستند.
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
                # در PC ← M[address]، مقصد پرش از محتوای حافظه خوانده می‌شود؛ بنابراین دستور BUN
                # غیرمستقیم است.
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
                # رجیستر SC بخشی از کنترل ریزبرنامه است و به‌تنهایی معادل یک دستور مجموعه‌دستورها نیست.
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

    # انتقال‌هایی که با ویرگول یا برچسب زمانی یکسان مشخص شده‌اند، هم‌زمان اجرا می‌شوند
    # و نمی‌توان آن‌ها را چند دستور مستقل فرض کرد؛ چنین برداشتی ورودی مبهم ایجاد می‌کند.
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
# تحلیل معنایی ریزعملیات زمان‌دار و بدون زمان
# ---------------------------------------------------------------------------

def _first_operation(block: ParsedBlock, lhs: str, rhs: str) -> MicroOperation | None:
    """
    اولین ریزعملیاتی را پیدا می‌کند که مقصد و عبارت مبدأ آن با مقادیر درخواستی برابر باشند.
    """
    return next(
        (item for item in block.operations if item.lhs == lhs and item.rhs == rhs),
        None,
    )


def _is_fetch_context(block: ParsedBlock) -> bool:
    """
    ترتیب چرخهٔ واکشی و رمزگشایی دستور را بررسی می‌کند: انتقال PC به AR، خواندن حافظه در IR،
    افزایش PC و بارگذاری فیلد آدرس. بدون این زمینه، انتقال‌های وابسته به AR نباید به‌اشتباه
    به دستور حافظه‌ای تبدیل شوند.
    """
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
    """
    زمینهٔ واکشی و رمزگشایی لازم برای دستورهای مرجع رجیستر و ورودی/خروجی را تشخیص می‌دهد.
    این مسیر برخلاف دستورهای حافظه‌ای به بارگذاری فیلد آدرس در AR نیاز ندارد.
    """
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
    """
    عملوند دستور را از آدرس صریح یا فیلد آدرس دستور استخراج می‌کند. اگر ورودی فقط IR(0-11)
    را نشان دهد و مقدار واقعی آدرس معلوم نباشد، از X به‌عنوان جای‌نگهدار استفاده می‌شود.
    """
    for operation in block.operations:
        if operation.lhs == "AR" and operation.rhs == "IR[0:11]":
            return "X"
        if operation.lhs == "AR" and _valid_address(operation.rhs, operation.line) is None:
            return operation.rhs
        if operation.lhs == "DR":
            memory = _memory_operand(operation.rhs)
            if memory:
                return memory[0]
    return "X"


def _same_group(first, second) -> bool:
    """
    مشخص می‌کند دو ریزعملیات در یک گام هم‌زمان قرار دارند یا نه؛ برچسب T برای ورودی زمان‌دار
    و شمارهٔ گروه برای ورودی بدون زمان مبنا قرار می‌گیرد.
    """
    if first.timing is not None or second.timing is not None:
        return (
            first.timing is not None
            and second.timing is not None
            and first.timing == second.timing
        )
    return first.group == second.group


def _step_precedes(first, second) -> bool:
    """
    بررسی می‌کند ریزعملیات اول در یک گام مستقل، پیش از ریزعملیات دوم اجرا شده باشد. دو
    انتقال هم‌زمان از نظر ترتیب اجرا بر یکدیگر تقدم ندارند.
    """
    return first.order < second.order and not _same_group(first, second)


def _address_field_load(block: ParsedBlock) -> MicroOperation | None:
    """
    انتقال بارگذاری فیلد آدرس دستور، یعنی AR ← IR(0-11)، را در بلوک پیدا می‌کند.
    """
    return _first_operation(block, "AR", "IR[0:11]")


def _indirect_pointer(block: ParsedBlock) -> MicroOperation | None:
    """
    چرخهٔ خواندن اشاره‌گر در آدرس‌دهی غیرمستقیم را پیدا می‌کند. انتقال AR ← M[AR] فقط با
    ترتیب زمانی و شرط یا پیشوند کنترلی معتبر پذیرفته می‌شود.
    """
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
            # برای سازگاری با ورودی‌های قدیمی، شکل صریح چرخهٔ واکشی اشاره‌گر نیز پذیرفته می‌شود؛ این
            # حالت فقط زمانی معتبر است که پیشوند رمزگشای جداگانه‌ای برای آن نوشته نشده باشد.
            or (item.qualifier is None and item.condition_subject is None)
        )
    ), None)


def _has_indirect_pointer(block: ParsedBlock) -> bool:
    """
    نتیجهٔ تشخیص چرخهٔ خواندن اشاره‌گر را به یک مقدار درست یا نادرست تبدیل می‌کند.
    """
    return _indirect_pointer(block) is not None


def _effective_address_ready(block: ParsedBlock) -> MicroOperation | None:
    """
    مشخص می‌کند آدرس مؤثر چه زمانی آماده است: در آدرس‌دهی مستقیم پس از بارگذاری فیلد آدرس و
    در آدرس‌دهی غیرمستقیم پس از خواندن اشاره‌گر.
    """
    address_load = _address_field_load(block)
    if address_load is None:
        return None
    return _indirect_pointer(block) or address_load


def _same_microstep(items: list[MicroOperation]) -> bool:
    """
    بررسی می‌کند همهٔ ریزعملیات داده‌شده در یک گام هم‌زمان اجرا شوند؛ این شرط برای
    انتقال‌هایی که از مقدار قبلی رجیسترها نمونه‌برداری می‌کنند ضروری است.
    """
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
    """
    یک قطعهٔ مستقل از ریزبرنامهٔ حافظه‌ای D0 تا D6 را با جدول دقیق ریزعملیات و زمان‌های T4
    تا T6 تطبیق می‌دهد. خروجی رمزگشا نوع دستور را مشخص می‌کند، اما تولید اسمبلی فقط پس از
    کامل بودن همهٔ انتقال‌ها و پاک شدن SC انجام می‌شود.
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

    # این جدول، انتقال‌های مجاز هر خروجی رمزگشا را مستقیماً از چرخه‌های مانو مشخص می‌کند.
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

    # هر قطعهٔ دارای پیشوند رمزگشا باید در پایان مرحلهٔ اجرای دستور، SC را صفر کند.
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

    # در این حالت مستقل، تمام انتساب‌های بلوک باید دقیقاً عضو الگوی شناخته‌شدهٔ همان
    # خروجی رمزگشا باشند؛ این کنترل از پذیرفته شدن اثر جانبی اضافه جلوگیری می‌کند.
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
    """
    پیشوندهای کنترلی را با دستور شناسایی‌شده تطبیق می‌دهد. این بررسی مانع پذیرفته شدن دستور
    با خروجی رمزگشا اشتباه، گروه I/R ناسازگار یا زمان اجرای نادرست می‌شود.
    """
    qualified_items = [
        item for item in (*block.operations, *block.conditions)
        if item.qualifier is not None
    ]
    if not qualified_items:
        return []
    mnemonics = {item.assembly.split()[0] for item in instructions}
    errors: list[Diagnostic] = []
    # حتی در برنامهٔ کامل، شمارهٔ گام هر انتقال باید دقیقاً با جدول سیگنال‌های کنترلی مانو سازگار باشد.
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

    # اگر چرخهٔ کامل واکشی در ورودی وجود داشته باشد، هر انتقال مرحلهٔ اجرا باید
    # همان خروجی D0 تا D6 را داشته باشد؛ کنترل واکشی و چرخهٔ آدرس‌دهی غیرمستقیم جدا هستند.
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


def _allows_single_transfer_shorthand(operation: MicroOperation) -> bool:
    """Allow plain shorthand and the legacy single R' T0 direct-literal ADD."""
    qualifier = operation.qualifier
    return qualifier is None or (
        qualifier.control_group == "fetch" and operation.timing == 0
        and operation.lhs == "AC"
        and re.fullmatch(r"AC\+M\[[0-9A-F]{1,3}\]", operation.rhs) is not None
    )


def _recognize_micro_block(block: ParsedBlock) -> tuple[list[Instruction], list[Diagnostic]]:
    """
    ریزعملیات یک بلوک را از نظر ترتیب، هم‌زمانی، اثرهای جانبی و پیشوندهای کنترلی کنار هم
    می‌گذارد. فقط وقتی الگوی کامل یک دستور مانو اثبات شود، معادل اسمبلی تولید می‌شود.
    """
    if block.diagnostics:
        return [], list(block.diagnostics)

    # در قطعهٔ اجرایی دارای پیشوند رمزگشا، خروجی D0 تا D6 نوع دستور حافظه‌ای را
    # مشخص می‌کند؛ حتی اگر متن چرخهٔ واکشی و رمزگشایی در ورودی نیامده باشد.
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
        """
        نام دستور و در صورت نیاز عملوند آن را می‌سازد و همراه با شمارهٔ خط مبدأ به فهرست
        دستورهای خروجی اضافه می‌کند.
        """
        text = (
            f"{mnemonic} I {address}" if with_operand and indirect
            else f"{mnemonic} {address}" if with_operand
            else mnemonic
        )
        instructions.append(Instruction(line, text))

    # قالب کوتاه‌شدهٔ سطح دستور با برچسب زمانی نیز پذیرفته می‌شود؛ برای نمونه:
    # T0: AC ← AC + M[100]. این مسیر برای انتقال‌های داخلیِ تنها، مانند
    # DR ← AC یا PC ← PC + 1، به کار نمی‌رود؛ چون چنین انتقالی به‌تنهایی یک دستور کامل نیست.
    if (
        len(operations) == 1 and not conditions and not block.decoders
        and _allows_single_transfer_shorthand(operations[0])
    ):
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
                register_shorthand and (only.timing is None or only.timing == 3)
            )
        ):
            return direct, []

    # خواندن عملوند از حافظه و عملیات حسابی به ترتیب وقوع در متن بررسی می‌شوند.
    dr_reads = [
        i for i, item in enumerate(operations)
        if item.lhs == "DR" and (item.rhs == "M[AR]" or _memory_operand(item.rhs))
    ]
    dr_read = dr_reads[0] if dr_reads else None

    for index, operation in enumerate(operations):
        if operation.lhs != "AC" or dr_read is None or dr_read >= index:
            continue
        # خواندن از M[AR] به زمینهٔ کامل واکشی و بارگذاری آدرس نیاز دارد؛ اما
        # خواندن از آدرس صریح M[address] اطلاعات لازم را در خود دارد و مستقل قابل تبدیل است.
        if operations[dr_read].rhs == "M[AR]":
            if not fetch_context or address_ready is None or not _step_precedes(address_ready, operations[dr_read]):
                continue
        elif fetch_context or register_fetch_context:
            # آدرس صریح نباید با فیلد آدرس یک دستور دیگر از IR جایگزین شود.
            continue
        # خواندن حافظه باید پس از آماده شدن آدرس مؤثر و پیش از عملیات بارگذاری یا محاسبهٔ
        # واحد حساب و منطق انجام شود؛ انتقال‌های موازی مقدار قبلی رجیسترها را مصرف می‌کنند.
        if _same_group(operations[dr_read], operation):
            continue
        if operation.rhs == "AC+DR":
            # در دستور ADD، بیت نقلی خروجی نیز باید در همان گام زمانی در E ذخیره شود.
            # اگر این اثر جانبی وجود نداشته باشد، توالی برای اثبات دستور ADD کامل نیست.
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

    # دستورهای ذخیره و پرش حافظه‌ای برای تعیین عملوند به AR بارگذاری‌شده نیاز دارند.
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

    # در BSA، مقدار قبلی PC در آدرس قبلی AR ذخیره می‌شود و AR در همان گام افزایش می‌یابد؛
    # سپس در گام بعدی مقدار افزایش‌یافتهٔ AR به PC منتقل می‌شود.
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

    # در ISZ، داده ابتدا از حافظه به DR خوانده، افزایش و دوباره در حافظه نوشته می‌شود؛ سپس صفر
    # بودن آن بررسی می‌شود.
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

    # مرحلهٔ اجرای دستورهای مرجع رجیستر و ورودی/خروجی در T3 انجام می‌شود؛ در ورودی بدون
    # برچسب زمانی نیز باید پس از چرخهٔ کامل واکشی و رمزگشایی قرار بگیرد. یک انتقال منفرد T3
    # هم می‌تواند به‌عنوان قالب کوتاه‌شدهٔ سطح دستور بررسی شود، مشروط بر آن‌که الگویش کامل باشد.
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
        """
        تشخیص می‌دهد یک ریزعملیات متعلق به مرحلهٔ اجرای دستور است، نه چرخهٔ واکشی یا رمزگشایی.
        در ورودی زمان‌دار، زمان T3 و در ورودی دارای زمینهٔ واکشی، ترتیب پس از پایان واکشی ملاک
        است.
        """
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

    # در نوشتار ریزعملیاتی کتاب، دستورهای CIR و CIL با سه انتقال هم‌زمانِ بخش‌های رجیستر نمایش
    # داده می‌شوند:
    # CIR: AC(0-14) ← AC(1-15)، AC(15) ← E و E ← AC(0)
    # CIL: AC(1-15) ← AC(0-14)، AC(0) ← E و E ← AC(15)
    # هر سه انتقال در یک گام اجرا می‌شوند و مقدارهای قبلی AC و E را نمونه‌برداری می‌کنند.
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

    # نمایش فشردهٔ SHR و SHL نیز پذیرفته می‌شود؛ با این حال شکل مبتنی بر بازهٔ بیت
    # همان نمایش صریح و مطابق نوشتار کتاب در نظر گرفته می‌شود.
    # انتقال‌های سازندهٔ CIR و CIL هم‌زمان هستند؛ جابه‌جایی بیت‌ها و هر دو نوشتن مربوط به
    # بیت نقلی باید در یک گام انجام شوند تا همه از مقدار قبلی AC و E استفاده کنند.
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

        # تشخیص INP و OUT به انتقال داده و صفر شدن پرچم متناظر در همان گام نیاز دارد.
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

    # انتقال‌های کنترلی مانند واکشی و پاک کردن SC فقط وقتی نادیده گرفته می‌شوند که بخشی از
    # یک دستور کامل و قابل‌شناسایی باشند؛ وجود بیت I به‌تنهایی آدرس‌دهی غیرمستقیم را ثابت نمی‌کند.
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
        # هیچ انتقال معتبرِ باقی‌مانده‌ای نباید بی‌صدا حذف شود؛ انتقال مصرف‌نشده باید گزارش شود.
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
# تشخیص نوع ورودی، مرزبندی بلوک‌ها و درگاه عمومی تبدیل
# ---------------------------------------------------------------------------

def _looks_like_microprogram(text: str) -> bool:
    """
    نوع ورودی را تشخیص می‌دهد تا مسیر مناسب انتخاب شود: ریزبرنامهٔ دارای ریزعملیات و
    زمان‌بندی، یا قالب کوتاه‌شدهٔ سطح دستور.
    """
    for raw in text.splitlines():
        statement = _statement_line(raw)
        if not statement:
            continue
        if _TIMING_PREFIX.match(statement):
            return True
        upper = statement.upper()

        # شرط IF که در شاخهٔ خود PC را افزایش می‌دهد معمولاً یک دستور پرش شرطی است؛ مگر آن‌که
        # شرط به مقدار داخلی DR وابسته باشد که در تحلیل ریزبرنامه بررسی می‌شود.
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
    """
    ورودی را به بلوک‌های مستقل دستور تقسیم می‌کند. پاک شدن SC پایان بلوک را نشان می‌دهد، اما
    خطوط تکراری با همان زمان و پیشوند کنترلی همچنان در یک گام هم‌زمان نگه داشته می‌شوند.
    """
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

        # خط خالی یا خطی که فقط توضیح دارد، گروه انتقال‌های دارای برچسب زمانی یکسان را نمی‌شکند.
        if pending_end_timing is not None and not visible:
            current.append(raw)
            continue

        # تکرار صریح یک برچسب T به معنی ادامهٔ همان گام هم‌زمان است؛
        # حتی اگر انتقال SC ← 0 در خط فیزیکی قبلی نوشته شده باشد.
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
    """
    مسیر تبدیل قالب‌های سطح دستور را اجرا می‌کند؛ ابتدا ورودی را تجزیه می‌کند، سپس الگوهای
    شناخته‌شده را به اسمبلی تبدیل می‌کند و خطاها را بدون تولید خروجی ناقص برمی‌گرداند.
    """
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
    """
    درگاه عمومی موتور تبدیل است. نوع ورودی را کنترل می‌کند، علامت BOM را حذف می‌کند، مسیر
    تحلیل مناسب را انتخاب می‌کند و نتیجهٔ نهایی شامل دستورها یا خطاها را برمی‌گرداند.
    """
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
# رابط مستقل خط فرمان؛ بدون وابستگی به رابط گرافیکی یا شبیه‌ساز
# ---------------------------------------------------------------------------

def _write_assembly_file(path, assembly: str) -> None:
    """Stage the complete output beside the destination before replacing it."""
    import os
    from pathlib import Path
    from stat import S_IMODE
    from tempfile import NamedTemporaryFile

    if path.exists() and not path.is_file():
        raise ValueError("Assembly output must be a regular file")

    temporary = None
    try:
        # Keep the staging file on the same filesystem as the destination.
        with NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=path.parent,
            prefix=".mano-asm-", suffix=".tmp", delete=False,
        ) as stream:
            temporary = Path(stream.name)
            stream.write(assembly + "\n")
            stream.flush()
            os.fsync(stream.fileno())
        if os.name == "posix" and path.exists():
            temporary.chmod(S_IMODE(path.stat().st_mode) & 0o777)
        os.replace(temporary, path)
        temporary = None
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main() -> int:
    """
    رابط خط فرمان فایل مستقل است. فایل RTL را می‌خواند، تابع عمومی تبدیل را اجرا می‌کند،
    خطاها را با شمارهٔ خط و ستون نمایش می‌دهد و فقط پس از موفقیت کامل فایل اسمبلی را
    می‌نویسد.
    """
    import argparse
    from pathlib import Path
    import sys

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        destination = args.output.resolve()
        if (
            args.input.resolve() == destination
            or (destination.exists() and args.input.samefile(destination))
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
        # خروجی خالی نباید فایل اسمبلی قبلی را پاک کند؛ همان سیاست رابط گرافیکی.
        if not result.instructions or not result.assembly.strip():
            raise ValueError("MICROOP_NO_INSTRUCTION: No Assembly instructions to export")
        # فقط پس از موفقیت کامل، متن اسمبلی در فایل مقصد نوشته می‌شود.
        _write_assembly_file(destination, result.assembly)
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
