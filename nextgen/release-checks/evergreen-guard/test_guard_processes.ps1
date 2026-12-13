$ErrorActionPreference = 'Stop'
$root = Join-Path $env:RUNNER_TEMP ('mano-guard-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
try {
    python "$PSScriptRoot/guard_template.py" --template "$root/installer.nsi" --fixture "$root/fixture.nsi"
    if ($LASTEXITCODE -ne 0) { throw 'Template generation failed' }
    Set-Content -LiteralPath "$root/synthetic-terms.txt" -Value 'Synthetic review fixture only. No Microsoft agreement.' -Encoding ascii
    $nsis = Join-Path ${env:ProgramFiles(x86)} 'NSIS/makensis.exe'
    if (!(Test-Path -LiteralPath $nsis)) { throw 'NSIS compiler not found' }
    Push-Location $root
    try {
        & $nsis '/V2' 'fixture.nsi'
        if ($LASTEXITCODE -ne 0) { throw 'Synthetic NSIS compilation failed' }
    } finally { Pop-Location }
    $cases = @('/S','/P','/UPDATE','/S /P','/S /UPDATE','/P /UPDATE')
    foreach ($argsText in $cases) {
        $dest = Join-Path $root ('payload-' + [Guid]::NewGuid().ToString('N'))
        $p = Start-Process -FilePath "$root/guard-fixture.exe" -ArgumentList "$argsText /D=$dest" -PassThru
        if (!$p.WaitForExit(15000)) { $p.Kill(); throw "Unexpected UI or timeout for $argsText" }
        if ($p.ExitCode -ne 2) { throw "Expected refusal exit 2 for $argsText, got $($p.ExitCode)" }
        if (Test-Path -LiteralPath $dest) { throw "Unexpected payload side effect for $argsText" }
        Write-Host "Refused $argsText before synthetic install"
    }
    & "$PSScriptRoot/test_interactive_agreement.ps1" -Mode synthetic -Installer "$root/guard-fixture.exe" -Evidence "$env:RUNNER_TEMP/evergreen-interactive-synthetic.json"
    # This fixture does not install a runtime or change registry/trust settings.
    # Interactive forward/decline and actual generated Setup still require review.
    Write-Host 'PASS: six real synthetic NSIS process refusal cases'
} finally {
    Remove-Item -LiteralPath $root -Recurse -Force
}
