# Disposable hosted Windows review only. Never invoke on an owner's workstation.
param([Parameter(Mandatory=$true)][string]$SetupPath)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or
    $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:MANO_BETA2_REVIEW -cne '1' -or
    $env:GITHUB_REPOSITORY -cne 'mohammadrezamie/mano-studio') { throw 'Disposable same-repository hosted review runner required' }
$stableName = 'Mano Studio Gen2'
$betaName = 'Mano Studio Gen2 Beta'
$appName = 'mano-studio-gen2.exe'
$stableSetupHash = '9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0'
$stableExeHash = '67008459431b3152819cd3aef0d7fc9d0e2c28668bda26c3f63b9ccd5f8d4381'
$beta1SetupHash = '51868cc991b0063ffb6b376b386e2b28da8c73df5c3d124339f31777c3d2abfa'
$beta1ExeHash = '053fbbe2845f9475dedb0c01c804f9e8bf07f5e040ce5ed248d20f9306120f2c'
$setup = (Resolve-Path -LiteralPath $SetupPath).Path
$work = Join-Path $env:RUNNER_TEMP 'mano-beta2-preference-review'
if (Test-Path -LiteralPath $work) { throw 'Review root must be fresh' }
New-Item -ItemType Directory -Path $work | Out-Null
$out = Join-Path $env:RUNNER_TEMP 'beta2-preference-evidence'
if (Test-Path -LiteralPath $out) { throw 'Review output must be fresh' }
New-Item -ItemType Directory -Path $out | Out-Null
$keys = @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries { @(Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Mano Studio Gen2*' } | Sort-Object PSPath -Unique) }
function Hash([string]$file) { (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() }
function Assert-Hash([string]$file,[string]$expected) {
    if ((Hash $file) -cne $expected) { throw "Exact file hash mismatch: $file" }
}
function Run-Checked([string]$file,[string[]]$arguments,[int]$timeout=180000) {
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $p = Start-Process -FilePath $file -ArgumentList $arguments -PassThru
    if (!$p.WaitForExit($timeout)) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; throw "Process timed out: $file" }
    $diagnostic = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"
    if (Test-Path -LiteralPath $diagnostic) { throw (Get-Content -LiteralPath $diagnostic -Raw) }
    if ($p.ExitCode -ne 0) { throw "Process failed: $file ($($p.ExitCode))" }
    Write-Host ("Completed {0}: {1} ms" -f (Split-Path $file -Leaf),$clock.ElapsedMilliseconds)
}
function Find-Install([string]$name,[string]$version,[string]$expectedHash) {
    $entries = @(Entries | Where-Object { $_.DisplayName -eq $name -or $_.DisplayName -like "$name [0-9]*" })
    if ($entries.Count -ne 1) { throw "Expected one uninstall entry: $name" }
    $entry = $entries[0]
    if ($entry.DisplayVersion -cne $version) { throw "Wrong registered version: $name ($($entry.DisplayVersion))" }
    $raw = ([string]$entry.InstallLocation).Trim('"')
    if ($raw -notmatch '^[A-Za-z]:\\' -or $raw -match '(^|\\)\.\.?($|\\)' -or $raw.Substring(2).Contains(':')) { throw 'Expected an explicit local installation path' }
    $path = (Resolve-Path -LiteralPath $raw).Path.TrimEnd('\')
    $local = [IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\') + '\'
    # Keep the original current-user path gate. Diagnose actual observed
    # paths rather than weakening the assertion or deleting remembered keys.
    Write-Host ("Registered {0} {1}: {2}; expected under {3}" -f $name,$version,$path,$local)
    if (!$path.StartsWith($local,[StringComparison]::OrdinalIgnoreCase)) { throw "Install must remain in the disposable current-user profile: $path" }
    $exe = Join-Path $path $appName
    Assert-Hash $exe $expectedHash
    $uninstaller = Join-Path $path 'uninstall.exe'
    if (!(Test-Path -LiteralPath $uninstaller -PathType Leaf)) { throw 'Expected local uninstaller' }
    return @{path=$path;exe=$exe;registry=$entry.PSPath;uninstaller=$uninstaller}
}
function Same-Install($a,$b) {
    if ($a.path -ine $b.path -or $a.registry -ine $b.registry) { throw 'Installation identity changed unexpectedly' }
}
function Separate-Installs($a,$b) {
    if ($a.registry -ieq $b.registry -or $a.path -ieq $b.path -or
        $a.path.StartsWith($b.path+'\',[StringComparison]::OrdinalIgnoreCase) -or
        $b.path.StartsWith($a.path+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Stable/Beta install paths overlap' }
}
function Remove-Exact($item) {
    Run-Checked $item.uninstaller @('/S')
    $deadline = [DateTime]::UtcNow.AddSeconds(30)
    do {
        if (!(Test-Path -LiteralPath $item.exe) -and !(@(Entries | Where-Object { $_.PSPath -eq $item.registry }).Count)) { return }
        Start-Sleep -Milliseconds 500
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Uninstall left the application or registration'
}
if (@(Entries).Count) { throw 'Review requires a fresh runner without Mano Studio installations' }
# The separate custom-directory smoke must not have run in this job yet.
if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'evidence/installed-app.json')) {
    throw 'Run default-location upgrade before custom-directory smoke'
}
$oldStable = Join-Path $work 'stable.exe'
$oldBeta = Join-Path $work 'beta1.exe'
& gh release download v1.0.0 --repo mohammadrezamie/mano-studio --pattern ManoStudio-Setup-v1.0.0-x64.exe --output $oldStable
if ($LASTEXITCODE -ne 0) { throw 'Stable input download failed' }
Assert-Hash $oldStable $stableSetupHash
& gh release download v1.1.0-beta.1 --repo mohammadrezamie/mano-studio --pattern ManoStudio-Setup-v1.1.0-beta.1-x64.exe --output $oldBeta
if ($LASTEXITCODE -ne 0) { throw 'Beta 1 input download failed' }
Assert-Hash $oldBeta $beta1SetupHash

Assert-Hash $setup 'dcb031de810b61587d878beae345bf95b1186855b594e4ba88991d4ec26365d8'
$probe=Join-Path $PSScriptRoot 'installed-preferences-uia.ps1'
function Probe($item,[string]$phase) {
    & $probe -Exe $item.exe -Phase $phase -Output $out
    Write-Host "Selected preferences observed: $phase"
}
# The frozen releases have an English-only literal guided-export smoke oracle.
# Run that independently in English, not after changing the profile to Persian.
function Baseline-Smoke($item,[bool]$candidate) {
    $smokeArgs = @('--smoke-test')
    if ($candidate) { $smokeArgs += '--smoke-expect-package=nsis-registered' }
    Run-Checked $item.exe $smokeArgs 90000
}
$s=$null; $b=$null
try {
    Run-Checked $oldStable @('/S')
    $s=Find-Install $stableName '1.0.0' $stableExeHash
    Baseline-Smoke $s $false
    Probe $s 'stable-set'
    Run-Checked $oldBeta @('/S')
    $b=Find-Install $betaName '1.1.0-beta.1' $beta1ExeHash
    Separate-Installs $s $b
    Baseline-Smoke $b $false
    Probe $b 'beta1-set'
    Probe $s 'stable-check'
    Probe $b 'beta1-check'
    $originalBeta=$b
    Run-Checked $setup @('/S')
    $b=Find-Install $betaName '1.1.0-beta.2' 'ba42ffbbed02d8b6d0d0b6e346e2455da8a57a8db1be70e44f8905eed570d7a4'
    Same-Install $originalBeta $b
    $stableAfter=Find-Install $stableName '1.0.0' $stableExeHash
    Same-Install $s $stableAfter
    Separate-Installs $s $b
    Probe $b 'beta2-check'
    Baseline-Smoke $b $true
    Probe $b 'beta2-persian'
    Probe $b 'beta2-restart'
    Probe $s 'stable-after'
    Remove-Exact $b
    $b=$null
    Remove-Exact $s
    $s=$null
    if (@(Entries).Count) { throw 'Unexpected registration remains' }
    [ordered]@{
        schema=1; source_tree='f488dc5e35bb0cf59fcfa8e145f7fb3f3a00101d'
        setup_sha256=(Hash $setup); selected_preferences_preserved=$true
        selected_preferences_channel_isolation=$true; restart_persistence=$true
        english_baseline_native_smoke_passed=$true; persian_frozen_native_smoke_verified=$false; native_accessibility_tree_captured=$true; native_viewport_captures=$false
        full_data_migration_verified=$false; native_os_dialogs_ime_dpi_verified=$false
        disconnected_vm_performed=$false; missing_runtime_bootstrap_performed=$false
        manual_acceptance=$false; public_release_approved=$false
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $out 'summary.json') -Encoding utf8
} finally {
    foreach($item in @($b,$s)) {
        if ($item -and (Test-Path -LiteralPath $item.uninstaller)) { Remove-Exact $item }
    }
}
