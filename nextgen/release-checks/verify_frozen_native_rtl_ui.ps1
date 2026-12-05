param([string]$ArtifactDirectory, [string]$EvidenceDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
$root = [System.Windows.Automation.AutomationElement]::RootElement
$children = [System.Windows.Automation.TreeScope]::Children
$descendants = [System.Windows.Automation.TreeScope]::Descendants
# The workflow pins the outer archive SHA-256 before extraction. Verify the
# inner sidecar and manifest against its actual bytes, and record their hashes.
$portable = Join-Path $ArtifactDirectory 'ManoStudio-Gen2-Preview-Windows-x64.zip'
$portableHash = (Get-FileHash -LiteralPath $portable -Algorithm SHA256).Hash.ToLowerInvariant()
$sidecar = (Get-Content -LiteralPath "$portable.sha256" -Raw).Trim()
if ($sidecar -cne "$portableHash  ManoStudio-Gen2-Preview-Windows-x64.zip") {
    throw 'Portable hash sidecar mismatch'
}
$base = Join-Path $env:RUNNER_TEMP 'mano-exact-rtl-engine-ui'
if (Test-Path -LiteralPath $base) { throw 'Unexpected previous test path' }
$unpacked = Join-Path $base 'Portable app'
Expand-Archive -LiteralPath $portable -DestinationPath $unpacked
$manifest = Get-Content -LiteralPath (Join-Path $unpacked 'preview-manifest.json') -Raw | ConvertFrom-Json
if ($manifest.schema -ne 1 -or $manifest.channel -cne 'preview' -or
    $manifest.platform -cne 'windows-x64' -or $manifest.public_release_approved -ne $false -or
    $manifest.source_commit -cne '389bcb41a89076433026f904a2e96bd77ffa9514' -or
    $manifest.source_tree -cne '0bb505a003b43c32c17fa365ae6854bfa3fa014f') {
    throw 'Portable source identity mismatch'
}
$exe = Join-Path $unpacked 'mano-studio-gen2.exe'
$entry = @($manifest.files | Where-Object { $_.path -ceq 'mano-studio-gen2.exe' })
$exeHash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
if ($entry.Count -ne 1 -or $entry[0].sha256 -cne $exeHash -or $entry[0].bytes -ne (Get-Item -LiteralPath $exe).Length) {
    throw 'Extracted executable does not match the pinned archive manifest'
}

function Wait-Probe([scriptblock]$probe, [string]$description, [int]$seconds=20) {
    $clock = [Diagnostics.Stopwatch]::StartNew()
    do {
        try {
            $found = & $probe
            if ($null -ne $found -and $false -ne $found) { return $found }
        } catch [System.Windows.Automation.ElementNotAvailableException] { }
        Start-Sleep -Milliseconds 180
    } while ($clock.Elapsed.TotalSeconds -lt $seconds)
    throw "UI Automation did not observe: $description"
}
function Match-Property($property, $value) {
    return [System.Windows.Automation.PropertyCondition]::new($property, $value)
}
function Find-Button($scope, [string]$name) {
    $kind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::Button)
    $named = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) $name
    $enabled = Match-Property ([System.Windows.Automation.AutomationElement]::IsEnabledProperty) $true
    $filter = [System.Windows.Automation.AndCondition]::new([System.Windows.Automation.Condition[]]@($kind, $named, $enabled))
    return $scope.FindFirst($descendants, $filter)
}
function Invoke-Button($button) {
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ManoEngineUi {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
'@
function Click-Named($scope,[string]$name) {
    $button = Wait-Probe { Find-Button $scope $name } "enabled $name"
    Invoke-Button $button
}
function Find-Edit($scope,[string]$name,[bool]$writable) {
    $named = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) $name
    foreach ($candidate in $scope.FindAll($descendants,$named)) {
        if ($candidate.Current.ControlType -ne [System.Windows.Automation.ControlType]::Edit -or !$candidate.Current.IsEnabled) { continue }
        $pattern = $null
        if ($candidate.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$pattern) -and $pattern.Current.IsReadOnly -eq !$writable) { return $candidate }
    }
}
function Normalized([string]$s) {
    return $s.Replace(([string][char]13+[char]10),[string][char]10)
}
function Find-Diagnostic($scope,[string]$code,[int]$line) {
    $kind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::Button)
    foreach ($candidate in $scope.FindAll($descendants,$kind)) {
        $label = $candidate.Current.Name
        if ($label.StartsWith("Line $line,") -and $label.Contains($code)) { return $candidate }
    }
}
$arrow = [char]0x2190
$lf = [string][char]10
$cases = @(
    @{id='numeric-four-radices'; source=(@("AC $arrow M[DEC(100)]","AC $arrow AC + M[BIN(1100101)]","M[OCT(146)] $arrow AC","PC $arrow HEX(67)") -join $lf); output=(@('LDA 064','ADD 065','STA 066','BUN 067') -join $lf)},
    @{id='indirect-decimal'; source="AC $arrow M[M[DEC(4095)]]"; output='LDA I FFF'},
    @{id='legacy-hex'; source="AC $arrow M[0B10]"; output='LDA B10'},
    @{id='overflow'; source=(@("AC $arrow 0","AC $arrow M[DEC(4096)]") -join $lf); code='ADDRESS_RANGE'; line=2},
    @{id='inconsistent-radices'; source="M[DEC(100)] $arrow PC, PC $arrow HEX(100) + 1"; code='RTL_ADDRESS_MISMATCH'; line=1},
    @{id='explicit-bit-selectors'; source=(@("D7I'T3rB11: AC $arrow 0, SC $arrow 0","D7IT3pB7: IEN $arrow 1, SC $arrow 0","D7I'T3rB4: IF (AC(15) = 0) THEN (PC $arrow PC + 1), SC $arrow 0") -join $lf); output=(@('CLA','ION','SPA') -join $lf)},
    @{id='contradictory-selector'; source=(@("D7I'T3rB11: AC $arrow 0, SC $arrow 0","D7I'T3rB10: AC $arrow 0, SC $arrow 0") -join $lf); code='RTL_DECODER_MISMATCH'; line=2},
    @{id='contradictory-machine-word'; source=(@('#@mano-word 7400',"D7I'T3rB11: AC $arrow 0, SC $arrow 0") -join $lf); code='RTL_WORD_MISMATCH'; line=1},
    @{id='valid-after-errors'; source="D7I'T3rB0: S $arrow 0, SC $arrow 0"; output='HLT'},
    @{id='guided-mixed-digits'; guided=$true; source=("AC $arrow " + [char]0x06f0 + 'o' + [char]0x06f2 + ' + (0x' + [char]0x0661 + ' ' + [char]0x00d7 + ' ' + [char]0x0663 + ')'); output=(@('CLA','CLE','INC','CIL','CIL','INC') -join $lf); annotated=$true},
    @{id='guided-mixed-store'; guided=$true; source=("M[DEC(100)] $arrow " + [char]0x06f1); output=(@('CLA','INC','STA 064') -join $lf); annotated=$true},
    @{id='guided-persian-overflow'; guided=$true; source=("AC $arrow " + [char]0x06f6 + [char]0x06f5 + [char]0x06f5 + [char]0x06f3 + [char]0x06f6); code='RTL_VALUE_RANGE'; line=1},
    @{id='guided-persian-zero'; guided=$true; source=("E $arrow " + [char]0x06f0); output='CLE'; annotated=$false}
)
$report = [ordered]@{
    schema = 1
    acceptance_kind = 'normal hosted Windows desktop RTL engine review'
    outer_artifact_id = 15935016837
    outer_artifact_sha256 = '5677cd0944147e5db2824d0580834364f662e50bc24a5cf6824ac3eae52be2e9'
    source_commit = $manifest.source_commit
    source_tree = $manifest.source_tree
    executable_sha256 = $exeHash
    launched_without_smoke_arguments = $false
    cases = @()
    complete = $false
    disconnected_acceptance = $false
    public_release_approved = $false
}
$app = $null
$previousProfile = $env:WEBVIEW2_USER_DATA_FOLDER
try {
    $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $base 'Fresh WebView profile'
    $app = Start-Process -FilePath $exe -WorkingDirectory $unpacked -PassThru
    $report.launched_without_smoke_arguments = $true
    $main = Wait-Probe {
        $app.Refresh()
        if (!$app.HasExited -and $app.MainWindowHandle -ne [IntPtr]::Zero) {
            [System.Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
        }
    } 'normal Mano desktop window' 30
    Click-Named $main 'Skip tour'
    Click-Named $main 'RTL / ASM'
    Click-Named $main 'Use plain text editor'
    $handle = [IntPtr]$main.Current.NativeWindowHandle
    $guidedSelected = $false
    foreach ($case in $cases) {
        if ($case.guided -and !$guidedSelected) {
            $mode = Wait-Probe {
                $kind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::ComboBox)
                $matches = @($main.FindAll($descendants,$kind) | Where-Object { $_.Current.Name -ieq 'MODE' -and $_.Current.IsEnabled -and $_.Current.IsKeyboardFocusable })
                if ($matches.Count -eq 1) { return $matches[0] }
            } 'unique forward mode selector'
            [void][ManoEngineUi]::SetForegroundWindow($handle)
            $mode.SetFocus()
            Wait-Probe {
                [ManoEngineUi]::GetForegroundWindow() -eq $handle -and
                [System.Windows.Automation.Automation]::Compare($mode,[System.Windows.Automation.AutomationElement]::FocusedElement)
            } 'verified guided mode focus' 5 | Out-Null
            [System.Windows.Forms.SendKeys]::SendWait('{END}')
            $guidedSelected = $true
        }
        $record = [ordered]@{id=$case.id;source_readback=$false;passed=$false}
        $report.cases += $record
        $edit = Wait-Probe { Find-Edit $main 'RTL source' $true } 'plain input editor'
        $inputValue = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
        [void][ManoEngineUi]::SetForegroundWindow($handle)
        $edit.SetFocus()
        Wait-Probe {
            [ManoEngineUi]::GetForegroundWindow() -eq $handle -and
            [System.Windows.Automation.Automation]::Compare($edit,[System.Windows.Automation.AutomationElement]::FocusedElement)
        } 'verified input focus' 5 | Out-Null
        [System.Windows.Forms.Clipboard]::SetText($case.source)
        try {
            [System.Windows.Forms.SendKeys]::SendWait('^a')
            [System.Windows.Forms.SendKeys]::SendWait('^v')
            Wait-Probe { (Normalized $inputValue.Current.Value) -ceq $case.source } 'exact source readback' 5 | Out-Null
        } finally { [System.Windows.Forms.Clipboard]::Clear() }
        $record.source_readback = $true
        [System.Windows.Forms.SendKeys]::SendWait('^{ENTER}')
        if ($case.ContainsKey('output')) {
            Wait-Probe {
                $out = Find-Edit $main 'Assembly output' $false
                if ($null -ne $out) {
                    $value = $out.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
                    (Normalized $value.Current.Value) -ceq $case.output
                }
            } "exact output for $($case.id)" | Out-Null
            $record['expected_output'] = $case.output
            if ($case.ContainsKey('annotated')) {
                if ($case.annotated) {
                    Wait-Probe { Find-Button $main 'Export annotated guided ASM' } 'annotated guided export enabled' | Out-Null
                    if ($null -ne (Find-Button $main 'Export assembly')) { throw 'Guided result enabled unannotated export' }
                } else {
                    Wait-Probe { Find-Button $main 'Export assembly' } 'standard export enabled' | Out-Null
                    if ($null -ne (Find-Button $main 'Export annotated guided ASM')) { throw 'Exact zero was misclassified as an expansion' }
                }
                $record['annotated_export_required'] = $case.annotated
            }
        } else {
            Wait-Probe { Find-Diagnostic $main $case.code $case.line } "exact diagnostic for $($case.id)" | Out-Null
            $out = Wait-Probe { Find-Edit $main 'Assembly output' $false } 'output editor after rejection'
            if ($out.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value -cne '') { throw 'Rejected source retained assembly output' }
            if ($null -ne (Find-Button $main 'Export assembly') -or $null -ne (Find-Button $main 'Export annotated guided ASM')) { throw 'Rejected input enabled export' }
            $record['diagnostic_code'] = $case.code
            $record['diagnostic_line'] = $case.line
        }
        $record.passed = $true
    }
    # The final successful case leaves a standard CLE result in the editor.
    # Exercise cancellation and explicit destructive confirmation in the real app.
    $report['clear_review'] = [ordered]@{cancel_preserved=$false;confirm_cleared=$false}
    $edit = Wait-Probe { Find-Edit $main 'RTL source' $true } 'source before clear'
    $sourceBefore = Normalized ($edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value)
    if ($sourceBefore -cne $cases[-1].source) { throw 'Unexpected source before Clear' }
    Click-Named $main 'Clear'
    Wait-Probe { Find-Button $main 'Keep source' } 'clear confirmation' | Out-Null
    $out = Wait-Probe { Find-Edit $main 'Assembly output' $false } 'output during clear confirmation'
    if ((Normalized ($out.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value)) -cne 'CLE') { throw 'Clear request discarded output' }
    if ($null -ne (Find-Button $main 'Export assembly')) { throw 'Export enabled during clear confirmation' }
    Click-Named $main 'Keep source'
    Wait-Probe { Find-Button $main 'Export assembly' } 'export restored after cancellation' | Out-Null
    $edit = Wait-Probe { Find-Edit $main 'RTL source' $true } 'source after cancellation'
    $out = Wait-Probe { Find-Edit $main 'Assembly output' $false } 'output after cancellation'
    if ((Normalized ($edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value)) -cne $sourceBefore -or
        (Normalized ($out.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value)) -cne 'CLE') { throw 'Cancellation lost draft or result' }
    $report.clear_review.cancel_preserved = $true
    Click-Named $main 'Clear'
    Click-Named $main 'Clear source'
    Wait-Probe {
        $e = Find-Edit $main 'RTL source' $true
        $o = Find-Edit $main 'Assembly output' $false
        if ($null -ne $e -and $null -ne $o) {
            $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value -ceq '' -and
            $o.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value -ceq ''
        }
    } 'explicit clear removed input and output' | Out-Null
    if ($null -ne (Find-Button $main 'Export assembly')) { throw 'Export enabled after clear' }
    $report.clear_review.confirm_cleared = $true
    $report.complete = $true
} catch {
    $report['failure'] = $_.Exception.Message
    throw
} finally {
    if ($null -ne $app -and !$app.HasExited) { Stop-Process -Id $app.Id -Force }
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    $report | ConvertTo-Json -Depth 6 | Write-Host
    $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'native-rtl-engine-review.json')
}
