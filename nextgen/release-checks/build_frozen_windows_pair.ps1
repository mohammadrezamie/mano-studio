$ErrorActionPreference = 'Stop'
$compare = Join-Path $PSScriptRoot 'verify_tauri_bundle_marker.py'
# Explicit source pins from #246's local merge-tree review. Never use a moving ref.
$gen2 = '2e24f42bb2aad72b31c353e25f516d72fc17e336'
$native = '8fa79534ee1ba7a8479076b9be5aaf475b310a78'
$expectedTree = 'cdbefea447089281a313e0bcd90c6bb2f6441381'
$work = Join-Path $env:RUNNER_TEMP 'mano-frozen-review-tree'
$portableRoot = Join-Path $env:RUNNER_TEMP 'Mano Frozen Portable Extract'
$inspection = Join-Path $env:RUNNER_TEMP 'mano-frozen-setup-inspect'
$output = Join-Path $env:RUNNER_TEMP 'mano-frozen-review-output'

function Assert-Exit([string]$step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed (exit $LASTEXITCODE)" }
}
function Sha256([string]$path) {
    return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}
foreach ($p in @($work, $portableRoot, $inspection, $output)) {
    if (Test-Path -LiteralPath $p) { throw "Unexpected preexisting working path: $p" }
}
git fetch --no-tags --depth=50 origin $gen2 $native
Assert-Exit 'Pinned public source fetch'
$tree = git merge-tree --write-tree $gen2 $native
Assert-Exit 'Conflict-free merge-tree calculation'
if ($tree -ne $expectedTree) { throw 'Virtual integration does not match the reviewed tree' }

# This deterministic commit and worktree are local to the ephemeral runner.
# The workflow checkout and both source refs remain untouched.
$env:GIT_AUTHOR_DATE = '2000-01-01T00:00:00Z'
$env:GIT_COMMITTER_DATE = $env:GIT_AUTHOR_DATE
$commit = git -c user.name='Mano Studio Review' -c user.email='noreply@manostudio.invalid' commit-tree $tree -p $gen2 -p $native -m 'Frozen Native Save review snapshot'
Assert-Exit 'Local evidence checkout identity'
git worktree add --detach $work $commit
Assert-Exit 'Local evidence checkout'
Push-Location (Join-Path $work 'nextgen/workbench')
try {
    npm ci
    Assert-Exit 'Locked frontend dependency installation'
    npm run build
    Assert-Exit 'Frontend build'
} finally { Pop-Location }

