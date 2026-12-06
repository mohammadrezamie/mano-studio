$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') { throw 'Disposable hosted Windows runner required' }
$r = Get-Content release-approvals/gen2-beta-candidate-evidence.json -Raw | ConvertFrom-Json
$inputRoot = (Resolve-Path beta-coexistence-input).Path
$report = [ordered]@{ beta_source_tree=$r.tree; stable_setup_sha256=$r.stable_setup_sha256; beta_setup_sha256=$r.assets.'ManoStudio-Setup-v1.1.0-beta.1-x64.exe'; default_install_paths=$true; clean_missing_runtime_performed=$false; settings_isolation_verified=$false; gen1_migration_performed=$false }
$regPaths = @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries { @(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Mano Studio Gen2*' }) }
function Run-Checked([string]$file,[string]$argsText,[int]$timeout=180000) {
  $p = Start-Process -FilePath $file -ArgumentList $argsText -PassThru
  if (!$p.WaitForExit($timeout)) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; throw "Process timed out: $file" }
  if ($p.ExitCode -ne 0) { throw "Process failed: $file ($($p.ExitCode))" }
  if (Test-Path (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt")) { throw "Smoke diagnostic for $file" }
}
# NSIS spawns a temporary uninstaller child. Wait for the process tree,
# not just the launcher PID; the Actions job supplies a hard time limit.
function Remove-Exact($item) {
  $uninstaller = Join-Path $item.path 'uninstall.exe'
  $p = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Uninstaller failed ($($p.ExitCode)): $uninstaller" }
  $deadline = [DateTime]::UtcNow.AddSeconds(30)
  do {
    $exeRemains = Test-Path -LiteralPath $item.exe
    $registryRemains = @(Entries | Where-Object { $_.PSPath -eq $item.registry }).Count -ne 0
    if (!$exeRemains -and !$registryRemains) { return }
    Start-Sleep -Milliseconds 500
  } while ([DateTime]::UtcNow -lt $deadline)
  throw "Uninstall incomplete: $($item.path), executable=$exeRemains, registry=$registryRemains"
}
function Find-Install([string]$name,[string]$hash) {
  $matches = @(Entries | Where-Object { $_.DisplayName -eq $name -or $_.DisplayName -like "$name [0-9]*" })
  if ($matches.Count -ne 1) { throw "Expected one uninstall entry: $name" }
  $entry = $matches[0]
  $path = $entry.InstallLocation
  if (!$path) {
    $cmd = [string]$entry.UninstallString
    if ($cmd -match '^"([^"]+\\uninstall\.exe)"') { $path = Split-Path $Matches[1] }
    elseif ($cmd -match '^(.+?\\uninstall\.exe)(?:\s|$)') { $path = Split-Path $Matches[1] }
    else { throw "Could not resolve install directory: $name" }
  }
  $path = (Resolve-Path -LiteralPath $path.Trim('"')).Path
  $exe = Join-Path $path 'mano-studio-gen2.exe'
  if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant() -cne $hash) { throw "Wrong installed application: $name" }
  if (!(Test-Path -LiteralPath (Join-Path $path 'uninstall.exe'))) { throw "Uninstaller absent: $name" }
  return @{ path=$path; exe=$exe; registry=$entry.PSPath }
}
if (@(Entries).Count) { throw 'Expected no prior Gen2 installations' }
$doc = Join-Path $env:RUNNER_TEMP 'mano-coexistence-original.rtl'
Set-Content -LiteralPath $doc -Value 'AC <- 0' -Encoding ascii
$docHash = (Get-FileHash -LiteralPath $doc).Hash
$s = $null; $b = $null
try {
  Run-Checked (Join-Path $inputRoot 'stable.exe') '/S'
  $s = Find-Install 'Mano Studio Gen2' $r.stable_exe_sha256
  Run-Checked $s.exe '--smoke-test'
  Run-Checked (Join-Path $inputRoot 'beta.exe') '/S'
  $b = Find-Install 'Mano Studio Gen2 Beta' $r.beta_exe_sha256
  $sAfter = Find-Install 'Mano Studio Gen2' $r.stable_exe_sha256
  if ($s.path -ine $sAfter.path -or $s.path -ieq $b.path -or $s.registry -ieq $b.registry -or $s.path.StartsWith($b.path+'\',[StringComparison]::OrdinalIgnoreCase) -or $b.path.StartsWith($s.path+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Stable/Beta install paths or uninstall identity overlap' }
  Run-Checked $s.exe '--smoke-test'
  Run-Checked $b.exe '--smoke-test'
  Run-Checked $b.exe '--smoke-test --smoke-rtl-first'
  $report.coexistence_passed = $true
  Write-Host 'Both default installations and native smoke runs passed; verifying Beta uninstall now.'
  Remove-Exact $b
  if (Test-Path -LiteralPath $b.exe) { throw 'Beta uninstall left executable' }
  if (@(Entries | Where-Object { $_.PSPath -eq $b.registry }).Count) { throw 'Beta uninstall entry remains' }
  $b = $null
  $sAfter = Find-Install 'Mano Studio Gen2' $r.stable_exe_sha256
  Run-Checked $sAfter.exe '--smoke-test'
  if ((Get-FileHash -LiteralPath $doc).Hash -cne $docHash) { throw 'Original document changed' }
  $report.beta_uninstall_preserves_stable = $true
  $report.original_document_preserved = $true
  $report.stable_path = $s.path
  Remove-Exact $s
  if (Test-Path -LiteralPath $s.exe) { throw 'Stable uninstall left executable' }
  $s = $null
  if (@(Entries).Count) { throw 'Gen2 uninstall entries remain' }
  $report.cleanup_passed = $true
  $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 beta-coexistence-result.json
} finally {
  foreach ($item in @($b,$s)) {
    if ($item -and (Test-Path -LiteralPath (Join-Path $item.path 'uninstall.exe'))) { Remove-Exact $item }
  }
}
