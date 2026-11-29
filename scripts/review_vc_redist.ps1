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
  official_redist_list = 'https://learn.microsoft.com/en-us/visualstudio/releases/2022/redistribution'
  official_terms_guidance = 'https://learn.microsoft.com/en-us/cpp/windows/redistributing-visual-cpp-files'
  license_eligibility_verified = $false
  redistribution_approved = $false
  public_release_approved = $false
}
$summary | ConvertTo-Json -Depth 12 | Set-Content -Encoding utf8 -LiteralPath 'vc-redist-review.json'
$summary | ConvertTo-Json -Depth 12
if (!@($groups | Where-Object { $_.all_signed }).Count) { throw 'No complete valid Microsoft-signed x64 Redist set' }
