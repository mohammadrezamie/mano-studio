# Disposable Windows runner only; exact verified installers from the read-only verifier.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PreviousSetup,
    [Parameter(Mandatory)][string]$CandidateSetup,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$CandidateSha256,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$CandidateExeSha256,
    [Parameter(Mandatory)][string]$Evidence
)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or !$env:RUNNER_TEMP){throw 'Disposable Windows runner required'}
function Hash([string]$Path){(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
$old=(Resolve-Path -LiteralPath $PreviousSetup).Path
$new=(Resolve-Path -LiteralPath $CandidateSetup).Path
$oldHash='9b4aaacb1ba052409c05076928cd5987c956d718d2db4e5c46027d98eca403c0'
$oldExe='67008459431b3152819cd3aef0d7fc9d0e2c28668bda26c3f63b9ccd5f8d4381'
if((Hash $old) -cne $oldHash -or (Hash $new) -cne $CandidateSha256.ToLowerInvariant() -or $old -eq $new -or $oldHash -ieq $CandidateSha256){throw 'Wrong immutable installer inputs'}
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries { @(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -like 'Mano Studio Gen2*'}) }
if(@(Entries).Count){throw 'Unexpected pre-existing installations'}
$profileRoot=[IO.Path]::GetFullPath($env:USERPROFILE).TrimEnd('\')+'\'
function Find-Install([string]$Version,[string]$ExpectedExe){
  $rows=@(Entries | Where-Object {$_.DisplayName -ceq 'Mano Studio Gen2' -or $_.DisplayName -ceq ('Mano Studio Gen2 '+$Version)})
  if($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $Version){throw "Unexpected registered version: $Version"}
  $row=$rows[0]
  $path=(Resolve-Path -LiteralPath ([string]$row.InstallLocation).Trim('"')).Path
  if(!$path.StartsWith($profileRoot,[StringComparison]::OrdinalIgnoreCase)){throw 'Install outside disposable user profile'}
  $exe=Join-Path $path 'mano-studio-gen2.exe'
  $uninstall=Join-Path $path 'uninstall.exe'
  if((Hash $exe) -cne $ExpectedExe.ToLowerInvariant() -or !(Test-Path -LiteralPath $uninstall -PathType Leaf)){throw 'Unexpected installed executable or uninstaller'}
  foreach($p in @($path,$exe,$uninstall)){if((Get-Item -LiteralPath $p).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point rejected'}}
  $v=[Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
  $patch=[int]($Version.Split('.')[2])
  if($v.FileMajorPart -ne 1 -or $v.FileMinorPart -ne 0 -or $v.FileBuildPart -ne $patch -or $v.FilePrivatePart -ne 0 -or $v.ProductMajorPart -ne 1 -or $v.ProductMinorPart -ne 0 -or $v.ProductBuildPart -ne $patch -or $v.ProductPrivatePart -ne 0){throw "Executable version mismatch: $Version"}
  return @{path=$path;exe=$exe;uninstall=$uninstall;registry=$row.PSPath}
}
function Run-Checked([string]$File,[string]$Arguments,[int]$Timeout=180000){
  $p=Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
  if(!$p.WaitForExit($Timeout)){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue;throw "Process timed out: $File"}
  $diagnostic=Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"
  if(Test-Path -LiteralPath $diagnostic -PathType Leaf){
    $detail=Get-Content -LiteralPath $diagnostic -Raw -Encoding utf8
    if($detail.Length -gt 4096){$detail=$detail.Substring(0,4096)}
    $report.smoke_failure_detail=$detail
    Write-Host "Native smoke failure detail: $detail"
    throw "Native smoke diagnostic: $File ($($p.ExitCode))"
  }
  if($p.ExitCode -ne 0){throw "Process failed: $File ($($p.ExitCode))"}
}
function Test-Preferences($Item,[string]$Phase){
  if($env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -or $env:WEBVIEW2_USER_DATA_FOLDER){throw 'Unexpected WebView2 override'}
  $p=$null
  try{
    $p=Start-Process -FilePath $Item.exe -PassThru
    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -File "$PSScriptRoot/gen2-stable101-preferences-uia.ps1" -AppProcessId $p.Id -Phase $Phase
    if($LASTEXITCODE -ne 0){throw "Installed accessibility preference phase failed: $Phase"}
    $p.Refresh()
    if($p.HasExited -or !$p.CloseMainWindow() -or !$p.WaitForExit(30000) -or $p.ExitCode -ne 0){throw 'Normal application close failed'}
  }finally{
    if($p -and !$p.HasExited){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue}
  }
}
function Remove-Exact($Item){
  $p=Start-Process -FilePath $Item.uninstall -ArgumentList '/S' -Wait -PassThru
  if($p.ExitCode -ne 0){throw "Uninstaller returned $($p.ExitCode)"}
  $until=[DateTime]::UtcNow.AddSeconds(30)
  do{
    if(!(Test-Path -LiteralPath $Item.exe) -and @(Entries | Where-Object {$_.PSPath -eq $Item.registry}).Count -eq 0){return}
    Start-Sleep -Milliseconds 500
  }while([DateTime]::UtcNow -lt $until)
  throw 'Uninstall incomplete after bounded wait'
}
$docRoot=Join-Path $env:RUNNER_TEMP ('mano-stable-docs-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $docRoot | Out-Null
$docs=@{}
foreach($pair in @(@('original.rtl','AC <- 0'),@('original.asm','CLA'),@('original.mano','{"format":"mano-project","version":1,"kind":"rtl","payload":"AC <- 0"}'))){
  $file=Join-Path $docRoot $pair[0]
  [IO.File]::WriteAllText($file,$pair[1],[Text.UTF8Encoding]::new($false))
  $docs[$file]=Hash $file
}
function Check-Docs{foreach($file in $docs.Keys){if((Hash $file) -cne $docs[$file]){throw 'External document changed'}}}
$report=[ordered]@{
  schema=2;previous_version='1.0.0';candidate_version='1.0.1';previous_setup_sha256=$oldHash;candidate_setup_sha256=$CandidateSha256.ToLowerInvariant()
  previous_smoke=$false;in_place_upgrade=$false;upgraded_smoke=$false;external_saved_file_preserved=$false;uninstall_passed=$false
  interactive_save_as_performed=$false;localized_smoke_not_repeated=$true;sampled_settings_preservation_verified=$false;settings_preservation_verified=$false;unsaved_draft_preservation_verified=$false;rollback_verified=$false
  disconnected_vm_performed=$false;missing_webview2_performed=$false;public_release_approved=$false
  rollback_method='manual uninstall candidate then reinstall exact public Stable 1.0.0';rollback_preferences_sampled=$false;rollback_export_preserved=$false
  phase='start';primary_error=$null;cleanup_error=$null;smoke_failure_detail=$null
}
$item=$null
try{
  $report.phase='install-previous'
  Run-Checked $old '/S'
  $item=Find-Install '1.0.0' $oldExe
  $report.previous_exe_sha256=Hash $item.exe
  $report.phase='smoke-previous'
  Run-Checked $item.exe '--smoke-test'
  $report.previous_smoke=$true
  Check-Docs
  $report.phase='seed-preferences'
  Test-Preferences $item 'seed-persian'
  $report.phase='check-previous-restart'
  Test-Preferences $item 'check-persian'
  $previous=$item
  $report.phase='install-candidate'
  Run-Checked $new '/S'
  $item=Find-Install '1.0.1' $CandidateExeSha256
  if($item.path -ine $previous.path -or $item.registry -ine $previous.registry -or @(Entries).Count -ne 1){throw 'Upgrade changed default install identity'}
  $report.upgraded_exe_sha256=Hash $item.exe
  $report.in_place_upgrade=$true
  $report.phase='check-upgraded-preferences'
  Test-Preferences $item 'check-persian'
  $report.sampled_settings_preservation_verified=$true
  Check-Docs
  $report.external_saved_file_preserved=$true
  $report.phase='native-persian-save'
  $saveRoot=Join-Path $env:RUNNER_TEMP ('mano-persian-save-'+[Guid]::NewGuid().ToString('N'))
  $output=Join-Path $saveRoot 'exports'
  New-Item -ItemType Directory -Path $output -Force | Out-Null
  $process=$null
  try{
    $process=Start-Process -FilePath $item.exe -PassThru
    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -STA -NoProfile -NonInteractive -File "$PSScriptRoot/gen2-stable101-native-save-uia.ps1" -AppProcessId $process.Id -OutputDirectory $output
    if($LASTEXITCODE -ne 0){throw 'Actual Persian native save failed'}
    $process.Refresh()
    if($process.HasExited -or !$process.CloseMainWindow() -or !$process.WaitForExit(30000) -or $process.ExitCode -ne 0){throw 'Normal application close failed'}
    $saveReport=Get-Content (Join-Path $saveRoot 'native-save-result.json') -Raw | ConvertFrom-Json
    if(!$saveReport.localized_warning_bytes_verified -or !$saveReport.guided_instruction_bytes_verified -or !$saveReport.cancel_preserves_file -or !$saveReport.overwrite_confirmed_and_verified){throw 'Incomplete native Save As result'}
    $report.interactive_save_as_performed=$true
    $report.native_save=$saveReport
    $savedFile=Join-Path $output 'تمرین‌راهنما.asm'
    if($saveReport.file_sha256 -cne 'ff2aae899ba2684474665feab134706710a4edf68b04e161e98afedd73cccb06' -or $saveReport.file_bytes -ne 554 -or (Hash $savedFile) -cne $saveReport.file_sha256){throw 'Independent literal export identity mismatch'}
  }finally{
    if($process -and !$process.HasExited){Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue}
  }
  Check-Docs
  $report.external_saved_file_preserved=$true
  $report.phase='uninstall-candidate'
  Remove-Exact $item
  $item=$null
  Check-Docs
  if(@(Entries).Count){throw 'Unexpected remaining registered installation'}
  $report.uninstall_passed=$true
  $report.phase='reinstall-prior-exact'
  Run-Checked $old '/S'
  $item=Find-Install '1.0.0' $oldExe
  if($item.path -ine $previous.path -or $item.registry -ine $previous.registry -or @(Entries).Count -ne 1){throw 'Rollback changed default registered identity'}
  Test-Preferences $item 'check-persian'
  $report.rollback_preferences_sampled=$true
  Check-Docs
  if((Hash $savedFile) -cne $report.native_save.file_sha256){throw 'Saved Persian export changed during rollback'}
  $report.rollback_export_preserved=$true
  $report.rollback_verified=$true
  $report.phase='remove-rollback-install'
  Remove-Exact $item
  $item=$null
  Check-Docs
  if((Hash $savedFile) -cne $report.native_save.file_sha256 -or @(Entries).Count){throw 'Rollback cleanup did not preserve data or registry state'}
  $report.phase='complete'
}catch{
  $report.primary_error=$_.ToString()
  Write-Host "Primary failure at $($report.phase): $($report.primary_error)"
}finally{
  try{
    # Never execute an unverified uninstaller from an unverified path.
    if($item -and (Test-Path -LiteralPath $item.uninstall)){Remove-Exact $item}
  }catch{
    $report.cleanup_error=$_.ToString()
    Write-Host "Cleanup failure: $($report.cleanup_error)"
  }finally{
    $report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $Evidence -Encoding utf8
  }
}
if($report.phase -cne 'complete' -or $report.primary_error -or $report.cleanup_error -or !$report.previous_smoke -or !$report.in_place_upgrade -or !$report.interactive_save_as_performed -or !$report.external_saved_file_preserved -or !$report.uninstall_passed -or !$report.sampled_settings_preservation_verified -or !$report.rollback_verified -or !$report.rollback_preferences_sampled -or !$report.rollback_export_preserved){throw 'Incomplete exact hosted upgrade and manual recovery; inspect preserved phase report'}
