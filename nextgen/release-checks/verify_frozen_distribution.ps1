param(
    [Parameter(Mandatory=$true)][string]$ArtifactDirectory,
    [Parameter(Mandatory=$true)][string]$EvidenceDirectory
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:RUNNER_TEMP 'mano-distribution-exact'
$portableRoot = Join-Path $root 'portable'
$installed = Join-Path $root 'installed'
$report = [ordered]@{
    schema = 1
    acceptance_kind = 'exact hosted Windows distribution evidence, not legal clearance'
    source_commit = '389bcb41a89076433026f904a2e96bd77ffa9514'
    source_tree = '0bb505a003b43c32c17fa365ae6854bfa3fa014f'
    setup_artifact = 15935495069
    portable_artifact = 15935016837
    packaging_evidence_artifact = 15935275677
    complete = $false
    uninstall_passed = $false
    redistribution_approved = $false
    public_release_approved = $false
    disconnected_acceptance = $false
}
function Hash-File([string]$path) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing file: $path" }
    return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Require-Hash([string]$path,[string]$expected) {
    $actual = Hash-File $path
    if ($actual -cne $expected.ToLowerInvariant()) { throw "Digest mismatch: $path" }
    return $actual
}
function Single-File([string]$path,[string]$filter) {
    $files = @(Get-ChildItem -LiteralPath $path -File -Recurse -Filter $filter)
    if ($files.Count -ne 1) { throw "Expected exactly one $filter" }
    return $files[0].FullName
}
function Read-Signature([string]$path) {
    $sig = Get-AuthenticodeSignature -LiteralPath $path
    return [ordered]@{
        status = $sig.Status.ToString()
        subject = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { $null }
        thumbprint = if ($sig.SignerCertificate) { $sig.SignerCertificate.Thumbprint } else { $null }
    }
}
# Normalize object key ordering; preserve scalar types, values and array order here.
# Do not discard fields or treat differing license declarations as equivalent.
function Convert-Canonical($value) {
    if ($null -eq $value) { return $null }
    if ($value -is [Collections.IDictionary]) {
        $sorted = [ordered]@{}
        $keys = [string[]]@($value.Keys)
        [Array]::Sort($keys,[StringComparer]::Ordinal)
        foreach ($key in $keys) { $sorted[$key] = Convert-Canonical $value[$key] }
        return $sorted
    }
    if ($value -is [System.Collections.IList]) {
        $items = [Collections.Generic.List[object]]::new()
        foreach ($item in $value) { $items.Add((Convert-Canonical $item)) }
        return ,($items.ToArray())
    }
    return $value
}
function Read-CanonicalJson([string]$path) {
    $data = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json -AsHashtable -Depth 100
    # This one field is an unordered review inventory, not an ordered program.
    # Preserve complete rows, multiplicity and every other array's order.
    $key = 'packages_with_legacy_license_syntax'
    if (!$data.Contains($key) -or $data[$key] -isnot [System.Collections.IList]) { throw 'Legacy license review list missing or invalid' }
    $rows = [Collections.Generic.List[string]]::new()
    foreach ($row in $data[$key]) {
        $rows.Add((ConvertTo-Json -InputObject (Convert-Canonical $row) -Depth 100 -Compress))
    }
    $sortedRows = $rows.ToArray()
    [Array]::Sort($sortedRows,[StringComparer]::Ordinal)
    $data[$key] = @($sortedRows | ForEach-Object { ConvertFrom-Json -InputObject $_ -AsHashtable -Depth 100 })
    return (ConvertTo-Json -InputObject (Convert-Canonical $data) -Depth 100 -Compress)
}
if (Test-Path -LiteralPath $root) { throw 'Unexpected previous workspace' }
try {
    $setup = Single-File (Join-Path $ArtifactDirectory 'setup') '*setup.exe'
    $report.setup_sha256 = Require-Hash $setup 'e5afaef5652eabf6477a3218556ac4daceac78525bd2650a91ed4bc5140e5fb8'
    $build = Get-Content -LiteralPath (Single-File (Join-Path $ArtifactDirectory 'evidence') 'setup-sha256.json') -Raw | ConvertFrom-Json
    if (@($build).Count -ne 1 -or $build.Algorithm -ne 'SHA256' -or
        $build.Hash.ToLowerInvariant() -cne $report.setup_sha256 -or [IO.Path]::GetFileName($build.Path) -cne [IO.Path]::GetFileName($setup)) {
        throw 'Setup build evidence mismatch'
    }
    $zip = Single-File (Join-Path $ArtifactDirectory 'portable') 'ManoStudio-Gen2-Preview-Windows-x64.zip'
    $report.portable_inner_sha256 = Hash-File $zip
    $sidecar = (Get-Content -LiteralPath "$zip.sha256" -Raw).Trim()
    if ($sidecar -cne "$($report.portable_inner_sha256)  ManoStudio-Gen2-Preview-Windows-x64.zip") { throw 'Portable sidecar mismatch' }
    Expand-Archive -LiteralPath $zip -DestinationPath $portableRoot
    $manifestPath = Join-Path $portableRoot 'preview-manifest.json'
    $m = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    if ($m.schema -ne 1 -or $m.channel -cne 'preview' -or $m.platform -cne 'windows-x64' -or
        $m.source_commit -cne $report.source_commit -or $m.source_tree -cne $report.source_tree -or
        $m.public_release_approved -ne $false -or $m.requires_system_webview2 -ne $true) { throw 'Portable identity mismatch' }
    $listed = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $m.files) {
        if ($entry.path -notmatch '^[A-Za-z0-9@_. /+-]+$' -or $entry.path.StartsWith('/') -or
            ($entry.path.Split('/') | Where-Object { $_ -in @('','.','..') }) -or
            !$listed.Add($entry.path)) { throw 'Unsafe or duplicate manifest path' }
        $file = Join-Path $portableRoot $entry.path
        $null = Require-Hash $file $entry.sha256
        if ((Get-Item -LiteralPath $file).Length -ne $entry.bytes) { throw 'Manifest file length mismatch' }
    }
    $actual = @(Get-ChildItem -LiteralPath $portableRoot -File -Recurse)
    if ($actual.Count -ne ($listed.Count + 1)) { throw 'Portable contains unlisted files' }
    $report.portable_manifest_files = $listed.Count
    $portableExe = Join-Path $portableRoot 'mano-studio-gen2.exe'
    $report.portable_executable_sha256 = Require-Hash $portableExe 'e463a7562221e97a31a7a4499dec91bda0d92e73d4e60f1a21b1ed609d7a891d'
    $report.signatures = [ordered]@{setup=(Read-Signature $setup);portable=(Read-Signature $portableExe)}
    $process = Start-Process -FilePath $setup -ArgumentList @('/S',"/D=$installed") -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw 'Setup failed' }
    $installedExe = Join-Path $installed 'mano-studio-gen2.exe'
    $report.installed_executable_sha256 = Require-Hash $installedExe '9cbbe420f4821dd1216a647ce158c90b0de3be5510b13f00f7d2fc056ed60ae7'
    $report.signatures.installed = Read-Signature $installedExe
    $rustIndex = Single-File $installed 'THIRD_PARTY_RUST_NOTICES.txt'
    $noticeRoot = (Get-Item -LiteralPath $rustIndex).Directory.Parent.FullName
    $noticeEntries = @($m.files | Where-Object { $_.path.StartsWith('notices/') })
    $differences = @()
    foreach ($entry in $noticeEntries) {
        $relative = $entry.path.Substring(8)
        $path = Join-Path $noticeRoot $relative
        if (!(Test-Path -LiteralPath $path -PathType Leaf) -or (Hash-File $path) -cne $entry.sha256) { $differences += $relative }
    }
    $report.notice_files_compared = $noticeEntries.Count
    $report.notice_differences = $differences
    # Independently compare the installed index to the frozen build evidence.
    $installedIndex = Join-Path $noticeRoot 'rust/index.json'
    $portableIndex = Join-Path $portableRoot 'notices/rust/index.json'
    $buildIndex = Single-File (Join-Path $ArtifactDirectory 'evidence') 'windows-rust-notice-index.json'
    $report.rust_index_hashes = [ordered]@{installed=(Hash-File $installedIndex);portable=(Hash-File $portableIndex);build=(Hash-File $buildIndex)}
    $report.installed_index_matches_build = $report.rust_index_hashes.installed -ceq $report.rust_index_hashes.build
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    Copy-Item -LiteralPath $installedIndex -Destination (Join-Path $EvidenceDirectory 'installed-rust-index.json')
    Copy-Item -LiteralPath $portableIndex -Destination (Join-Path $EvidenceDirectory 'portable-rust-index.json')
    Copy-Item -LiteralPath $buildIndex -Destination (Join-Path $EvidenceDirectory 'build-rust-index.json')
    $report.rust_index_comparison_scope = 'All fields and arrays exact except ordering of complete legacy-license review rows'
    $report.rust_index_structural_match = (Read-CanonicalJson $installedIndex) -ceq (Read-CanonicalJson $portableIndex)
    if (!$report.installed_index_matches_build) { throw 'Installed Rust index does not match exact build evidence bytes' }
    if (!$report.rust_index_structural_match) { throw 'Rust index content differs across packages; inspect the retained three indexes' }
    if (@($differences | Where-Object { $_ -cne 'rust/index.json' }).Count -gt 0) { throw 'Installed and Portable notice payload bytes differ' }
    $report.all_notice_bytes_equal = $differences.Count -eq 0
    if (@(Get-ChildItem -LiteralPath $noticeRoot -File -Recurse).Count -ne $noticeEntries.Count) { throw 'Installed notice inventory count differs' }
    $report.notice_inventory_exact = $report.all_notice_bytes_equal
    $report.notice_inventory_content_equivalent = $true
    foreach ($name in @('Mano-Studio-LICENSE.txt','LogicFlow-LICENSE.txt','adopted-source.txt','webview2-sdk/LICENSE.txt','webview2-sdk/NOTICE.txt','webview2-sdk/SOURCES.md')) {
        if (!$listed.Contains("notices/$name")) { throw "Required notice missing: $name" }
    }
    $null = Require-Hash (Join-Path $noticeRoot 'webview2-sdk/LICENSE.txt') '0af8f1b807512aae39c2ac1aa4d0cae65cabecb6fd554b8439a5162a0d6eca55'
    $null = Require-Hash (Join-Path $noticeRoot 'webview2-sdk/NOTICE.txt') '106423785c5b7eba0a8e61d1837f2132e9c828e20ad530f565d981c1df60dd90'
    $index = Get-Content -LiteralPath (Join-Path $noticeRoot 'rust/index.json') -Raw | ConvertFrom-Json
    $npm = @(Get-Content -LiteralPath (Join-Path $noticeRoot 'npm-production-inventory.json') -Raw | ConvertFrom-Json)
    $report.rust_packages = $index.package_count
    $report.rust_license_files = $index.license_file_count
    $report.rust_legacy_declarations = $index.packages_with_legacy_license_syntax
    $report.npm_packages = $npm.Count
    $report.npm_license_declarations = @($npm | Select-Object name,version,license)
    $report.rust_license_declarations = @($index.packages | Select-Object name,version,license_declaration,license_syntax_review_required)
    $report.notice_index_checked = $true
    $report.complete = $true
} catch {
    $report.failure = $_.Exception.Message
    throw
} finally {
    try {
        $uninstaller = Join-Path $installed 'uninstall.exe'
        if (Test-Path -LiteralPath $uninstaller -PathType Leaf) {
            $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
            if ($remove.ExitCode -ne 0 -or (Test-Path -LiteralPath (Join-Path $installed 'mano-studio-gen2.exe'))) { throw 'Uninstall failed' }
            $report.uninstall_passed = $true
        }
        if (!$report.uninstall_passed -and $report.complete) { throw 'Uninstall not confirmed' }
    } finally {
        if (!$report.uninstall_passed) { $report.complete = $false }
        New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
        $report | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'distribution-review.json')
        $report | ConvertTo-Json -Depth 8 | Write-Host
    }
}
