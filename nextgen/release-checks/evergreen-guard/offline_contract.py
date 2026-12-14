"""Offline-only prerequisite path for the pinned consent-guarded installer."""
from pathlib import Path
import argparse

FUNCTIONS = "Function ManoVersionPresent\n  ; $4 must be a nonzero, four-part numeric version. Output $5=1 or 0.\n  StrCpy $5 0\n  StrCpy $6 0\n  StrCpy $7 0\n  StrCpy $8 0\n  StrCpy $9 0\n  StrLen $R9 $4\n  ${If} $R9 = 0\n  ${OrIf} $R9 > 64\n    Return\n  ${EndIf}\n  mano_pv_loop:\n    StrCpy $R9 $4 1 $6\n    ${If} $R9 == \"\"\n      ${If} $7 = 3\n      ${AndIf} $8 > 0\n      ${AndIf} $9 = 1\n        StrCpy $5 1\n      ${EndIf}\n      Return\n    ${EndIf}\n    ${If} $R9 == \".\"\n      ${If} $8 = 0\n        Return\n      ${EndIf}\n      IntOp $7 $7 + 1\n      StrCpy $8 0\n    ${Else}\n      ${If} $R9 == \"0\"\n      ${OrIf} $R9 == \"1\"\n      ${OrIf} $R9 == \"2\"\n      ${OrIf} $R9 == \"3\"\n      ${OrIf} $R9 == \"4\"\n      ${OrIf} $R9 == \"5\"\n      ${OrIf} $R9 == \"6\"\n      ${OrIf} $R9 == \"7\"\n      ${OrIf} $R9 == \"8\"\n      ${OrIf} $R9 == \"9\"\n        IntOp $8 $8 + 1\n        ${If} $R9 != \"0\"\n          StrCpy $9 1\n        ${EndIf}\n      ${Else}\n        Return\n      ${EndIf}\n    ${EndIf}\n    IntOp $6 $6 + 1\n    Goto mano_pv_loop\nFunctionEnd\n\nFunction ManoVersionSuitable\n  Call ManoVersionPresent\n  !if \"${MINIMUMWEBVIEW2VERSION}\" != \"\"\n    ${If} $5 = 1\n      ${VersionCompare} \"${MINIMUMWEBVIEW2VERSION}\" \"$4\" $R0\n      ${If} $R0 = 1\n        StrCpy $5 0\n      ${EndIf}\n    ${EndIf}\n  !endif\nFunctionEnd\n\nFunction ManoSelectRuntime\n  StrCpy $4 $2\n  Call ManoVersionSuitable\n  ${If} $5 != 1\n    StrCpy $4 $3\n    Call ManoVersionSuitable\n  ${EndIf}\nFunctionEnd\n\nFunction ManoFindRuntime\n  StrCpy $2 \"\"\n  StrCpy $3 \"\"\n  ${If} ${RunningX64}\n    ReadRegStr $2 HKLM \"SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\${WEBVIEW2APPGUID}\" \"pv\"\n  ${Else}\n    ReadRegStr $2 HKLM \"SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\${WEBVIEW2APPGUID}\" \"pv\"\n  ${EndIf}\n  ReadRegStr $3 HKCU \"SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\${WEBVIEW2APPGUID}\" \"pv\"\n  Call ManoSelectRuntime\nFunctionEnd\n"
SECTION = "Section WebView2\n  Call ManoRequireAgreement\n  Call ManoFindRuntime\n  ${If} $5 = 1\n    DetailPrint \"Suitable WebView2 runtime already registered; skipping bundled installer.\"\n  ${Else}\n    InitPluginsDir\n    File \"/oname=$PLUGINSDIR\\MicrosoftEdgeWebView2RuntimeInstaller.exe\" \"${WEBVIEW2INSTALLERPATH}\"\n    DetailPrint \"$(installingWebview2)\"\n    ClearErrors\n    ExecWait '\"$PLUGINSDIR\\MicrosoftEdgeWebView2RuntimeInstaller.exe\" ${WEBVIEW2INSTALLERARGS} /install' $1\n    ${If} ${Errors}\n      Delete \"$PLUGINSDIR\\MicrosoftEdgeWebView2RuntimeInstaller.exe\"\n      SetErrorLevel 3\n      Abort \"$(webview2AbortError)\"\n    ${EndIf}\n    Delete \"$PLUGINSDIR\\MicrosoftEdgeWebView2RuntimeInstaller.exe\"\n    ${If} $1 != 0\n      SetErrorLevel 3\n      Abort \"$(webview2AbortError)\"\n    ${EndIf}\n    Call ManoFindRuntime\n    ${If} $5 != 1\n      SetErrorLevel 3\n      Abort \"$(webview2AbortError)\"\n    ${EndIf}\n    DetailPrint \"$(webview2InstallSuccess)\"\n  ${EndIf}\nSectionEnd"
COMPILE_GUARD = "!if \"${INSTALLWEBVIEW2MODE}\" != \"offlineInstaller\"\n  !error \"Mano requires the bundled offline WebView2 standalone installer\"\n!endif\n!if \"${WEBVIEW2INSTALLERPATH}\" == \"\"\n  !error \"Mano requires a local WebView2 standalone installer file\"\n!endif"

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("Missing or ambiguous offline anchor: " + old[:80])
    return text.replace(old, new, 1)

def enforce_offline(text):
    text = replace_once(text, "Function .onInit\n", FUNCTIONS + "\nFunction .onInit\n")
    text = replace_once(text, "!define UNINSTKEY ", COMPILE_GUARD + "\n!define UNINSTKEY ")
    start = text.index("Section WebView2\n  Call ManoRequireAgreement\n")
    end = text.index("SectionEnd", start) + len("SectionEnd")
    text = text[:start] + SECTION + text[end:]
    if any(token in text for token in ("NSISdl::download", "install_webview2:", "update_webview:", "MicrosoftEdgeWebview2Setup.exe", "needsadmin=true")):
        raise ValueError("Network prerequisite acquisition survived")
    return text

def fixture():
    # Real selection functions, fixed synthetic minimum, no registry reads.
    return "Unicode true\n!include LogicLib.nsh\n!include FileFunc.nsh\n!include WordFunc.nsh\n!define MINIMUMWEBVIEW2VERSION \"120.0.0.0\"\nName \"Mano offline prerequisite decision fixture\"\nOutFile \"offline-decision-fixture.exe\"\nRequestExecutionLevel user\n" + FUNCTIONS.split("Function ManoFindRuntime", 1)[0] + "\nFunction .onInit\n  StrCpy $2 \"\"\n  StrCpy $3 \"\"\n  ${GetOptions} $CMDLINE \"/MACHINE=\" $2\n  ${GetOptions} $CMDLINE \"/USER=\" $3\n  Call ManoSelectRuntime\n  ${If} $5 != 1\n    SetErrorLevel 10\n    Quit\n  ${EndIf}\nFunctionEnd\nSection\n  SetErrorLevel 0\nSectionEnd\n"

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--fixture", type=Path, required=True)
    a = p.parse_args()
    a.fixture.write_text(fixture(), encoding="utf-8", newline="\n")
