param(
 [Parameter(Mandatory)][string]$Setup,
 [Parameter(Mandatory)][string]$Evidence,
 [Parameter(Mandatory)][ValidateSet('stable','beta')][string]$Channel
)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$setupPath=(Resolve-Path -LiteralPath $Setup).Path
$evidencePath=(Resolve-Path -LiteralPath $Evidence).Path
$cfg=Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json
$expectedName=if($Channel -ceq 'stable'){'Mano Studio Gen2'}else{'Mano Studio Gen2 Beta'}
if($cfg.productName -cne $expectedName -or $cfg.bundle.windows.webviewInstallMode.type -cne 'offlineInstaller'){throw 'Unexpected channel or packaging'}
$prior=Get-Content (Join-Path $evidencePath 'offline-prerequisite-review.json') -Raw | ConvertFrom-Json
$setupHash=(Get-FileHash -LiteralPath $setupPath -Algorithm SHA256).Hash.ToLowerInvariant()
if(!$prior.completed -or $prior.setup_sha256 -cne $setupHash -or !$prior.actual_runtime_member_verified){throw 'Offline prerequisite evidence not bound to this Setup'}
$seven=Join-Path $env:ProgramFiles '7-Zip/7z.exe'
if(!(Test-Path -LiteralPath $seven)){$seven=(Get-Command 7z.exe -ErrorAction Stop).Source}
$listing=& $seven l -slt $setupPath
if($LASTEXITCODE -ne 0){throw 'Cannot inspect Setup'}
$names=@('mano-studio-gen2.exe','Evergreen-Agreement-REVIEW.txt','option-ext-0.2.0.crate')
foreach($name in $names){
 $pattern='(?i)^Path = (?:.*[\\/])?'+[regex]::Escape($name)+'$'
 if(@($listing|Where-Object {$_ -match $pattern}).Count -ne 1){throw "Missing or ambiguous archive member: $name"}
}
$work=Join-Path $env:RUNNER_TEMP ('mano-setup-payload-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
$report=[ordered]@{schema=1;channel=$Channel;version=$cfg.version;product_name=$cfg.productName;identifier=$cfg.identifier;source_checkout=(git rev-parse HEAD);source_tree=(git rev-parse 'HEAD^{tree}');setup_sha256=$setupHash;setup_bytes=(Get-Item -LiteralPath $setupPath).Length;runtime_sha256=$prior.runtime_sha256;runtime_bytes=$prior.runtime_bytes;completed=$false;actual_application_executed=$false;actual_terms_accepted=$false;publication_approved=$false;automatic_install_approved=$false}
try{
 & $seven e $setupPath '-r' '-y' "-o$work" '*mano-studio-gen2.exe' '*Evergreen-Agreement-REVIEW.txt' '*option-ext-0.2.0.crate' | Out-Null
 if($LASTEXITCODE -ne 0){throw 'Cannot extract exact payload members'}
 $files=@(Get-ChildItem -LiteralPath $work -File -Recurse)
 if($files.Count -ne $names.Count){throw 'Unexpected extracted member count'}
 foreach($name in $names){
  $matches=@($files|Where-Object {$_.Name -ceq $name})
  if($matches.Count -ne 1 -or ($matches[0].Attributes -band [IO.FileAttributes]::ReparsePoint)){throw "Unexpected extracted member: $name"}
 }
 $exe=@($files|Where-Object {$_.Name -ceq 'mano-studio-gen2.exe'})[0]
 $notice=@($files|Where-Object {$_.Name -ceq 'Evergreen-Agreement-REVIEW.txt'})[0]
 $mpl=@($files|Where-Object {$_.Name -ceq 'option-ext-0.2.0.crate'})[0]
 $agreementHash=(Get-FileHash -LiteralPath $notice.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
 $agreement=(Get-Content (Join-Path $evidencePath 'evergreen-agreement-review.json') -Raw | ConvertFrom-Json)
 if($agreement.agreement_sha256 -cne $agreementHash -or (Get-FileHash -LiteralPath 'src-tauri/notices/Evergreen-Agreement-REVIEW.txt' -Algorithm SHA256).Hash.ToLowerInvariant() -cne $agreementHash){throw 'Actual agreement notice differs from source/rendered agreement'}
 $mplHash=(Get-FileHash -LiteralPath $mpl.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
 if($mplHash -cne '04744f49eae99ab78e0d5c0b603ab218f515ea8cfe5a456d7629ad883a3b6e7d'){throw 'Incorrect corresponding source member'}
 $vi=[Diagnostics.FileVersionInfo]::GetVersionInfo($exe.FullName)
 if($vi.ProductVersion -cne $cfg.version -or $vi.FileVersion -cne $cfg.version -or $vi.ProductName -cne $expectedName){throw "Extracted executable version resource mismatch: $($vi.ProductName) $($vi.ProductVersion) $($vi.FileVersion)"}
 $raw=python (Join-Path $PSScriptRoot 'audit_setup_payload.py') --exe $exe.FullName
 if($LASTEXITCODE -ne 0){throw 'Extracted executable PE audit failed'}
 $pe=($raw -join [Environment]::NewLine)|ConvertFrom-Json
 if($pe.exe_sha256 -cne (Get-FileHash -LiteralPath $exe.FullName -Algorithm SHA256).Hash.ToLowerInvariant()){throw 'Executable digest mismatch'}
 $report.application=$pe
 $report.file_version=$vi.FileVersion
 $report.product_version=$vi.ProductVersion
 $report.agreement_notice_sha256=$agreementHash
 $report.mpl_corresponding_source_sha256=$mplHash
 $report.setup_signature_status=(Get-AuthenticodeSignature -FilePath $setupPath).Status.ToString()
 $report.exe_signature_status=(Get-AuthenticodeSignature -FilePath $exe.FullName).Status.ToString()
 $report.completed=$true
 Write-Host ($report|ConvertTo-Json -Depth 10)
}finally{
 $report|ConvertTo-Json -Depth 10|Set-Content -LiteralPath (Join-Path $evidencePath 'guarded-setup-payload-review.json') -Encoding utf8
 if($report.completed){Remove-Item -LiteralPath $work -Recurse -Force}
}
