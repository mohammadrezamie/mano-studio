$ErrorActionPreference = 'Stop'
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
    # First isolate RTL as the first actual download; then retain the original
    # two-download acceptance gate. Never report success if either fails.
    $rtlFirst = Start-Process -FilePath $exe -ArgumentList @('--smoke-test','--smoke-rtl-first') -PassThru
    if (!$rtlFirst.WaitForExit(60000)) { Stop-Process -Id $rtlFirst.Id -Force; throw 'RTL-first readiness timeout' }
    if ($rtlFirst.ExitCode -ne 0) { throw "RTL-first physical export failed: $($rtlFirst.ExitCode)" }
    Write-Host 'RTL-first physical export passed exact disk-byte validation.'
    $process = Start-Process -FilePath $exe -ArgumentList '--smoke-test' -PassThru
    if (!$process.WaitForExit(60000)) { Stop-Process -Id $process.Id -Force; throw 'Frontend readiness timeout' }
    if ($process.ExitCode -ne 0) {
        $reason = switch ($process.ExitCode) {
            19 { 'ASM export unavailable or no download request observed' }
            20 { 'RTL export unavailable or no download request observed' }
            21 { 'Unexpected download event order' }
            22 { 'Unexpected download URL scheme' }
            23 { 'Unexpected suggested filename' }
            24 { 'Unexpected pre-existing target file' }
            25 { 'WebView reported unsuccessful download' }
            26 { 'Completed download path differs' }
            27 { 'Cannot read saved file' }
            28 { 'Saved bytes differ from literal fixture' }
            29 { 'Download requested but completion not observed' }
            30 { 'Reverse workspace did not become visible' }
            31 { 'Previously converted RTL output was lost on direction switch' }
            32 { 'RTL export button did not become enabled and visible' }
            default { 'Earlier native readiness stage or startup timeout' }
        }
        throw "Native WebView smoke failed: $($process.ExitCode) - $reason"
    }
    Write-Host 'Installed React workbench loaded local assets, rendered Rust-derived half-adder results, verified native nonzero probe and actual RTL UI shorthand/timed/error paths, verified real ASM and RTL download bytes in a fresh temporary directory, and acknowledged startup.'
} finally {
    $uninstaller = Join-Path $root 'uninstall.exe'
    if (!(Test-Path $uninstaller)) { throw 'Uninstaller missing' }
    $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    if ($remove.ExitCode -ne 0) { throw "Uninstall failed: $($remove.ExitCode)" }
    if (Test-Path (Join-Path $root 'mano-studio-gen2.exe')) { throw 'Executable remained after uninstall' }
}
