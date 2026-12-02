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
    $process = Start-Process -FilePath $exe -ArgumentList '--smoke-test' -PassThru
    if (!$process.WaitForExit(90000)) { Stop-Process -Id $process.Id -Force; throw 'Frontend readiness timeout' }
    if ($process.ExitCode -ne 0) {
        $reason = switch ($process.ExitCode) {
            34 { 'Live CPU lesson did not complete the expected HALT, AC, E and memory trace' }
            35 { 'CPU lesson next-clock control did not advance' }
            36 { 'CPU lesson assessment failed the correct AC and carry answers' }
            37 { 'CPU lesson next-clock control did not advance' }
            default { 'Native WebView readiness or export check failed' }
        }
        throw "Native WebView smoke failed: $($process.ExitCode) - $reason"
    }
    Write-Host 'Installed app passed the native save command and exact on-disk ASM/RTL byte checks in normal order.'
    $rtlFirst = Start-Process -FilePath $exe -ArgumentList @('--smoke-test','--smoke-rtl-first') -PassThru
    if (!$rtlFirst.WaitForExit(90000)) { Stop-Process -Id $rtlFirst.Id -Force; throw 'RTL-first readiness timeout' }
    if ($rtlFirst.ExitCode -ne 0) {
        $reason = switch ($rtlFirst.ExitCode) {
            34 { 'Live CPU lesson did not complete the expected HALT, AC, E and memory trace' }
            35 { 'CPU lesson next-clock control did not advance' }
            default { 'RTL-first native export or readiness check failed' }
        }
        throw "RTL-first native export failed: $($rtlFirst.ExitCode) - $reason"
    }
    Write-Host 'Installed app passed the RTL-first native save command and exact on-disk RTL byte check.'
} finally {
    $uninstaller = Join-Path $root 'uninstall.exe'
    if (!(Test-Path $uninstaller)) { throw 'Uninstaller missing' }
    $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    if ($remove.ExitCode -ne 0) { throw "Uninstall failed: $($remove.ExitCode)" }
    if (Test-Path (Join-Path $root 'mano-studio-gen2.exe')) { throw 'Executable remained after uninstall' }
}
