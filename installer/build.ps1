param([switch]$PortableOnly, [switch]$ReuseFrozen)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Python and PowerShell.' }
$version = (python -c "from mano.services.update_service import VERSION; print(VERSION)").Trim()
if ($LASTEXITCODE -ne 0 -or -not ($version -match '^(0\.\d+\.\d+)-(?:dev|alpha|beta|rc)(?:\.(\d+))?$')) {
    throw 'Only explicitly marked 0.x development/prerelease builds are allowed.'
}
$revision = if ($Matches[2]) { $Matches[2] } else { '0' }
$fileVersion = "$($Matches[1]).$revision"
$icon = Join-Path $PWD 'build\mano-studio.ico'
$versionResource = Join-Path $PWD 'build\mano-studio-version.txt'
if (-not $ReuseFrozen) {
python -m installer.build_icon $icon $versionResource $version $fileVersion
if ($LASTEXITCODE -ne 0 -or !(Test-Path $icon) -or !(Test-Path $versionResource)) { throw 'Windows resource generation failed.' }
python -m PyInstaller --noconfirm --clean --onedir --windowed --icon $icon --version-file $versionResource --name ManoStudio --add-data 'rtl_translator.py;.' --add-data 'LICENSE;.' --add-data 'examples;examples' --add-data 'docs;docs' main.py
if ($LASTEXITCODE -ne 0) { throw 'PyInstaller failed.' }
$dist = Join-Path $PWD 'dist\ManoStudio'
$notices = Join-Path $dist 'third-party-notices'
New-Item -ItemType Directory -Force $notices | Out-Null
# Preserve notices shipped in the installed distributions; legal review is still required before public release.
python installer/collect_notices.py $notices
if ($LASTEXITCODE -ne 0) { throw 'Notice collection failed.' }
}
if (-not (Test-Path 'dist\ManoStudio\ManoStudio.exe')) { throw 'Frozen app missing.' }
$appMetadata = (Get-Item -LiteralPath 'dist\ManoStudio\ManoStudio.exe').VersionInfo
if ($appMetadata.ProductName -ne 'Mano Studio' -or $appMetadata.FileVersion -ne $version) {
    throw 'Frozen application metadata does not match the build version.'
}
if ($PortableOnly) { exit 0 }
if (!(Test-Path $icon)) { throw 'Candidate brand icon missing; build portable first.' }
$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (-not (Test-Path $compiler)) {
    $cmd = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    if (-not $cmd) { throw 'Install Inno Setup 6 before building.' }
    $compiler = $cmd.Source
}
& $compiler "/DBuildVersion=$version" "/DBuildFileVersion=$fileVersion" 'installer\mano-studio.iss'
if ($LASTEXITCODE -ne 0) { throw 'Inno Setup failed.' }
$setup = Get-Item -LiteralPath "installer\output\ManoStudio-Setup-v$version-x64.exe"
if ($setup.VersionInfo.ProductName -ne 'Mano Studio' -or $setup.VersionInfo.FileVersion -ne $version) {
    throw 'Setup metadata does not match the build version.'
}
