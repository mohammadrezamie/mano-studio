param([Parameter(Mandatory=$true)][string]$Source,[Parameter(Mandatory=$true)][string]$Evidence)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$source=(Resolve-Path $Source).Path
$evidence=(Resolve-Path $Evidence).Path
$tauri=Join-Path $source 'nextgen/desktop/src-tauri'
$stage=Get-Content (Join-Path $evidence 'stage.json') -Raw | ConvertFrom-Json
$exe=Join-Path $tauri 'target/release/mano-studio-gen2.exe'
function Hash([string]$Path){(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
if((Hash $exe) -cne $stage.exe_sha256){throw 'Original executable changed'}
$report=[ordered]@{schema=1;channel=$stage.channel;version=$stage.version;phase='preflight';original_exe_sha256=$stage.exe_sha256;publication_approved=$false;automatic_install_approved=$false;offline_missing_runtime_verified=$false;physical_disconnected_verified=$false;runtime_redistributable_absent=$false;native_smoke=$false;uninstall=$false;completed=$false}
$guid='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
function Runtime-Registration {
    $values=@()
    foreach($key in @("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$guid","HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$guid")){
        $p=Get-ItemProperty -LiteralPath $key -Name pv -ErrorAction SilentlyContinue
        if($p -and $p.pv -match '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' -and $p.pv -match '[1-9]'){$values+= [ordered]@{key=$key;pv=$p.pv}}
    }
    return ,$values
}
function Run-Checked([string]$File,[string]$Arguments,[int]$Timeout=90000){
    $p=Start-Process -FilePath $File -ArgumentList $Arguments -PassThru
    if(!$p.WaitForExit($Timeout)){try{$p.Kill()}catch{};throw "Process timeout: $File"}
    return $p
}
$product=if($stage.channel -ceq 'stable'){'Mano Studio Gen2'}else{'Mano Studio Gen2 Beta'}
$regPaths=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKCU:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
function Entries {@(Get-ItemProperty $regPaths -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -like 'Mano Studio Gen2*'})}
$profileRoot=[IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\')+'\'
$installed=Join-Path $env:LOCALAPPDATA $product
$docRoot=Join-Path $env:RUNNER_TEMP ('mano-runtime-docs-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $docRoot | Out-Null
$docs=@{}
foreach($pair in @(@('original.rtl','AC <- 0'),@('original.asm','CLA'),@('original.mano','{"format":"mano-project","version":1,"kind":"rtl","payload":"AC <- 0"}'))){
  $file=Join-Path $docRoot $pair[0]
  [IO.File]::WriteAllText($file,$pair[1],[Text.UTF8Encoding]::new($false))
  $docs[$file]=Hash $file
}
function Check-Docs{foreach($file in $docs.Keys){if((Hash $file) -cne $docs[$file]){throw 'External synthetic document changed'}}}
try{
    $before=Runtime-Registration
    if($before.Count -lt 1){throw 'Existing runtime required; do not install it for this review'}
    $report.runtime_before=$before
    $report.phase='verify-package'
    if((Hash $exe) -cne $stage.exe_sha256){throw 'Bundler patched the application executable'}
    $setups=@(Get-ChildItem (Join-Path $tauri 'target/release/bundle/nsis') -File -Filter '*setup.exe')
    if($setups.Count -ne 1){throw 'Expected one alternate Setup'}
    $setup=$setups[0]
    if($setup.Length -ge 64MB -or $setup.Length -ge $stage.original_setup_bytes){throw 'Unexpected Setup size'}
    if((Get-AuthenticodeSignature $setup.FullName).Status.ToString() -cne 'NotSigned'){throw 'Unexpected signature state'}
    $report.setup_sha256=Hash $setup.FullName
    $report.setup_bytes=$setup.Length
    $report.original_setup_bytes=$stage.original_setup_bytes
    $scripts=@(Get-ChildItem (Join-Path $tauri 'target') -Recurse -File -Filter 'installer.nsi' | Where-Object{(Get-Content $_.FullName -Raw) -match 'Function ManoRequireSystemRuntime'})
    if($scripts.Count -ne 1){throw 'Expected exact rendered runtime guard'}
    $text=Get-Content $scripts[0].FullName -Raw
    $cfg=Get-Content (Join-Path $tauri 'tauri.conf.json') -Raw | ConvertFrom-Json
    if($cfg.bundle.windows.webviewInstallMode.type -cne 'skip'){throw 'Runtime-required config changed'}
    if($text -match 'NSISdl::download|install_webview2:|update_webview:|MicrosoftEdgeWebView2RuntimeInstaller\.exe|MicrosoftEdgeWebview2Setup\.exe' -or $text -notmatch 'INSTALLWEBVIEW2MODE ""'){throw 'Runtime acquisition path or wrong mode'}
    if(([regex]::Matches($text,'Call ManoRequireSystemRuntime')).Count -ne 4){throw 'Missing early/runtime/install/maintenance guard'}
    $report.rendered_template_sha256=Hash $scripts[0].FullName
    $seven=Join-Path $env:ProgramFiles '7-Zip/7z.exe'
    if(!(Test-Path -LiteralPath $seven)){$seven=(Get-Command 7z.exe -ErrorAction Stop).Source}
    $listing=& $seven l -slt $setup.FullName
    if($LASTEXITCODE -ne 0){throw 'Cannot inspect NSIS archive'}
    $listing | Set-Content (Join-Path $evidence 'nsis-listing.txt')
    if(($listing -join [Environment]::NewLine) -match '(?i)Path = .*?(MicrosoftEdgeWebView2RuntimeInstaller|MicrosoftEdgeWebview2Setup|msedgewebview2|WebView2Loader\.dll)'){throw 'Unexpected runtime file member'}
    $report.runtime_redistributable_absent=$true
    $report.phase='predicate-fixture'
    $compiler=Join-Path $env:LOCALAPPDATA 'tauri/NSIS/makensis.exe'
    if(!(Test-Path -LiteralPath $compiler)){throw 'Expected exact Tauri NSIS compiler path'}
    Push-Location $evidence
    try{
      & $compiler '/V2' 'runtime-predicate-fixture.nsi'
      if($LASTEXITCODE -ne 0){throw 'Synthetic version predicate compile failed'}
      $fixture=Join-Path $evidence 'runtime-predicate-fixture.exe'
      $cases=@()
      foreach($pv in @('','0.0.0.0','0.0.0.00','1','1.2.3','1.2.3.4.5','1..2.3','1.2.x.4','-1.2.3.4','1.2.3.','0.0.0.1','141.0.1.2')){
        $expected=if($pv -in @('0.0.0.1','141.0.1.2')){0}else{3}
        $p=Run-Checked $fixture ('/S /PV='+$pv)
        if($p.ExitCode -ne $expected){throw "Version predicate mismatch: $pv ($($p.ExitCode))"}
        $cases+= [ordered]@{value=$pv;expected=$expected;actual=$p.ExitCode}
      }
      $report.predicate_cases=$cases
    }finally{Pop-Location}
    $report.phase='install'
    if((Test-Path -LiteralPath $installed) -or @(Entries).Count -ne 0){throw 'Disposable profile already contains a Mano installation'}
    $p=Run-Checked $setup.FullName '/S'
    if($p.ExitCode -ne 0){throw "Review Setup install failed: $($p.ExitCode)"}
    $rows=@(Entries | Where-Object {$_.DisplayName -ceq $product -or $_.DisplayName -ceq ($product+' '+$stage.version)})
    if($rows.Count -ne 1 -or $rows[0].DisplayVersion -cne $stage.version){throw 'Wrong or ambiguous registered version'}
    $registered=(Resolve-Path -LiteralPath ([string]$rows[0].InstallLocation).Trim('"')).Path
    if(!$registered.StartsWith($profileRoot,[StringComparison]::OrdinalIgnoreCase) -or $registered -cne $installed){throw 'Unexpected registered application directory'}
    $reg=$rows[0].PSPath
    $app=Join-Path $registered 'mano-studio-gen2.exe'
    $uninstaller=Join-Path $registered 'uninstall.exe'
    foreach($path in @($registered,$app,$uninstaller)){if((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse point rejected'}}
    Check-Docs
    if((Hash $app) -cne $stage.exe_sha256){throw 'Installed app differs from frozen executable'}
    $installedNotices=Join-Path $installed 'notices'
    $stagedNotices=Join-Path $tauri 'notices'
    $stagedFiles=@(Get-ChildItem $stagedNotices -Recurse -File)
    if(@(Get-ChildItem $installedNotices -Recurse -File).Count -ne $stagedFiles.Count -or $stagedFiles.Count -ne $stage.notice_files){throw 'Notice count mismatch'}
    foreach($f in $stagedFiles){
      $rel=[IO.Path]::GetRelativePath($stagedNotices,$f.FullName)
      if((Hash $f.FullName) -cne (Hash (Join-Path $installedNotices $rel))){throw "Notice differs: $rel"}
    }
    $report.installed_exe_sha256=Hash $app
    $report.notice_files=$stagedFiles.Count
    $report.phase='native-smoke'
    foreach($arg in @('--smoke-test','--smoke-test --smoke-rtl-first')){
      $p=Run-Checked $app $arg
      if($p.ExitCode -ne 0 -or (Test-Path (Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$($p.Id).txt"))){throw "Native smoke failed: $arg"}
    }
    $report.native_smoke=$true
    $report.phase='uninstall'
    $p=Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    $report.uninstall_exit=$p.ExitCode
    if($p.ExitCode -ne 0){throw "Uninstaller returned $($p.ExitCode)"}
    $until=[DateTime]::UtcNow.AddSeconds(30)
    do{
      $remaining=@(Entries|Where-Object {$_.PSPath -eq $reg})
      if(!(Test-Path -LiteralPath $app) -and $remaining.Count -eq 0){$report.uninstall=$true;break}
      Start-Sleep -Milliseconds 500
    }while([DateTime]::UtcNow -lt $until)
    if(!$report.uninstall){throw 'Registered uninstall incomplete after bounded wait'}
    Check-Docs
    $report.external_synthetic_documents_preserved=$true
    $report.runtime_after=Runtime-Registration
    if(($report.runtime_before|ConvertTo-Json -Compress) -cne ($report.runtime_after|ConvertTo-Json -Compress)){throw 'Runtime registration changed during review (may be independent system update)'}
    $report.phase='complete';$report.completed=$true
    Write-Host "PASS: exact existing application rebundled without runtime, installed, launched and removed"
} catch {
    $report.failure=$_.Exception.Message
    throw
} finally {
    $report|ConvertTo-Json -Depth 8|Set-Content (Join-Path $evidence 'runtime-required-result.json') -Encoding utf8
}
