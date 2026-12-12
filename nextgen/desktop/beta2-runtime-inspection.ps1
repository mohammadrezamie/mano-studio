# Inspect only the exact embedded Microsoft prerequisite. Do not execute it.
param([Parameter(Mandatory=$true)][string]$SetupPath)
$ErrorActionPreference='Stop'
$setup=(Resolve-Path -LiteralPath $SetupPath).Path
if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant() -cne 'dcb031de810b61587d878beae345bf95b1186855b594e4ba88991d4ec26365d8') { throw 'Wrong Setup bytes' }
$seven=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
$listing=@(& $seven l -slt -- $setup)
if ($LASTEXITCODE -ne 0) { throw 'Cannot list NSIS archive' }
$matches=@($listing | Where-Object { $_ -match '^Path = (?:.*[\\/])?MicrosoftEdgeWeb[Vv]iew2(?:RuntimeInstaller(?:X64)?|Setup)\.exe$' } | ForEach-Object { $_.Substring(7) })
if ($matches.Count -ne 1) { throw 'Expected one recognized Microsoft WebView2 prerequisite in exact Setup' }
$member=$matches[0]
if ($member -notmatch '^[A-Za-z0-9_$.() /\\-]+$' -or $member -match '(^|[\\/])\.\.?([\\/]|$)') { throw 'Unsafe prerequisite archive path' }
$root=Join-Path $env:RUNNER_TEMP 'beta2-runtime-inspection'
New-Item -ItemType Directory -Path $root | Out-Null
& $seven e "-o$root" -y -spd -- $setup $member
if ($LASTEXITCODE -ne 0) { throw 'Cannot extract Microsoft prerequisite' }
$file=Join-Path $root ([IO.Path]::GetFileName($member))
$sig=Get-AuthenticodeSignature -LiteralPath $file
if ($sig.Status -ne 'Valid' -or !$sig.SignerCertificate -or $sig.SignerCertificate.Subject -notmatch '(^|,\s*)O=Microsoft Corporation(,|$)') { throw "Microsoft prerequisite signature not trusted: $($sig.Status)" }
$info=(Get-Item -LiteralPath $file).VersionInfo
[ordered]@{
  schema=1; setup_sha256=(Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
  member=$member; bytes=(Get-Item -LiteralPath $file).Length
  runtime_installer_sha256=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
  signature_status=[string]$sig.Status; signer=$sig.SignerCertificate.Subject; thumbprint=$sig.SignerCertificate.Thumbprint
  product_name=$info.ProductName; file_version=$info.FileVersion
  microsoft_prerequisite_signature_verified=$true; mano_publisher_signature_verified=$false
  missing_runtime_bootstrap_performed=$false; redistribution_review_complete=$false; public_release_approved=$false
} | ConvertTo-Json -Depth 4
