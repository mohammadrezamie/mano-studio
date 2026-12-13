# Operator-driven acceptance of a production-reviewed offline Setup.
# Never run on an ordinary workstation. Does not accept any legal terms.
[CmdletBinding()]
param(
 [Parameter(Mandatory)][string]$Manifest,
 [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{64}$')][string]$ManifestSha256,
 [Parameter(Mandatory)][string]$Setup,
 [Parameter(Mandatory)][ValidateSet('present','absent')][string]$InitialRuntime,
 [Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_.-]{8,100}$')][string]$SnapshotId,
 [Parameter(Mandatory)][string]$Evidence,
 [Parameter(Mandatory)][ValidateSet('DISPOSABLE-OFFLINE-GUEST')][string]$GuestConfirmation
)
$ErrorActionPreference='Stop'
function Hash([string]$Path){(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
function AssertLocalPath([string]$Path){
 $p=[IO.Path]::GetFullPath($Path)
 if($p -notmatch '^[A-Za-z]:\\'){throw 'Expected local drive path'}
 $item=Get-Item -LiteralPath $p -Force
 while($item){
  if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point in local path'}
  if($item -is [IO.FileInfo]){$item=$item.Directory}else{$item=$item.Parent}
 }
}
function LocalFile([string]$Path){
 $p=(Resolve-Path -LiteralPath $Path).Path
 if($p -notmatch '^[A-Za-z]:\\' -or !(Test-Path -LiteralPath $p -PathType Leaf) -or ((Get-Item -LiteralPath $p).Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Expected regular local file'}
 AssertLocalPath $p
 return $p
}
if($env:OS -cne 'Windows_NT' -or ![Environment]::Is64BitProcess -or $env:PROCESSOR_ARCHITECTURE -cne 'AMD64'){throw 'Windows x64 PowerShell required'}
if($env:GITHUB_ACTIONS -or $env:RUNNER_ENVIRONMENT){throw 'Use a separately prepared disposable guest'}
$machine=Get-CimInstance Win32_ComputerSystem
if(($machine.Manufacturer+' '+$machine.Model) -notmatch 'Virtual Machine|VMware|VirtualBox|QEMU|KVM|Parallels'){throw 'Recognized disposable VM required'}
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$principal=[Security.Principal.WindowsPrincipal]::new($identity)
if($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -or @($identity.Groups | Where-Object {$_.Value -eq 'S-1-5-32-544'}).Count){throw 'Standard non-administrator account required'}
foreach($var in @('WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS','WEBVIEW2_USER_DATA_FOLDER','WEBVIEW2_BROWSER_EXECUTABLE_FOLDER','WEBVIEW2_RELEASE_CHANNEL_PREFERENCE')){
 if([Environment]::GetEnvironmentVariable($var)){throw "WebView2 override detected: $var"}
}
$manifestPath=LocalFile $Manifest
if((Get-Item -LiteralPath $manifestPath).Length -gt 32768 -or (Hash $manifestPath) -cne $ManifestSha256){throw 'Manifest identity mismatch'}
$m=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if($m.schema -ne 1 -or $m.scope -cne 'operator-reviewed-production-offline-guest' -or $m.production_agreement_reviewed -isnot [bool] -or !$m.production_agreement_reviewed -or $m.manual_guest_test_authorized -isnot [bool] -or !$m.manual_guest_test_authorized -or $m.publication_approved -isnot [bool] -or $m.publication_approved){throw 'Missing separate production agreement and manual guest review record'}
if($m.review_reference -notmatch '^https://github\.com/mohammadrezamie/mano-studio/(issues|pull)/[1-9][0-9]*$'){throw 'Expected separate review record reference'}
if($m.channel -cnotin @('stable','beta') -or $m.version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+(-beta\.[1-9][0-9]*)?$' -or ($m.channel -eq 'beta') -ne ($m.version -match '-beta\.')){throw 'Wrong channel/version'}
if($m.version -in @('1.0.0','1.1.0-beta.1','1.1.0-beta.2')){throw 'Historical release tags cannot be reused'}
foreach($key in @('setup_sha256','exe_sha256','runtime_sha256','agreement_sha256')){if($m.$key -cnotmatch '^[0-9a-f]{64}$'){throw "Invalid $key"}}
foreach($key in @('candidate_head','source_tree')){if($m.$key -cnotmatch '^[0-9a-f]{40}$'){throw "Invalid $key"}}
if($m.candidate_artifact_id -isnot [long] -and $m.candidate_artifact_id -isnot [int]){throw 'Invalid artifact ID'}
if($m.candidate_artifact_id -le 0 -or $m.native_package_assertion -isnot [bool]){throw 'Invalid candidate metadata'}
$setupPath=LocalFile $Setup
if((Hash $setupPath) -cne $m.setup_sha256 -or (Get-Item -LiteralPath $setupPath).Length -lt 100MB){throw 'Setup identity or bundled size mismatch'}
$evidencePath=[IO.Path]::GetFullPath($Evidence)
if(Test-Path -LiteralPath $evidencePath){throw 'Evidence already exists'}
if($evidencePath -notmatch '^[A-Za-z]:\\' -or !(Test-Path -LiteralPath (Split-Path $evidencePath -Parent) -PathType Container)){throw 'Local evidence parent required'}
AssertLocalPath (Split-Path $evidencePath -Parent)
$guid='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$runtimePaths=@("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\Software\Microsoft\EdgeUpdate\Clients\$guid","HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid")
$roots=@(
 [ordered]@{scope='machine';path=$env:ProgramFiles},
 [ordered]@{scope='machine';path=[Environment]::GetFolderPath('ProgramFilesX86')},
 [ordered]@{scope='user';path=$env:LOCALAPPDATA}
)
if(@($roots|Where-Object {!$_.path}).Count -or @($roots|ForEach-Object {$_.path}|Sort-Object -Unique).Count -ne 3){throw 'Expected distinct machine and user runtime roots'}
function RuntimeSnapshot {
 $registrations=@()
 foreach($key in $runtimePaths){
  if(Test-Path -LiteralPath $key){
   $v=(Get-ItemProperty -LiteralPath $key -ErrorAction Stop).pv
   if($v){
    if($v -notmatch '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'){throw 'Malformed runtime registration'}
    $parsed=[version]$v
    if($parsed -gt [version]'0.0.0.0'){$registrations += [ordered]@{key=$key;version=[string]$parsed}}
   }
  }
 }
 $binaries=@();$directories=0
 foreach($root in $roots){
  $dir=Join-Path $root.path 'Microsoft\EdgeWebView\Application'
  if(Test-Path -LiteralPath $dir){
   AssertLocalPath $dir
   $directories++
   foreach($version in @(Get-ChildItem -LiteralPath $dir -Directory | Sort-Object Name)){
    $exe=Join-Path $version.FullName 'msedgewebview2.exe'
    if(Test-Path -LiteralPath $exe -PathType Leaf){
     if((Get-Item -LiteralPath $exe).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Runtime executable reparse point'}
     AssertLocalPath $exe
     if($version.Name -notmatch '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'){throw 'Malformed runtime executable version directory'}
     $binaries += [ordered]@{root=$root.path;scope=$root.scope;version=$version.Name;sha256=(Hash $exe);last_write_utc=(Get-Item -LiteralPath $exe).LastWriteTimeUtc.ToString('o')}
    }
   }
  }
 }
 return [ordered]@{registrations=$registrations;binaries=$binaries;directories=$directories}
}
function SameRuntime($a,$b){return (($a|ConvertTo-Json -Depth 8 -Compress) -ceq ($b|ConvertTo-Json -Depth 8 -Compress))}
function AssertRuntime($s){
 if(!$s.registrations.Count -or !$s.binaries.Count){throw 'Registered runtime and actual binary required'}
 # Reviewed x64 NSIS selector uses the first two registry views, machine first.
 $selected=@($s.registrations|Where-Object {$_.key -ieq $runtimePaths[0]})
 $machine=$true
 if(!$selected.Count){$selected=@($s.registrations|Where-Object {$_.key -ieq $runtimePaths[1]});$machine=$false}
 if($selected.Count -ne 1){throw 'No eligible x64 installer runtime registration'}
 $v=$selected[0].version
 $scope=if($machine){'machine'}else{'user'}
 $matching=@($s.binaries|Where-Object {$_.version -ceq $v -and $_.scope -ceq $scope})
 if(!$matching.Count){throw 'Selected runtime registration has no same-scope matching executable'}
}
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries {@(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue|Where-Object {$_.DisplayName -like 'Mano Studio Gen2*'})}
$report=[ordered]@{schema=5;manifest_sha256=$ManifestSha256;channel=$m.channel;version=$m.version;candidate_head=$m.candidate_head;source_tree=$m.source_tree;candidate_artifact_id=$m.candidate_artifact_id;setup_sha256=$m.setup_sha256;expected_exe_sha256=$m.exe_sha256;runtime_sha256=$m.runtime_sha256;agreement_sha256=$m.agreement_sha256;snapshot_id=$SnapshotId;initial_runtime=$InitialRuntime;review_reference=$m.review_reference;vm_manufacturer=$machine.Manufacturer;vm_model=$machine.Model;windows_build=[Environment]::OSVersion.Version.ToString();non_admin_token_observed=$true;network_checks=@();runtime_before=$null;runtime_after_install=$null;runtime_after_uninstall=$null;operator_observed_branch=$null;first_use_operator_reported=$false;installed_exe_sha256=$null;installed_notice_sha256=$null;registered_version=$null;external_fixture_before=$null;external_fixture_after=$null;install_passed=$false;native_smoke_asm_first_passed=$false;native_smoke_rtl_first_passed=$false;uninstall_passed=$false;external_observer_reviewed=$false;publisher_assent_verified=$false;publication_approved=$false;automatic_install_approved=$false;phase='preflight';error=$null}
function Network([string]$stage){
 $active=@(Get-NetAdapter -IncludeHidden -ErrorAction Stop | Where-Object {$_.Status -eq 'Up'})
 $routes=@(Get-NetRoute -ErrorAction Stop | Where-Object {$_.DestinationPrefix -in @('0.0.0.0/0','::/0')})
 $report.network_checks += [ordered]@{stage=$stage;up_adapters=$active.Count;default_routes=$routes.Count}
 if($active.Count -or $routes.Count){throw 'Guest still has active adapter or default route'}
}
function RunObserved([string]$File,[string]$Arguments,[string]$stage,[int]$timeout=900000){
 Network "$stage-before"
 # An empty argument string is intentional for the interactive Setup and first-use UI.
 if($Arguments){$p=Start-Process -FilePath $File -ArgumentList $Arguments -PassThru}else{$p=Start-Process -FilePath $File -PassThru}
 if(!$p.WaitForExit($timeout)){throw "$stage timeout; preserve evidence and discard guest snapshot"}
 Network "$stage-after"
 if($p.ExitCode -ne 0){throw "$stage failed: $($p.ExitCode)"}
 if(Test-Path -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt")){throw 'Native smoke diagnostic exists'}
}
try{
 Network 'preflight'
 if(@(Entries).Count){throw 'Pre-existing Mano installation; use a clean snapshot'}
 $report.runtime_before=RuntimeSnapshot
 if($InitialRuntime -eq 'absent'){
  if($report.runtime_before.registrations.Count -or $report.runtime_before.binaries.Count -or $report.runtime_before.directories){throw 'Runtime or residual runtime directory present'}
 }else{AssertRuntime $report.runtime_before}
 $fixture=Join-Path $env:TEMP ('mano-operator-fixture-'+[Guid]::NewGuid().ToString('N')+'.rtl')
 [IO.File]::WriteAllText($fixture,'AC <- 0',[Text.UTF8Encoding]::new($false))
 $report.external_fixture_before=Hash $fixture
 $report.phase='install'
 Write-Host 'The operator must personally review the approved agreement and choose whether to continue. No automation accepts it.'
 Write-Host 'Open Setup details and preserve the prerequisite branch observation. Do not select automatic launch at Finish.'
 RunObserved $setupPath '' 'install'
 $report.runtime_after_install=RuntimeSnapshot
 AssertRuntime $report.runtime_after_install
 if($InitialRuntime -eq 'present' -and !(SameRuntime $report.runtime_before $report.runtime_after_install)){throw 'Existing runtime snapshot changed'}
 $branch=Read-Host 'Type SKIPPED or INSTALLED only if you personally observed that branch in Setup details; otherwise type UNKNOWN'
 $expected=if($InitialRuntime -eq 'present'){'SKIPPED'}else{'INSTALLED'}
 if($branch -cne $expected){throw 'Expected prerequisite branch not independently observed by operator'}
 $report.operator_observed_branch=$branch
 $rows=@(Entries)
 $name=if($m.channel -ceq 'stable'){'Mano Studio Gen2'}else{'Mano Studio Gen2 Beta'}
 if($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $m.version -or $rows[0].DisplayName -cnotin @($name,($name+' '+$m.version))){throw 'Wrong registered installation'}
 $path=(Resolve-Path -LiteralPath ([string]$rows[0].InstallLocation).Trim('"')).Path
 $expectedPath=Join-Path $env:LOCALAPPDATA $name
 if(![string]::Equals($path,$expectedPath,[StringComparison]::OrdinalIgnoreCase)){throw 'Unexpected registered install path'}
 $exe=LocalFile (Join-Path $path 'mano-studio-gen2.exe')
 $uninstall=LocalFile (Join-Path $path 'uninstall.exe')
 $notice=LocalFile (Join-Path $path 'notices/Evergreen-Agreement.txt')
 $report.installed_exe_sha256=Hash $exe
 $report.installed_notice_sha256=Hash $notice
 if($report.installed_exe_sha256 -cne $m.exe_sha256 -or $report.installed_notice_sha256 -cne $m.agreement_sha256){throw 'Installed app or agreement identity mismatch'}
 $report.registered_version=[string]$rows[0].DisplayVersion
 $report.install_passed=$true
 $report.phase='first-use'
 Write-Host 'Review first-use terms yourself. If you choose to proceed, open RTL, translate AC <- 0 to CLA, then close the app. Preserve screenshots externally.'
 RunObserved $exe '' 'first-use'
 if((Read-Host 'Type FIRST-USE-CLA only if you personally completed the normal workspace translation') -cne 'FIRST-USE-CLA'){throw 'First-use observation incomplete'}
 $report.first_use_operator_reported=$true
 $report.phase='native-smoke'
 $argsText=if($m.native_package_assertion){'--smoke-test --smoke-expect-package=nsis-registered'}else{'--smoke-test'}
 RunObserved $exe $argsText 'native-smoke-asm-first' 300000
 $report.native_smoke_asm_first_passed=$true
 RunObserved $exe ($argsText+' --smoke-rtl-first') 'native-smoke-rtl-first' 300000
 $report.native_smoke_rtl_first_passed=$true
 $report.phase='uninstall'
 RunObserved $uninstall '/S' 'uninstall' 300000
 $deadline=[DateTime]::UtcNow.AddSeconds(30)
 do{if(!(Test-Path -LiteralPath $exe) -and @(Entries).Count -eq 0){break};Start-Sleep -Milliseconds 500}while([DateTime]::UtcNow -lt $deadline)
 if((Test-Path -LiteralPath $exe) -or @(Entries).Count){throw 'Uninstall incomplete'}
 $report.runtime_after_uninstall=RuntimeSnapshot
 if(!(SameRuntime $report.runtime_after_install $report.runtime_after_uninstall)){throw 'Shared runtime changed on Mano uninstall'}
 $report.uninstall_passed=$true
 Network 'complete'
 $report.external_fixture_after=Hash $fixture
 if($report.external_fixture_before -cne $report.external_fixture_after){throw 'External fixture changed'}
 $report.phase='complete'
}catch{$report.error=$_.Exception.Message}finally{
 $data=[Text.UTF8Encoding]::new($false).GetBytes(($report|ConvertTo-Json -Depth 10))
 $stream=[IO.File]::Open($evidencePath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 try{$stream.Write($data,0,$data.Length)}finally{$stream.Dispose()}
}
if($report.phase -cne 'complete'){throw 'Acceptance incomplete; preserve report and discard guest'}
Write-Host 'Operator report complete; external observer review, legal approval and exact release approval are separate.'
