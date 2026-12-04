param([string]$ArtifactDirectory, [string]$EvidenceDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement
$children = [System.Windows.Automation.TreeScope]::Children
$descendants = [System.Windows.Automation.TreeScope]::Descendants
$portable = Join-Path $ArtifactDirectory 'ManoStudio-Gen2-Preview-Windows-x64.zip'
if ((Get-FileHash -LiteralPath $portable -Algorithm SHA256).Hash.ToLowerInvariant() -ne 'a8afbd1e7339a362f5bddd8bee9c612e22b970e7b2d96166211b4c516e443944') {
    throw 'Wrong frozen Portable bytes'
}
$base = Join-Path $env:RUNNER_TEMP 'mano-exact-native-save-ui'
if (Test-Path -LiteralPath $base) { throw 'Unexpected previous test path' }
$unpacked = Join-Path $base 'Portable app'
Expand-Archive -LiteralPath $portable -DestinationPath $unpacked
$exe = Join-Path $unpacked 'mano-studio-gen2.exe'
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant() -ne '5e460cd24ddd723bd7987e4e3bb0f7b026e7d7c037b487a7bea88a8ad35ebddb') {
    throw 'Wrong extracted portable application bytes'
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
function Find-NativeModal([string]$title) {
    $pidFilter = Match-Property ([System.Windows.Automation.AutomationElement]::ProcessIdProperty) ([int]$app.Id)
    foreach ($window in $root.FindAll($children, $pidFilter)) {
        if ($window.Current.Name -eq $title -and $window.Current.ClassName -eq '#32770') {
            return $window
        }
        $titleFilter = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) $title
        $classFilter = Match-Property ([System.Windows.Automation.AutomationElement]::ClassNameProperty) '#32770'
        $filter = [System.Windows.Automation.AndCondition]::new([System.Windows.Automation.Condition[]]@($titleFilter, $classFilter, $pidFilter))
        $nested = $window.FindFirst($descendants, $filter)
        if ($null -ne $nested) { return $nested }
    }
}
function Click-Named($scope, [string]$name) {
    $button = Wait-Probe { Find-Button $scope $name } "enabled $name button"
    Invoke-Button $button
}
function Read-ExportOutcome($scope, [string]$expectedPath) {
    $tick = [Diagnostics.Stopwatch]::StartNew()
    do {
        $hits = @()
        $kind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::Text)
        foreach ($node in $scope.FindAll($descendants, $kind)) {
            try {
                if ($node.Current.IsOffscreen) { continue }
                $label = $node.Current.Name
                if ($label -ceq 'Save cancelled') { $hits += 'cancelled' }
                elseif ($label -clike 'Save failed: *') { $hits += 'failed' }
                elseif ($label -clike 'Saved: *') {
                    # Compare only the app's returned label, never log it or open that path.
                    $returned = $label.Substring(7)
                    try {
                        $sameTarget = [IO.Path]::GetFullPath($returned) -ieq [IO.Path]::GetFullPath($expectedPath)
                        $sameDirectory = [IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($returned)) -ieq [IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($expectedPath))
                        $sameName = [IO.Path]::GetFileName($returned) -ceq [IO.Path]::GetFileName($expectedPath)
                        if ($sameTarget) { $hits += 'saved_requested_target' }
                        elseif ($sameDirectory) { $hits += 'saved_other_name_in_synthetic_directory' }
                        elseif ($sameName) { $hits += 'saved_requested_name_in_other_directory' }
                        else { $hits += 'saved_other_name_and_directory' }
                    } catch { $hits += 'saved_path_format_unclassified' }
                }
            } catch [System.Windows.Automation.ElementNotAvailableException] { }
        }
        $distinct = @($hits | Sort-Object -Unique)
        if ($distinct.Count -eq 1) { return $distinct[0] }
        if ($distinct.Count -gt 1) { return 'ambiguous' }
        Start-Sleep -Milliseconds 250
    } while ($tick.Elapsed.TotalSeconds -lt 6)
    return 'no_terminal_label_observed'
}
function Open-SaveAs {
    Click-Named $main 'Export assembly'
    $dialog = Wait-Probe { Find-NativeModal 'Save Mano assembly' } 'real native Save As #32770 dialog in the app process'
    Write-Host "Observed native Save As class=$($dialog.Current.ClassName) process=$($dialog.Current.ProcessId)."
    return $dialog
}
function Write-ExactDialogInventory($dialog) {
    $metadata = $dialog.Current
    if ($metadata.ProcessId -ne $app.Id -or $metadata.ClassName -ne '#32770' -or
        $metadata.Name -ne 'Save Mano assembly' -or $metadata.NativeWindowHandle -eq 0) {
        throw 'Inventory target is not the expected application dialog'
    }
    $window = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$metadata.NativeWindowHandle)
    if ($window.Current.ProcessId -ne $app.Id -or $window.Current.NativeWindowHandle -ne $metadata.NativeWindowHandle) {
        throw 'Dialog HWND ownership was not revalidated'
    }
    $raw = [System.Windows.Automation.TreeWalker]::RawViewWalker
    $pending = New-Object System.Collections.Queue
    $pending.Enqueue([pscustomobject]@{ node = $window; parent = -1 })
    $controls = New-Object System.Collections.ArrayList
    while ($pending.Count -gt 0 -and $controls.Count -lt 240) {
        $item = $pending.Dequeue()
        try {
            $info = $item.node.Current
            if ($info.ProcessId -ne $app.Id) { continue }
            $index = $controls.Count
            [void]$controls.Add([ordered]@{
                index = $index
                parent = $item.parent
                automation_id = $info.AutomationId
                class_name = $info.ClassName
                control_type = $info.ControlType.ProgrammaticName
                has_hwnd = $info.NativeWindowHandle -ne 0
                enabled = $info.IsEnabled
                offscreen = $info.IsOffscreen
                patterns = @($item.node.GetSupportedPatterns() | ForEach-Object { $_.ProgrammaticName })
            })
            $child = $raw.GetFirstChild($item.node)
            $siblings = 0
            while ($null -ne $child -and $siblings -lt 240) {
                $pending.Enqueue([pscustomobject]@{ node = $child; parent = $index })
                $child = $raw.GetNextSibling($child)
                $siblings++
            }
        } catch [System.Windows.Automation.ElementNotAvailableException] { }
    }
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    [ordered]@{ schema = 1; scope = 'exact same-process native assembly Save As dialog'; controls = @($controls.ToArray()); truncated = ($pending.Count -gt 0) } |
        ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'native-save-dialog-controls.json')
    Write-Host "Exact native dialog control inventory written ($($controls.Count) elements)."
}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class ManoDialogControls {
    [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent, IntPtr child);
    [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr hwnd, int id);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr wparam, IntPtr lparam);
    [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageTimeoutW")]
    public static extern IntPtr SetText(IntPtr hwnd, uint msg, IntPtr wparam, string text, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageTimeoutW")]
    public static extern IntPtr GetText(IntPtr hwnd, uint msg, IntPtr wparam, StringBuilder text, uint flags, uint timeout, out IntPtr result);
}
'@
function Assert-NativeControl($dialog, [IntPtr]$handle) {
    $expectedRoot = [IntPtr]$dialog.Current.NativeWindowHandle
    [uint32]$owner = 0
    [void][ManoDialogControls]::GetWindowThreadProcessId($handle, [ref]$owner)
    if ($expectedRoot -eq [IntPtr]::Zero -or $dialog.Current.ProcessId -ne $app.Id -or
        $handle -eq [IntPtr]::Zero -or $owner -ne $app.Id -or
        ![ManoDialogControls]::IsChild($expectedRoot, $handle) -or
        ![ManoDialogControls]::IsWindowVisible($handle) -or ![ManoDialogControls]::IsWindowEnabled($handle)) {
        throw 'Expected an enabled, visible native control within the exact owned modal'
    }
}
function Set-NativeFileName($dialog, [string]$path) {
    # Hosted raw inventory (run 47250421660): filename is a Win32 Edit exposed
    # only as a raw Pane, directly under FileNameControlHost, with no ValuePattern.
    $raw = [System.Windows.Automation.TreeWalker]::RawViewWalker
    $condition = Match-Property ([System.Windows.Automation.AutomationElement]::AutomationIdProperty) 'FileNameControlHost'
    $fileHost = Wait-Probe { $dialog.FindFirst($descendants, $condition) } 'native FileNameControlHost'
    $edit = Wait-Probe {
        $element = $raw.GetFirstChild($fileHost)
        while ($null -ne $element) {
            if ($element.Current.ClassName -eq 'Edit' -and $element.Current.AutomationId -eq '1001') { return $element }
            $element = $raw.GetNextSibling($element)
        }
    } 'native Edit 1001 within FileNameControlHost'
    $handle = [IntPtr]$edit.Current.NativeWindowHandle
    Assert-NativeControl $dialog $handle
    $result = [IntPtr]::Zero
    if ([ManoDialogControls]::SetText($handle, 0x000C, [IntPtr]::Zero, $path, 2, 2000, [ref]$result) -eq [IntPtr]::Zero -or $result -eq [IntPtr]::Zero) {
        throw 'Native Edit rejected WM_SETTEXT'
    }
    $buffer = [Text.StringBuilder]::new(2048)
    if ([ManoDialogControls]::GetText($handle, 0x000D, [IntPtr]$buffer.Capacity, $buffer, 2, 2000, [ref]$result) -eq [IntPtr]::Zero -or $buffer.ToString() -cne $path) {
        throw 'Visible Save As filename did not retain the exact test path'
    }
}
function Click-NativeButton($dialog, [int]$id) {
    $handle = [ManoDialogControls]::GetDlgItem([IntPtr]$dialog.Current.NativeWindowHandle, $id)
    Assert-NativeControl $dialog $handle
    $element = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
    if ($element.Current.ClassName -ne 'Button' -or $element.Current.AutomationId -ne [string]$id) { throw 'Unexpected native dialog button' }
    if (![ManoDialogControls]::PostMessage($handle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)) { throw 'Native button rejected BM_CLICK' }
}
function DiskBytes([string]$p) {
    return [Convert]::ToBase64String([IO.File]::ReadAllBytes($p))
}
function Wait-Closed([string]$title) {
    Wait-Probe { $null -eq (Find-NativeModal $title) } "closing of $title" | Out-Null
}

# Use explicit Unicode code points in an ASCII PowerShell source file for 5.1.
$persian = -join [char[]](0x062A,0x0645,0x0631,0x06CC,0x0646,0x200C,0x0646,0x0647,0x0627,0x06CC,0x06CC)
$documents = Join-Path $base ("Classroom " + $persian)
New-Item -ItemType Directory -Path $documents | Out-Null
$target = Join-Path $documents ($persian + '.asm')
$cancelled = Join-Path $documents 'cancelled.asm'
$encoding = [Text.UTF8Encoding]::new($false)
$expected = [Convert]::ToBase64String($encoding.GetBytes("LDA 100`nADD 101`nSTA 102`nHLT`n"))
$sentinel = $encoding.GetBytes("ORIGINAL TEST BYTES`n")
$report = [ordered]@{
    schema = 1
    portable_sha256 = 'a8afbd1e7339a362f5bddd8bee9c612e22b970e7b2d96166211b4c516e443944'
    executable_sha256 = '5e460cd24ddd723bd7987e4e3bb0f7b026e7d7c037b487a7bea88a8ad35ebddb'
    acceptance_kind = 'hosted Windows UI Automation; exact Portable, ASM dialog only'
    launched_without_smoke_arguments = $false
    save_unicode = $false
    cancel_no_file = $false
    decline_preserves_original = $false
    confirm_replaces_exactly = $false
    public_release_approved = $false
}
$app = $null
$previousProfile = $env:WEBVIEW2_USER_DATA_FOLDER
try {
    $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $base 'Fresh WebView profile'
    $app = Start-Process -FilePath $exe -WorkingDirectory $unpacked -PassThru
    $report.launched_without_smoke_arguments = $true
    $report['windows_session_id'] = $app.SessionId
    $main = Wait-Probe {
        $app.Refresh()
        if (!$app.HasExited -and $app.MainWindowHandle -ne [IntPtr]::Zero) {
            [System.Windows.Automation.AutomationElement]::FromHandle($app.MainWindowHandle)
        }
    } 'normal Mano desktop window' 30
    $entry = Wait-Probe {
        $skip = Find-Button $main 'Skip tour'
        if ($null -ne $skip -and !$skip.Current.IsOffscreen) { return 'tour' }
        $rtl = Find-Button $main 'RTL / ASM'
        if ($null -ne $rtl -and !$rtl.Current.IsOffscreen) { return 'workspace' }
    } 'normal onboarding or visible RTL / ASM workspace' 35
    if ($entry -eq 'tour') { Click-Named $main 'Skip tour' }
    Click-Named $main 'RTL / ASM'
    Click-Named $main 'Translate'

    $save = Open-SaveAs
    Write-ExactDialogInventory $save
    Set-NativeFileName $save $target
    Click-NativeButton $save 1
    Wait-Closed 'Save Mano assembly'
    $report['first_dialog_closed'] = $true
    $report['first_ui_export_outcome'] = Read-ExportOutcome $main $target
    $report['first_expected_asm_sha256'] = [BitConverter]::ToString(
        [Security.Cryptography.SHA256]::Create().ComputeHash([Convert]::FromBase64String($expected))
    ).Replace('-', '').ToLowerInvariant()
    $report['first_target_exists'] = $false
    try {
        Wait-Probe { Test-Path -LiteralPath $target -PathType Leaf } 'ASM file present at the requested Unicode path' | Out-Null
        $report['first_target_exists'] = $true
        $report['first_target_bytes'] = (Get-Item -LiteralPath $target).Length
        $report['first_target_sha256'] = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
        if ((DiskBytes $target) -cne $expected) { throw 'Saved ASM at the exact Unicode path did not equal the source fixture' }
    } finally {
        # Only count synthetic files in the disposable target directory. Do not retain paths or contents.
        $report['synthetic_output_file_count'] = @(Get-ChildItem -LiteralPath $documents -File -Force).Count
    }
    $report.save_unicode = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $cancelled
    Click-NativeButton $save 2
    Wait-Closed 'Save Mano assembly'
    if ((Test-Path -LiteralPath $cancelled) -or (DiskBytes $target) -cne $expected) { throw 'Cancel altered test files' }
    $report.cancel_no_file = $true

    [IO.File]::WriteAllBytes($target, $sentinel)
    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-NativeButton $save 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'native overwrite confirmation'
    Click-NativeButton $confirm 7
    Wait-Closed 'Confirm Save As'
    $stillOpen = Find-NativeModal 'Save Mano assembly'
    if ($null -ne $stillOpen) { Click-NativeButton $stillOpen 2; Wait-Closed 'Save Mano assembly' }
    if ((DiskBytes $target) -cne [Convert]::ToBase64String($sentinel)) { throw 'Decline did not preserve original file bytes' }
    $report.decline_preserves_original = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-NativeButton $save 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'second native overwrite confirmation'
    Click-NativeButton $confirm 6
    Wait-Closed 'Confirm Save As'
    Wait-Closed 'Save Mano assembly'
    Wait-Probe { (DiskBytes $target) -ceq $expected } 'exact ASM replacement bytes' | Out-Null
    $report.confirm_replaces_exactly = $true
} catch {
    $report['failure'] = $_.Exception.Message
    throw
} finally {
    if ($app -and !$app.HasExited) { Stop-Process -Id $app.Id -Force }
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
    $report | ConvertTo-Json | Write-Host
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    $report | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'native-save-uia.json')
}
