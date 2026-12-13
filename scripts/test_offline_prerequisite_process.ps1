param([Parameter(Mandatory)][string]$Source,[Parameter(Mandatory)][string]$Output)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$compiler=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'NSIS/makensis.exe'
if(!(Test-Path -LiteralPath $compiler)){
 $command=Get-Command makensis.exe -ErrorAction SilentlyContinue
 if($command){$compiler=$command.Source}else{throw 'NSIS compiler unavailable'}
}
$work=Join-Path $env:RUNNER_TEMP ('mano-process-fixture-'+[Guid]::NewGuid().ToString('N'))
$source=(Resolve-Path -LiteralPath $Source).Path
python -m scripts.test_offline_prerequisite_process --source $source --output $work
if($LASTEXITCODE -ne 0){throw 'Fixture generation failed'}
$report=[ordered]@{schema=1;source_commit=(git -C (Join-Path $PWD 'exact-source') rev-parse HEAD);compiler_version=(& $compiler '/VERSION'|Out-String).Trim();offline_contract_sha256=(Get-FileHash (Join-Path $source 'offline_contract.py') -Algorithm SHA256).Hash.ToLowerInvariant();cases=@();actual_vendor_executed=$false;actual_terms_accepted=$false;real_runtime_modified=$false;publication_approved=$false;completed=$false}
try{
 Push-Location $work
 try{
  foreach($file in @('synthetic-vendor.nsi','prerequisite-normal.nsi','prerequisite-bad-exe.nsi')){
   & $compiler '/V2' $file
   if($LASTEXITCODE -ne 0){throw "Fixture compile failed: $file"}
  }
 }finally{Pop-Location}
 # name, consent, machine, user, mock result, fixture, exit, vendor marker, registration marker, app marker
 $cases=@(
  @('present-machine','1','141.0.1.2','','register','normal',0,$false,$false,$true),
  @('present-user','1','','141.0.1.2','failure','normal',0,$false,$false,$true),
  @('invalid-machine-valid-user','1','0.0.0.0','141.0.1.2','failure','normal',0,$false,$false,$true),
  @('old-machine-valid-user','1','119.0.0.0','141.0.1.2','failure','normal',0,$false,$false,$true),
  @('absent-install','1','','','register','normal',0,$true,$true,$true),
  @('invalid-install','1','bad','','register','normal',0,$true,$true,$true),
  @('old-install','1','119.0.0.0','','register','normal',0,$true,$true,$true),
  @('vendor-nonzero','1','','','failure','normal',3,$true,$false,$false),
  @('vendor-zero-no-registration','1','','','no-register','normal',3,$true,$false,$false),
  @('vendor-launch-failure','1','','','register','bad-exe',3,$false,$false,$false),
  @('consent-refusal-absent','0','','','register','normal',2,$false,$false,$false),
  @('consent-refusal-present','0','141.0.1.2','','register','normal',2,$false,$false,$false)
 )
 foreach($c in $cases){
  $caseDir=Join-Path $work $c[0]
  New-Item -ItemType Directory -Path $caseDir | Out-Null
  $env:MANO_FIXTURE_CONSENT=$c[1];$env:MANO_FIXTURE_MACHINE=$c[2];$env:MANO_FIXTURE_USER=$c[3];$env:MANO_FIXTURE_VENDOR_RESULT=$c[4]
  $env:MANO_FIXTURE_VENDOR_MARKER=Join-Path $caseDir 'vendor.marker'
  $env:MANO_FIXTURE_REGISTERED=Join-Path $caseDir 'registration.marker'
  $env:MANO_FIXTURE_APP_MARKER=Join-Path $caseDir 'app.marker'
  $p=Start-Process -FilePath (Join-Path $work ('prerequisite-'+$c[5]+'.exe')) -PassThru
  if(!$p.WaitForExit(30000)){$p.Kill();throw "Fixture timed out: $($c[0])"}
  $row=[ordered]@{case=$c[0];exit_code=$p.ExitCode;vendor_executed=(Test-Path -LiteralPath $env:MANO_FIXTURE_VENDOR_MARKER);synthetic_registration=(Test-Path -LiteralPath $env:MANO_FIXTURE_REGISTERED);application_copied=(Test-Path -LiteralPath $env:MANO_FIXTURE_APP_MARKER)}
  $report.cases+=$row
  if($row.exit_code -ne $c[6] -or $row.vendor_executed -ne $c[7] -or $row.synthetic_registration -ne $c[8] -or $row.application_copied -ne $c[9]){throw "Unexpected process path: $($row|ConvertTo-Json -Compress)"}
  Write-Host ("PASS "+($row|ConvertTo-Json -Compress))
 }
 $report.completed=$true
}finally{
 foreach($key in @('CONSENT','MACHINE','USER','VENDOR_RESULT','VENDOR_MARKER','REGISTERED','APP_MARKER')){Remove-Item "Env:MANO_FIXTURE_$key" -ErrorAction SilentlyContinue}
 $report|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $Output -Encoding utf8
 if($report.completed){Remove-Item -LiteralPath $work -Recurse -Force}
}
