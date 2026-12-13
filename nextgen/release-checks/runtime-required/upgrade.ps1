param([Parameter(Mandatory=$true)][string]$Source,[Parameter(Mandatory=$true)][string]$Evidence)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$evidence=(Resolve-Path $Evidence).Path
$tauri=Join-Path (Resolve-Path $Source).Path 'nextgen/desktop/src-tauri'
$stage=Get-Content (Join-Path $evidence 'stage.json') -Raw|ConvertFrom-Json
$clean=Get-Content (Join-Path $evidence 'runtime-required-result.json') -Raw|ConvertFrom-Json
function Hash([string]$File){(Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()}
if(!$clean.completed -or !$clean.native_smoke -or !$clean.uninstall -or !$clean.runtime_redistributable_absent -or !$clean.external_synthetic_documents_preserved){throw 'Fresh installation qualification incomplete'}
$setups=@(Get-ChildItem (Join-Path $tauri 'target/release/bundle/nsis') -File -Filter '*setup.exe')
if($setups.Count -ne 1 -or (Hash $setups[0].FullName) -cne $clean.setup_sha256){throw 'Wrong exact alternate Setup'}
$setup=$setups[0].FullName
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries {@(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue|Where-Object{$_.DisplayName -like 'Mano Studio Gen2*'})}
$profile=[IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\')+'\'
function Find-App([string]$Product,[string]$Version,[string]$Expected){
  $rows=@(Entries|Where-Object{$_.DisplayName -ceq $Product -or $_.DisplayName -ceq ($Product+' '+$Version)})
  if($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $Version){throw "Wrong registered $Product $Version"}
  $root=(Resolve-Path -LiteralPath ([string]$rows[0].InstallLocation).Trim('"')).Path
  if(!$root.StartsWith($profile,[StringComparison]::OrdinalIgnoreCase) -or $root -ine (Join-Path $env:LOCALAPPDATA $Product)){throw 'Unexpected application directory'}
  $exe=Join-Path $root 'mano-studio-gen2.exe';$un=Join-Path $root 'uninstall.exe'
  foreach($p in @($root,$exe,$un)){if((Get-Item -LiteralPath $p).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point rejected'}}
  if((Hash $exe) -cne $Expected){throw 'Unexpected installed executable'}
  return @{product=$Product;version=$Version;root=$root;exe=$exe;uninstaller=$un;registry=$rows[0].PSPath;hash=$Expected}
}
function Run-Checked([string]$File,[string]$ArgsText,[int]$Timeout=180000){
  $p=Start-Process -FilePath $File -ArgumentList $ArgsText -PassThru
  if(!$p.WaitForExit($Timeout)){try{$p.Kill()}catch{};throw "Process timeout: $File"}
  if($p.ExitCode -ne 0){throw "Process failed: $File ($($p.ExitCode))"}
  if(Test-Path (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt")){throw 'Native smoke diagnostic'}
}
function Remove-App($item){
  if((Hash $item.exe) -cne $item.hash){throw 'Refuse removal of unverified application'}
  $p=Start-Process -FilePath $item.uninstaller -ArgumentList '/S' -Wait -PassThru
  if($p.ExitCode -ne 0){throw "Uninstaller failed: $($p.ExitCode)"}
  $until=[DateTime]::UtcNow.AddSeconds(30)
  do{
    if(!(Test-Path -LiteralPath $item.exe) -and @(Entries|Where-Object{$_.PSPath -eq $item.registry}).Count -eq 0){return}
    Start-Sleep -Milliseconds 500
  }while([DateTime]::UtcNow -lt $until)
  throw 'Incomplete registered uninstall'
}
function Same-Identity($a,$b){if($a.root -ine $b.root -or $a.registry -ine $b.registry){throw 'Changed install identity'}}
function Prior-Setup([string]$Role){
  $record=$stage.prior.$Role
  $path=Join-Path $evidence ("prior/"+$Role+".exe")
  if((Hash $path) -cne $record.setup_sha256){throw 'Wrong prior Setup'}
  return $path
}
function Smoke($item,[bool]$Both=$false){
  Run-Checked $item.exe '--smoke-test'
  if($Both){Run-Checked $item.exe '--smoke-test --smoke-rtl-first'}
}
$docRoot=Join-Path $env:RUNNER_TEMP ('mano-upgrade-docs-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $docRoot|Out-Null
$docs=@{}
foreach($pair in @(@('original.rtl','AC <- 0'),@('original.asm','CLA'),@('original.mano','{"format":"mano-project","version":1,"kind":"rtl","payload":"AC <- 0"}'))){
  $p=Join-Path $docRoot $pair[0];[IO.File]::WriteAllText($p,$pair[1],[Text.UTF8Encoding]::new($false));$docs[$p]=Hash $p
}
function Check-Docs{foreach($p in $docs.Keys){if((Hash $p) -cne $docs[$p]){throw 'External synthetic document changed'}}}
$report=[ordered]@{schema=1;channel=$stage.channel;version=$stage.version;setup_sha256=$clean.setup_sha256;exe_sha256=$stage.exe_sha256;phase='preflight';prior_smoke=$false;in_place_upgrade=$false;upgraded_smoke=$false;candidate_removed=$false;rollback_verified=$false;external_synthetic_documents_preserved=$false;sampled_settings_preservation_verified=$false;unsaved_draft_preservation_verified=$false;interactive_save_as_performed=$false;stable_coexistence_verified=$false;physical_disconnected_verified=$false;publication_approved=$false;automatic_install_approved=$false;completed=$false}
$guid='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
function Runtime-Snapshot{
  $values=@()
  foreach($key in @("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$guid")){
    $p=Get-ItemProperty -LiteralPath $key -Name pv -ErrorAction SilentlyContinue
    if($p -and $p.pv -match '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' -and $p.pv -match '[1-9]'){$values+= [ordered]@{key=$key;pv=$p.pv}}
  }
  return ,$values
}
try{
  if(@(Entries).Count -ne 0){throw 'Expected empty registered app state after clean review'}
  $before=Runtime-Snapshot
  if($before.Count -lt 1){throw 'Existing Runtime required'}
  $report.runtime_before=$before
  $stableProduct='Mano Studio Gen2';$betaProduct='Mano Studio Gen2 Beta'
  $stable=$null
  if($stage.channel -ceq 'beta'){
    $report.phase='install-stable-peer'
    Run-Checked (Prior-Setup 'stable') '/S'
    $stable=Find-App $stableProduct '1.0.0' $stage.prior.stable.exe_sha256
    Smoke $stable
    $product=$betaProduct;$role='beta1';$oldVersion='1.1.0-beta.1'
  }else{$product=$stableProduct;$role='stable';$oldVersion='1.0.0'}
  $oldHash=$stage.prior.$role.exe_sha256
  $report.phase='install-prior'
  Run-Checked (Prior-Setup $role) '/S'
  $previous=Find-App $product $oldVersion $oldHash
  Smoke $previous
  $report.prior_smoke=$true
  Check-Docs
  $count=if($stable){2}else{1}
  if(@(Entries).Count -ne $count){throw 'Unexpected registered app count'}
  $report.phase='upgrade'
  Run-Checked $setup '/S'
  $next=Find-App $product $stage.version $stage.exe_sha256
  Same-Identity $previous $next
  if(@(Entries).Count -ne $count){throw 'Upgrade changed registration count'}
  $report.in_place_upgrade=$true
  Smoke $next $true
  $report.upgraded_smoke=$true
  Check-Docs
  if($stable){$peer=Find-App $stableProduct '1.0.0' $stage.prior.stable.exe_sha256;Same-Identity $stable $peer}
  $report.phase='remove-candidate'
  Remove-App $next
  $report.candidate_removed=$true
  Check-Docs
  if($stable){$peer=Find-App $stableProduct '1.0.0' $stage.prior.stable.exe_sha256;Same-Identity $stable $peer;Smoke $peer}
  $report.phase='rollback'
  Run-Checked (Prior-Setup $role) '/S'
  $restored=Find-App $product $oldVersion $oldHash
  Same-Identity $previous $restored
  Smoke $restored
  $report.rollback_verified=$true
  Check-Docs
  Remove-App $restored
  if($stable){
    $peer=Find-App $stableProduct '1.0.0' $stage.prior.stable.exe_sha256
    Same-Identity $stable $peer;Smoke $peer
    $report.stable_coexistence_verified=$true
    Remove-App $peer
  }
  if(@(Entries).Count -ne 0){throw 'Unexpected final registered entries'}
  Check-Docs
  $report.external_synthetic_documents_preserved=$true
  $report.runtime_after=Runtime-Snapshot
  if(($before|ConvertTo-Json -Compress) -cne ($report.runtime_after|ConvertTo-Json -Compress)){throw 'Runtime registration changed during review'}
  $report.phase='complete';$report.completed=$true
  Write-Host "PASS: exact alternate Setup in-place upgrade, manual rollback, external documents and registered cleanup"
}catch{
  $report.failure=$_.Exception.Message
  throw
}finally{
  $report|ConvertTo-Json -Depth 8|Set-Content (Join-Path $evidence 'runtime-required-upgrade.json') -Encoding utf8
}
