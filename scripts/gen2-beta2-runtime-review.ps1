# Inspect only the exact independently verified Setup, never execute embedded files.
param([Parameter(Mandatory=$true)][string]$InputDirectory)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable Windows runner required'}
$root=(Resolve-Path -LiteralPath $InputDirectory).Path
$r=Get-Content (Join-Path $root 'evidence.json') -Raw -Encoding utf8 | ConvertFrom-Json
$setup=Join-Path $root 'beta2.exe'
function Hash([string]$Path){(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
if($r.candidate_head -cne 'ed8e2752e3795ece254f13d7ff075404ea9ec755' -or $r.tree -cne '4b95dc9184072e8eda75de9a4e059e3e5fe31c1a' -or $r.artifact_id -ne 16644522670 -or $r.publication_approved -ne $false -or (Hash $setup) -cne $r.assets.'ManoStudio-Setup-v1.1.0-beta.2-x64.exe'){throw 'Wrong immutable Setup input'}
$out=Join-Path $root 'runtime-review'
New-Item -ItemType Directory -Path $out | Out-Null
$extract=Join-Path $env:RUNNER_TEMP ('mano-runtime-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $extract | Out-Null
$seven=Join-Path $env:ProgramFiles '7-Zip\7z.exe'
if(!(Test-Path -LiteralPath $seven -PathType Leaf)){throw 'Hosted 7-Zip unavailable'}
try{
  $listing=@(& $seven l -slt -- $setup)
  if($LASTEXITCODE -ne 0){throw 'Cannot inspect NSIS archive'}
  $listing | Set-Content (Join-Path $out 'nsis-listing.txt') -Encoding utf8
  # Only extract a single known filename, flattened into an empty temp directory.
  # Tauri renames the architecture-specific upstream file inside NSIS.
  # Bind extraction to the exact observed archive member, not an arbitrary EXE.
  $members=@($listing | Where-Object {$_ -ceq 'Path = $TEMP\MicrosoftEdgeWebView2RuntimeInstaller.exe'} | ForEach-Object {$_.Substring(7)})
  if($members.Count -ne 1){throw "Expected exactly one offline runtime installer; found $($members.Count)"}
  $member=$members[0]
  if($member -match '(^[\\/]|:|(^|[\\/])\.\.([\\/]|$)|[\x00-\x1f*?])'){throw 'Unsafe archive member'}
  & $seven e '-y' "-o$extract" -- $setup $member
  if($LASTEXITCODE -ne 0){throw 'Offline runtime extraction failed'}
  $files=@(Get-ChildItem -LiteralPath $extract -File -Recurse)
  if($files.Count -ne 1 -or $files[0].Name -cne 'MicrosoftEdgeWebView2RuntimeInstaller.exe' -or ($files[0].Attributes -band [IO.FileAttributes]::ReparsePoint) -or $files[0].Length -ne 295406344){throw 'Unexpected extracted runtime payload'}
  $file=$files[0]
  $signature=Get-AuthenticodeSignature -LiteralPath $file.FullName
  $version=$file.VersionInfo
  $report=[ordered]@{
    schema=1;candidate_head=$r.candidate_head;source_tree=$r.tree;candidate_artifact=$r.artifact_id
    setup_sha256=(Hash $setup);archive_member=$member;runtime_sha256=(Hash $file.FullName);runtime_bytes=$file.Length
    file_version=$version.FileVersion;product_version=$version.ProductVersion;company_name=$version.CompanyName
    original_filename=$version.OriginalFilename;signature_status=$signature.Status.ToString()
    signer_subject=$signature.SignerCertificate.Subject;signer_thumbprint=$signature.SignerCertificate.Thumbprint
    timestamp_subject=$signature.TimeStamperCertificate.Subject
    runtime_executed=$false;clean_missing_runtime_performed=$false;disconnected_vm_performed=$false
    redistribution_approved=$false;publication_approved=$false
  }
  $report | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $out 'runtime-identity.json') -Encoding utf8
  Get-Content (Join-Path $out 'runtime-identity.json')
  if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(^|,\s*)O=Microsoft Corporation(,|$)' -or !$signature.TimeStamperCertificate){throw 'Embedded runtime signature not qualified'}
  if(!$version.ProductVersion -or $version.CompanyName -notmatch 'Microsoft'){throw 'Missing Microsoft runtime version identity'}
}finally{
  Remove-Item -LiteralPath $extract -Recurse -Force
}
