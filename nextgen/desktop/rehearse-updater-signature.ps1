# Disposable real CLI signing interoperability. Never a production signing job.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows') {
    throw 'Signing rehearsal is restricted to Windows CI'
}
if ($env:MANO_RELEASE_CHANNEL -and $env:MANO_RELEASE_CHANNEL -cne 'preview') {
    throw 'Not a production release operation'
}
$cfg = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'src-tauri/tauri.conf.json') -Raw | ConvertFrom-Json
if ($cfg.identifier -cne 'io.manostudio.gen2.preview' -or
    $cfg.plugins.updater.pubkey -or @($cfg.plugins.updater.endpoints).Count -ne 0 -or
    $cfg.plugins.updater.requireSignedVersion -ne $true -or $cfg.plugins.updater.allowDowngrades) {
    throw 'Expected closed preview updater configuration'
}
foreach ($name in @('TAURI_SIGNING_PRIVATE_KEY','TAURI_SIGNING_PRIVATE_KEY_PATH',
    'TAURI_SIGNING_PRIVATE_KEY_PASSWORD','TAURI_UPDATER_PUBLIC_KEY')) {
    if (Test-Path "Env:$name") { throw 'Signing environment must be empty' }
}
$work = Join-Path $env:RUNNER_TEMP ("mano-disposable-minisign-" + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$private = Join-Path $work 'synthetic.key'
$public = "$private.pub"
$testPassword = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
$utf8 = [Text.UTF8Encoding]::new($false)
$baseUrl = 'https://github.com/mohammadrezamie/mano-studio/releases/download/'
function Asset([string]$Path, [string]$Version, [int]$Id) {
    $file = Get-Item -LiteralPath $Path
    [ordered]@{
        id = $Id
        name = $file.Name
        state = 'uploaded'
        size = $file.Length
        digest = 'sha256:' + (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
        browser_download_url = $baseUrl + "v$Version/" + $file.Name
    }
}
function Write-Snapshot([string]$Path, [string]$Version, [bool]$Beta, [string]$Payload, [string]$Signature) {
    $fixture = [ordered]@{
        id = 42
        tag_name = "v$Version"
        draft = $false
        prerelease = $Beta
        published_at = '2026-12-14T00:00:00Z'
        body = 'SYNTHETIC TEST SNAPSHOT ONLY; NOT A PUBLIC RELEASE'
        assets = @((Asset $Payload $Version 51), (Asset $Signature $Version 52))
    }
    [IO.File]::WriteAllText($Path, ($fixture | ConvertTo-Json -Depth 6), $utf8)
}
function Review([string]$Channel, [string]$Previous, [string]$Snapshot, [string]$Payload,
                [string]$Signature, [string]$Pin, [bool]$ExpectSuccess, [string]$Case,
                [string]$ExpectedRejection = '') {
    $out = Join-Path $work 'review.stdout'
    $err = Join-Path $work 'review.stderr'
    & cargo run --quiet --locked --manifest-path src-tauri/Cargo.toml --example review_update_feed -- $Channel $Previous $Snapshot $Payload $Signature $public $Pin 1> $out 2> $err
    $code = $LASTEXITCODE
    if (!$ExpectSuccess) {
        if ($code -ne 1 -or (Get-Content -LiteralPath $out -Raw)) {
            throw "$Case did not fail closed"
        }
        $failure = [string](Get-Content -LiteralPath $err -Raw)
        if (!$failure.Contains("Update feed review rejected: $ExpectedRejection")) {
            throw "$Case did not fail for the intended verification reason"
        }
        return $true
    }
    if ($code -ne 0) { throw "$Case did not verify" }
    $result = Get-Content -LiteralPath $out -Raw | ConvertFrom-Json
    $expectedVersion = (Get-Content -LiteralPath $Snapshot -Raw | ConvertFrom-Json).tag_name.Substring(1)
    if ($result.scope -cne 'offline-signed-feed-review-only' -or
        $result.signature_and_version_verified_against_supplied_key -ne $true -or
        $result.public_key_sha256 -cne $Pin -or
        $result.proposed_manifest.channel -cne $Channel -or
        $result.proposed_manifest.version -cne $expectedVersion -or
        $result.PSObject.Properties.Name -contains 'version') {
        throw "$Case returned an unexpected review envelope"
    }
    foreach ($flag in @('publication_approved','automatic_install_approved',
        'public_readback_independently_verified','windows_publisher_verified',
        'native_upgrade_verified','key_ownership_verified')) {
        if ($result.$flag -ne $false -or $result.$flag -isnot [bool]) {
            throw "$Case returned an invalid approval claim"
        }
    }
    return $true
}

Push-Location $PSScriptRoot
try {
    # The CLI may print the generated key. Suppress every output stream.
    & npx --yes @tauri-apps/cli@2.12.6 signer generate --ci --write-keys $private --password $testPassword *> $null
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $private -PathType Leaf) -or
        !(Test-Path -LiteralPath $public -PathType Leaf)) {
        throw 'Disposable key generation failed'
    }
    $keyText = [IO.File]::ReadAllText($public).TrimEnd([char]13,[char]10)
    if ($keyText -notmatch '^[A-Za-z0-9+/=]+$') { throw 'Unexpected public key encoding' }
    $pin = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($utf8.GetBytes($keyText))).ToLowerInvariant()
    $observations = @()
    foreach ($lane in @(
        @{channel='stable';previous='90.0.1';version='90.0.2';replay='90.0.3';beta=$false},
        @{channel='beta';previous='90.1.0-beta.1';version='90.1.0-beta.2';replay='90.1.0-beta.3';beta=$true}
    )) {
        $version = $lane.version
        $payload = Join-Path $work "ManoStudio-Setup-v$version-x64.exe"
        $signature = "$payload.sig"
        # Deliberately plain text, never an executable or a real Setup.
        $original = $utf8.GetBytes("MANO SYNTHETIC NON-EXECUTABLE SIGNING REHEARSAL $version")
        [IO.File]::WriteAllBytes($payload, $original)
        $env:TAURI_SIGNING_PRIVATE_KEY_PATH = $private
        $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $testPassword
        try {
            & npx --yes @tauri-apps/cli@2.12.6 signer sign --app-version $version $payload *> $null
            if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $signature -PathType Leaf)) {
                throw 'Disposable CLI signature creation failed'
            }
        } finally {
            Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PATH,Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
        }
        $snapshot = Join-Path $work 'release-fixture.json'
        Write-Snapshot $snapshot $version $lane.beta $payload $signature
        $accepted = Review $lane.channel $lane.previous $snapshot $payload $signature $pin $true 'Exact CLI signature'
        $wrongPin = ('0' * 64)
        if ($wrongPin -ceq $pin) { $wrongPin = ('1' * 64) }
        $wrongKeyRejected = Review $lane.channel $lane.previous $snapshot $payload $signature $wrongPin $false 'Wrong public key pin' 'Public key fingerprint mismatch'
        $mutated = [byte[]]$original.Clone()
        $mutated[0] = $mutated[0] -bxor 1
        [IO.File]::WriteAllBytes($payload, $mutated)
        # Recompute synthetic metadata: a digest match alone must not help.
        Write-Snapshot $snapshot $version $lane.beta $payload $signature
        $changedRejected = Review $lane.channel $lane.previous $snapshot $payload $signature $pin $false 'Changed payload' 'Installer signature verification failed'
        [IO.File]::WriteAllBytes($payload, $original)
        $replayVersion = $lane.replay
        $replayPayload = Join-Path $work "ManoStudio-Setup-v$replayVersion-x64.exe"
        $replaySig = "$replayPayload.sig"
        Copy-Item -LiteralPath $payload -Destination $replayPayload
        Copy-Item -LiteralPath $signature -Destination $replaySig
        Write-Snapshot $snapshot $replayVersion $lane.beta $replayPayload $replaySig
        $replayRejected = Review $lane.channel $lane.previous $snapshot $replayPayload $replaySig $pin $false 'Relabelled signed version' 'Signature does not bind exactly one matching version'
        $observations += [ordered]@{
            channel = $lane.channel
            exact_cli_signature_verified = $accepted
            incorrect_key_pin_rejected = $wrongKeyRejected
            changed_bytes_with_matching_metadata_rejected = $changedRejected
            signed_version_replay_rejected = $replayRejected
        }
    }
    $report = [ordered]@{
        schema = 1
        scope = 'disposable-tauri-cli-signature-roundtrip-only'
        cli = '2.12.6'
        run_id = $env:GITHUB_RUN_ID
        run_attempt = $env:GITHUB_RUN_ATTEMPT
        lanes = $observations
        synthetic_non_executable_payloads_only = $true
        production_key_used = $false
        actual_installer_signed = $false
        provider_contacted = $false
        public_release_verified = $false
        publication_approved = $false
        automatic_install_approved = $false
    }
    $report | ConvertTo-Json -Depth 6 | Tee-Object -FilePath (Join-Path $PSScriptRoot 'evidence/tauri-signature-roundtrip.json')
} finally {
    Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PATH,Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
    $testPassword = $null
    Remove-Item -LiteralPath $work -Recurse -Force
    Pop-Location
}

# Expected negative native invocations leave LASTEXITCODE=1 in the host.
# Only reach this explicit success exit after every case, report and cleanup passed.
exit 0
