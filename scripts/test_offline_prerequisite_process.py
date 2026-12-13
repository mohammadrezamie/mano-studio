"""Compile the actual prerequisite section against a synthetic vendor only."""
import argparse
import importlib.util
from pathlib import Path
import re

def generate(source,output):
    spec=importlib.util.spec_from_file_location("offline_contract",source/"offline_contract.py")
    contract=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(contract)
    section=contract.SECTION
    template=(source/"guarded-installer.nsi").read_text(encoding="utf-8")
    guards=re.findall(r"^Function ManoRequireAgreement\n.*?^FunctionEnd\n",template,re.M|re.S)
    if len(guards)!=1 or "SetErrorLevel 2" not in guards[0] or section not in template:
        raise ValueError("Unexpected generated template")
    if section.count("ExecWait")!=1 or section.count("Call ManoFindRuntime")!=2:
        raise ValueError("Unexpected prerequisite branch")
    predicate=contract.FUNCTIONS.split("Function ManoFindRuntime",1)[0]
    common=r'''Unicode true
!include LogicLib.nsh
!include FileFunc.nsh
!include WordFunc.nsh
Name "Mano synthetic prerequisite process"
RequestExecutionLevel user
SilentInstall silent
InstallDir "$TEMP\ManoSyntheticUnused"
Var ManoAgreementAccepted
!define MINIMUMWEBVIEW2VERSION "120.0.0.0"
!define WEBVIEW2INSTALLERARGS ""
LangString installingWebview2 1033 "Synthetic prerequisite"
LangString webview2InstallSuccess 1033 "Synthetic success"
LangString webview2AbortError 1033 "Synthetic prerequisite failure"
'''
    mock=r'''
Function ManoFindRuntime
  ReadEnvStr $2 "MANO_FIXTURE_MACHINE"
  ReadEnvStr $3 "MANO_FIXTURE_USER"
  ReadEnvStr $R1 "MANO_FIXTURE_REGISTERED"
  IfFileExists "$R1" 0 +2
    StrCpy $3 "141.0.1.2"
  Call ManoSelectRuntime
FunctionEnd
Function .onInit
  ReadEnvStr $ManoAgreementAccepted "MANO_FIXTURE_CONSENT"
FunctionEnd
'''
    install=r'''
Section Install
  Call ManoRequireAgreement
  ReadEnvStr $R1 "MANO_FIXTURE_APP_MARKER"
  FileOpen $0 "$R1" w
  FileWrite $0 "synthetic application"
  FileClose $0
  SetErrorLevel 0
SectionEnd
'''
    for name,payload in (("normal","synthetic-vendor.exe"),("bad-exe","not-a-pe.bin")):
        content=common+f'OutFile "prerequisite-{name}.exe"\n!define WEBVIEW2INSTALLERPATH "{payload}"\n'+predicate+guards[0]+mock+section+"\n"+install
        (output/f"prerequisite-{name}.nsi").write_text(content,encoding="utf-8",newline="\n")
    (output/"not-a-pe.bin").write_bytes(b"synthetic invalid executable")
    (output/"synthetic-vendor.nsi").write_text(r'''Unicode true
!include LogicLib.nsh
Name "Mano synthetic vendor executable (not Microsoft)"
OutFile "synthetic-vendor.exe"
RequestExecutionLevel user
SilentInstall silent
Section
  ReadEnvStr $0 "MANO_FIXTURE_VENDOR_MARKER"
  FileOpen $1 "$0" w
  FileWrite $1 "synthetic vendor executed"
  FileClose $1
  ReadEnvStr $2 "MANO_FIXTURE_VENDOR_RESULT"
  ${If} $2 == "failure"
    SetErrorLevel 7
    Quit
  ${EndIf}
  ${If} $2 == "register"
    ReadEnvStr $0 "MANO_FIXTURE_REGISTERED"
    FileOpen $1 "$0" w
    FileWrite $1 "synthetic registration"
    FileClose $1
  ${EndIf}
  SetErrorLevel 0
SectionEnd
''',encoding="utf-8",newline="\n")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    a.output.mkdir(parents=True,exist_ok=False)
    generate(a.source,a.output)

if __name__=="__main__":main()
