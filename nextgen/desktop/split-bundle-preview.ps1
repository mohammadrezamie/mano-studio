# Rehearse the compile -> signer boundary -> NSIS bundle sequence without a signer.
# This is preview CI only. No signing keys, provider calls or publication.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows') {
    throw 'Split-build rehearsal is restricted to Windows CI'
}
if ($env:MANO_RELEASE_CHANNEL -and $env:MANO_RELEASE_CHANNEL -cne 'preview') {
    throw 'This is not a production release builder'
}
$root = $PSScriptRoot
$cfg = Get-Content -LiteralPath (Join-Path $root 'src-tauri/tauri.conf.json') -Raw | ConvertFrom-Json
if ($cfg.identifier -cne 'io.manostudio.gen2.preview' -or
    $cfg.bundle.windows.webviewInstallMode.type -cne 'offlineInstaller' -or
    @($cfg.bundle.targets).Count -ne 1 -or $cfg.bundle.targets[0] -cne 'nsis' -or
    $cfg.bundle.createUpdaterArtifacts -or $cfg.bundle.windows.signCommand -or
    $cfg.plugins.updater.pubkey -or @($cfg.plugins.updater.endpoints).Count -ne 0 -or
    $cfg.plugins.updater.requireSignedVersion -ne $true -or $cfg.plugins.updater.allowDowngrades) {
    throw 'Expected an unsigned, offline, NSIS-only preview configuration with updater trust disabled'
}

