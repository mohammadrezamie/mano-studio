from ui.localization import error_text
from ui.credits import COPYRIGHT, THANKS, ACADEMIC_ACKNOWLEDGMENT, INSTITUTION, PROJECT_TEAM
from pathlib import Path

def test_academic_credit_and_copyright():
    assert COPYRIGHT in (Path(__file__).resolve().parents[1]/"LICENSE").read_text(encoding="utf-8")
    assert "سیاوش اسحقی" in THANKS[1]
    assert "Dr. Siavash Eshaghi" in THANKS[0]
    assert "Dr. Siavash Eshaghi" in ACADEMIC_ACKNOWLEDGMENT[0]
    assert "سیاوش اسحقی" in ACADEMIC_ACKNOWLEDGMENT[1]
    assert INSTITUTION[0] in THANKS[0]
    assert "واحد علوم و تحقیقات" in THANKS[1]
    assert "Assistant Professor" in ACADEMIC_ACKNOWLEDGMENT[0]
    assert "استادیار" in ACADEMIC_ACKNOWLEDGMENT[1]
    assert "Prof." not in THANKS[0] and "Prof." not in ACADEMIC_ACKNOWLEDGMENT[0]
    assert PROJECT_TEAM[1] == ("سید محمدرضا میرعمادی", "رادین ضمیری", "عارف علی‌پور", "حمیدرضا صداقی")
    assert len(PROJECT_TEAM[0]) == 4

def test_localized_errors_keep_technical_identifiers():
    assert "ABC" in error_text("Unknown label or invalid hexadecimal address: ABC",True)
    assert "برچسب" in error_text("Unknown label or invalid hexadecimal address: ABC",True)
    assert "حلقه" in error_text("Combinational feedback loop; sequential circuits require a clocked model.",True)
    assert error_text("Unknown instruction: XYZ",False)=="Unknown instruction: XYZ"
    assert "UTF-8" in error_text(UnicodeError("invalid encoding"),True)
