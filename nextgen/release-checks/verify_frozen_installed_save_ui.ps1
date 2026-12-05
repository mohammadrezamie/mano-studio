param(
    [Parameter(Mandatory=$true)][string]$PortableDirectory,
    [Parameter(Mandatory=$true)][string]$SetupDirectory,
    [Parameter(Mandatory=$true)][string]$BuildEvidenceDirectory,
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory
)
$ErrorActionPreference = 'Stop'
# Called only by the hosted Windows evidence workflow, after exact archive
# digests are checked. Build log independently binds both packages to the
# same checkout and source tree; no equality of separately built EXEs assumed.
$report = [ordered]@{
    schema = 1
    acceptance_kind = 'hosted Windows exact installed native dialog review'
    setup_outer_artifact_id = 15925795093
    build_evidence_artifact_id = 15924839279
    source_commit = 'c818e53c6f8bc79a69fa5b87b9178f4a9cf08abd'
    source_tree = '7df9d2aa513fb79503ad5d3cf92b53e01490dfb7'
    install_passed = $false
    modal_passed = $false
    uninstall_passed = $false
    public_release_approved = $false
    disconnected_acceptance = $false
}
$installRoot = Join-Path $env:RUNNER_TEMP 'mano-exact-installed-uia'
if (Test-Path -LiteralPath $installRoot) { throw 'Unexpected previous install path' }
try {
    $setups = @(Get-ChildItem -LiteralPath $SetupDirectory -File -Recurse -Filter '*setup.exe')
    $hashFiles = @(Get-ChildItem -LiteralPath $BuildEvidenceDirectory -File -Recurse -Filter 'setup-sha256.json')
    if ($setups.Count -ne 1 -or $hashFiles.Count -ne 1) { throw 'Expected unique setup and packaging hash evidence' }
    $record = @(Get-Content -LiteralPath $hashFiles[0].FullName -Raw | ConvertFrom-Json)
    if ($record.Count -ne 1 -or $record[0].Algorithm -ne 'SHA256' -or
        $record[0].Hash -notmatch '^[0-9a-fA-F]{64}$' -or
        [IO.Path]::GetFileName($record[0].Path) -cne $setups[0].Name) {
        throw 'Packaging hash evidence invalid'
    }
    $setupHash = (Get-FileHash -LiteralPath $setups[0].FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($setupHash -cne $record[0].Hash.ToLowerInvariant()) { throw 'Setup digest mismatch' }
    $report['setup_sha256'] = $setupHash
    $install = Start-Process -FilePath $setups[0].FullName -ArgumentList @('/S',"/D=$installRoot") -Wait -PassThru
    $report['install_exit_code'] = $install.ExitCode
    if ($install.ExitCode -ne 0) { throw 'Setup failed' }
    $exe = Join-Path $installRoot 'mano-studio-gen2.exe'
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed executable missing' }
    $report['installed_executable_sha256'] = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    $report.install_passed = $true
    & (Join-Path $PSScriptRoot 'verify_frozen_native_save_ui.ps1') -ArtifactDirectory $PortableDirectory -EvidenceDirectory $EvidenceDirectory -InstalledReview
    $modal = Get-Content -LiteralPath (Join-Path $EvidenceDirectory 'native-save-uia.json') -Raw | ConvertFrom-Json
    if ($modal.stage -cne 'complete' -or $modal.executable_sha256 -cne $report.installed_executable_sha256 -or
        !$modal.launched_without_smoke_arguments -or $modal.setup_outer_artifact_id -ne $report.setup_outer_artifact_id) {
        throw 'Installed native modal evidence incomplete'
    }
    $report.modal_passed = $true
} finally {
    try {
        $uninstaller = Join-Path $installRoot 'uninstall.exe'
        if (Test-Path -LiteralPath $uninstaller -PathType Leaf) {
            $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
            $report['uninstall_exit_code'] = $remove.ExitCode
            if ($remove.ExitCode -ne 0 -or (Test-Path -LiteralPath (Join-Path $installRoot 'mano-studio-gen2.exe'))) {
                throw 'Uninstall failed'
            }
            $report.uninstall_passed = $true
        } elseif ($report.install_passed) {
            throw 'Uninstaller missing'
        }
    } finally {
        New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
        $report | ConvertTo-Json -Depth 4 | Write-Host
        $report | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'installed-save-review.json')
    }
}
if (!$report.install_passed -or !$report.modal_passed -or !$report.uninstall_passed) { throw 'Installed review incomplete' }
