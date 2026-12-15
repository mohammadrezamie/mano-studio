param(
    [Parameter(Mandatory=$true)][ValidateSet('stable','beta')][string]$Channel,
    [Parameter(Mandatory=$true)][string]$Setup,
    [Parameter(Mandatory=$true)][string]$Evidence
)
$ErrorActionPreference = 'Stop'
$setupPath = (Resolve-Path -LiteralPath $Setup).Path
$root = Join-Path $env:RUNNER_TEMP ('mano-refusal-' + [Guid]::NewGuid().ToString('N'))
$keys = @(
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Mano Studio Gen2',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Mano Studio Gen2 Beta',
    'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKLM:\Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
function Snapshot {
    $rows = [ordered]@{}
    foreach ($key in $keys) {
        if (Test-Path -LiteralPath $key -ErrorAction Stop) {
            $item = Get-Item -LiteralPath $key -ErrorAction Stop
            $values = [ordered]@{}
            foreach ($name in @($item.GetValueNames() | Sort-Object)) {
                $values[$name] = $item.GetValue($name)
            }
            $rows[$key] = $values
        } else { $rows[$key] = $null }
    }
    return ($rows | ConvertTo-Json -Depth 8 -Compress)
}
$report = [ordered]@{
    schema=1; channel=$Channel; setup_sha256=(Get-FileHash -LiteralPath $setupPath -Algorithm SHA256).Hash.ToLowerInvariant()
    cases=@(); completed=$false; interactive_acceptance_verified=$false; missing_runtime_bootstrap_verified=$false
    publisher_assent=$false; publication_approved=$false
}
New-Item -ItemType Directory -Path $root | Out-Null
try {
    $sentinel = Join-Path $root 'existing-user-document.mano'
    [IO.File]::WriteAllText($sentinel,'synthetic document only')
    $expectedHash = (Get-FileHash -LiteralPath $sentinel).Hash
    $baseline = Snapshot
    foreach ($mode in @('/S','/P','/UPDATE','/S /P','/S /UPDATE','/P /UPDATE')) {
        $dest = Join-Path $root ('payload-' + [Guid]::NewGuid().ToString('N'))
        $p = Start-Process -FilePath $setupPath -ArgumentList "$mode /D=$dest" -PassThru
        if (!$p.WaitForExit(20000)) {
            $p.Kill()
            throw "Unexpected UI or timeout for $mode; do not retry on a real machine."
        }
        $row = [ordered]@{
            mode=$mode; exit_code=$p.ExitCode
            target_absent=!(Test-Path -LiteralPath $dest)
            sampled_registry_unchanged=((Snapshot) -ceq $baseline)
            synthetic_document_unchanged=((Get-FileHash -LiteralPath $sentinel).Hash -ceq $expectedHash)
        }
        $report.cases += $row
        if ($row.exit_code -ne 2 -or !$row.target_absent -or !$row.sampled_registry_unchanged -or !$row.synthetic_document_unchanged) {
            throw "Unexpected result for $mode; preserve review evidence."
        }
        Write-Host "Actual Setup refused $mode before target creation"
    }
    $report.completed = $true
} finally {
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $Evidence -Encoding utf8
    if ($report.completed) { Remove-Item -LiteralPath $root -Recurse -Force }
}
