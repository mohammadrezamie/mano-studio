$ErrorActionPreference = 'Stop'
# Exercise the exact functions from the acceptance script, without running a
# Setup, changing network state, or impersonating physical offline acceptance.
$target = Join-Path $PSScriptRoot 'verify_disconnected_setup.ps1'
$wrapper = Join-Path $PSScriptRoot 'verify_december_candidate_offline.ps1'
$wrapperTokens = $null
$wrapperErrors = $null
[void][System.Management.Automation.Language.Parser]::ParseFile($wrapper,[ref]$wrapperTokens,[ref]$wrapperErrors)
if ($wrapperErrors.Count -ne 0) { throw ($wrapperErrors | Out-String) }
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($target,[ref]$tokens,[ref]$parseErrors)
if ($parseErrors.Count -ne 0) { throw (($parseErrors | ForEach-Object { "$($_.Extent.StartLineNumber): $($_.Message)" }) -join '; ') }
function Expect-Failure([scriptblock]$action,[string]$message) {
    $observed = $false
    try { & $action | Out-Null }
    catch {
        if (!$_.Exception.Message.Contains($message)) { throw }
        $observed = $true
    }
    if (!$observed) { throw "Expected rejection: $message" }
}
$root = Join-Path ([IO.Path]::GetTempPath()) ('mano-acceptance-guard-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
try {
    $evidence = Join-Path $root 'must-not-exist'
    $argsFixture = @{
        ArtifactZip = (Join-Path $root 'nonexistent.zip')
        ArtifactSha256 = ('0' * 64)
        SetupSha256 = ('0' * 64)
        InstalledExecutableSha256 = ('0' * 64)
        SourceCommit = ('0' * 40)
        SourceTree = ('0' * 40)
        EvidenceDirectory = $evidence
    }
    Expect-Failure { & $target @argsFixture } 'Use only a disposable, disconnected Windows VM'
    if (Test-Path -LiteralPath $evidence) { throw 'Refusal created evidence unexpectedly' }
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    if (@($identity.Groups | Where-Object { $_.Value -eq 'S-1-5-32-544' }).Count -ne 0) {
        Expect-Failure { & $target @argsFixture -ConfirmDisposableDisconnectedVm } 'not a standard-user acceptance environment'
        if (Test-Path -LiteralPath $evidence) { throw 'Administrator refusal created evidence unexpectedly' }
    } else {
        Write-Host 'Administrator refusal not exercised: hosted account is not an administrator.'
    }
    & {
        foreach ($name in @('Assert-Disconnected','Assert-Digest','Run-Checked','Find-ExactSetup','Assert-RuntimeState','Assert-ReviewedAgreement','Get-SetupArguments','Assert-HumanObservation','Assert-ExternalFixtures')) {
            $definition = @($ast.FindAll({
                param($node)
                $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name
            },$false))
            if ($definition.Count -ne 1) { throw "Missing or ambiguous function: $name" }
            . ([scriptblock]::Create($definition[0].Extent.Text))
        }
        $state = @{adapters=@();routes=@();exit=0;timeout=$false;started=0;networkAfterStart=$false;args=@();answer='';prompts=0}
        $report = [ordered]@{network_checks=@();runtime_checks=@();external_fixture_checks=@();stage='preflight';setup_agreement_human_observed=$false;first_use_agreement_human_observed=$false}
        $EvidenceDirectory = Join-Path $root 'mock-evidence'
        # These functions shadow OS cmdlets only inside this test scope.
        function Get-NetAdapter {
            [CmdletBinding()]param([switch]$IncludeHidden)
            if ($state.networkAfterStart -and $state.started -gt 0) { return @{Status='Up'} }
            return $state.adapters
        }
        function Get-NetRoute {
            [CmdletBinding()]param()
            return $state.routes
        }
        function Start-Process {
            [CmdletBinding()]param([string]$FilePath,[string[]]$ArgumentList,[switch]$PassThru)
            $state.started++
            $state.args=@($ArgumentList)
            $result = [pscustomobject]@{Id=$PID;ExitCode=$state.exit;TimedOut=$state.timeout}
            $result | Add-Member -MemberType ScriptMethod -Name WaitForExit -Value { param($ms) return !$this.TimedOut }
            return $result
        }
        Assert-Disconnected 'isolated'
        $state.adapters = @(@{Status='Up'})
        Expect-Failure { Assert-Disconnected 'adapter-up' } 'Network isolation not established'
        Expect-Failure { Run-Checked 'never-execute.exe' @('/S') 1 'install' } 'Network isolation not established'
        if ($state.started -ne 0) { throw 'Process started before isolation was established' }
        $state.adapters = @()
        foreach ($prefix in @('0.0.0.0/0','::/0')) {
            $state.routes = @(@{DestinationPrefix=$prefix})
            Expect-Failure { Assert-Disconnected 'default-route' } 'Network isolation not established'
        }
        $state.routes = @()
        $fixture = Join-Path $root 'digest-fixture.txt'
        [IO.File]::WriteAllBytes($fixture,[byte[]]@(97,98,99))
        $known = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
        if ((Assert-Digest $fixture $known) -cne $known) { throw 'Known SHA-256 mismatch' }
        Expect-Failure { Assert-Digest $fixture ('0' * 64) } 'Input artifact digest mismatch'
        Run-Checked 'never-execute.exe' @('/S') 1 'install'
        if ($report.install_exit_code -ne 0) { throw 'Successful exit not recorded' }
        $state.exit = 7
        Expect-Failure { Run-Checked 'never-execute.exe' @('/S') 1 'install' } 'install failed.'
        $state.exit = 0
        $state.timeout = $true
        Expect-Failure { Run-Checked 'never-execute.exe' @('/S') 1 'install' } 'install timed out'
        $state.timeout = $false
        $state.started = 0
        $state.networkAfterStart = $true
        Expect-Failure { Run-Checked 'never-execute.exe' @('/S') 1 'install' } 'Network isolation not established'
        $state.networkAfterStart = $false
        $diag = Join-Path ([IO.Path]::GetTempPath()) "mano-studio-smoke-failure-$PID.txt"
        if (Test-Path -LiteralPath $diag) { throw 'Unexpected PID diagnostic already exists' }
        try {
            Run-Checked 'never-execute.exe' @('--smoke-test') 1 'normal_order_smoke'
            if ($report.normal_order_smoke_diagnostic_present -ne $false) { throw 'Unexpected diagnostic flag' }
            [IO.File]::WriteAllText($diag,'synthetic diagnostic')
            Expect-Failure { Run-Checked 'never-execute.exe' @('--smoke-test') 1 'normal_order_smoke' } 'produced a failure diagnostic'
            if (!$report.normal_order_smoke_diagnostic_present -or
                (Get-Content -LiteralPath (Join-Path $EvidenceDirectory 'normal_order_smoke-diagnostic.txt') -Raw) -cne 'synthetic diagnostic') {
                throw 'PID-specific diagnostic was not retained'
            }
        } finally {
            if (Test-Path -LiteralPath $diag) { Remove-Item -LiteralPath $diag -Force }
        }
        $runtime = @{installed=$false;count=4}
        function Read-EvergreenRuntime {
            for ($i=0; $i -lt $runtime.count; $i++) {
                [ordered]@{installed=($runtime.installed -and $i -eq 1)}
            }
        }
        Assert-RuntimeState 'before' 'absent'
        Expect-Failure { Assert-RuntimeState 'after' 'present' } 'Evergreen not detected'
        $runtime.installed = $true
        Expect-Failure { Assert-RuntimeState 'before' 'absent' } 'Evergreen already installed'
        Assert-RuntimeState 'after' 'present'
        $runtime.count = 3
        Expect-Failure { Assert-RuntimeState 'incomplete' 'present' } 'Incomplete Evergreen'
        $fixtureDir = Join-Path $root 'exact-setup'
        New-Item -ItemType Directory -Path $fixtureDir | Out-Null
        $expectedName = 'ManoStudio-Setup-v1.0.1-x64.exe'
        $expectedFile = Join-Path $fixtureDir $expectedName
        [IO.File]::WriteAllText($expectedFile,'fixture only')
        [IO.File]::WriteAllText((Join-Path $fixtureDir 'unrelated-setup.exe'),'fixture only')
        if ((Find-ExactSetup $fixtureDir $expectedName) -cne $expectedFile) { throw 'Exact Setup selection mismatch' }
        Expect-Failure { Find-ExactSetup $fixtureDir 'ManoStudio-Setup-v1.1.0-beta.2-x64.exe' } 'Expected exactly one Setup'
        $duplicate = Join-Path $fixtureDir 'duplicate'
        New-Item -ItemType Directory -Path $duplicate | Out-Null
        [IO.File]::WriteAllText((Join-Path $duplicate $expectedName),'fixture only')
        Expect-Failure { Find-ExactSetup $fixtureDir $expectedName } 'Expected exactly one Setup'
        $targetDir = Join-Path $root 'target with spaces'
        $interactiveArgs = @(Get-SetupArguments $targetDir $true)
        if ($interactiveArgs.Count -ne 1 -or $interactiveArgs[0] -cne "/D=$targetDir") { throw 'Interactive path must not use silent or acceptance flags.' }
        $legacyArgs = @(Get-SetupArguments $targetDir $false)
        if ($legacyArgs.Count -ne 2 -or $legacyArgs[0] -cne '/S' -or $legacyArgs[1] -cne "/D=$targetDir") { throw 'Historical legacy route changed.' }
        Expect-Failure { Get-SetupArguments '' $true } 'Invalid isolated'
        Expect-Failure { Get-SetupArguments 'x"bad' $true } 'Invalid isolated'
        Run-Checked 'never-execute.exe' @() 1 'human_first_use'
        if ($state.args.Count -ne 0) { throw 'Normal first-use launch had hidden arguments.' }
        $agreement = Join-Path $root 'agreement-fixture.txt'
        $terms = "MICROSOFT SOFTWARE LICENSE TERMS`nMICROSOFT EDGE WEBVIEW2 RUNTIME`nDISTRIBUTABLE CODE`nREQUIRED NOTICES TO END USERS"
        [IO.File]::WriteAllText($agreement,$terms)
        $agreementHash = (Get-FileHash -LiteralPath $agreement -Algorithm SHA256).Hash.ToLowerInvariant()
        if ((Assert-ReviewedAgreement $agreement $agreementHash) -cne $agreementHash) { throw 'Agreement digest mismatch.' }
        Expect-Failure { Assert-ReviewedAgreement $agreement ('0' * 64) } 'Input artifact digest mismatch'
        Expect-Failure { Assert-ReviewedAgreement '' $agreementHash } 'Exact reviewed agreement'
        [IO.File]::WriteAllText($agreement,"DRAFT ONLY`n$terms")
        $draftHash = (Get-FileHash -LiteralPath $agreement -Algorithm SHA256).Hash.ToLowerInvariant()
        Expect-Failure { Assert-ReviewedAgreement $agreement $draftHash } 'Draft agreement'
        [IO.File]::WriteAllText($agreement,'unrelated fixture')
        $badHash = (Get-FileHash -LiteralPath $agreement -Algorithm SHA256).Hash.ToLowerInvariant()
        Expect-Failure { Assert-ReviewedAgreement $agreement $badHash } 'Required agreement markers'
        function Read-Host { param([string]$Prompt) $state.prompts++; return $state.answer }
        $state.answer = 'NO'
        Expect-Failure { Assert-HumanObservation 'setup_agreement_human_observed' 'Synthetic observation only' } 'human observation not confirmed'
        if ($report.setup_agreement_human_observed) { throw 'Failed observation marked true.' }
        $state.answer = 'OBSERVED'
        Assert-HumanObservation 'setup_agreement_human_observed' 'Synthetic observation only'
        if (!$report.setup_agreement_human_observed -or $state.prompts -ne 2) { throw 'Observation not recorded.' }
        $state.adapters = @(@{Status='Up'})
        Expect-Failure { Assert-HumanObservation 'first_use_agreement_human_observed' 'Synthetic observation only' } 'Network isolation not established'
        if ($report.first_use_agreement_human_observed) { throw 'Network failure marked observation true.' }
        $state.adapters = @()
        $fixtureHashes = @{}
        $fixtureHashes[$fixture] = $known
        Assert-ExternalFixtures 'sample-before' $fixtureHashes
        [IO.File]::WriteAllText($fixture,'changed')
        Expect-Failure { Assert-ExternalFixtures 'sample-after' $fixtureHashes } 'Input artifact digest mismatch'
        if ($report.external_fixture_checks.Count -ne 1) { throw 'Failed fixture verification recorded success.' }
        Write-Host 'Pass: network, hashes, process exits, diagnostics, runtime state, exact Setup selection, guarded human path, draft refusal and external fixture checks.'
    }
} finally {
    Remove-Item -LiteralPath $root -Recurse -Force
}
Write-Host 'Guard review only; no physical disconnected VM, installation or release acceptance.'
