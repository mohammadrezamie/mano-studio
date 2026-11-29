$ErrorActionPreference = 'Stop'
$reports = @(Get-ChildItem -LiteralPath audit -Recurse -File -Filter 'native-provenance.json')
if ($reports.Count -ne 1) { Get-ChildItem -LiteralPath audit -Recurse -File | Select-Object FullName; throw 'Expected one native provenance report' }
$report = Get-Content -Raw -LiteralPath $reports[0].FullName | ConvertFrom-Json
$vc = @($report.microsoft_vc_runtime_review_required)
if ($vc.Count -ne 5 -or $report.api_set_contract_count -ne 0) { throw 'Unexpected exact native inventory' }
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/Installer/vswhere.exe'
$instances = @(& $vswhere -all -products '*' -format json | ConvertFrom-Json)
if ($LASTEXITCODE -ne 0 -or !$instances.Count) { throw 'No Visual Studio instances' }
$files = @('msvcp140.dll','msvcp140_1.dll','msvcp140_2.dll','vcruntime140.dll','vcruntime140_1.dll')

$officialUrl = 'https://download.visualstudio.microsoft.com/download/pr/ebdab8e5-1d7b-4d9f-a11b-cbb1720c3b12/843068991DAAA1F73AD9F6239BCE4D0F6A07A51F18C37EA2A867E9BECA71295C/VC_redist.x64.exe'
$officialSha256 = '843068991daa1f73ad9f6239bce4d0f6a07a51f18c37ea2a867e9beca71295c'
$officialExe = Join-Path $env:RUNNER_TEMP 'VC_redist.x64-14.51.36247.exe'
Invoke-WebRequest -Uri $officialUrl -OutFile $officialExe
$downloadHash = (Get-FileHash -LiteralPath $officialExe -Algorithm SHA256).Hash.ToLowerInvariant()
$packageInfo = (Get-Item -LiteralPath $officialExe).VersionInfo
Write-Host "Official Microsoft VC Redist download: bytes=$((Get-Item -LiteralPath $officialExe).Length) sha256=$downloadHash file_version=$($packageInfo.FileVersion)"
$packageSignature = Get-AuthenticodeSignature -LiteralPath $officialExe
if ($packageSignature.Status -ne 'Valid' -or !$packageSignature.SignerCertificate -or $packageSignature.SignerCertificate.Subject -notmatch 'Microsoft') {
  throw 'Official Microsoft VC Redist package signature is invalid'
}
if ($packageInfo.FileVersion -notmatch '^14\.51\.36247\.0') { throw "Unexpected official VC Redist version: $($packageInfo.FileVersion)" }
$seven = Join-Path $env:ProgramFiles '7-Zip/7z.exe'
if (!(Test-Path -LiteralPath $seven)) { throw '7-Zip is required to inspect the official Microsoft package' }
$outer = Join-Path $env:RUNNER_TEMP 'vc-redist-outer'
$admin = Join-Path $env:RUNNER_TEMP 'vc-redist-admin'
New-Item -ItemType Directory -Force $outer,$admin | Out-Null
& $seven x -y "-o$outer" $officialExe | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect the official Microsoft VC Redist package' }
$msis = @(Get-ChildItem -LiteralPath $outer -Recurse -File -Filter 'vc_runtimeMinimum_x64.msi')
if ($msis.Count -ne 1) {
  Get-ChildItem -LiteralPath $outer -Recurse -File | ForEach-Object { Write-Host ("Extracted: " + $_.FullName) }
  & $seven l $officialExe
  throw "Expected one official x64 minimum runtime MSI; found $($msis.Count)"
}
$adminTarget = Join-Path $admin 'payload'
$p = Start-Process -FilePath 'msiexec.exe' -ArgumentList @('/a', ('"' + $msis[0].FullName + '"'), ('TARGETDIR="' + $adminTarget + '"'), '/qn') -Wait -PassThru
if ($p.ExitCode -notin @(0,3010)) { throw "Official runtime administrative extraction failed: $($p.ExitCode)" }
$officialFiles = @()
foreach ($name in $files) {
  $matches = @(Get-ChildItem -LiteralPath $adminTarget -Recurse -File | Where-Object {
    $_.Name -ieq $name -or $_.Name -ieq ($name + '_amd64')
  })
  if ($matches.Count -ne 1) { throw "Expected one exact official runtime file $name; found $($matches.Count)" }
  $item = $matches[0]
  $sig = Get-AuthenticodeSignature -LiteralPath $item.FullName
  $version = (Get-Item -LiteralPath $item.FullName).VersionInfo
  $hash = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  $prior = @($vc | Where-Object { $_.payload_path.Split('/')[-1] -ieq $name })
  if ($prior.Count -ne 1) { throw "Ambiguous existing payload entry: $name" }
  $officialFiles += [ordered]@{
    name = $name
    path = $item.FullName
    sha256 = $hash
    file_version = $version.FileVersion
    signature_status = $sig.Status.ToString()
    signer = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { $null }
    payload_sha256 = $prior[0].sha256
    payload_file_version = $prior[0].authenticode.file_version
    exact_payload_match = ($hash -eq $prior[0].sha256)
  }
}
$officialPackage = [ordered]@{
  url = $officialUrl
  sha256 = $downloadHash
  reference_sha256 = $officialSha256
  reference_hash_match = ($downloadHash -eq $officialSha256)
  file_version = (Get-Item -LiteralPath $officialExe).VersionInfo.FileVersion
  signature_status = $packageSignature.Status.ToString()
  signer = $packageSignature.SignerCertificate.Subject
  runtime_files = $officialFiles
  all_files_signed = (@($officialFiles | Where-Object { $_.signature_status -ne 'Valid' -or $_.signer -notmatch 'Microsoft' }).Count -eq 0)
  all_payload_files_exact_official_match = (@($officialFiles | Where-Object { !$_.exact_payload_match }).Count -eq 0)
}

