param(
    [Parameter(Mandatory=$true)][string]$ArtifactZip,
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$ArtifactSha256,
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$SetupSha256,
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$InstalledExecutableSha256,
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{40}$')][string]$SourceCommit,
    [Parameter(Mandatory=$true)][ValidatePattern('^[0-9a-fA-F]{40}$')][string]$SourceTree,
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory,
    [ValidatePattern('^[A-Za-z0-9._-]+\.exe$')][string]$SetupName,
    [switch]$RequireMissingRuntime,
    [switch]$InteractiveAgreement,
    [string]$ReviewedAgreementFile,
    [ValidatePattern('^[0-9a-fA-F]{64}$')][string]$AgreementSha256,
    [ValidatePattern('^notices[/\\][A-Za-z0-9_-][A-Za-z0-9_.-]*\.txt$')][string]$InstalledAgreementRelativePath='notices/Evergreen-Agreement.txt',
    [switch]$ConfirmDisposableDisconnectedVm
)
$ErrorActionPreference = 'Stop'
if (!$ConfirmDisposableDisconnectedVm) {
    throw 'Use only a disposable, disconnected Windows VM with a new standard-user account.'
}
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT -or ![Environment]::Is64BitProcess) {
    throw 'Run this acceptance script in 64-bit Windows PowerShell.'
}
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if (@($identity.Groups | Where-Object { $_.Value -eq 'S-1-5-32-544' }).Count -ne 0) {
    throw 'An administrator account, including a filtered administrator token, is not a standard-user acceptance environment.'
}
$os = Get-CimInstance Win32_OperatingSystem
if ($os.ProductType -ne 1 -or [int]$os.BuildNumber -lt 22000) {
    throw 'Windows 11 client is required.'
}
$report = [ordered]@{
    schema = 3
    interactive_agreement_path = [bool]$InteractiveAgreement
    reviewed_agreement_sha256 = $null
    setup_agreement_human_observed = $false
    first_use_agreement_human_observed = $false
    human_observation_only = $true
    publisher_assent = $false
    external_fixture_checks = @()
    runtime_checks = @()
    require_missing_runtime = [bool]$RequireMissingRuntime
    missing_runtime_bootstrap_verified = $false
    acceptance_kind = 'disconnected VM installed smoke, standard-user account'
    date_utc = [DateTime]::UtcNow.ToString('o')
    windows_version = $os.Version
    windows_build = $os.BuildNumber
    source_commit_declared = $SourceCommit.ToLowerInvariant()
    source_tree_declared = $SourceTree.ToLowerInvariant()
    installed_executable_expected_sha256 = $InstalledExecutableSha256.ToLowerInvariant()
    source_identity_requires_external_build_evidence = $true
    physical_disconnect_attested = $true
    network_snapshot_only = $true
    network_checks = @()
    stage = 'preflight'
    completed = $false
    install_passed = $false
    normal_order_smoke_passed = $false
    rtl_first_smoke_passed = $false
    uninstall_passed = $false
    manual_ui_and_upgrade_acceptance = $false
    public_release_approved = $false
}
function Assert-Disconnected([string]$stage) {
    $active = @(Get-NetAdapter -IncludeHidden -ErrorAction Stop | Where-Object { $_.Status -eq 'Up' })
    $defaultRoutes = @(Get-NetRoute -ErrorAction Stop | Where-Object {
        $_.DestinationPrefix -in @('0.0.0.0/0','::/0')
    })
    $report.network_checks += [ordered]@{stage=$stage;up_adapters=$active.Count;default_routes=$defaultRoutes.Count}
    if ($active.Count -ne 0 -or $defaultRoutes.Count -ne 0) {
        throw 'Network isolation not established: an adapter is up or a default route exists.'
    }
}
function Assert-Digest([string]$path,[string]$expected) {
    $actual = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -cne $expected.ToLowerInvariant()) { throw 'Input artifact digest mismatch.' }
    return $actual
}
function Run-Checked([string]$file,[string[]]$arguments,[int]$seconds,[string]$stage) {
    $report.stage = $stage
    Assert-Disconnected "$stage-before"
    if ($arguments.Count -gt 0) { $process = Start-Process -FilePath $file -ArgumentList $arguments -PassThru }
    else { $process = Start-Process -FilePath $file -PassThru }
    if (!$process.WaitForExit($seconds * 1000)) {
        throw "$stage timed out; discard the disposable VM instead of retrying a partial installation."
    }
    $report["$($stage)_exit_code"] = $process.ExitCode
    Assert-Disconnected "$stage-after"
    if ($stage -in @('normal_order_smoke','rtl_first_smoke')) {
        $diagnostic = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($process.Id).txt"
        $report["$($stage)_diagnostic_present"] = Test-Path -LiteralPath $diagnostic -PathType Leaf
        if ($report["$($stage)_diagnostic_present"]) {
            # Only the PID-specific synthetic smoke diagnostic is collected.
            New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
            Copy-Item -LiteralPath $diagnostic -Destination (Join-Path $EvidenceDirectory "$stage-diagnostic.txt")
            throw "$stage produced a failure diagnostic."
        }
    }
    if ($process.ExitCode -ne 0) { throw "$stage failed." }
}
# Agreement identity is a separate input from executable identity. This is
# a fail-closed engineering check, not an interpretation of contractual terms.
function Assert-ReviewedAgreement([string]$path,[string]$expected) {
    if (!$path -or $expected -notmatch '^[0-9a-fA-F]{64}$') { throw 'Exact reviewed agreement file and digest required.' }
    $item = Get-Item -LiteralPath $path -ErrorAction Stop
    if ($item.PSIsContainer -or $item.Length -lt 1 -or $item.Length -gt 1048576) { throw 'Invalid reviewed agreement file size.' }
    $actual = Assert-Digest $item.FullName $expected
    $text = [IO.File]::ReadAllText($item.FullName)
    if ($text -match '(?i)DRAFT ONLY|ENGINEERING REVIEW BUILD|DRAFT INSTALLATION AGREEMENT|AGREEMENT FOR REVIEW') { throw 'Draft agreement is not a production acceptance input.' }
    if ($text -notmatch 'MICROSOFT SOFTWARE LICENSE TERMS' -or $text -notmatch 'MICROSOFT EDGE WEBVIEW2 RUNTIME' -or $text -notmatch 'DISTRIBUTABLE CODE' -or $text -notmatch 'REQUIRED NOTICES TO END USERS') { throw 'Required agreement markers missing.' }
    return $actual
}
function Get-SetupArguments([string]$target,[bool]$interactive) {
    # NSIS /D must be the final argument; there is deliberately no assent
    # switch or automation of the actual agreement checkbox.
    if (!$target -or $target -match '[\r\n"]') { throw 'Invalid isolated install destination.' }
    if ($interactive) { return @("/D=$target") }
    return @('/S',"/D=$target")
}
function Assert-HumanObservation([string]$stage,[string]$instruction) {
    Write-Host $instruction
    $answer = Read-Host 'Type OBSERVED only if you personally observed the stated behavior; otherwise stop'
    if ($answer -cne 'OBSERVED') { throw "$stage human observation not confirmed." }
    Assert-Disconnected "$stage-observed"
    $report[$stage] = $true
}
function Assert-ExternalFixtures([string]$stage,[hashtable]$expected) {
    foreach ($path in $expected.Keys) {
        if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "External test fixture missing at $stage." }
        [void](Assert-Digest $path $expected[$path])
    }
    $report.external_fixture_checks += [ordered]@{stage=$stage;count=$expected.Count;unchanged=$true}
}

