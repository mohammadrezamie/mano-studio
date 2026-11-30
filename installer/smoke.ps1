$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$version = (python -c "from mano.services.update_service import VERSION; print(VERSION)").Trim()
$setupPath = Join-Path (Get-Location) "installer\output\ManoStudio-Setup-v$version-x64.exe"
if (-not (Test-Path $setupPath)) { throw "Installer not found for build version $version." }
$setup = Get-Item $setupPath
$target = Join-Path $env:RUNNER_TEMP 'Mano Studio Smoke'
$report = Join-Path $env:RUNNER_TEMP 'mano-smoke.txt'
$env:QT_QPA_PLATFORM = 'offscreen'
function Run-Checked($file, $arguments) {
    $p = Start-Process -FilePath $file -ArgumentList $arguments -PassThru
    if (-not $p.WaitForExit(120000)) { $p.Kill(); throw "Process timed out: $file" }
    if ($p.ExitCode -ne 0) { throw "Exit $($p.ExitCode): $file" }
}
Run-Checked $setup.FullName "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /DIR=`"$target`""
try {
    Run-Checked (Join-Path $target 'ManoStudio.exe') "--smoke-test `"$report`""
    if ((Get-Content $report -Raw).Trim() -ne 'PASS') { throw 'Frozen app smoke test failed.' }
} finally {
    Run-Checked (Join-Path $target 'unins000.exe') '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
}
if (Test-Path (Join-Path $target 'ManoStudio.exe')) { throw 'Uninstall left executable.' }
Write-Host 'Install, frozen application smoke test, and uninstall passed.'
