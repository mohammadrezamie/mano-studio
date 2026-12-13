param([Parameter(Mandatory=$true)][string]$Setup,[Parameter(Mandatory=$true)][string]$Evidence,[Parameter(Mandatory=$true)][string]$Channel)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$setup=(Resolve-Path -LiteralPath $Setup).Path
$evidence=(Resolve-Path -LiteralPath $Evidence).Path
$work=Join-Path $env:RUNNER_TEMP ('mano-offline-check-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$report=[ordered]@{schema=1;channel=$Channel;setup_sha256=(Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant();setup_bytes=(Get-Item -LiteralPath $setup).Length;synthetic_cases=@();actual_runtime_member_verified=$false;actual_missing_runtime_install_verified=$false;actual_skip_verified=$false;publication_approved=$false;completed=$false}
try{
  if($report.setup_bytes -lt 100MB){throw 'Setup too small to contain standalone runtime'}
  $compiler=Join-Path $env:LOCALAPPDATA 'tauri/NSIS/makensis.exe'
  if(!(Test-Path -LiteralPath $compiler)){throw 'Expected Tauri NSIS compiler'}
  python (Join-Path $PSScriptRoot 'offline_contract.py') --fixture (Join-Path $work 'offline-decision-fixture.nsi')
  if($LASTEXITCODE -ne 0){throw 'Synthetic fixture generation failed'}
  Push-Location $work
  try{
    & $compiler '/V2' 'offline-decision-fixture.nsi'
    if($LASTEXITCODE -ne 0){throw 'Synthetic fixture compile failed'}
    $cases=@(
      @('','',10),@('0.0.0.0','',10),@('0.0.0.00','',10),@('1.2.3','',10),
      @('141.0.x.2','',10),@('141.0.1.2.3','',10),@('141..1.2','',10),@('-141.0.1.2','',10),
      @('119.99.99.99','',10),@('120.0.0.0','',0),@('141.0.1.2','',0),
      @('','141.0.1.2',0),@('0.0.0.0','141.0.1.2',0),@('bad','141.0.1.2',0),
      @('119.0.0.0','141.0.1.2',0),@('141.0.1.2','bad',0),@('bad','bad',10),
      @('119.0.0.0','119.0.0.1',10)
    )
    foreach($case in $cases){
      $p=Start-Process -FilePath (Join-Path $work 'offline-decision-fixture.exe') -ArgumentList ('/S /MACHINE='+$case[0]+' /USER='+$case[1]) -PassThru
      if(!$p.WaitForExit(20000)){$p.Kill();throw 'Synthetic decision timeout'}
      $report.synthetic_cases += [ordered]@{machine=$case[0];user=$case[1];expected=$case[2];actual=$p.ExitCode}
      if($p.ExitCode -ne $case[2]){throw "Synthetic selection mismatch: $($case[0]) / $($case[1])"}
    }
  }finally{Pop-Location}
  $seven=Join-Path $env:ProgramFiles '7-Zip/7z.exe'
  if(!(Test-Path -LiteralPath $seven)){$seven=(Get-Command 7z.exe -ErrorAction Stop).Source}
  $listing=& $seven l -slt $setup
  if($LASTEXITCODE -ne 0){throw 'Cannot inspect NSIS archive'}
  $listing | Set-Content -LiteralPath (Join-Path $evidence 'offline-nsis-listing.txt')
  $members=@($listing | Where-Object {$_ -match '(?i)^Path = .*MicrosoftEdgeWebView2RuntimeInstaller\.exe$'})
  if($members.Count -ne 1 -or ($listing -join [Environment]::NewLine) -match '(?im)^Path = .*MicrosoftEdgeWebview2Setup\.exe\s*$'){throw 'Expected exactly one offline runtime and no bootstrapper'}
  $out=Join-Path $work 'extracted'
  New-Item -ItemType Directory -Path $out | Out-Null
  & $seven e $setup '-r' '-y' "-o$out" '*MicrosoftEdgeWebView2RuntimeInstaller.exe' | Out-Null
  if($LASTEXITCODE -ne 0){throw 'Runtime extraction failed'}
  $files=@(Get-ChildItem -LiteralPath $out -File -Recurse -Filter 'MicrosoftEdgeWebView2RuntimeInstaller.exe')
  if($files.Count -ne 1 -or $files[0].Length -lt 100MB){throw 'Unexpected embedded runtime'}
  $sig=Get-AuthenticodeSignature -FilePath $files[0].FullName
  if($sig.Status.ToString() -cne 'Valid' -or !$sig.SignerCertificate -or $sig.SignerCertificate.Subject -notmatch '(^|,\s*)O=Microsoft Corporation(,|$)'){throw 'Embedded runtime signature not valid Microsoft identity'}
  $report.runtime_sha256=(Get-FileHash -LiteralPath $files[0].FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  $report.runtime_bytes=$files[0].Length
  $report.runtime_signer=$sig.SignerCertificate.Subject
  $report.runtime_thumbprint=$sig.SignerCertificate.Thumbprint
  $report.actual_runtime_member_verified=$true
  $report.completed=$true
}finally{
  $report | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $evidence 'offline-prerequisite-review.json') -Encoding utf8
  if($report.completed){Remove-Item -LiteralPath $work -Recurse -Force}
}
