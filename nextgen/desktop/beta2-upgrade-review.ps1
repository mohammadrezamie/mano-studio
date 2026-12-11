# Disposable review runner only. No publication, no updater install, no network changes.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows' -or $env:MANO_RELEASE_CHANNEL -ne 'beta') { throw 'Expected isolated hosted Beta review runner' }
$root = Join-Path $env:RUNNER_TEMP 'mano-beta2-upgrade-review'
if (Test-Path -LiteralPath $root) { throw 'Unexpected prior review state' }
New-Item -ItemType Directory -Path $root | Out-Null
$repo = 'mohammadrezamie/mano-studio'
$stableHash = '9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0'
$betaHash = '51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa'
$stableExe = '67008459431b3152819cd3aef0d7fc9d0e2c28668bda26c3f63b9ccd5f8d4381'
$betaExe = '053fbbe2845f9475dedb0c01c804f9e8bf07f5e040ce5ed248d20f9306120f2c'
function Hash([string]$path) { (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Exact([string]$path,[string]$expected) { if ((Hash $path) -cne $expected) { throw "Byte identity mismatch: $path" } }
function Run([string]$path,[string[]]$arguments) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process -FilePath $path -ArgumentList $arguments -PassThru
  if (!$p.WaitForExit(180000)) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; throw "Timed out: $path" }
  if ($p.ExitCode -ne 0) { throw "Process failed: $path ($($p.ExitCode))" }
  $diag = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"
  if (Test-Path -LiteralPath $diag) { throw "Smoke diagnostic: $(Get-Content -LiteralPath $diag -Raw)" }
  $clock.Stop()
  return $clock.ElapsedMilliseconds
}
$regRoot = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
function Find-Install([string]$product,[string]$version,[string]$hash) {
  $key = Join-Path $regRoot $product
  $r = Get-ItemProperty -LiteralPath $key
  if ($r.DisplayName -cne $product -or $r.DisplayVersion -cne $version -or $r.MainBinaryName -cne 'mano-studio-gen2.exe') { throw "Wrong registry identity: $product" }
  $path = (Resolve-Path -LiteralPath $r.InstallLocation.Trim('"')).Path
  $exe = Join-Path $path 'mano-studio-gen2.exe'
  Exact $exe $hash
  if (!(Test-Path -LiteralPath (Join-Path $path 'uninstall.exe') -PathType Leaf)) { throw "Missing uninstaller: $product" }
  return @{ path=$path; exe=$exe; key=$key; product=$product }
}
function Isolated($a,$b) {
  if ($a.key -ieq $b.key -or $a.path -ieq $b.path -or $a.path.StartsWith($b.path+'\',[StringComparison]::OrdinalIgnoreCase) -or $b.path.StartsWith($a.path+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Channel installation paths overlap' }
}
function Remove-Install($i) {
  if (!$i) { return }
  $u = Join-Path $i.path 'uninstall.exe'
  if (!(Test-Path -LiteralPath $u -PathType Leaf)) { throw "Uninstaller absent: $u" }
  $null = Run $u @('/S')
  $deadline = [DateTime]::UtcNow.AddSeconds(30)
  do {
    if (!(Test-Path -LiteralPath $i.exe) -and !(Test-Path -LiteralPath $i.key)) { return }
    Start-Sleep -Milliseconds 500
  } while ([DateTime]::UtcNow -lt $deadline)
  throw "Uninstall incomplete: $($i.product)"
}
if ((Test-Path (Join-Path $regRoot 'Mano Studio Gen2')) -or (Test-Path (Join-Path $regRoot 'Mano Studio Gen2 Beta'))) { throw 'Existing public channel installation' }
# Only known immutable official assets, verified before execution.
$stablePath = Join-Path $root 'stable.exe'
$betaPath = Join-Path $root 'beta1.exe'
gh release download v1.0.0 --repo $repo --pattern 'ManoStudio-Setup-v1.0.0-x64.exe' --output $stablePath
if ($LASTEXITCODE -ne 0) { throw 'Stable download failed' }
gh release download v1.1.0-beta.1 --repo $repo --pattern 'ManoStudio-Setup-v1.1.0-beta.1-x64.exe' --output $betaPath
if ($LASTEXITCODE -ne 0) { throw 'Beta download failed' }
Exact $stablePath $stableHash; Exact $betaPath $betaHash
$setups = @(Get-ChildItem "$PSScriptRoot\src-tauri\target\release\bundle\nsis" -Filter '*setup.exe')
if ($setups.Count -ne 1) { throw 'Expected one new candidate Setup' }
$newSetup = $setups[0].FullName
$newExeHash = Hash (Join-Path $PSScriptRoot 'src-tauri\target\release\mano-studio-gen2.exe')
$evidence = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'evidence\installed-app.json') -Raw | ConvertFrom-Json
# Prior smoke must have completed; independently compare actual installed bytes below.
if (!$evidence -or $evidence.sha256 -cne $newExeHash -or $evidence.setup_sha256 -cne (Hash $newSetup)) { throw 'Earlier installed-app evidence does not bind these exact bytes' }
$doc = Join-Path $root 'original.mano'
[IO.File]::WriteAllText($doc,'{"format":"mano-project","version":1,"kind":"architecture","payload":{"parts":[],"links":[],"layout":{},"steps":4}}',[Text.UTF8Encoding]::new($false))
$docHash = Hash $doc
$report = [ordered]@{
  schema=1; version='1.1.0-beta.2'; channel='beta'; source_commit=(git rev-parse HEAD); source_tree=(git rev-parse 'HEAD^{tree}');
  stable_setup_sha256=$stableHash; beta1_setup_sha256=$betaHash; beta2_setup_sha256=(Hash $newSetup); beta2_exe_sha256=$newExeHash;
  publication_approved=$false; publisher_authenticity_verified=$false; automatic_update_tested=$false;
  missing_runtime_bootstrap_performed=$false; disconnected_vm_performed=$false; profile_data_migration_verified=$false;
  timings_ms=[ordered]@{}
}
$s=$null; $b=$null
try {
  $report.timings_ms.stable_install = Run $stablePath @('/S')
  $s = Find-Install 'Mano Studio Gen2' '1.0.0' $stableExe
  $report.timings_ms.stable_smoke = Run $s.exe @('--smoke-test')
  $report.timings_ms.beta1_install = Run $betaPath @('/S')
  $b = Find-Install 'Mano Studio Gen2 Beta' '1.1.0-beta.1' $betaExe
  Isolated $s $b
  $oldPath=$b.path; $oldKey=$b.key
  $report.timings_ms.beta1_smoke = Run $b.exe @('--smoke-test')
  # Same-channel install over Beta 1; never invoke an automatic updater.
  $report.timings_ms.beta2_upgrade = Run $newSetup @('/S')
  $b = Find-Install 'Mano Studio Gen2 Beta' '1.1.0-beta.2' $newExeHash
  if ($b.path -ine $oldPath -or $b.key -ine $oldKey) { throw 'Upgrade changed Beta install identity' }
  $s = Find-Install 'Mano Studio Gen2' '1.0.0' $stableExe
  Isolated $s $b
  $report.timings_ms.beta2_smoke = Run $b.exe @('--smoke-test','--smoke-expect-package=nsis-registered')
  $report.timings_ms.beta2_rtl_first = Run $b.exe @('--smoke-test','--smoke-rtl-first','--smoke-expect-package=nsis-registered')
  $report.upgrade_passed=$true
  # Explicit manual recovery via uninstall and verified old installer.
  # This is not a silent downgrade or preservation of application profile data.
  Remove-Install $b; $b=$null
  $s = Find-Install 'Mano Studio Gen2' '1.0.0' $stableExe
  $report.timings_ms.beta1_restore = Run $betaPath @('/S')
  $b = Find-Install 'Mano Studio Gen2 Beta' '1.1.0-beta.1' $betaExe
  Isolated $s $b
  $report.timings_ms.restored_beta1_smoke = Run $b.exe @('--smoke-test')
  $report.manual_reinstall_rollback_passed=$true
  Remove-Install $b; $b=$null
  $s = Find-Install 'Mano Studio Gen2' '1.0.0' $stableExe
  $report.timings_ms.final_stable_smoke = Run $s.exe @('--smoke-test')
  $report.stable_preserved=$true
  Exact $doc $docHash
  $report.external_document_preserved=$true
  Remove-Install $s; $s=$null
  $report.cleanup_passed=$true
  $report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'evidence\beta2-upgrade-review.json') -Encoding utf8
} finally {
  foreach ($i in @($b,$s)) { if ($i -and (Test-Path -LiteralPath (Join-Path $i.path 'uninstall.exe'))) { Remove-Install $i } }
}
