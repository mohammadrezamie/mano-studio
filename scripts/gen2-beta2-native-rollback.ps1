# Run only on a fresh disposable hosted Windows runner with independently verified inputs.
param([Parameter(Mandatory=$true)][string]$InputDirectory)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted') { throw 'Disposable GitHub-hosted Windows runner required' }
$root = (Resolve-Path -LiteralPath $InputDirectory).Path
$r = Get-Content -LiteralPath (Join-Path $root 'evidence.json') -Raw -Encoding utf8 | ConvertFrom-Json
if ($r.candidate_head -cne 'ed8e2752e3795ece254f13d7ff075404ea9ec755' -or $r.artifact_id -ne 16644522670 -or $r.tag -cne 'v1.1.0-beta.2' -or $r.publication_approved -ne $false -or $r.automatic_install_approved -ne $false) { throw 'Wrong staged evidence' }
$spec = @{
 stable = @{name='Mano Studio Gen2';version='1.0.0';setup=$r.prior.stable.setup_sha256;exe=$r.prior.stable.exe_sha256}
 beta1 = @{name='Mano Studio Gen2 Beta';version='1.1.0-beta.1';setup=$r.prior.beta1.setup_sha256;exe=$r.prior.beta1.exe_sha256}
 beta2 = @{name='Mano Studio Gen2 Beta';version='1.1.0-beta.2';setup=$r.assets.'ManoStudio-Setup-v1.1.0-beta.2-x64.exe';exe=$r.beta2_exe_sha256}
}
function Hash([string]$Path) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
foreach ($role in $spec.Keys) {
  $item=$spec[$role]
  if ($item.setup -cnotmatch '^[0-9a-f]{64}$' -or $item.exe -cnotmatch '^[0-9a-f]{64}$' -or (Hash (Join-Path $root ($role+'.exe'))) -cne $item.setup) { throw "Invalid staged input: $role" }
}
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries { @(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Mano Studio Gen2*' }) }
if (@(Entries).Count) { throw 'Unexpected prior installation' }
# Default NSIS installation paths must stay inside the disposable user profile.
$profileRoot=[IO.Path]::GetFullPath($env:USERPROFILE).TrimEnd('\')+'\'
function Find-Install([string]$Role) {
  $item=$spec[$Role]
  $rows=@(Entries | Where-Object { $_.DisplayName -ceq $item.name -or $_.DisplayName -ceq ($item.name+' '+$item.version) })
  if ($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $item.version) { throw "Unexpected registry identity: $Role" }
  $row=$rows[0]
  $path=(Resolve-Path -LiteralPath ([string]$row.InstallLocation).Trim('"')).Path
  if (!$path.StartsWith($profileRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Install outside disposable profile' }
  $exe=Join-Path $path 'mano-studio-gen2.exe'
  $uninstall=Join-Path $path 'uninstall.exe'
  if ((Hash $exe) -cne $item.exe -or !(Test-Path -LiteralPath $uninstall -PathType Leaf)) { throw "Wrong executable or missing uninstaller: $Role" }
  foreach($p in @($path,$exe,$uninstall)){if((Get-Item -LiteralPath $p).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point rejected'}}
  return @{path=$path;exe=$exe;uninstall=$uninstall;registry=$row.PSPath}
}
function Run-Checked([string]$File,[string]$Arguments,[int]$Timeout=180000) {
  $p=Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
  if(!$p.WaitForExit($Timeout)){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue;throw "Process timed out: $File"}
  if($p.ExitCode -ne 0){throw "Process failed: $File ($($p.ExitCode))"}
  if(Test-Path -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt")){throw "Native smoke diagnostic: $File"}
}
function Test-Preferences($Item,[string]$Phase) {
  if($env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -or $env:WEBVIEW2_USER_DATA_FOLDER){throw 'Unexpected WebView2 override'}
  $p=$null
  try {
    $p=Start-Process -FilePath $Item.exe -PassThru
    # Windows PowerShell loads the platform UIAutomation assemblies.
    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -File "$PSScriptRoot/gen2-beta2-preferences-uia.ps1" -AppProcessId $p.Id -Phase $Phase
    if($LASTEXITCODE -ne 0){throw "Installed accessibility preference phase failed: $Phase"}
    $p.Refresh()
    if($p.HasExited -or !$p.CloseMainWindow() -or !$p.WaitForExit(30000) -or $p.ExitCode -ne 0){throw 'Normal application close failed'}
  } finally {
    if($p -and !$p.HasExited){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue}
  }
}

function Test-NativeSave($Item){
  if($env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -or $env:WEBVIEW2_USER_DATA_FOLDER){throw 'Unexpected WebView2 override'}
  $saveRoot=Join-Path $env:RUNNER_TEMP ('mano-beta-save-'+[Guid]::NewGuid().ToString('N'))
  $output=Join-Path $saveRoot 'exports'
  New-Item -ItemType Directory -Path $output -Force | Out-Null
  $p=$null
  try {
    $p=Start-Process -FilePath $Item.exe -PassThru
    & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -STA -NoProfile -NonInteractive -File "$PSScriptRoot/gen2-beta2-native-save-uia.ps1" -AppProcessId $p.Id -OutputDirectory $output
    if($LASTEXITCODE -ne 0){throw 'Actual Beta Persian native save failed'}
    $p.Refresh()
    if($p.HasExited -or !$p.CloseMainWindow() -or !$p.WaitForExit(30000) -or $p.ExitCode -ne 0){throw 'Normal application close failed'}
    $result=Get-Content -LiteralPath (Join-Path $saveRoot 'native-save-result.json') -Raw | ConvertFrom-Json
    if(!$result.localized_warning_bytes_verified -or !$result.guided_instruction_bytes_verified -or !$result.persian_filename_verified -or !$result.cancel_preserves_file -or !$result.overwrite_confirmed_and_verified -or $result.publication_approved -ne $false){throw 'Incomplete native Save As result'}
    if($result.file_sha256 -cne 'ff2aae899ba2684474665feab134706710a4edf68b04e161e98afedd73cccb06' -or $result.file_bytes -ne 554){throw 'Unexpected literal file identity'}
    $file=Join-Path $output 'تمرین‌راهنما.asm'
    if((Hash $file) -cne $result.file_sha256){throw 'Independent native output hash mismatch'}
    return @{result=$result;file=$file}
  }finally{if($p -and !$p.HasExited){Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue}}
}
function Remove-Exact($Item) {
  $p=Start-Process -FilePath $Item.uninstall -ArgumentList '/S' -Wait -PassThru
  if($p.ExitCode -ne 0){throw 'Uninstaller failed'}
  $deadline=[DateTime]::UtcNow.AddSeconds(30)
  do {
    if(!(Test-Path -LiteralPath $Item.exe) -and @(Entries | Where-Object { $_.PSPath -eq $Item.registry }).Count -eq 0){return}
    Start-Sleep -Milliseconds 500
  } while([DateTime]::UtcNow -lt $deadline)
  throw 'Uninstall incomplete'
}
function Same-Install($Before,$After) {
  if($Before.path -ine $After.path -or $Before.registry -ine $After.registry){throw 'Install identity moved'}
}
function Separate-Installs($A,$B) {
  if($A.path -ieq $B.path -or $A.registry -ieq $B.registry -or $A.path.StartsWith($B.path+'\',[StringComparison]::OrdinalIgnoreCase) -or $B.path.StartsWith($A.path+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Stable/Beta install paths overlap'}
}
$docRoot=Join-Path $env:RUNNER_TEMP ('mano-upgrade-docs-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $docRoot | Out-Null
$docs=@{}
foreach($pair in @(@('original.rtl','AC <- 0'),@('original.asm','CLA'),@('original.mano','{"format":"mano-project","version":1,"kind":"rtl","payload":"AC <- 0"}'))){
  $file=Join-Path $docRoot $pair[0]
  [IO.File]::WriteAllText($file,$pair[1],[Text.UTF8Encoding]::new($false))
  $docs[$file]=Hash $file
}
function Check-Docs { foreach($file in $docs.Keys){if((Hash $file) -cne $docs[$file]){throw 'External document changed'}} }
$report=[ordered]@{
  schema=1;candidate_head=$r.candidate_head;source_tree=$r.tree
  stable_setup_sha256=$spec.stable.setup;beta1_setup_sha256=$spec.beta1.setup;beta2_setup_sha256=$spec.beta2.setup
  clean_missing_runtime_performed=$false;disconnected_vm_performed=$false
  settings_isolation_verified=$false;rollback_verified=$false;gen1_migration_performed=$false
  interactive_save_as_performed=$false;publication_approved=$false
  rollback_method='manual uninstall candidate then reinstall exact prior Beta1';rollback_preferences_sampled=$false;rollback_export_preserved=$false;phase='start';primary_error=$null;cleanup_error=$null
}
$s=$null;$b=$null
try{
  $report.phase='install-and-seed-prior'
  Run-Checked (Join-Path $root 'stable.exe') '/S'
  $s=Find-Install stable
  Test-Preferences $s 'seed-stable'
  Test-Preferences $s 'check-stable'
  Run-Checked (Join-Path $root 'beta1.exe') '/S'
  $b=Find-Install beta1
  Separate-Installs $s $b
  Test-Preferences $b 'seed-beta'
  Test-Preferences $b 'check-beta'
  Test-Preferences $s 'check-stable'
  Same-Install $s (Find-Install stable)
  Check-Docs
  $report.prior_coexistence_passed=$true
  $old=$b
  $report.phase='upgrade-beta2'
  Run-Checked (Join-Path $root 'beta2.exe') '/S'
  $b=Find-Install beta2
  Same-Install $old $b
  Separate-Installs $s $b
  if(@(Entries).Count -ne 2){throw 'Unexpected duplicate or lost installation'}
  Same-Install $s (Find-Install stable)
  Test-Preferences $b 'check-beta'
  Test-Preferences $s 'check-stable'
  Check-Docs
  $report.beta_upgrade_passed=$true
  $report.stable_unchanged_after_upgrade=$true
  $report.phase='native-save'
  $save=Test-NativeSave $b
  $report.interactive_save_as_performed=$true
  $report.native_save=$save.result
  Check-Docs
  $report.phase='manual-rollback'
  Remove-Exact $b
  $b=$null
  Same-Install $s (Find-Install stable)
  Test-Preferences $s 'check-stable'
  Check-Docs
  $report.beta2_uninstall_preserves_stable=$true
  Run-Checked (Join-Path $root 'beta1.exe') '/S'
  $b=Find-Install beta1
  Same-Install $old $b
  Separate-Installs $s $b
  Test-Preferences $b 'check-beta'
  $report.rollback_preferences_sampled=$true
  Same-Install $s (Find-Install stable)
  Test-Preferences $s 'check-stable'
  Check-Docs
  if((Hash $save.file) -cne $save.result.file_sha256){throw 'Native export changed during manual rollback'}
  $report.rollback_export_preserved=$true
  $report.rollback_verified=$true
  $report.phase='remove-rollback-install'
  Remove-Exact $b
  $b=$null
  Same-Install $s (Find-Install stable)
  Test-Preferences $s 'check-stable'
  Check-Docs
  $report.beta_uninstall_preserves_stable=$true
  $report.external_document_bytes_preserved=$true
  Remove-Exact $s
  $s=$null
  if(@(Entries).Count){throw 'Registry entries remain'}
  Check-Docs
  $report.cleanup_passed=$true
  $report.sampled_settings_isolation_verified=$true
  $report.sampled_settings_upgrade_verified=$true
  $report.phase='complete'
}catch{
  $report.primary_error=$_.ToString();Write-Host "Failure at $($report.phase): $($report.primary_error)"
}finally{
  try{foreach($item in @($b,$s)){if($item -and (Test-Path -LiteralPath $item.uninstall)){Remove-Exact $item}}}catch{$report.cleanup_error=$_.ToString()}
  $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $root 'native-rollback-result.json') -Encoding utf8
}
if($report.phase -cne 'complete' -or $report.primary_error -or $report.cleanup_error -or !$report.interactive_save_as_performed -or !$report.rollback_verified -or !$report.rollback_preferences_sampled -or !$report.rollback_export_preserved -or !$report.cleanup_passed){throw 'Incomplete exact Beta native/rollback acceptance'}