$groups = @()
foreach ($instance in $instances) {
  $redist = Join-Path $instance.installationPath 'VC/Redist/MSVC'
  if (!(Test-Path -LiteralPath $redist)) { continue }
  $dirs = @(Get-ChildItem -LiteralPath $redist -Directory -Recurse -Filter 'Microsoft.VC*.CRT' |
    Where-Object { $_.Parent.Name -eq 'x64' })
  foreach ($dir in $dirs) {
    $items = @()
    foreach ($name in $files) {
      $path = Join-Path $dir.FullName $name
      if (!(Test-Path -LiteralPath $path -PathType Leaf)) { continue }
      $sig = Get-AuthenticodeSignature -LiteralPath $path
      $v = (Get-Item -LiteralPath $path).VersionInfo
      $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
      $prior = @($vc | Where-Object { $_.payload_path.Split('/')[-1] -ieq $name })
      if ($prior.Count -ne 1) { throw "Ambiguous prior payload entry: $name" }
      $items += [ordered]@{
        name = $name
        sha256 = $hash
        file_version = $v.FileVersion
        product_version = $v.ProductVersion
        signature_status = $sig.Status.ToString()
        signer = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { $null }
        prior_sha256 = $prior[0].sha256
        prior_file_version = $prior[0].authenticode.file_version
        same_bytes = ($hash -eq $prior[0].sha256)
      }
    }
    if ($items.Count -eq $files.Count) {
      $groups += [ordered]@{
        visual_studio_product = $instance.productId
        visual_studio_version = $instance.installationVersion
        redist_directory = $dir.FullName
        files = $items
        all_signed = (@($items | Where-Object { $_.signature_status -ne 'Valid' -or $_.signer -notmatch 'Microsoft Corporation' }).Count -eq 0)
      }
    }
  }
}
$summary = [ordered]@{
  kind = 'Microsoft VC runtime official Redist candidate review'
  audited_source = $report.source_sha
  audited_portable_sha256 = $report.portable_sha256
  prior = @($vc | ForEach-Object { [ordered]@{
    path = $_.payload_path; sha256 = $_.sha256; authenticode = $_.authenticode
  } })
  complete_redist_sets = $groups
  official_microsoft_package = $officialPackage
  official_redist_list = 'https://learn.microsoft.com/en-us/visualstudio/releases/2022/redistribution'
  official_terms_guidance = 'https://learn.microsoft.com/en-us/cpp/windows/redistributing-visual-cpp-files'
  license_eligibility_verified = $false
  redistribution_approved = $false
  public_release_approved = $false
}
$summary | ConvertTo-Json -Depth 12 | Set-Content -Encoding utf8 -LiteralPath 'vc-redist-review.json'
$summary | ConvertTo-Json -Depth 12
if (!@($groups | Where-Object { $_.all_signed }).Count) { throw 'No complete valid Microsoft-signed x64 Redist set' }
