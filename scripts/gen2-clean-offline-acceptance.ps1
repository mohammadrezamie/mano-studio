# Windows x64 disposable guest only. Never removes WebView2 or changes network settings.
[CmdletBinding()]
param(
 [Parameter(Mandatory)][ValidateSet('stable','beta')][string]$Channel,
 [Parameter(Mandatory)][string]$Setup,
 [Parameter(Mandatory)][string]$Evidence,
 [Parameter(Mandatory)][ValidateSet('DISPOSABLE-OFFLINE-GUEST')][string]$GuestConfirmation
)
$ErrorActionPreference='Stop'
$specs=@{
 stable=@{version='1.0.1';name='Mano Studio Gen2';head='3a75c796d972e60a9c43f4604350f97c568194df';tree='a4955f35a93b4422ff44e768e7018fa68a9bfa61';artifact=16645148990;setup='c32983187959a8613ccf6da0966198f4e8297c7f61e2a5fde9c22af32f3748f4';exe='7f4f1e954e8f643a70aa130483f022dcea5701b3ee59e2c22294de7aab0af174'}
 beta=@{version='1.1.0-beta.2';name='Mano Studio Gen2 Beta';head='ed8e2752e3795ece254f13d7ff075404ea9ec755';tree='4b95dc9184072e8eda75de9a4e059e3e5fe31c1a';artifact=16644522670;setup='b6b5c28b2947e5ce77ba257ba962b17f63d038f3390f3b9f5e160fa07c8dfef9';exe='0c6e339ad88da6419c75a2f8ed5b41ad1dffba5989f72d17ab88c99744d25ca7'}
}
$spec=$specs[$Channel]
function Hash([string]$Path){(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
if($env:OS -cne 'Windows_NT' -or ![Environment]::Is64BitProcess -or $env:PROCESSOR_ARCHITECTURE -cne 'AMD64'){throw 'Windows x64 PowerShell required'}
if($env:GITHUB_ACTIONS -or $env:RUNNER_ENVIRONMENT){throw 'Use only a separately prepared disposable guest'}
$machine=Get-CimInstance Win32_ComputerSystem
if(($machine.Manufacturer+' '+$machine.Model) -notmatch 'Virtual Machine|VMware|VirtualBox|QEMU|KVM|Parallels'){throw 'Recognized disposable VM guest required; do not run on the host'}
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$principal=[Security.Principal.WindowsPrincipal]::new($identity)
if($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -or @($identity.Groups | Where-Object {$_.Value -eq 'S-1-5-32-544'}).Count){throw 'Standard guest account required; elevated and filtered administrator tokens are rejected'}
if($env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -or $env:WEBVIEW2_USER_DATA_FOLDER -or $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER){throw 'WebView2 overrides detected'}
$setupPath=(Resolve-Path -LiteralPath $Setup).Path
if((Get-Item -LiteralPath $setupPath).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Setup reparse point rejected'}
if((Hash $setupPath) -cne $spec.setup){throw 'Frozen Setup SHA-256 mismatch'}
$evidencePath=[IO.Path]::GetFullPath($Evidence)
if(Test-Path -LiteralPath $evidencePath){throw 'Evidence already exists'}
if(!(Test-Path -LiteralPath (Split-Path $evidencePath -Parent) -PathType Container)){throw 'Evidence parent must exist'}
$guid='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$runtimePaths=@("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\Software\Microsoft\EdgeUpdate\Clients\$guid","HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid")
function RuntimeVersions {
 foreach($path in $runtimePaths){
  if(Test-Path -LiteralPath $path){
   $v=(Get-ItemProperty -LiteralPath $path -ErrorAction Stop).pv
   if($v){$parsed=$null;if(![version]::TryParse([string]$v,[ref]$parsed)){throw 'Malformed runtime version'};if($parsed -gt [version]'0.0.0.0'){[string]$parsed}}
  }
 }
}
function Assert-Disconnected([string]$Stage) {
 # Read-only observations. Operator must independently disconnect the guest vNIC.
 $active=@(Get-NetAdapter -IncludeHidden -ErrorAction Stop | Where-Object {$_.Status -eq 'Up'})
 $routes=@(Get-NetRoute -ErrorAction Stop | Where-Object {$_.DestinationPrefix -in @('0.0.0.0/0','::/0')})
 $report.network_checks += [ordered]@{stage=$Stage;up_adapters=$active.Count;default_routes=$routes.Count}
 if($active.Count -or $routes.Count){throw 'Guest still has active adapter or default route'}
}
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries {@(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -like 'Mano Studio Gen2*'})}
function Run-Checked([string]$File,[string]$Arguments,[string]$Stage){
 Assert-Disconnected "$Stage-before"
 $p=Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
 if(!$p.WaitForExit(300000)){throw 'Process timeout; discard guest snapshot'}
 Assert-Disconnected "$Stage-after"
 if($p.ExitCode -ne 0){throw "Process failed: $($p.ExitCode)"}
 if(Test-Path -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt")){throw 'Native smoke diagnostic exists'}
}
$report=[ordered]@{
 schema=2;channel=$Channel;candidate_head=$spec.head;source_tree=$spec.tree;candidate_artifact_id=$spec.artifact;setup_sha256=$spec.setup;expected_exe_sha256=$spec.exe
 guest_operator_attested=$true;non_elevated_token=$true;admin_group_absent_from_token=$true;vm_model=$machine.Model;vm_manufacturer=$machine.Manufacturer
 network_checks=@();network_snapshots_only=$true
 windows_build=[Environment]::OSVersion.Version.ToString()
 phase='preflight';runtime_absent_before=$false;runtime_versions_after=@();offline_checks_passed=$false
 installed_exe_sha256=$null;registered_version=$null;runtime_registry_after_verified=$false;native_package_assertion_performed=$false
 external_fixture_sha256_before=$null;external_fixture_sha256_after=$null
 install_passed=$false;native_smoke_passed=$false;uninstall_passed=$false;external_fixture_preserved=$false
 missing_runtime_bootstrap_performed=$false;publication_approved=$false;automatic_install_approved=$false;error=$null
}
try{
 Assert-Disconnected 'preflight'
 if(@(RuntimeVersions).Count){throw 'Runtime already installed; use a different clean guest snapshot'}
 foreach($folder in @($env:ProgramFiles,[Environment]::GetFolderPath('ProgramFilesX86'),$env:LOCALAPPDATA)){
  if(!$folder){throw 'Unknown runtime search location'}
  if(Test-Path -LiteralPath (Join-Path $folder 'Microsoft\EdgeWebView\Application')){throw 'Residual runtime directory exists'}
 }
 if(@(Entries).Count){throw 'Pre-existing Mano installation'}
 $report.runtime_absent_before=$true
 $fixture=Join-Path $env:TEMP ('mano-offline-fixture-'+[Guid]::NewGuid().ToString('N')+'.rtl')
 [IO.File]::WriteAllText($fixture,'AC <- 0',[Text.UTF8Encoding]::new($false))
 $fixtureHash=Hash $fixture
 $report.external_fixture_sha256_before=$fixtureHash
 $report.phase='install'
 Run-Checked $setupPath '/S' 'install'
 $versions=@(RuntimeVersions)
 if(!$versions.Count){throw 'WebView2 registry still missing after Setup'}
 $report.runtime_versions_after=$versions
 $report.runtime_registry_after_verified=$true
 $rows=@(Entries)
 if($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $spec.version -or ($rows[0].DisplayName -cne $spec.name -and $rows[0].DisplayName -cne ($spec.name+' '+$spec.version))){throw 'Wrong registered installation'}
 $row=$rows[0]
 $path=(Resolve-Path -LiteralPath ([string]$row.InstallLocation).Trim('"')).Path
 $profile=[IO.Path]::GetFullPath($env:USERPROFILE).TrimEnd('\')+'\'
 if(!$path.StartsWith($profile,[StringComparison]::OrdinalIgnoreCase)){throw 'Unexpected install location'}
 $exe=Join-Path $path 'mano-studio-gen2.exe'
 $uninstall=Join-Path $path 'uninstall.exe'
 foreach($p in @($path,$exe,$uninstall)){if((Get-Item -LiteralPath $p).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Installed reparse point rejected'}}
 $report.installed_exe_sha256=Hash $exe
 if($report.installed_exe_sha256 -cne $spec.exe){throw 'Installed executable hash mismatch'}
 $report.registered_version=[string]$row.DisplayVersion
 $report.install_passed=$true
 $report.phase='native-smoke'
 if($Channel -ceq 'beta'){
  Run-Checked $exe '--smoke-test --smoke-expect-package=nsis-registered' 'native-smoke'
  $report.native_package_assertion_performed=$true
 }else{
  # Stable 1.0.1 does not implement the extra native package-evidence flag.
  # Registered version/path and exact executable identity are independently checked above.
  Run-Checked $exe '--smoke-test' 'native-smoke'
 }
 $report.native_smoke_passed=$true
 $report.phase='uninstall'
 Run-Checked $uninstall '/S' 'uninstall'
 $deadline=[DateTime]::UtcNow.AddSeconds(30)
 do{if(!(Test-Path -LiteralPath $exe) -and @(Entries).Count -eq 0){break};Start-Sleep -Milliseconds 500}while([DateTime]::UtcNow -lt $deadline)
 if((Test-Path -LiteralPath $exe) -or @(Entries).Count){throw 'Uninstall incomplete'}
 $report.uninstall_passed=$true
 Assert-Disconnected 'complete'
 $report.external_fixture_sha256_after=Hash $fixture
 if($report.external_fixture_sha256_after -cne $fixtureHash){throw 'External fixture changed'}
 $report.external_fixture_preserved=$true
 $report.offline_checks_passed=$true
 $report.missing_runtime_bootstrap_performed=$true
 $report.phase='complete'
}catch{
 $report.error=$_.Exception.Message
}finally{
 $bytes=[Text.UTF8Encoding]::new($false).GetBytes(($report|ConvertTo-Json -Depth 6))
 $stream=[IO.File]::Open($evidencePath,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
 try{$stream.Write($bytes,0,$bytes.Length)}finally{$stream.Dispose()}
}
if($report.phase -cne 'complete'){throw 'Offline acceptance incomplete; preserve evidence and discard guest snapshot'}
Write-Host 'Offline guest checks passed. Separate operator review and release approval remain required.'
