"""Generate the review-only guarded template from a pinned, MIT-licensed Tauri source."""
import argparse
import hashlib
from pathlib import Path
from offline_contract import enforce_offline

ROOT = Path(__file__).resolve().parent
UPSTREAM = ROOT / "upstream-installer.nsi"
BLOB = "75efe3da953fb6914a08359705d94d9ee8732542"
EDITS = [
  [
    "Var PassiveMode\n",
    "Var ManoAgreementAccepted\nVar PassiveMode\n"
  ],
  [
    "!if \"${LICENSE}\" != \"\"\n  !define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfPassive\n  !insertmacro MUI_PAGE_LICENSE \"${LICENSE}\"\n!endif",
    "!if \"${LICENSE}\" == \"\"\n  !error \"Mano review requires an explicit license file\"\n!endif\n!define MUI_PAGE_CUSTOMFUNCTION_PRE ManoLicensePre\n!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ManoLicenseLeave\n!define MUI_LICENSEPAGE_CHECKBOX\n!insertmacro MUI_PAGE_LICENSE \"${LICENSE}\""
  ],
  [
    "Function .onInit\n",
    "Function ManoLicensePre\n  StrCpy $ManoAgreementAccepted 0\nFunctionEnd\n\nFunction ManoLicenseLeave\n  ; MUI calls this on forward navigation from the actual agreement page.\n  StrCpy $ManoAgreementAccepted 1\nFunctionEnd\n\nFunction ManoRequireAgreement\n  ${If} $ManoAgreementAccepted != 1\n    SetErrorLevel 2\n    Quit\n  ${EndIf}\nFunctionEnd\n\nFunction .onInit\n"
  ],
  [
    "  ${GetOptions} $CMDLINE \"/UPDATE\" $UpdateMode\n  ${IfNot} ${Errors}\n    StrCpy $UpdateMode 1\n  ${EndIf}\n\n  !if \"${DISPLAYLANGUAGESELECTOR}\"",
    "  ${GetOptions} $CMDLINE \"/UPDATE\" $UpdateMode\n  ${IfNot} ${Errors}\n    StrCpy $UpdateMode 1\n  ${EndIf}\n\n  ; Mano review: refuse every mode that can skip affirmative agreement.\n  StrCpy $ManoAgreementAccepted 0\n  ${If} ${Silent}\n  ${OrIf} $PassiveMode = 1\n  ${OrIf} $UpdateMode = 1\n    SetErrorLevel 2\n    Quit\n  ${EndIf}\n\n  !if \"${DISPLAYLANGUAGESELECTOR}\""
  ],
  [
    "Function PageLeaveReinstall\n",
    "Function PageLeaveReinstall\n  Call ManoRequireAgreement\n"
  ],
  [
    "Section WebView2\n",
    "Section WebView2\n  Call ManoRequireAgreement\n"
  ],
  [
    "Section Install\n",
    "Section Install\n  Call ManoRequireAgreement\n"
  ]
]
def git_blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()

def patch(text):
    for old, new in EDITS:
        if text.count(old) != 1:
            raise ValueError("Missing or ambiguous upstream anchor: " + old[:80])
        text = text.replace(old, new, 1)
    return enforce_offline(text)

def generate(data):
    # Check exact bytes; support Windows checkout newline conversion only by
    # verifying the normalized LF byte sequence against the upstream Git blob.
    data = data.replace(b"\r\n", b"\n")
    if git_blob(data) != BLOB:
        raise ValueError("Unreviewed upstream NSIS template")
    return patch(data.decode("utf-8"))

def fixture(template):
    def between(start, end):
        i = template.index(start)
        return template[i:template.index(end, i)]
    functions = between("Function ManoLicensePre\n", "Function ManoVersionPresent\n")
    init = between("Function .onInit\n", '  !if "${DISPLAYLANGUAGESELECTOR}"') + "FunctionEnd\n"
    page = between('!if "${LICENSE}" == ""', "; 3. Install mode")
    return "Unicode true\n!include MUI2.nsh\n!include FileFunc.nsh\n!include LogicLib.nsh\nName \"Mano Synthetic Agreement Test\"\nOutFile \"guard-fixture.exe\"\nRequestExecutionLevel user\nInstallDir \"$TEMP\\ManoAgreementFixture\"\nVar PassiveMode\nVar UpdateMode\nVar NoShortcutMode\nVar ManoAgreementAccepted\n!define LICENSE \"synthetic-terms.txt\"\n" + page + "!insertmacro MUI_PAGE_INSTFILES\n!insertmacro MUI_LANGUAGE \"English\"\n\n" + functions + init + "\nSection\n  Call ManoRequireAgreement\n  CreateDirectory \"$INSTDIR\"\n  FileOpen $0 \"$INSTDIR\\accepted.marker\" w\n  FileWrite $0 \"synthetic acceptance\"\n  FileClose $0\nSectionEnd\n"
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--template", type=Path, required=True)
    parser.add_argument("--fixture", type=Path)
    args = parser.parse_args()
    text = generate(UPSTREAM.read_bytes())
    args.template.write_text(text, encoding="utf-8", newline="\n")
    if args.fixture:
        args.fixture.write_text(fixture(text), encoding="utf-8", newline="\n")

if __name__ == "__main__":
    main()
