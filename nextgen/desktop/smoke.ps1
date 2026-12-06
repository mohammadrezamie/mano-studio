$ErrorActionPreference = 'Stop'
$temp = [System.IO.Path]::GetTempPath()
Get-ChildItem -Path $temp -Filter 'mano-studio-smoke-failure-*.txt' -ErrorAction SilentlyContinue | Remove-Item -Force
function Read-SmokeDiagnostic([int]$processId) {
    $path = Join-Path $temp "mano-studio-smoke-failure-$processId.txt"
    if (!(Test-Path $path)) { return $null }
    $detail = Get-Content -Path $path -Raw
    Remove-Item -Path $path -Force
    return $detail
}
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

    # Verify the actual installed resource tree contains every hash-verified Rust
    # license/notice text, not just the pre-build evidence directory.
    $noticeFiles = @(Get-ChildItem -Path $root -Filter 'THIRD_PARTY_RUST_NOTICES.txt' -File -Recurse)
    if ($noticeFiles.Count -ne 1) { throw "Expected one installed Rust third-party notice bundle, found $($noticeFiles.Count)" }
    $noticeRoot = $noticeFiles[0].Directory.FullName
    $noticeIndexPath = Join-Path $noticeRoot 'index.json'
    $sourcesPath = Join-Path $noticeRoot 'SOURCES.md'
    if (!(Test-Path $noticeIndexPath) -or !(Test-Path $sourcesPath)) { throw 'Installed Rust notice index or provenance file is missing' }
    if ($noticeFiles[0].Length -lt 10000) { throw 'Installed Rust third-party notice text is unexpectedly small' }
    $noticeIndex = Get-Content $noticeIndexPath -Raw | ConvertFrom-Json
    if ($noticeIndex.target -ne 'x86_64-pc-windows-msvc') { throw 'Installed Rust notice target mismatch' }
    $noticePackageCount = @($noticeIndex.packages).Count
    if ($noticeIndex.package_count -ne $noticePackageCount) { throw 'Installed Rust notice package count mismatch' }
    $bundledLicenseFiles = 0
    foreach ($package in $noticeIndex.packages) {
        foreach ($licenseFile in $package.files) {
            $bundledPath = Join-Path $noticeRoot $licenseFile.path
            if (!(Test-Path $bundledPath -PathType Leaf)) { throw "Installed license file missing: $($licenseFile.path)" }
            $actualHash = (Get-FileHash $bundledPath -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($actualHash -ne $licenseFile.sha256) { throw "Installed license hash mismatch: $($licenseFile.path)" }
            $bundledLicenseFiles++
        }
    }
    if ($bundledLicenseFiles -ne $noticeIndex.license_file_count) { throw 'Installed Rust notice file count mismatch' }
    Write-Host ("Installed Rust notices verified: {0} packages, {1} license/notice files." -f $noticeIndex.package_count, $bundledLicenseFiles)
    $process = Start-Process -FilePath $exe -ArgumentList @('--smoke-test','--smoke-expect-package=nsis-registered') -PassThru
    if (!$process.WaitForExit(90000)) { Stop-Process -Id $process.Id -Force; throw 'Frontend readiness timeout' }
    $diagnostic = Read-SmokeDiagnostic $process.Id
    if ($process.ExitCode -ne 0) { throw ("Native WebView smoke failed: " + $process.ExitCode + [Environment]::NewLine + $diagnostic) }
    if ($diagnostic) { throw ("Unexpected smoke diagnostic on success:" + [Environment]::NewLine + $diagnostic) }
    Write-Host 'Installed app passed repeated exact on-disk ASM, RTL and .mano exports in one process (ASM → RTL → .mano).'
    $rtlFirst = Start-Process -FilePath $exe -ArgumentList @('--smoke-test','--smoke-rtl-first') -PassThru
    if (!$rtlFirst.WaitForExit(90000)) { Stop-Process -Id $rtlFirst.Id -Force; throw 'RTL-first readiness timeout' }
    $rtlDiagnostic = Read-SmokeDiagnostic $rtlFirst.Id
    if ($rtlFirst.ExitCode -ne 0) { throw ("RTL-first native export failed: " + $rtlFirst.ExitCode + [Environment]::NewLine + $rtlDiagnostic) }
    if ($rtlDiagnostic) { throw ("Unexpected RTL-first smoke diagnostic on success:" + [Environment]::NewLine + $rtlDiagnostic) }
    Write-Host 'Installed app passed repeated RTL-first and .mano exports in one process.'
    # A byte-identical copy outside the registered install directory is not an
    # installed package, even while the actual NSIS installation exists.
    $copyRoot = Join-Path $env:RUNNER_TEMP 'mano-gen2-unregistered-copy'
    if (Test-Path $copyRoot) { throw 'Unexpected copy path' }
    try {
        Copy-Item -LiteralPath $root -Destination $copyRoot -Recurse
        $copyExe = Join-Path $copyRoot 'mano-studio-gen2.exe'
        if ((Get-FileHash $copyExe).Hash -cne (Get-FileHash $exe).Hash) { throw 'Copied executable differs' }
        $copyProcess = Start-Process -FilePath $copyExe -ArgumentList @('--smoke-test','--smoke-expect-package=unregistered') -PassThru
        if (!$copyProcess.WaitForExit(90000)) { Stop-Process -Id $copyProcess.Id -Force; throw 'Copied executable timeout' }
        if ($copyProcess.ExitCode -ne 0) { throw "Copied executable package evidence failed: $($copyProcess.ExitCode)" }
        Write-Host 'Registered install and byte-identical unregistered copy distinguished; update gate remains closed.'
    } finally {
        if (Test-Path $copyRoot) { Remove-Item -LiteralPath $copyRoot -Recurse -Force }
    }
} finally {
    $uninstaller = Join-Path $root 'uninstall.exe'
    if (!(Test-Path $uninstaller)) { throw 'Uninstaller missing' }
    $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    if ($remove.ExitCode -ne 0) { throw "Uninstall failed: $($remove.ExitCode)" }
    if (Test-Path (Join-Path $root 'mano-studio-gen2.exe')) { throw 'Executable remained after uninstall' }
    Get-ChildItem -Path $temp -Filter 'mano-studio-smoke-failure-*.txt' -ErrorAction SilentlyContinue | Remove-Item -Force
}
