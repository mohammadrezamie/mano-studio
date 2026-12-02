$ErrorActionPreference = 'Stop'
$temp = [System.IO.Path]::GetTempPath()
Get-ChildItem -Path $temp -Filter 'mano-studio-smoke-failure-*.txt' -ErrorAction SilentlyContinue | Remove-Item -Force
function Read-SmokeDiagnostic([int]$processId) {
    $path = Join-Path $temp "mano-studio-smoke-failure-$processId.txt"
    if (!(Test-Path $path)) { return $null }
    $detail = Get-Content -Path $path -Raw
    Remove-Item -Path $path -Force
    return $detail
}
$root = Join-Path $env:RUNNER_TEMP 'mano-gen2-installed'
if (Test-Path $root) { throw "Unexpected existing smoke path" }
$setups = @(Get-ChildItem "$PSScriptRoot\src-tauri\target\release\bundle\nsis" -Filter '*setup.exe')
if ($setups.Count -ne 1) { throw "Expected one NSIS setup" }
$setup = $setups[0]
$install = Start-Process -FilePath $setup.FullName -ArgumentList @('/S', "/D=$root") -PassThru -Wait
if ($install.ExitCode -ne 0) { throw "Setup failed: $($install.ExitCode)" }
try {
    $exe = Join-Path $root 'mano-studio-gen2.exe'
    if (!(Test-Path $exe)) { throw "Installed executable missing" }
    $process = Start-Process -FilePath $exe -ArgumentList '--smoke-test' -PassThru
    if (!$process.WaitForExit(90000)) { Stop-Process -Id $process.Id -Force; throw 'Frontend readiness timeout' }
    $diagnostic = Read-SmokeDiagnostic $process.Id
    if ($process.ExitCode -ne 0) { throw ("Native WebView smoke failed: " + $process.ExitCode + [Environment]::NewLine + $diagnostic) }
    if ($diagnostic) { throw ("Unexpected smoke diagnostic on success:" + [Environment]::NewLine + $diagnostic) }
    Write-Host 'Installed app passed repeated exact on-disk ASM, RTL and .mano exports in one process (ASM → RTL → .mano).'
    $rtlFirst = Start-Process -FilePath $exe -ArgumentList @('--smoke-test','--smoke-rtl-first') -PassThru
    if (!$rtlFirst.WaitForExit(90000)) { Stop-Process -Id $rtlFirst.Id -Force; throw 'RTL-first readiness timeout' }
    $rtlDiagnostic = Read-SmokeDiagnostic $rtlFirst.Id
    if ($rtlFirst.ExitCode -ne 0) { throw ("RTL-first native export failed: " + $rtlFirst.ExitCode + [Environment]::NewLine + $rtlDiagnostic) }
    if ($rtlDiagnostic) { throw ("Unexpected RTL-first smoke diagnostic on success:" + [Environment]::NewLine + $rtlDiagnostic) }
    Write-Host 'Installed app passed repeated RTL-first and .mano exports in one process.'
} finally {
    $uninstaller = Join-Path $root 'uninstall.exe'
    if (!(Test-Path $uninstaller)) { throw 'Uninstaller missing' }
    $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    if ($remove.ExitCode -ne 0) { throw "Uninstall failed: $($remove.ExitCode)" }
    if (Test-Path (Join-Path $root 'mano-studio-gen2.exe')) { throw 'Executable remained after uninstall' }
    Get-ChildItem -Path $temp -Filter 'mano-studio-smoke-failure-*.txt' -ErrorAction SilentlyContinue | Remove-Item -Force
}