# Read the official Evergreen client ID in both registry views, without changing the registry.
function Read-EvergreenRuntime {
    $id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    $rows = @()
    foreach ($hive in @([Microsoft.Win32.RegistryHive]::LocalMachine,[Microsoft.Win32.RegistryHive]::CurrentUser)) {
        foreach ($view in @([Microsoft.Win32.RegistryView]::Registry32,[Microsoft.Win32.RegistryView]::Registry64)) {
            $root = [Microsoft.Win32.RegistryKey]::OpenBaseKey($hive,$view)
            try {
                $key = $root.OpenSubKey("SOFTWARE\Microsoft\EdgeUpdate\Clients\$id",$false)
                try {
                    $raw = if ($null -ne $key) { $key.GetValue('pv',$null) } else { $null }
                    [version]$version = $null
                    if ($null -ne $raw -and [string]$raw -ne '') {
                        if (![version]::TryParse([string]$raw,[ref]$version)) { throw 'Malformed Evergreen registry version.' }
                    }
                    $rows += [ordered]@{hive=[string]$hive;view=[string]$view;version=[string]$raw;installed=($null -ne $version -and $version -gt [version]'0.0.0.0')}
                } finally { if ($null -ne $key) { $key.Dispose() } }
            } finally { $root.Dispose() }
        }
    }
    return $rows
}
function Assert-RuntimeState([string]$stage,[string]$expected) {
    $rows = @(Read-EvergreenRuntime)
    if ($rows.Count -ne 4) { throw 'Incomplete Evergreen registry observation.' }
    $installed = @($rows | Where-Object { $_.installed }).Count -gt 0
    $report.runtime_checks += [ordered]@{stage=$stage;installed=$installed;registry=$rows}
    if ($expected -eq 'absent' -and $installed) { throw 'Evergreen already installed; missing-runtime bootstrap cannot be tested.' }
    if ($expected -eq 'present' -and !$installed) { throw 'Evergreen not detected after installation.' }
}
function Find-ExactSetup([string]$directory,[string]$expectedName) {
    $matches = @(Get-ChildItem -LiteralPath $directory -File -Recurse | Where-Object {
        if ($expectedName) { $_.Name -ceq $expectedName } else { $_.Name -like '*setup.exe' }
    })
    if ($matches.Count -ne 1) { throw 'Expected exactly one Setup executable in the verified archive.' }
    return $matches[0].FullName
}