Push-Location (Join-Path $work 'nextgen/desktop')
try {
    $cargoHash = Sha256 'src-tauri/Cargo.lock'
    $npmHash = Sha256 '../workbench/package-lock.json'
    python ../audit/windows_rust_notices.py --output src-tauri/notices/rust
    Assert-Exit 'Windows dependency and notice staging'
    npx --yes @tauri-apps/cli@2.12.6 build --bundles nsis -- --locked
    Assert-Exit 'Locked Windows Setup build'
    if ((Sha256 'src-tauri/Cargo.lock') -ne $cargoHash -or (Sha256 '../workbench/package-lock.json') -ne $npmHash) {
        throw 'A source lockfile changed while building'
    }
    git diff --exit-code -- src-tauri/Cargo.lock ../workbench/package-lock.json
    Assert-Exit 'Committed lock identity'
    $setupFiles = @(Get-ChildItem 'src-tauri/target/release/bundle/nsis' -Filter '*setup.exe' -File)
    if ($setupFiles.Count -ne 1) { throw 'Expected exactly one Setup EXE' }
    $setup = $setupFiles[0]
    $application = 'src-tauri/target/release/mano-studio-gen2.exe'
    $applicationHash = Sha256 $application

    # Compare the real NSIS member to the output of this same compilation.
    $sevenZip = Get-Command 7z.exe -ErrorAction SilentlyContinue
    $sevenZipPath = if ($sevenZip) { $sevenZip.Source } else { 'C:\Program Files\7-Zip\7z.exe' }
    if (!(Test-Path -LiteralPath $sevenZipPath -PathType Leaf)) { throw '7-Zip is unavailable for Setup payload verification' }
    & $sevenZipPath x -y "-o$inspection" $setup.FullName 'mano-studio-gen2.exe' 'notices/webview2-sdk/*'
    Assert-Exit 'Read-only NSIS payload extraction'
    python $compare --self-test
    Assert-Exit 'Exact Tauri marker boundary tests'
    $comparisonJson = python $compare --unmodified $application --nsis-app (Join-Path $inspection 'mano-studio-gen2.exe')
    Assert-Exit 'One-compilation application proof (Tauri NSIS marker only)'
    $comparison = $comparisonJson | ConvertFrom-Json
    if ($comparison.portable_app_sha256 -ne $applicationHash) { throw 'Unexpected application checksum during comparison' }

    New-Item -ItemType Directory -Path $output | Out-Null
    $portable = Join-Path $output 'ManoStudio-Gen2-Preview-Windows-x64.zip'
    python portable_candidate.py --exe $application --notices src-tauri/notices --commit $commit --tree $tree --output $portable
    Assert-Exit 'Exact Windows Portable staging'
    Expand-Archive -LiteralPath $portable -DestinationPath $portableRoot
    $portableExe = Join-Path $portableRoot 'mano-studio-gen2.exe'
    if ((Sha256 $portableExe) -ne $applicationHash) { throw 'The Portable application disagrees with the compiled application' }
    foreach ($name in @('LICENSE.txt', 'NOTICE.txt', 'SOURCES.md')) {
        $path = "notices/webview2-sdk/$name"
        $expectedNotice = Sha256 "src-tauri/$path"
        if ((Sha256 (Join-Path $inspection $path)) -ne $expectedNotice -or
            (Sha256 (Join-Path $portableRoot $path)) -ne $expectedNotice) {
            throw "A shipped SDK notice differs from staged bytes: $name"
        }
    }

    # Use the exact source's existing normal installed and export smoke; it is
    # not a native Save-dialog interaction or disconnected Windows run.
    ./smoke.ps1
    $portableSmoke = Start-Process -FilePath $portableExe -WorkingDirectory $portableRoot -ArgumentList '--smoke-test' -PassThru
    if (!$portableSmoke.WaitForExit(90000)) {
        Stop-Process -Id $portableSmoke.Id -Force
        throw 'Portable classroom smoke timed out'
    }
    if ($portableSmoke.ExitCode -ne 0) { throw "Portable classroom smoke failed: $($portableSmoke.ExitCode)" }

    Copy-Item -LiteralPath $setup.FullName -Destination $output
    $setupHash = Sha256 $setup.FullName
    $portableHash = Sha256 $portable
    $portableFile = Get-Item -LiteralPath $portable
    @("$setupHash  $($setup.Name)", "$portableHash  $($portableFile.Name)") |
        Set-Content -Encoding ascii (Join-Path $output 'SHA256SUMS.txt')
    $manifest = [ordered]@{
        schema = 1
        status = 'hosted-review-only'
        public_release_approved = $false
        source = [ordered]@{ gen2_parent = $gen2; native_save_parent = $native; local_checkout = $commit; tree = $tree }
        evidence_workflow = [ordered]@{ run_id = $env:GITHUB_RUN_ID; attempt = $env:GITHUB_RUN_ATTEMPT; wrapper_commit = $env:GITHUB_SHA }
        locks = [ordered]@{ cargo_sha256 = $cargoHash; npm_sha256 = $npmHash }
        application_comparison = $comparison
        setup = [ordered]@{ file = $setup.Name; bytes = $setup.Length; sha256 = $setupHash; installed_smoke = 'passed' }
        portable = [ordered]@{ file = $portableFile.Name; bytes = $portableFile.Length; sha256 = $portableHash; smoke = 'passed'; requires_system_webview2 = $true }
        not_verified = @('manual Windows Save dialog', 'disconnected clean Windows install', 'upgrade and rollback', 'publisher authenticity', 'runtime redistribution')
    }
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 (Join-Path $output 'review-manifest.json')
    Write-Host "One compiled application verified: the documented Tauri NSIS marker is the only byte difference."
} finally { Pop-Location }
