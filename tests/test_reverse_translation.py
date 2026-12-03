import pytest
from mano.translation.asm_to_rtl import reverse_translate
from mano.translation.instruction_catalog import TEMPLATES,build_rtl
from rtl_translator import translate

@pytest.mark.parametrize("mnemonic",list(TEMPLATES))
def test_canonical_roundtrip(mnemonic):
    memory="{a}" in TEMPLATES[mnemonic]
    for indirect in ((False,True) if memory else (False,)):
        rtl=build_rtl(mnemonic,"ABC" if memory else "",indirect)
        result=reverse_translate(translate(rtl).assembly)
        assert result.ok and result.rtl==rtl+"\n"

@pytest.mark.parametrize("text",["ORG 100\nHLT","LABEL, CLA","DEC 3","LDA 1000","HLT 1","LDA ZZZ","ADD 100 X","END","", "CLA\nHEX 1"])
def test_no_lossy_or_partial_import(text):
    result=reverse_translate(text)
    assert not result.ok and not result.rtl

def test_case_comments_and_line_error():
    result=reverse_translate(" ; comment\nlda a i # comment\nhlt / stop")
    assert result.ok and translate(result.rtl).assembly=="LDA I 00A\nHLT"
    result=reverse_translate("CLA\n\nBUN FFFF")
    assert not result.ok and result.errors[0].line==3


@pytest.mark.parametrize("assembly", ["LDA I 100", "LDA 100 I"])
def test_reverse_translation_accepts_canonical_and_legacy_indirect_syntax(assembly):
    result=reverse_translate(assembly)
    assert result.ok
    assert translate(result.rtl).assembly=="LDA I 100"


def test_reverse_translation_accepts_initial_bom_crlf_and_unicode_comments():
    source = "\ufeff; توضیح\r\n\tlda i 2a  / آدرس غیرمستقیم\r\nhlt"
    result = reverse_translate(source)
    assert result.ok
    assert result.source_lines == (2, 3)
    assert translate(result.rtl).assembly == "LDA I 02A\nHLT"


def test_reverse_translation_accepts_bom_before_first_instruction():
    result = reverse_translate("\ufeffCLA")
    assert result.ok
    assert result.source_lines == (1,)
    assert result.rtl == "AC ← 0\n"


@pytest.mark.parametrize("line", ["ſta 12", "ﬆa 12", "LDA ١٢", "\ufeffINC"])
def test_reverse_translation_rejects_non_ascii_code_without_partial_output(line):
    result = reverse_translate(f"CLA\n{line}\nHLT")
    assert not result.ok
    assert result.rtl == ""
    assert result.source_lines == ()
    assert [error.line for error in result.errors] == [2]
