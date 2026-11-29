param([switch]$PortableOnly, [switch]$ReuseFrozen, [switch]$LeanPdf, [switch]$NativeWindowsTls)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Python and PowerShell.' }
$version = (python -c "from update_service import VERSION; print(VERSION)").Trim()
if ($LASTEXITCODE -ne 0 -or $version -notmatch '^\d+\.\d+\.\d+-(dev|alpha|beta|rc)(\.\d+)?$') {
    throw 'Only explicitly marked development/prerelease builds are allowed.'
}
$icon = Join-Path $PWD 'build\mano-studio.ico'
if (-not $ReuseFrozen) {
    python -m installer.build_icon $icon
    if ($LASTEXITCODE -ne 0 -or !(Test-Path $icon)) { throw 'Brand icon generation failed.' }
    if (Test-Path 'dist\ManoStudio') { Remove-Item 'dist\ManoStudio' -Recurse -Force }
    python -m PyInstaller --noconfirm --clean --onedir --windowed --icon $icon --name ManoStudio --add-data 'rtl_translator.py;.' --add-data 'LICENSE;.' --add-data 'examples;examples' --add-data 'docs;docs' main.py
    if ($LASTEXITCODE -ne 0) { throw 'PyInstaller failed.' }
    $dist = Join-Path $PWD 'dist\ManoStudio'
    python -m installer.prune_qt $dist
    if ($LASTEXITCODE -ne 0) { throw 'Qt Virtual Keyboard payload pruning failed.' }
    python -m installer.prune_qml $dist
    if ($LASTEXITCODE -ne 0) { throw 'Unused Qt QML/Quick pruning failed.' }
    if ($LeanPdf) {
        python -m installer.prune_pdf $dist --apply
        if ($LASTEXITCODE -ne 0) { throw 'Experimental Qt PDF pruning rejected.' }
    }
    $notices = Join-Path $dist 'third-party-notices'
    New-Item -ItemType Directory -Force $notices | Out-Null
    # Preserve notices shipped in installed distributions; this is evidence, not legal approval.
    python installer/collect_notices.py $notices
    if ($LASTEXITCODE -ne 0) { throw 'Notice collection failed.' }
    python -m installer.openssl_notice $dist (Join-Path $notices 'openssl')
    if ($LASTEXITCODE -ne 0) { throw 'OpenSSL notice collection failed.' }
    # Copy the same upstream Qt texts as the frozen Stable candidate; this does not grant redistribution clearance.
    $qtTexts = Join-Path $notices 'qt-license-texts'
    New-Item -ItemType Directory -Force $qtTexts | Out-Null
    foreach ($name in @('LGPL-3.0-only.txt','GPL-3.0-only.txt','README.md')) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot "licenses\$name") -Destination $qtTexts -ErrorAction Stop
    }
    $qtImageFormats = Join-Path $qtTexts 'qtimageformats'
    python -m installer.qt_imageformats_notices (Join-Path $PSScriptRoot 'licenses\qtimageformats') $qtImageFormats
    if ($LASTEXITCODE -ne 0) { throw 'Qt Image Formats notice collection failed.' }
}
if (-not (Test-Path 'dist\ManoStudio\ManoStudio.exe')) { throw 'Frozen app missing.' }
if ($PortableOnly) { exit 0 }
if (!(Test-Path $icon)) { throw 'Candidate brand icon missing; build portable first.' }
$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (-not (Test-Path $compiler)) {
    $cmd = Get-Command ISCC.exe -ErrorAction SilentlyContinue
    if (-not $cmd) { throw 'Install Inno Setup 6 before building.' }
    $compiler = $cmd.Source
}
if (Test-Path 'installer\output') {
    Get-ChildItem 'installer\output' -Filter 'ManoStudio-Setup-*-x64.exe*' | Remove-Item -Force
}
$defines = @("/DBuildVersion=$version")
if ($NativeWindowsTls) {
    $obsoleteFiles = Get-ChildItem -LiteralPath 'dist\ManoStudio' -Recurse -File | Where-Object {
        $_.Name -match '^(?:lib(?:crypto|ssl).*\.dll|_hashlib\.pyd|_ssl\.pyd|qopensslbackend\.dll)$'
    }
    if ($obsoleteFiles) { throw 'Native Windows TLS Setup requires a pruned frozen payload.' }
    $defines += '/DNativeWindowsTls=1'
}
& $compiler @defines 'installer\mano-studio.iss'
if ($LASTEXITCODE -ne 0) { throw 'Inno Setup failed.' }
