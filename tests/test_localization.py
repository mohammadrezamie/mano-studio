from ui.localization import error_text
from ui.credits import COPYRIGHT, THANKS, ACADEMIC_ACKNOWLEDGMENT
from pathlib import Path

def test_academic_credit_and_copyright():
    assert COPYRIGHT in (Path(__file__).resolve().parents[1]/"LICENSE").read_text(encoding="utf-8")
    assert "سیاوش اسحقی" in THANKS[1]
    assert "Siavash Eshaghi" in THANKS[0]
    assert ACADEMIC_ACKNOWLEDGMENT[1] == "به درخواست استاد سیاوش اسحقی، عضو هیئت علمی دانشگاه آزاد اسلامی، واحد علوم و تحقیقات؛ با سپاس از تعریف پروژه درس معماری کامپیوتر و میکروکنترلر و تشویق به یادگیری عملی. این پروژه مستقل دانشجویی با هدف پیوند مفاهیم کتاب درسی با تجربه تعاملی توسعه یافته است."
    assert "Siavash Eshaghi" in ACADEMIC_ACKNOWLEDGMENT[0]
    assert "سیاوش اسحقیه" not in ACADEMIC_ACKNOWLEDGMENT[1]

def test_localized_errors_keep_technical_identifiers():
    assert "ABC" in error_text("Unknown label or invalid hexadecimal address: ABC",True)
    assert "برچسب" in error_text("Unknown label or invalid hexadecimal address: ABC",True)
    assert "حلقه" in error_text("Combinational feedback loop; sequential circuits require a clocked model.",True)
    assert error_text("Unknown instruction: XYZ",False)=="Unknown instruction: XYZ"
    assert "UTF-8" in error_text(UnicodeError("invalid encoding"),True)