$workspace = Join-Path ([IO.Path]::GetTempPath()) ('mano-disconnected-' + [Guid]::NewGuid().ToString('N'))
$installRoot = Join-Path $workspace 'installed'
$expanded = Join-Path $workspace 'artifact'
$originalProfile = $env:WEBVIEW2_USER_DATA_FOLDER
try {
    Assert-Disconnected 'preflight'
    if ($InteractiveAgreement) {
        $report.reviewed_agreement_sha256 = Assert-ReviewedAgreement $ReviewedAgreementFile $AgreementSha256
    } elseif ($ReviewedAgreementFile -or $AgreementSha256) {
        throw 'Reviewed agreement inputs require InteractiveAgreement.'
    }
    Assert-RuntimeState 'before-install' $(if ($RequireMissingRuntime) { 'absent' } else { 'observe' })
    $report['artifact_sha256'] = Assert-Digest $ArtifactZip $ArtifactSha256
    New-Item -ItemType Directory -Path $workspace | Out-Null
    $fixtureDir = Join-Path $workspace 'external-documents'
    New-Item -ItemType Directory -Path $fixtureDir | Out-Null
    $fixtures = @{}
    foreach ($name in @('synthetic.rtl','synthetic.asm','synthetic.mano')) {
        $path = Join-Path $fixtureDir $name
        [IO.File]::WriteAllText($path,"Mano isolated synthetic external fixture: $name")
        $fixtures[$path] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    }
    Assert-ExternalFixtures 'before-install' $fixtures
    Expand-Archive -LiteralPath $ArtifactZip -DestinationPath $expanded
    $setup = Find-ExactSetup $expanded $SetupName
    $report['setup_name'] = [IO.Path]::GetFileName($setup)
    $report['setup_sha256'] = Assert-Digest $setup $SetupSha256
    $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $workspace 'fresh-webview-profile'
    if ($InteractiveAgreement) {
        Write-Host 'Review the actual installer terms personally. Decline or cancel if you do not agree; no automation will accept them. Keep the shown isolated destination and do not launch the app from Setup.'
        Run-Checked $setup @(Get-SetupArguments $installRoot $true) 1200 'install'
        Assert-HumanObservation 'setup_agreement_human_observed' 'Confirm that the actual Setup showed an initially unchecked agreement, forward navigation was disabled before your choice, and the installation completed through the normal visible UI. This records test observation, not publisher assent.'
    } else {
        Run-Checked $setup @(Get-SetupArguments $installRoot $false) 600 'install'
    }
    $exe = Join-Path $installRoot 'mano-studio-gen2.exe'
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed executable missing.' }
    $report['installed_executable_sha256'] = Assert-Digest $exe $InstalledExecutableSha256
    Assert-RuntimeState 'after-install' 'present'
    $report.install_passed = $true
    Assert-ExternalFixtures 'after-install' $fixtures
    if ($InteractiveAgreement) {
        $installedAgreement = Join-Path $installRoot $InstalledAgreementRelativePath
        $report['installed_agreement_sha256'] = Assert-ReviewedAgreement $installedAgreement $AgreementSha256
        # The installed smoke has its own 60-second timeout. Review first use in
        # a normal launch, using the same fresh isolated profile, before smoke.
        Write-Host 'Open the installed app normally. Review the first-use terms yourself if presented, inspect the workspace, then close the app. Do not accept if you disagree.'
        Run-Checked $exe @() 1200 'human_first_use'
        Assert-HumanObservation 'first_use_agreement_human_observed' 'Confirm you personally observed first-use terms before the workbench, chose through the visible UI, saw the workspace and closed the app normally.'
        Assert-ExternalFixtures 'after-human-first-use' $fixtures
    }
    Run-Checked $exe @('--smoke-test') 120 'normal_order_smoke'
    $report.normal_order_smoke_passed = $true
    Assert-ExternalFixtures 'after-normal-smoke' $fixtures
    Run-Checked $exe @('--smoke-test','--smoke-rtl-first') 120 'rtl_first_smoke'
    $report.rtl_first_smoke_passed = $true
    Assert-ExternalFixtures 'after-rtl-first-smoke' $fixtures
    $uninstaller = Join-Path $installRoot 'uninstall.exe'
    if (!(Test-Path -LiteralPath $uninstaller -PathType Leaf)) { throw 'Uninstaller missing.' }
    Run-Checked $uninstaller @('/S') 180 'uninstall'
    if (Test-Path -LiteralPath $exe) { throw 'Executable remained after uninstall.' }
    $report.uninstall_passed = $true
    Assert-ExternalFixtures 'after-uninstall' $fixtures
    if ($InteractiveAgreement -and (!$report.setup_agreement_human_observed -or !$report.first_use_agreement_human_observed)) { throw 'Missing human agreement-path observation.' }
    $report.stage = 'final-network-check'
    Assert-Disconnected 'complete'
    $report.stage = 'complete'
    $report.completed = $true
    $report.missing_runtime_bootstrap_verified = [bool]$RequireMissingRuntime
} catch {
    $report['failure_type'] = $_.Exception.GetType().FullName
    throw
} finally {
    $env:WEBVIEW2_USER_DATA_FOLDER = $originalProfile
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'disconnected-setup.json')
    # Preserve the isolated workspace on failure for diagnosis. Discard the VM
    # after review; never alter network adapters, firewall or system trust.
    if ($report.completed -and (Test-Path -LiteralPath $workspace)) {
        Remove-Item -LiteralPath $workspace -Recurse -Force
    }
}
