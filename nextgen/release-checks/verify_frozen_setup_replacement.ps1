param([string]$ArtifactDirectory,[string]$EvidenceDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$report = [ordered]@{
    schema = 1
    acceptance_kind = 'hosted Windows same-version replacement and return rehearsal'
    version = '0.2.0'
    older_setup_artifact_id = 15934220330
    newer_setup_artifact_id = 15935495069
    older_source_commit = 'd69218a02e0ed5463fb3f448ca3cf6abe71fc1bd'
    newer_source_commit = '389bcb41a89076433026f904a2e96bd77ffa9514'
    older_source_tree = '421b6eb8b8d08d1a4bb2bc5368f58a8f0afb103f'
    newer_source_tree = '0bb505a003b43c32c17fa365ae6854bfa3fa014f'
    distinct_version_upgrade = $false
    disconnected_acceptance = $false
    signed_channel_switch = $false
    public_release_approved = $false
    stages = @()
    complete = $false
}
$root = Join-Path $env:RUNNER_TEMP 'mano-replacement-review'
$installed = Join-Path $root 'installed'
$documents = Join-Path $root 'user documents'
$profile = Join-Path $root 'persistent WebView profile'
$previousProfile = $env:WEBVIEW2_USER_DATA_FOLDER
if (Test-Path -LiteralPath $root) { throw 'Unexpected previous review workspace' }
New-Item -ItemType Directory -Path $documents -Force | Out-Null
$fixtures = @(
    @{name='lesson.asm'; text=('CLA' + [char]10 + 'HLT' + [char]10)},
    @{name='lesson.rtl'; text=('AC ' + [char]0x2190 + ' 0' + [char]10)},
    @{name='lesson.mano'; text='{"format":"mano-project","version":1,"kind":"circuit","payload":{"nodes":[{"id":"A","type":"INPUT","x":40,"y":70,"value":1}],"wires":[]}}'}
)
$encoding = [Text.UTF8Encoding]::new($false)
foreach ($fixture in $fixtures) {
    $fixture.path = Join-Path $documents $fixture.name
    [IO.File]::WriteAllText($fixture.path,$fixture.text,$encoding)
    $fixture.hash = (Get-FileHash -LiteralPath $fixture.path -Algorithm SHA256).Hash
}
function Assert-Documents {
    foreach ($fixture in $fixtures) {
        if (!(Test-Path -LiteralPath $fixture.path -PathType Leaf) -or
            (Get-FileHash -LiteralPath $fixture.path -Algorithm SHA256).Hash -cne $fixture.hash) {
            throw "Synthetic external document lost or modified: $($fixture.name)"
        }
    }
}
function Resolve-Setup([string]$label) {
    $setups = @(Get-ChildItem -LiteralPath (Join-Path $ArtifactDirectory "$label-setup") -File -Recurse -Filter '*setup.exe')
    $records = @(Get-ChildItem -LiteralPath (Join-Path $ArtifactDirectory "$label-evidence") -File -Recurse -Filter 'setup-sha256.json')
    if ($setups.Count -ne 1 -or $records.Count -ne 1) { throw 'Expected unique setup and packaging hash evidence' }
    $entry = @(Get-Content -LiteralPath $records[0].FullName -Raw | ConvertFrom-Json)
    if ($entry.Count -ne 1 -or $entry[0].Algorithm -ne 'SHA256' -or
        $entry[0].Hash -notmatch '^[0-9a-fA-F]{64}$' -or
        [IO.Path]::GetFileName($entry[0].Path) -cne $setups[0].Name) { throw 'Invalid build hash record' }
    $actual = (Get-FileHash -LiteralPath $setups[0].FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -cne $entry[0].Hash.ToLowerInvariant()) { throw 'Setup digest mismatch' }
    return @{path=$setups[0].FullName;sha=$actual}
}
function Wait-For([scriptblock]$probe,[string]$description,[int]$seconds=30) {
    $clock = [Diagnostics.Stopwatch]::StartNew()
    do {
        try {
            $value = & $probe
            if ($null -ne $value -and $false -ne $value) { return $value }
        } catch [System.Windows.Automation.ElementNotAvailableException] { }
        Start-Sleep -Milliseconds 180
    } while ($clock.Elapsed.TotalSeconds -lt $seconds)
    throw "UI Automation did not observe: $description"
}
function Find-Named($scope,[string]$name,$type) {
    $nameCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::NameProperty,$name)
    $typeCondition = [System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,$type)
    $filter = [System.Windows.Automation.AndCondition]::new([System.Windows.Automation.Condition[]]@($nameCondition,$typeCondition))
    foreach ($item in $scope.FindAll([System.Windows.Automation.TreeScope]::Descendants,$filter)) {
        if ($item.Current.IsEnabled -and !$item.Current.IsOffscreen) { return $item }
    }
}
function Click-Named($scope,[string]$name) {
    $button = Wait-For { Find-Named $scope $name ([System.Windows.Automation.ControlType]::Button) } $name
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}
function Read-Setting($scope,[string]$name,[bool]$expected,[bool]$write) {
    $control = Wait-For { Find-Named $scope $name ([System.Windows.Automation.ControlType]::CheckBox) } $name
    $toggle = $control.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
    $desired = if ($expected) { [System.Windows.Automation.ToggleState]::On } else { [System.Windows.Automation.ToggleState]::Off }
    if ($write -and $toggle.Current.ToggleState -ne $desired) { $toggle.Toggle() }
    Wait-For { $toggle.Current.ToggleState -eq $desired } "$name persisted state" 5 | Out-Null
}
function Inspect-Settings([bool]$first) {
    $exe = Join-Path $installed 'mano-studio-gen2.exe'
    $process = Start-Process -FilePath $exe -WorkingDirectory $installed -PassThru
    try {
        $main = Wait-For {
            $process.Refresh()
            if (!$process.HasExited -and $process.MainWindowHandle -ne [IntPtr]::Zero) {
                [System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
            }
        } 'normal main window'
        # The main navigation is rendered beneath the initial splash before
        # the tour exists. Do not treat early navigation as proof of onboarding.
        if ($first) {
            Wait-For { Find-Named $main 'Skip tour' ([System.Windows.Automation.ControlType]::Button) } 'fresh profile onboarding' 40 | Out-Null
            Click-Named $main 'Skip tour'
        } else {
            Wait-For { Find-Named $main 'RTL / ASM' ([System.Windows.Automation.ControlType]::Button) } 'normal workspace' 40 | Out-Null
            # The first-run splash lasts less than this observation window.
            # Observe any reappearing onboarding rather than racing the splash.
            $observe = [Diagnostics.Stopwatch]::StartNew()
            do {
                if (Find-Named $main 'Skip tour' ([System.Windows.Automation.ControlType]::Button)) {
                    throw 'Completed onboarding lost across replacement'
                }
                Start-Sleep -Milliseconds 180
            } while ($observe.Elapsed.TotalSeconds -lt 4)
        }
        Click-Named $main 'Settings'
        Read-Setting $main 'Reduce transparency' $true $first
        Read-Setting $main 'Interface animations' $false $first
        Click-Named $main 'Finish'
        if (!$process.CloseMainWindow() -or !$process.WaitForExit(15000)) { throw 'Normal app shutdown failed' }
    } finally {
        if (!$process.HasExited) { Stop-Process -Id $process.Id -Force }
    }
}
function Replace-Package($setup,[string]$label,[bool]$first) {
    $stage = [ordered]@{label=$label;setup_sha256=$setup.sha;install=$false;preferences=$false;documents=$false}
    $report.stages += $stage
    $process = Start-Process -FilePath $setup.path -ArgumentList @('/S',"/D=$installed") -PassThru
    if (!$process.WaitForExit(180000) -or $process.ExitCode -ne 0) { throw "$label installation failed" }
    $exe = Join-Path $installed 'mano-studio-gen2.exe'
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed executable missing' }
    $stage['executable_sha256'] = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
    $stage.install = $true
    Inspect-Settings $first
    $stage.preferences = $true
    Assert-Documents
    $stage.documents = $true
    return $stage.executable_sha256
}
try {
    $older = Resolve-Setup 'older'
    $newer = Resolve-Setup 'newer'
    if ($older.sha -ceq $newer.sha) { throw 'Two distinct packages required' }
    if ($older.sha -cne '4abc36ef2c6e57ab96b3f0a1f9ca5a91399b2bb31b973b1a766d80225bb68b51') { throw 'Unexpected older setup identity' }
    if ($newer.sha -cne 'e5afaef5652eabf6477a3218556ac4daceac78525bd2650a91ed4bc5140e5fb8') { throw 'Unexpected newer setup identity' }
    $env:WEBVIEW2_USER_DATA_FOLDER = $profile
    $oldExe = Replace-Package $older 'initial older security-fixed preview' $true
    if ($oldExe -cne '30853870aa038890f65efb1f6eea954d9c2ecc5cf4a81020d31bb4ee8dab2cc5') { throw 'Older installed executable identity not established' }
    $newExe = Replace-Package $newer 'replace with frozen combined RTL and native export preview' $false
    if ($newExe -cne '9cbbe420f4821dd1216a647ce158c90b0de3be5510b13f00f7d2fc056ed60ae7' -or $oldExe -ceq $newExe) {
        throw 'Newer executable identity not established'
    }
    $returned = Replace-Package $older 'return to original same-version preview' $false
    if ($returned -cne $oldExe) { throw 'Original executable not restored byte-for-byte' }
    $uninstaller = Join-Path $installed 'uninstall.exe'
    if (!(Test-Path -LiteralPath $uninstaller -PathType Leaf)) { throw 'Uninstaller missing' }
    # NSIS may hand removal to a child process. Start-Process -Wait observes
    # the process tree, unlike WaitForExit on the initial launcher alone.
    # The enclosing workflow provides the hard timeout. Record both checks
    # independently rather than treating an early launcher exit as removal.
    $remove = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
    $report['uninstall_exit_code'] = $remove.ExitCode
    $report['executable_absent_after_uninstall'] = !(Test-Path -LiteralPath (Join-Path $installed 'mano-studio-gen2.exe'))
    if ($remove.ExitCode -ne 0) { throw "Uninstaller exited with code $($remove.ExitCode)" }
    if (!$report.executable_absent_after_uninstall) { throw 'Executable remained after uninstall process tree exited' }
    Assert-Documents
    $report['uninstall_passed'] = $true
    $report['external_documents_preserved_after_uninstall'] = $true
    $report.complete = $true
} catch {
    $report['failure'] = $_.Exception.Message
    throw
} finally {
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    $report | ConvertTo-Json -Depth 6 | Write-Host
    $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'replacement-review.json')
}
