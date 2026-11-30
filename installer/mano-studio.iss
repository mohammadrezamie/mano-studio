#ifndef BuildVersion
  #define BuildVersion "0.3.0-dev"
#endif
[Setup]
AppId=ManoStudio.Desktop
ChangesAssociations=yes
AppName=Mano Studio
AppVersion={#BuildVersion}
AppPublisher=Mano Studio contributors
AppPublisherURL=https://github.com/mohammadrezamie/mano-studio
DefaultDirName={localappdata}\Programs\Mano Studio
DefaultGroupName=Mano Studio
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=output
OutputBaseFilename=ManoStudio-Setup-v{#BuildVersion}-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\build\mano-studio.ico
UninstallDisplayIcon={app}\ManoStudio.exe
CloseApplications=yes
RestartApplications=no
LicenseFile=..\LICENSE
[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "associate"; Description: "Associate .mano files with Mano Studio"; Flags: unchecked
[Registry]
Root: HKCU; Subkey: "Software\Classes\.mano\OpenWithProgids"; ValueType: string; ValueName: "ManoStudio.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: associate
Root: HKCU; Subkey: "Software\Classes\ManoStudio.Document"; ValueType: string; ValueData: "Mano Studio document"; Flags: uninsdeletekey; Tasks: associate
Root: HKCU; Subkey: "Software\Classes\ManoStudio.Document\DefaultIcon"; ValueType: string; ValueData: "{app}\ManoStudio.exe,0"; Tasks: associate
Root: HKCU; Subkey: "Software\Classes\ManoStudio.Document\shell\open\command"; ValueType: string; ValueData: """{app}\ManoStudio.exe"" ""%1"""; Tasks: associate
[Files]
Source: "..\dist\ManoStudio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\Mano Studio"; Filename: "{app}\ManoStudio.exe"
Name: "{group}\Uninstall Mano Studio"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Mano Studio"; Filename: "{app}\ManoStudio.exe"; Tasks: desktopicon

[Code]
const
  VCRedistKey = 'SOFTWARE\\Microsoft\\VisualStudio\\14.0\\VC\\Runtimes\\x64';
  VCRedistMinimumMajor = 14;
  VCRedistMinimumMinor = 51;
  VCRedistMinimumBuild = 36247;
  VCRedistMinimumRevision = 0;
  VCRedistDownloadUrl = 'https://aka.ms/vc14/vc_redist.x64.exe';

function IsRequiredVCRedistInstalled: Boolean;
var
  Installed, Major, Minor, Build, Revision: Cardinal;
begin
  Result := False;
  if not RegQueryDWordValue(HKLM64, VCRedistKey, 'Installed', Installed) then Exit;
  if Installed <> 1 then Exit;
  if not RegQueryDWordValue(HKLM64, VCRedistKey, 'Major', Major) then Exit;
  if not RegQueryDWordValue(HKLM64, VCRedistKey, 'Minor', Minor) then Exit;
  if not RegQueryDWordValue(HKLM64, VCRedistKey, 'Bld', Build) then Exit;
  if not RegQueryDWordValue(HKLM64, VCRedistKey, 'Rbld', Revision) then Exit;
  Result :=
    (Major > VCRedistMinimumMajor) or
    ((Major = VCRedistMinimumMajor) and (Minor > VCRedistMinimumMinor)) or
    ((Major = VCRedistMinimumMajor) and (Minor = VCRedistMinimumMinor) and (Build > VCRedistMinimumBuild)) or
    ((Major = VCRedistMinimumMajor) and (Minor = VCRedistMinimumMinor) and
      (Build = VCRedistMinimumBuild) and (Revision >= VCRedistMinimumRevision));
end;

function InitializeSetup: Boolean;
var
  ErrorCode: Integer;
begin
  Result := IsRequiredVCRedistInstalled;
  if not Result then
  begin
    MsgBox(
      'Mano Studio requires the Microsoft Visual C++ x64 Runtime (version 14.51.36247.0 or newer).' + #13#10 + #13#10 +
      'This prerequisite is not bundled with Mano Studio. Download and install it from the official Microsoft link, then run this Setup again:' + #13#10 +
      VCRedistDownloadUrl,
      mbInformation, MB_OK);
    ShellExec('open', VCRedistDownloadUrl, '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);
  end;
end;

[Run]
Filename: "{app}\ManoStudio.exe"; Description: "{cm:LaunchProgram,Mano Studio}"; Flags: nowait postinstall skipifsilent
