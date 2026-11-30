"""Centralized UI text; code tokens always remain untranslated."""
FA = {
    "Choose file": "انتخاب فایل",
    "Save input": "ذخیره ورودی",
    "Save input as": "ذخیره ورودی با نام جدید",
    "Input saved": "ورودی ذخیره شد",
    "Output exported": "خروجی ذخیره شد",
    "Input file too large": "فایل ورودی بیش از حد بزرگ است",
    "Assembly input": "ورودی اسمبلی",
    "RTL output": "خروجی RTL",
    "Export RTL": "خروجی RTL",
    "Number bases & ALU": "مبناهای عددی و ALU",
    "Import ASM as RTL": "ورود اسمبلی به صورت RTL",
    "Cannot reconstruct RTL": "بازسازی RTL امکان‌پذیر نیست",
    "Assembly file too large": "فایل اسمبلی بیش از حد بزرگ است",
    "Canonical RTL reconstructed; save as a new RTL file.": "RTL استاندارد بازسازی شد؛ آن را در فایل جدید ذخیره کنید.",
    "Offline": "آفلاین",
    "Awaiting translation": "در انتظار ترجمه",
    "instructions": "دستور",
    "instruction": "دستور",
    "Examples": "مثال‌ها",
    "Untitled": "بدون عنوان",
    "Save RTL as": "ذخیره RTL با نام جدید",
    "RTL saved": "فایل RTL ذخیره شد",
    "Assembly exported": "فایل اسمبلی ذخیره شد",
    "Input and output must be different files": "فایل ورودی و خروجی باید متفاوت باشند",
    "Search instructions": "جست‌وجوی دستور یا عبارت RTL",
    "No matching instruction": "دستور مطابقی یافت نشد",
    "Preview unavailable": "پیش‌نمایش در دسترس نیست",
    "Unexpected internal conversion error. No output was generated.": "خطای داخلی هنگام تبدیل رخ داد؛ هیچ خروجی‌ای تولید نشد.",
    "File": "فایل",
    "Help": "راهنما",
    "Computer": "کامپیوتر",
    "Instruction reference": "راهنمای دستورات",
    "Labs": "آزمایشگاه‌ها",
    "Learning Center": "مرکز یادگیری",
    "Logic Lab": "آزمایشگاه منطق",
    "Program Lab": "آزمایشگاه برنامه",
    "Settings": "تنظیمات",
    "Live Lab": "آزمایشگاه زنده",
    "Build. Translate. Learn.": "بسازید. ترجمه کنید. یاد بگیرید.",
    "New": "جدید", "Open RTL": "باز کردن RTL", "Save RTL": "ذخیره RTL",
    "Export ASM": "خروجی اسمبلی", "Translate": "ترجمه", "About": "درباره",
    "Source": "سورس مترجم", "Editor": "ویرایشگر", "Symbol pad": "صفحه‌کلید نمادها",
    "Builder": "سازنده بصری", "RTL input": "ورودی RTL", "Assembly output": "خروجی اسمبلی",
    "Diagnostics": "خطاها و راهنما", "Line": "خط", "Column": "ستون", "Code": "کد",
    "Help": "راهنما", "Ready": "آماده", "Address (HEX)": "آدرس (هگزادسیمال)",
    "Indirect": "غیرمستقیم", "Insert instruction": "درج دستور",
    "Replace line": "جایگزینی خط", "Delete line": "حذف خط", "Move up": "انتقال به بالا",
    "Move down": "انتقال به پایین", "Space": "فاصله", "Enter": "خط بعد",
    "Backspace": "حذف", "Undo": "واگرد", "Redo": "انجام مجدد",
    "Light": "روشن", "Dark": "تیره", "Night": "شب",
    "Unsaved changes": "تغییرات ذخیره‌نشده",
    "Save your changes before continuing?": "تغییرات را پیش از ادامه ذخیره می‌کنید؟",
    "File error": "خطای فایل", "No valid output": "خروجی معتبر وجود ندارد",
    "Translate the input successfully before exporting.": "ابتدا ورودی را بدون خطا ترجمه کنید.",
    "Input changed — translate again": "ورودی تغییر کرده؛ دوباره ترجمه کنید",
    "Translation failed": "ترجمه ناموفق", "Translation successful": "ترجمه موفق",
    "Microoperations recognized; no exact assembly equivalent": "ریزعملیات شناسایی شد؛ معادل دقیق اسمبلی مانو ندارد",
    "Loading workspace…": "در حال آماده‌سازی محیط کار…",
    "Academic project · Morris Mano Basic Computer": "پروژه آموزشی · کامپیوتر پایه موریس مانو",
    "Inspired by the course project assigned by instructor Siavash Eshaghi.": "با الهام از پروژه درسی استاد ارجمند سیاوش اسحقی و با سپاس از ایشان.",
    "Initializing…": "در حال راه‌اندازی…", "Instruction": "دستور",
    "Invalid address": "آدرس نامعتبر", "Choose 000–FFF.": "آدرس بین ۰۰۰ تا FFF انتخاب کنید.",
    "Preview": "پیش‌نمایش", "Open source": "متن‌باز", "Copy": "کپی", "Clear": "پاک کردن",
    "No instructions": "دستوری وجود ندارد",
}
HELP = {
    "UNSUPPORTED_ASM": ("Only named instructions with hexadecimal addresses and optional I are supported. Labels and data directives cannot be reconstructed safely.", "فقط دستورات نام‌دار با آدرس هگزادسیمال و I اختیاری پذیرفته می‌شوند. بازسازی برچسب‌ها و دستورات داده مجاز نیست."),
    "ADDRESS_RANGE": (
        "Address must contain 1–3 hexadecimal digits (000–FFF). Example: AC ← M[FFF].",
        "آدرس باید ۱ تا ۳ رقم هگزادسیمال (000 تا FFF) داشته باشد. نمونه: AC ← M[FFF]."),
    "UNSUPPORTED_RTL": (
        "Syntax is invalid or this transfer has no supported Mano instruction. Try AC ← M[100] or use Builder. Internal transfers such as AR ← PC are not standalone assembly instructions.",
        "نحو نامعتبر است یا این انتقال دستور اسمبلی پشتیبانی‌شده ندارد. از AC ← M[100] یا سازنده بصری استفاده کنید. انتقال داخلی مانند AR ← PC دستور مستقل اسمبلی نیست."),
    "MICROOP_SYNTAX": (
        "The microoperation syntax is malformed. Use a valid transfer such as T0: AR ← PC. Timing labels are optional.",
        "ساختار ریزعملیات نادرست است. از انتقال معتبری مانند T0: AR ← PC استفاده کنید. نوشتن برچسب زمان‌بندی اختیاری است."),
    "MICROOP_UNKNOWN_REGISTER": (
        "Use a register defined by the Basic Computer for the destination.",
        "برای مقصد انتقال، از ثبات‌های تعریف‌شده در کامپیوتر پایهٔ مانو استفاده کنید."),
    "MICROOP_INVALID_SLICE": (
        "Choose a bit index or range within the register's width.",
        "شماره یا بازهٔ بیت باید در محدودهٔ طول ثبات باشد."),
    "MICROOP_INCOMPLETE_EXPRESSION": (
        "Complete the expression on the right of the assignment.",
        "عبارت سمت راستِ عملگر انتساب را کامل کنید."),
    "MICROOP_UNSUPPORTED_OPERATOR": (
        "The logical operator has no supported Mano Basic Computer instruction.",
        "برای این عملگر منطقی، دستور پشتیبانی‌شده‌ای در کامپیوتر پایهٔ مانو وجود ندارد."),
    "MICROOP_INVALID_CONDITION": (
        "Check the skip condition and use PC ← PC + 1 in the THEN clause.",
        "شرط رد کردن دستور بعدی را بررسی کنید و در بخش THEN از PC ← PC + 1 استفاده کنید."),
    "MICROOP_CONFLICTING_ASSIGNMENT": (
        "Simultaneous transfers cannot assign different values to the same destination.",
        "در انتقال‌های هم‌زمان نمی‌توان چند مقدار متفاوت به یک مقصد داد."),
    "MICROOP_INCOMPLETE_STEP": (
        "A timing label must be followed by a microoperation.",
        "پس از برچسب زمان‌بندی باید یک ریزعملیات نوشته شود."),
    "MICRO_TIMING_ORDER": (
        "Timing labels must stay in nondecreasing order. Check the T0, T1, T2… sequence.",
        "ترتیب برچسب‌های زمان‌بندی باید صعودی یا ثابت باشد. توالی T0 و T1 و T2 و ... را بررسی کنید."),
    "MICROOP_NO_EQUIVALENT": (
        "This is valid microoperation syntax, but the transfer has no standalone Basic Computer instruction. It must be part of a recognized complete instruction sequence.",
        "این عبارت از نظر ریزعملیات معتبر است، اما دستور مستقل اسمبلی کامپیوتر پایه مانو ندارد. باید بخشی از یک توالی کامل و قابل‌شناسایی باشد."),
    "MICROOP_NO_INSTRUCTION": (
        "The transfers describe internal fetch/control activity only; no executable Basic Computer instruction was identified.",
        "این انتقال‌ها فقط فعالیت داخلی واکشی/کنترل را توصیف می‌کنند و دستور اجرایی کامپیوتر پایه از آن‌ها شناسایی نشد."),
    "INTERNAL_TRANSLATION_ERROR": (
        "An unexpected internal conversion error occurred. No output was generated or exported; retry or report this diagnostic.",
        "خطای داخلی پیش‌بینی‌نشده هنگام تبدیل رخ داد. هیچ خروجی‌ای تولید یا صادر نشد؛ دوباره تلاش کنید یا این خطا را گزارش دهید."),
    "MICROOP_AMBIGUOUS_SEQUENCE": (
        "One SC-terminated microprogram block matches multiple independent instructions. Separate the instructions into their own blocks.",
        "یک بلوک ریزبرنامه به چند دستور مستقل شباهت دارد. هر دستور را در بلوک جداگانه قرار دهید."),
    "MICROOP_PARTIAL_SEQUENCE": (
        "The memory transfer sequence is incomplete. Check the address loads and the operation that uses DR.",
        "توالی انتقال از حافظه ناقص است. مراحل تعیین آدرس و ریزعملیاتی را که از DR استفاده می‌کند بررسی کنید."),
    "INPUT_TYPE": (
        "RTL input must be text.",
        "ورودی RTL باید متن باشد."),
}
NAMES = dict(zip(
    "AND ADD LDA STA BUN BSA ISZ CLA CLE CMA CME CIR CIL INC SPA SNA SZA SZE HLT INP OUT SKI SKO ION IOF".split(),
    ["و منطقی", "جمع", "بارگذاری انباره", "ذخیره انباره", "پرش", "فراخوانی زیرروال", "افزایش و پرش شرطی",
     "صفر کردن AC", "صفر کردن E", "متمم AC", "متمم E", "چرخش راست", "چرخش چپ", "افزایش AC",
     "پرش اگر بیت علامت صفر", "پرش اگر منفی", "پرش اگر AC صفر", "پرش اگر E صفر", "توقف",
     "ورودی", "خروجی", "پرش اگر ورودی آماده", "پرش اگر خروجی آماده", "فعال کردن وقفه", "غیرفعال کردن وقفه"]
))
EN_NAMES = dict(zip(NAMES, ["Logical AND", "Add", "Load accumulator", "Store accumulator", "Branch", "Branch and save return", "Increment and skip if zero", "Clear AC", "Clear E", "Complement AC", "Complement E", "Rotate right", "Rotate left", "Increment AC", "Skip if nonnegative", "Skip if negative", "Skip if AC zero", "Skip if E zero", "Halt", "Input", "Output", "Skip if input ready", "Skip if output ready", "Enable interrupt", "Disable interrupt"]))