function Hash-File([string]$Path) {
    $item = Get-Item -LiteralPath $Path
    if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Expected regular file'
    }
    [ordered]@{
        bytes = $item.Length
        sha256 = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
function Require-Same($A, $B, [string]$Message) {
    if ($A.bytes -ne $B.bytes -or $A.sha256 -cne $B.sha256) { throw $Message }
}

Push-Location $root
try {
    $app = Join-Path $root 'src-tauri/target/release/mano-studio-gen2.exe'
    $bundle = Join-Path $root 'src-tauri/target/release/bundle/nsis'
    if ((Test-Path -LiteralPath $app) -or (Test-Path -LiteralPath $bundle)) {
        throw 'Unexpected stale release output; use a fresh CI checkout'
    }

    & npx --yes @tauri-apps/cli@2.12.6 build --no-bundle --no-sign -- --locked
    if ($LASTEXITCODE -ne 0) { throw 'Compile-only stage failed' }
    $compiled = Hash-File $app
    if ((Get-AuthenticodeSignature -LiteralPath $app).Status.ToString() -cne 'NotSigned') {
        throw 'Unexpected signed application in preview rehearsal'
    }
    # Production will submit this exact application to an approved provider,
    # verify the returned signed bytes, and then package without patching them.
    # In this no-credential rehearsal, the unsigned bytes stand in for the
    # handoff. No signing or arbitrary artifact input is permitted.
    $handoff = Hash-File $app
    Require-Same $compiled $handoff 'Application changed before bundle stage'

    & npx --yes @tauri-apps/cli@2.12.6 bundle --bundles nsis --no-sign --no-binary-patching
    if ($LASTEXITCODE -ne 0) { throw 'Split NSIS bundling failed' }
    $after = Hash-File $app
    Require-Same $handoff $after 'Bundler changed the compiler output'
    $setups = @(Get-ChildItem -LiteralPath $bundle -File -Filter '*setup.exe')
    if ($setups.Count -ne 1) { throw 'Expected exactly one NSIS setup' }
    $setup = $setups[0].FullName
    $setupBefore = Hash-File $setup
    if ((Get-AuthenticodeSignature -LiteralPath $setup).Status.ToString() -cne 'NotSigned') {
        throw 'Unexpected signed Setup in preview rehearsal'
    }
    $seven = Join-Path $env:ProgramFiles '7-Zip/7z.exe'
    if (!(Test-Path -LiteralPath $seven -PathType Leaf)) { throw '7-Zip is required' }
    $listing = @(& $seven l -slt -sccUTF-8 $setup)
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect NSIS package' }
    $members = @($listing | Where-Object { $_ -clike 'Path = *' } | ForEach-Object {
        [IO.Path]::GetFileName($_.Substring(7).Trim().Replace('/', '\'))
    })
    $appName = 'mano-studio-gen2.exe'
    $runtimeName = 'MicrosoftEdgeWebView2RuntimeInstaller.exe'
    if (@($members | Where-Object { $_ -ieq $appName }).Count -ne 1 -or
        @($members | Where-Object { $_ -ieq $runtimeName }).Count -ne 1 -or
        @($members | Where-Object { $_ -ieq 'MicrosoftEdgeWebview2Setup.exe' }).Count -ne 0) {
        throw 'Unexpected application or offline WebView2 member inventory'
    }

    $work = Join-Path $env:RUNNER_TEMP ("mano-split-bundle-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        # Extract only the expected known files; do not execute either member.
        & $seven e "-o$work" -r -y $setup "*$appName" "*$runtimeName"
        if ($LASTEXITCODE -ne 0) { throw 'Cannot extract expected members' }
        $extracted = @(Get-ChildItem -LiteralPath $work -Force)
        if ($extracted.Count -ne 2 -or
            @($extracted | Where-Object { $_.Name -ieq $appName }).Count -ne 1 -or
            @($extracted | Where-Object { $_.Name -ieq $runtimeName }).Count -ne 1) {
            throw 'Unexpected extraction output'
        }
        $embedded = Hash-File (Join-Path $work $appName)
        Require-Same $handoff $embedded 'Embedded app differs from exact handoff bytes'
        $runtimePath = Join-Path $work $runtimeName
        $runtime = Hash-File $runtimePath
        if ($runtime.bytes -le 100MB) { throw 'Offline runtime unexpectedly small' }
        $vendorSignature = Get-AuthenticodeSignature -LiteralPath $runtimePath
        if ($vendorSignature.Status.ToString() -cne 'Valid' -or !$vendorSignature.SignerCertificate -or
            $vendorSignature.SignerCertificate.Subject -notmatch '(^|,\s*)O=Microsoft Corporation(,|$)') {
            throw 'Embedded runtime signature is not a valid Microsoft signature'
        }
        Require-Same $setupBefore (Hash-File $setup) 'Setup changed during observation'
        $head = (& git rev-parse HEAD).Trim()
        if ($LASTEXITCODE -ne 0 -or $head -notmatch '^[0-9a-f]{40}$') { throw 'Cannot resolve source checkout' }
        $tree = (& git rev-parse 'HEAD^{tree}').Trim()
        if ($LASTEXITCODE -ne 0 -or $tree -notmatch '^[0-9a-f]{40}$') { throw 'Cannot resolve source tree' }
        $report = [ordered]@{
            schema = 1
            scope = 'credential-free-preview-split-bundle-rehearsal'
            source_checkout = $head
            source_tree = $tree
            cli = '2.12.6'
            channel = 'preview'
            identifier = $cfg.identifier
            version = $cfg.version
            run_id = $env:GITHUB_RUN_ID
            run_attempt = $env:GITHUB_RUN_ATTEMPT
            compiled_application = $compiled
            handoff_application = $handoff
            after_bundle_application = $after
            embedded_application = $embedded
            setup = $setupBefore
            bundled_runtime = $runtime
            microsoft_runtime_signer = $vendorSignature.SignerCertificate.Subject
            exact_application_handoff_preserved = $true
            offline_runtime_member_signature_observed = $true
            actual_signer_contacted = $false
            signed_application_preservation_verified = $false
            installed_upgrade_verified = $false
            actual_disconnected_install_verified = $false
            publication_approved = $false
            automatic_install_approved = $false
        }
        $report | ConvertTo-Json -Depth 8 | Tee-Object -FilePath (Join-Path $root 'evidence/split-bundle-rehearsal.json')
    } finally {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
} finally {
    Pop-Location
}
