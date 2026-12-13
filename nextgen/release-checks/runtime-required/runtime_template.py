"""Pin the upstream template; remove runtime download/install/update paths."""
import hashlib
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parent
BLOB = "75efe3da953fb6914a08359705d94d9ee8732542"
FUNCTION = r'''Function ManoVersionPresent
  ; $4 must be a nonzero, four-part numeric version. Output $5=1 or 0.
  StrCpy $5 0
  StrCpy $6 0
  StrCpy $7 0
  StrCpy $8 0
  StrCpy $9 0
  StrLen $R9 $4
  ${If} $R9 = 0
  ${OrIf} $R9 > 64
    Return
  ${EndIf}
  mano_pv_loop:
    StrCpy $R9 $4 1 $6
    ${If} $R9 == ""
      ${If} $7 = 3
      ${AndIf} $8 > 0
      ${AndIf} $9 = 1
        StrCpy $5 1
      ${EndIf}
      Return
    ${EndIf}
    ${If} $R9 == "."
      ${If} $8 = 0
        Return
      ${EndIf}
      IntOp $7 $7 + 1
      StrCpy $8 0
    ${Else}
      ${If} $R9 == "0"
      ${OrIf} $R9 == "1"
      ${OrIf} $R9 == "2"
      ${OrIf} $R9 == "3"
      ${OrIf} $R9 == "4"
      ${OrIf} $R9 == "5"
      ${OrIf} $R9 == "6"
      ${OrIf} $R9 == "7"
      ${OrIf} $R9 == "8"
      ${OrIf} $R9 == "9"
        IntOp $8 $8 + 1
        ${If} $R9 != "0"
          StrCpy $9 1
        ${EndIf}
      ${Else}
        Return
      ${EndIf}
    ${EndIf}
    IntOp $6 $6 + 1
    Goto mano_pv_loop
FunctionEnd

Function ManoRequireSystemRuntime
  ; x64 current-user template has already selected 64-bit registry view.
  ; Preserve caller state (including maintenance radio button variables).
  Push $4
  Push $5
  Push $6
  Push $7
  Push $8
  Push $9
  Push $R9
  ReadRegStr $4 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\${WEBVIEW2APPGUID}" "pv"
  Call ManoVersionPresent
  ${If} $5 != 1
    ReadRegStr $4 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\${WEBVIEW2APPGUID}" "pv"
    Call ManoVersionPresent
  ${EndIf}
  ${If} $5 != 1
    IfSilent +2 0
    MessageBox MB_ICONSTOP "Microsoft Edge WebView2 Evergreen Runtime must already be installed. This review Setup will not install or download it."
    SetErrorLevel 3
    Quit
  ${EndIf}
  Pop $R9
  Pop $9
  Pop $8
  Pop $7
  Pop $6
  Pop $5
  Pop $4
FunctionEnd
'''
def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("Missing or ambiguous source anchor: " + old[:80])
    return text.replace(old, new, 1)
def generate(data):
    data = data.replace(b"\r\n", b"\n")
    if hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest() != BLOB:
        raise ValueError("Unexpected upstream template")
    s = data.decode("utf-8")
    s = replace_once(s, "Function .onInit\n", FUNCTION + "\nFunction .onInit\n")
    s = replace_once(s, "  !insertmacro SetContext\n\n  ${If} $INSTDIR", "  !insertmacro SetContext\n  Call ManoRequireSystemRuntime\n\n  ${If} $INSTDIR")
    s = replace_once(s, "Function PageLeaveReinstall\n", "Function PageLeaveReinstall\n  Call ManoRequireSystemRuntime\n")
    s = replace_once(s, "Section Install\n", "Section Install\n  Call ManoRequireSystemRuntime\n")
    start = s.index("Section WebView2\n")
    end = s.index("SectionEnd", start) + len("SectionEnd")
    s = s[:start] + "Section WebView2\n  Call ManoRequireSystemRuntime\nSectionEnd" + s[end:]
    if any(x in s for x in ("NSISdl::download", "install_webview2:", "update_webview:", "MicrosoftEdgeWebView2RuntimeInstaller.exe", "MicrosoftEdgeWebview2Setup.exe")):
        raise ValueError("Runtime acquisition path survived")
    return s
def fixture():
    # Test the real version predicate only; no real runtime registry edits.
    predicate = FUNCTION[:FUNCTION.index("Function ManoRequireSystemRuntime")]
    return r'''Unicode true
!include LogicLib.nsh
!include FileFunc.nsh
Name "Mano runtime version predicate fixture"
OutFile "runtime-predicate-fixture.exe"
RequestExecutionLevel user
''' + predicate + r'''
Function .onInit
  ${GetOptions} $CMDLINE "/PV=" $4
  Call ManoVersionPresent
  ${If} $5 != 1
    SetErrorLevel 3
    Quit
  ${EndIf}
FunctionEnd
Section
  SetErrorLevel 0
SectionEnd
'''
if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--template", type=Path, required=True)
    p.add_argument("--fixture", type=Path, required=True)
    a = p.parse_args()
    a.template.write_text(generate((ROOT/"upstream-installer.nsi").read_bytes()), encoding="utf-8", newline="\n")
    a.fixture.write_text(fixture(), encoding="utf-8", newline="\n")
