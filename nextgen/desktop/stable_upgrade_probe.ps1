# Hosted, disposable Windows runner only. Never run on an owner's installed app.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PreviousSetup,
    [Parameter(Mandatory)][string]$CandidateSetup,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$CandidateSha256,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}
)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or !$env:RUNNER_TEMP) {
    throw 'This destructive install/uninstall probe requires a disposable hosted Windows CI runner.'
}
$oldHash = '9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0'
$old = (Resolve-Path -LiteralPath $PreviousSetup).Path
$new = (Resolve-Path -LiteralPath $CandidateSetup).Path
if ((Get-FileHash -LiteralPath $old -Algorithm SHA256).Hash -ine $oldHash) { throw 'Public v1.0.0 Setup hash mismatch' }
if ((Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash -ine $CandidateSha256) { throw 'Candidate Setup hash mismatch' }
if ($old -eq $new -or $oldHash -ieq $CandidateSha256) { throw 'Previous and candidate must be distinct installers' }
$root = Join-Path $env:RUNNER_TEMP ("Mano Stable upgrade " + [guid]::NewGuid().ToString('N'))
$install = Join-Path $root 'installed'
$documents = Join-Path $root 'documents'
$exe = Join-Path $install 'mano-studio-gen2.exe'
New-Item -ItemType Directory -Path $documents | Out-Null
# Independent saved user document outside the application directory. This is
# filesystem preservation only, not a claim about unsaved drafts or WebView settings.
$document = Join-Path $documents 'saved-example.rtl'
[IO.File]::WriteAllText($document, "AC ← 0`r`nAC ← AC + 1`r`n", [Text.UTF8Encoding]::new($false))
$docHash = (Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash
function Invoke-Setup([string]$Path) {
    $p = Start-Process -FilePath $Path -ArgumentList @('/S', "/D=$install") -PassThru
    if (!$p.WaitForExit(300000)) { Stop-Process -Id $p.Id -Force; throw 'Setup timeout' }
    if ($p.ExitCode -ne 0) { throw "Setup failed: $($p.ExitCode)" }
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed executable missing' }
}
function Assert-Version([int]$Patch) {
    $v = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
    if ($v.FileMajorPart -ne 1 -or $v.FileMinorPart -ne 0 -or $v.FileBuildPart -ne $Patch -or $v.FilePrivatePart -ne 0 -or
        $v.ProductMajorPart -ne 1 -or $v.ProductMinorPart -ne 0 -or $v.ProductBuildPart -ne $Patch -or $v.ProductPrivatePart -ne 0) {
        throw "Unexpected installed FileVersion/ProductVersion: $($v.FileVersion) / $($v.ProductVersion)"
    }
}
function Invoke-Smoke {
    $p = Start-Process -FilePath $exe -WorkingDirectory $install -ArgumentList '--smoke-test' -PassThru
    if (!$p.WaitForExit(90000)) { Stop-Process -Id $p.Id -Force; throw 'Native smoke timeout' }
    $diagnostic = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"
    if ($p.ExitCode -ne 0 -or (Test-Path -LiteralPath $diagnostic)) { throw 'Native smoke failed after installation/upgrade' }
}
$report = [ordered]@{
    previous_version='1.0.0'; candidate_version='1.0.1'; previous_setup_sha256=$oldHash
    candidate_setup_sha256=$CandidateSha256.ToLowerInvariant(); previous_smoke=$false
    in_place_upgrade=$false; upgraded_smoke=$false; external_saved_file_preserved=$false
    uninstall_passed=$false; settings_preservation_verified=$false; unsaved_draft_preservation_verified=$false
    disconnected_vm_performed=$false; missing_webview2_performed=$false; public_release_approved=$false
}
try {
    Invoke-Setup $old
    Assert-Version 0
    Invoke-Smoke
    $report.previous_smoke=$true
    $report.previous_exe_sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    # Do not uninstall between versions: exercise the installed update path.
    Invoke-Setup $new
    Assert-Version 1
    $report.in_place_upgrade=$true
    $report.upgraded_exe_sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($report.upgraded_exe_sha256 -ine $CandidateExeSha256) { throw 'Upgraded executable differs from qualified exact pair' }
    if ($report.previous_exe_sha256 -eq $report.upgraded_exe_sha256) { throw 'Upgrade did not replace executable' }
    Invoke-Smoke
    $report.upgraded_smoke=$true
    if ((Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash -ne $docHash) { throw 'Saved external document changed' }
    $report.external_saved_file_preserved=$true
} finally {
    $uninstaller = Join-Path $install 'uninstall.exe'
    if (Test-Path -LiteralPath $uninstaller -PathType Leaf) {
        $p = Start-Process -FilePath $uninstaller -ArgumentList '/S' -PassThru
        if (!$p.WaitForExit(180000)) { Stop-Process -Id $p.Id -Force; throw 'Uninstall timeout' }
        if ($p.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe)) { throw 'Uninstall failed' }
        if ((Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash -ne $docHash) { throw 'Uninstall changed saved document' }
        $report.uninstall_passed=$true
    } elseif (Test-Path -LiteralPath $exe) { throw 'Installed executable without uninstaller' }
    $report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Evidence -Encoding utf8
}
if (!$report.previous_smoke -or !$report.in_place_upgrade -or !$report.upgraded_smoke -or !$report.external_saved_file_preserved -or !$report.uninstall_passed) {
    throw 'Incomplete hosted upgrade evidence'
}
)][string]$CandidateExeSha256,
    [Parameter(Mandatory)][string]$Evidence
)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or !$env:RUNNER_TEMP) {
    throw 'This destructive install/uninstall probe requires a disposable hosted Windows CI runner.'
}
$oldHash = '9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0'
$old = (Resolve-Path -LiteralPath $PreviousSetup).Path
$new = (Resolve-Path -LiteralPath $CandidateSetup).Path
if ((Get-FileHash -LiteralPath $old -Algorithm SHA256).Hash -ine $oldHash) { throw 'Public v1.0.0 Setup hash mismatch' }
if ((Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash -ine $CandidateSha256) { throw 'Candidate Setup hash mismatch' }
if ($old -eq $new -or $oldHash -ieq $CandidateSha256) { throw 'Previous and candidate must be distinct installers' }
$root = Join-Path $env:RUNNER_TEMP ("Mano Stable upgrade " + [guid]::NewGuid().ToString('N'))
$install = Join-Path $root 'installed'
$documents = Join-Path $root 'documents'
$exe = Join-Path $install 'mano-studio-gen2.exe'
New-Item -ItemType Directory -Path $documents | Out-Null
# Independent saved user document outside the application directory. This is
# filesystem preservation only, not a claim about unsaved drafts or WebView settings.
$document = Join-Path $documents 'saved-example.rtl'
[IO.File]::WriteAllText($document, "AC ← 0`r`nAC ← AC + 1`r`n", [Text.UTF8Encoding]::new($false))
$docHash = (Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash
function Invoke-Setup([string]$Path) {
    $p = Start-Process -FilePath $Path -ArgumentList @('/S', "/D=$install") -PassThru
    if (!$p.WaitForExit(300000)) { Stop-Process -Id $p.Id -Force; throw 'Setup timeout' }
    if ($p.ExitCode -ne 0) { throw "Setup failed: $($p.ExitCode)" }
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed executable missing' }
}
function Assert-Version([int]$Patch) {
    $v = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
    if ($v.FileMajorPart -ne 1 -or $v.FileMinorPart -ne 0 -or $v.FileBuildPart -ne $Patch -or $v.FilePrivatePart -ne 0 -or
        $v.ProductMajorPart -ne 1 -or $v.ProductMinorPart -ne 0 -or $v.ProductBuildPart -ne $Patch -or $v.ProductPrivatePart -ne 0) {
        throw "Unexpected installed FileVersion/ProductVersion: $($v.FileVersion) / $($v.ProductVersion)"
    }
}
function Invoke-Smoke {
    $p = Start-Process -FilePath $exe -WorkingDirectory $install -ArgumentList '--smoke-test' -PassThru
    if (!$p.WaitForExit(90000)) { Stop-Process -Id $p.Id -Force; throw 'Native smoke timeout' }
    $diagnostic = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"
    if ($p.ExitCode -ne 0 -or (Test-Path -LiteralPath $diagnostic)) { throw 'Native smoke failed after installation/upgrade' }
}
$report = [ordered]@{
    previous_version='1.0.0'; candidate_version='1.0.1'; previous_setup_sha256=$oldHash
    candidate_setup_sha256=$CandidateSha256.ToLowerInvariant(); previous_smoke=$false
    in_place_upgrade=$false; upgraded_smoke=$false; external_saved_file_preserved=$false
    uninstall_passed=$false; settings_preservation_verified=$false; unsaved_draft_preservation_verified=$false
    disconnected_vm_performed=$false; missing_webview2_performed=$false; public_release_approved=$false
}
try {
    Invoke-Setup $old
    Assert-Version 0
    Invoke-Smoke
    $report.previous_smoke=$true
    $report.previous_exe_sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    # Do not uninstall between versions: exercise the installed update path.
    Invoke-Setup $new
    Assert-Version 1
    $report.in_place_upgrade=$true
    $report.upgraded_exe_sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($report.previous_exe_sha256 -eq $report.upgraded_exe_sha256) { throw 'Upgrade did not replace executable' }
    Invoke-Smoke
    $report.upgraded_smoke=$true
    if ((Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash -ne $docHash) { throw 'Saved external document changed' }
    $report.external_saved_file_preserved=$true
} finally {
    $uninstaller = Join-Path $install 'uninstall.exe'
    if (Test-Path -LiteralPath $uninstaller -PathType Leaf) {
        $p = Start-Process -FilePath $uninstaller -ArgumentList '/S' -PassThru
        if (!$p.WaitForExit(180000)) { Stop-Process -Id $p.Id -Force; throw 'Uninstall timeout' }
        if ($p.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe)) { throw 'Uninstall failed' }
        if ((Get-FileHash -LiteralPath $document -Algorithm SHA256).Hash -ne $docHash) { throw 'Uninstall changed saved document' }
        $report.uninstall_passed=$true
    } elseif (Test-Path -LiteralPath $exe) { throw 'Installed executable without uninstaller' }
    $report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Evidence -Encoding utf8
}
if (!$report.previous_smoke -or !$report.in_place_upgrade -or !$report.upgraded_smoke -or !$report.external_saved_file_preserved -or !$report.uninstall_passed) {
    throw 'Incomplete hosted upgrade evidence'
}
