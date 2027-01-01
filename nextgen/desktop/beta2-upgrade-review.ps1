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
$work = Join-Path $env:RUNNER_TEMP 'mano-beta2-upgrade-review'
if (Test-Path -LiteralPath $work) { throw 'Review root must be fresh' }
New-Item -ItemType Directory -Path $work | Out-Null
$out = Join-Path $PSScriptRoot 'beta2-review-output'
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
# Inspect exactly the generated installer, not an unrelated Cargo output.
$extract = Join-Path $work 'setup-payload'
New-Item -ItemType Directory -Path $extract | Out-Null
& (Join-Path $env:ProgramFiles '7-Zip\7z.exe') x "-o$extract" -y -spd -- $setup $appName
if ($LASTEXITCODE -ne 0) { throw 'Cannot extract exact candidate application' }
$embedded = Join-Path $extract $appName
$beta2ExeHash = Hash $embedded
$setupHash = Hash $setup
$commit = (git rev-parse HEAD)
if ($LASTEXITCODE -ne 0) { throw 'Source commit unavailable' }
$tree = (git rev-parse 'HEAD^{tree}')
if ($LASTEXITCODE -ne 0) { throw 'Source tree unavailable' }
$portable = Join-Path $out 'ManoStudio-v1.1.0-beta.2-Windows-x64-REVIEW.zip'
& python (Join-Path $PSScriptRoot 'portable_candidate.py') --exe $embedded --notices (Join-Path $PSScriptRoot 'src-tauri\notices') --commit $commit --tree $tree --output $portable --beta2-review
if ($LASTEXITCODE -ne 0) { throw 'Beta review Portable packaging failed' }
$portableRoot = Join-Path $work 'portable'
Expand-Archive -LiteralPath $portable -DestinationPath $portableRoot
Assert-Hash (Join-Path $portableRoot $appName) $beta2ExeHash
$sentinel = Join-Path $work 'original-document.rtl'
[IO.File]::WriteAllText($sentinel,'AC <- 0',[Text.UTF8Encoding]::new($false))
$sentinelHash = Hash $sentinel
$report = [ordered]@{
    schema=1; channel='beta'; version='1.1.0-beta.2'; source_commit=$commit; source_tree=$tree
    pr_head=$env:MANO_REVIEW_PR_HEAD; public_release_approved=$false; publisher_authenticity_verified=$false
    disconnected_vm_performed=$false; missing_runtime_bootstrap_performed=$false
    settings_isolation_verified=$false; gen1_migration_performed=$false; signed_updater_tested=$false
    stable_setup_sha256=$stableSetupHash; beta1_setup_sha256=$beta1SetupHash; candidate_setup_sha256=$setupHash
    candidate_exe_sha256=$beta2ExeHash; candidate_portable_sha256=(Hash $portable)
}
$s=$null; $b=$null
try {
    Run-Checked $oldStable @('/S')
    $s=Find-Install $stableName '1.0.0' $stableExeHash
    Run-Checked $s.exe @('--smoke-test') 90000
    Run-Checked $oldBeta @('/S')
    $b=Find-Install $betaName '1.1.0-beta.1' $beta1ExeHash
    Separate-Installs $s $b
    Run-Checked $b.exe @('--smoke-test') 90000
    $originalBeta=$b
    Run-Checked $setup @('/S')
    $b=Find-Install $betaName '1.1.0-beta.2' $beta2ExeHash
    Same-Install $originalBeta $b
    $stableAfter=Find-Install $stableName '1.0.0' $stableExeHash
    Same-Install $s $stableAfter
    Separate-Installs $s $b
    Run-Checked $s.exe @('--smoke-test') 90000
    Run-Checked $b.exe @('--smoke-test','--smoke-expect-package=nsis-registered') 90000
    Run-Checked $b.exe @('--smoke-test','--smoke-rtl-first','--smoke-expect-package=nsis-registered') 90000
    Run-Checked (Join-Path $portableRoot $appName) @('--smoke-test','--smoke-expect-package=unregistered') 90000
    $report.stable_default_install_path=$s.path
    $report.beta_default_install_path=$b.path
    $report.upgrade_beta1_to_beta2_passed=$true
    $report.portable_exact_installer_exe_smoke_passed=$true
    $report.stable_coexistence_passed=$true
    # Controlled rollback is uninstall/reinstall; no automatic downgrade.
    Remove-Exact $b
    $b=$null
    Run-Checked $oldBeta @('/S')
    $b=Find-Install $betaName '1.1.0-beta.1' $beta1ExeHash
    Same-Install $originalBeta $b
    Run-Checked $b.exe @('--smoke-test') 90000
    $stableAfter=Find-Install $stableName '1.0.0' $stableExeHash
    Same-Install $s $stableAfter
    Run-Checked $s.exe @('--smoke-test') 90000
    Assert-Hash $sentinel $sentinelHash
    $report.manual_uninstall_reinstall_rollback_passed=$true
    $report.external_document_sentinel_preserved=$true
    Remove-Exact $b
    $b=$null
    $stableAfter=Find-Install $stableName '1.0.0' $stableExeHash
    Same-Install $s $stableAfter
    Remove-Exact $s
    $s=$null
    if (@(Entries).Count) { throw 'Unexpected installation remains' }
    $report.cleanup_passed=$true
    $dest=Join-Path $out 'ManoStudio-Setup-v1.1.0-beta.2-x64-REVIEW.exe'
    Copy-Item -LiteralPath $setup -Destination $dest
    Assert-Hash $dest $setupHash
    foreach($asset in @($dest,$portable)) {
        "$((Hash $asset))  $(Split-Path $asset -Leaf)" | Set-Content -LiteralPath "$asset.sha256" -Encoding ascii
    }
    $report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $out 'beta2-review-evidence.json') -Encoding utf8
} finally {
    # Never install, downgrade or remove anything outside this ephemeral job.
    foreach($item in @($b,$s)) {
        if ($item -and (Test-Path -LiteralPath $item.uninstaller)) { Remove-Exact $item }
    }
}
