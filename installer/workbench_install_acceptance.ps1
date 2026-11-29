param(
  [Parameter(Mandatory)][string]$Setup,
  [Parameter(Mandatory)][string]$ExpectedHash,
  [Parameter(Mandatory)][string]$ExpectedApplicationHash,
  [Parameter(Mandatory)][string]$PreviousSetup,
  [Parameter(Mandatory)][string]$PreviousHash,
  [string]$PreviousApplicationHash,
  [string]$ExpectedPreviousVersion,
  [string]$ExpectedVersion,
  [Parameter(Mandatory)][ValidateSet('isolated-path','pre-equipped')][string]$Profile,
  [switch]$RequireNativeTlsCleanup,
  [switch]$RequireCrossVersionUpgrade,
  [switch]$CheckHostDllCleanup
)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows' -or !$env:RUNNER_TEMP) {throw 'Disposable Windows Actions runner required'}
if (!$PreviousApplicationHash) {throw 'An exact baseline application hash is required'}
if ($RequireCrossVersionUpgrade -and (!$ExpectedPreviousVersion -or !$ExpectedVersion)) {throw 'Expected versions are required for a cross-version upgrade test'}
$setupPath=(Resolve-Path -LiteralPath $Setup).Path
if ((Get-FileHash -LiteralPath $setupPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $ExpectedHash) {throw 'Wrong exact installer'}
$previousPath=(Resolve-Path -LiteralPath $PreviousSetup).Path
if ((Get-FileHash -LiteralPath $previousPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $PreviousHash) {throw 'Wrong baseline installer'}
$target=Join-Path $env:RUNNER_TEMP ('Mano Acceptance '+[Guid]::NewGuid().ToString('N'))
$userFile=Join-Path $env:RUNNER_TEMP ('mano-user-'+[Guid]::NewGuid().ToString('N')+'.rtl')
$reportDir=Join-Path $PWD 'native-evidence'
New-Item -ItemType Directory -Force $reportDir | Out-Null
$reg='HKCU:\Software\ManoStudio\ManoStudio'
$uninstallReg='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ManoStudio.Desktop_is1'
$uninstallAttempted=$false
$vcRuntimeFiles=@('MSVCP140.dll','MSVCP140_1.dll','MSVCP140_2.dll','VCRUNTIME140.dll','VCRUNTIME140_1.dll')
$legacyTlsFiles=@(
  '_internal\libcrypto-3-x64.dll'
  '_internal\libcrypto-3.dll'
  '_internal\libssl-3-x64.dll'
  '_internal\libssl-3.dll'
  '_internal\_hashlib.pyd'
  '_internal\_ssl.pyd'
  '_internal\PySide6\plugins\tls\qopensslbackend.dll'
)
if (Test-Path $reg) {throw 'Expected a fresh application settings profile'}
if (Test-Path $target) {throw 'Unexpected installation target'}
$names=@('PATH','PYTHONHOME','PYTHONPATH','QT_PLUGIN_PATH','QT_QPA_PLATFORM_PLUGIN_PATH','QT_QPA_FONTDIR','QML_IMPORT_PATH','QML2_IMPORT_PATH','VIRTUAL_ENV','CONDA_PREFIX','QT_QPA_PLATFORM')
$saved=@{}
foreach($name in $names){$saved[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
function Run-Checked($file,$argsText) {
  $p=Start-Process -FilePath $file -ArgumentList $argsText -PassThru
  if(!$p.WaitForExit(120000)){$p.Kill();throw "Process timed out: $file"}
  if($p.ExitCode -ne 0){throw "Process failed ($($p.ExitCode)): $file"}
}
function Install-Exact($installerPath, $applicationHash, $phase) {
  $argsText='/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /DIR="'+$target+'" /TASKS=""'
  Run-Checked $installerPath $argsText
  $app = Join-Path $target 'ManoStudio.exe'
  $actualHash=(Get-FileHash -LiteralPath $app -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($applicationHash -and $actualHash -ne $applicationHash) {
    throw "$phase installed executable hash $actualHash differs from expected $applicationHash"
  }
  $actualHash
}
function Get-InstalledVersion {
  $entry=Get-ItemProperty -LiteralPath $uninstallReg -ErrorAction Stop
  $version=[string]$entry.DisplayVersion
  if(!$version){throw 'Installed DisplayVersion is missing from the Inno Setup uninstall registry entry'}
  $version
}
function Smoke($phase) {
  $report=Join-Path $reportDir ($phase+'.txt')
  Run-Checked (Join-Path $target 'ManoStudio.exe') ('--smoke-test "'+$report+'"')
  if(!(Test-Path $report) -or (Get-Content -LiteralPath $report -Raw).Trim() -ne 'PASS'){throw "Smoke failed: $phase"}
}
function Find-HostDllFiles {
  if(!(Test-Path -LiteralPath $target)){return}
  Get-ChildItem -LiteralPath $target -Recurse -File | Where-Object {
    $_.Name -like 'api-ms-win-*.dll' -or $_.Name -ieq 'ucrtbase.dll'
  } | ForEach-Object { [System.IO.Path]::GetRelativePath($target, $_.FullName).Replace('\','/') }
}
function Find-LegacyTlsFiles {
  $legacyTlsFiles | Where-Object { Test-Path -LiteralPath (Join-Path $target $_) -PathType Leaf }
}
function Find-AppLocalVCRuntimeFiles {
  if(!(Test-Path -LiteralPath $target)){return}
  Get-ChildItem -LiteralPath $target -Recurse -File | Where-Object {
    $_.Name -in $vcRuntimeFiles
  } | ForEach-Object { [System.IO.Path]::GetRelativePath($target, $_.FullName).Replace('\','/') }
}
try {
  if($Profile -eq 'isolated-path'){
    $env:PATH="$env:SystemRoot\System32;$env:SystemRoot"
    foreach($name in $names){if($name -ne 'PATH'){[Environment]::SetEnvironmentVariable($name,$null,'Process')}}
  }
  $env:QT_QPA_PLATFORM='offscreen'
  $previousInstalledHash=Install-Exact $previousPath $PreviousApplicationHash 'Baseline'
  $baselineVersion=Get-InstalledVersion
  if($ExpectedPreviousVersion -and $baselineVersion -ne $ExpectedPreviousVersion){throw "Unexpected baseline version: $baselineVersion"}
  $legacyBefore=@(Find-LegacyTlsFiles)
  $hostBefore=@(Find-HostDllFiles)
  if($RequireNativeTlsCleanup){
    if($legacyBefore.Count -ne $legacyTlsFiles.Count){throw 'Expected all seven legacy OpenSSL paths in the baseline installation'}
  }else{
    if($legacyBefore.Count){throw 'Baseline native-TLS installation unexpectedly contains legacy OpenSSL files'}
    Smoke 'baseline-install'
  }
  New-Item -Path $reg -Force | Out-Null
  New-ItemProperty -Path $reg -Name 'language' -Value 'fa' -PropertyType String -Force | Out-Null
  Set-Content -LiteralPath $userFile -Value 'AC <- M[100]' -Encoding ascii
  $userHash=(Get-FileHash -LiteralPath $userFile -Algorithm SHA256).Hash
  $null=Install-Exact $setupPath $ExpectedApplicationHash 'Replacement'
  $replacementVersion=Get-InstalledVersion
  if($ExpectedVersion -and $replacementVersion -ne $ExpectedVersion){throw "Unexpected replacement version: $replacementVersion"}
  $crossVersionUpgrade=($baselineVersion -ne $replacementVersion)
  if($RequireCrossVersionUpgrade -and !$crossVersionUpgrade){throw 'Expected a real cross-version upgrade'}
  $legacyAfter=@(Find-LegacyTlsFiles)
  $hostAfter=@(Find-HostDllFiles)
  $vcRuntimeAfter=@(Find-AppLocalVCRuntimeFiles)
  $vcKey='HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64'
  $vcInstalled=Get-ItemProperty -LiteralPath $vcKey -ErrorAction Stop
  $vcRuntimeVersion=[version](([string]$vcInstalled.Version).TrimStart('v'))
  if($vcRuntimeVersion -lt [version]'14.51.36247.0'){throw "Required Microsoft VC runtime missing or too old: $vcRuntimeVersion"}
  if($vcRuntimeAfter.Count){throw "New installation bundled Microsoft CRT files instead of using the system prerequisite: $($vcRuntimeAfter -join ', ')"}
  # Never launch an upgraded installation if it still contains obsolete TLS runtime files.
  if(!$legacyAfter.Count -and (!$CheckHostDllCleanup -or !$hostAfter.Count)){Smoke 'workbench-replacement'}
  if((Get-ItemProperty -Path $reg -Name language).language -ne 'fa'){throw 'Settings not preserved'}
  if((Get-FileHash -LiteralPath $userFile -Algorithm SHA256).Hash -ne $userHash){throw 'Document changed'}
  $uninstallAttempted=$true
  Run-Checked (Join-Path $target 'unins000.exe') '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
  if(Test-Path (Join-Path $target 'ManoStudio.exe')){throw 'Uninstall left executable'}
  if((Get-FileHash -LiteralPath $userFile -Algorithm SHA256).Hash -ne $userHash){throw 'Uninstall changed document'}
  $summary=@{
    installer_sha256=$ExpectedHash
    baseline_installer_sha256=$PreviousHash
    baseline_application_sha256=$previousInstalledHash
    application_sha256=$ExpectedApplicationHash
    profile=$Profile
    baseline_version=$baselineVersion
    replacement_version=$replacementVersion
    baseline_install='pass'
    replacement_install='pass'
    settings_preserved=$true
    document_preserved=$true
    uninstall='pass'
    bare_os_verified=$false
    cross_version_upgrade_verified=$crossVersionUpgrade
    interactive_visual_verified=$false
    legacy_tls_files_before=$legacyBefore
    legacy_tls_files_after=$legacyAfter
    vc_runtime_version=$vcRuntimeVersion.ToString()
    app_local_vc_runtime_files_after=$vcRuntimeAfter
    host_dll_files_before=$hostBefore
    host_dll_files_after=$hostAfter
    host_dll_cleanup_verified=($CheckHostDllCleanup.IsPresent -and !$hostAfter.Count)
    replacement_runtime_smoke=if($legacyAfter.Count -or ($CheckHostDllCleanup -and $hostAfter.Count)){'skipped due to leftover libraries'}else{'pass'}
  }
  $summary | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $reportDir 'summary.json')
  if($legacyAfter.Count){throw "Replacement left obsolete app-private TLS files: $($legacyAfter -join ', ')"}
  if($CheckHostDllCleanup -and $hostAfter.Count){throw "Replacement left Windows host DLL copies: $($hostAfter -join ', ')"}
} finally {
  foreach($name in $names){[Environment]::SetEnvironmentVariable($name,$saved[$name],'Process')}
  if(!$uninstallAttempted -and (Test-Path (Join-Path $target 'unins000.exe'))){
    try { Run-Checked (Join-Path $target 'unins000.exe') '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' }
    catch { Write-Warning "Best-effort cleanup failed: $_" }
  }
}
