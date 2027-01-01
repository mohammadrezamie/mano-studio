param([string]$ArtifactDirectory, [string]$EvidenceDirectory, [switch]$InstalledReview)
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
$base = Join-Path $env:RUNNER_TEMP 'mano-exact-native-save-ui'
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

if ($exeHash -cne 'e463a7562221e97a31a7a4499dec91bda0d92e73d4e60f1a21b1ed609d7a891d') { throw 'Portable executable differs from independently reviewed native RTL executable' }
$portableExeHash = $exeHash
if ($InstalledReview) {
    # The wrapper independently pins and verifies the NSIS archive and setup
    # hash, installs into this disposable location, and records uninstall.
    # Separate builds from the same source need not have identical exe bytes.
    $unpacked = Join-Path $env:RUNNER_TEMP 'mano-exact-installed-uia'
    $exe = Join-Path $unpacked 'mano-studio-gen2.exe'
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Installed review executable missing' }
    $exeHash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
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
function Switch-ReverseDirection($scope, [string]$directionName='Assembly to RTL') {
    # Query exact accessible names without requiring the provider's control type.
    # A scroll-clipped WebView control may still be actionable.
    $name = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) $directionName
    $button = Wait-Probe {
        $matches = @()
        foreach ($candidate in $scope.FindAll($descendants, $name)) {
            $info = $candidate.Current
            $patterns = @($candidate.GetSupportedPatterns() | ForEach-Object { $_.ProgrammaticName })
            Write-Host ("Reverse control: type={0}, enabled={1}, offscreen={2}, focusable={3}, patterns={4}" -f $info.ControlType.ProgrammaticName,$info.IsEnabled,$info.IsOffscreen,$info.IsKeyboardFocusable,($patterns -join ','))
            if (!$info.IsEnabled) { continue }
            $toggle = $null
            $invoke = $null
            if ($candidate.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$toggle)) {
                if ($toggle.Current.ToggleState -eq [System.Windows.Automation.ToggleState]::Off) { $matches += $candidate }
            } elseif ($candidate.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$invoke)) {
                $matches += $candidate
            } elseif ($info.IsKeyboardFocusable -and !$info.IsOffscreen) {
                $matches += $candidate
            }
        }
        if ($matches.Count -eq 1) { return $matches[0] }
    } 'unique actionable reverse direction' 5
    $toggle = $null
    $invoke = $null
    if ($button.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$toggle)) {
        if ($toggle.Current.ToggleState -ne [System.Windows.Automation.ToggleState]::Off) { throw 'Reverse direction already selected' }
        $toggle.Toggle()
    } elseif ($button.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$invoke)) {
        $invoke.Invoke()
    } else {
        $handle = [IntPtr]$scope.Current.NativeWindowHandle
        [void][ManoDialogControls]::SetForegroundWindow($handle)
        $button.SetFocus()
        $focused = [System.Windows.Automation.AutomationElement]::FocusedElement
        if ([ManoDialogControls]::GetForegroundWindow() -ne $handle -or
            ![System.Windows.Automation.Automation]::Compare($button,$focused)) { throw 'Cannot verify reverse direction keyboard focus' }
        [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
    }
    Write-Host 'Activated reverse direction.'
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
    Write-Host "Invoking application button: $name (offscreen=$($button.Current.IsOffscreen))."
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
                elseif ($label -clike 'Save failed: *' -or $label -clike 'Project save failed: *') { $hits += 'failed' }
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
function Open-SaveAs([string]$buttonName='Export assembly', [string]$dialogTitle='Save Mano assembly') {
    Click-Named $main $buttonName
    $dialog = Wait-Probe { Find-NativeModal $dialogTitle } 'real native Save As #32770 dialog in the app process'
    Write-Host "Observed native Save As class=$($dialog.Current.ClassName) process=$($dialog.Current.ProcessId)."
    return $dialog
}
function Write-ExactDialogInventory($dialog, [string]$title='Save Mano assembly', [string]$fileName='native-save-dialog-controls.json') {
    $metadata = $dialog.Current
    if ($metadata.ProcessId -ne $app.Id -or $metadata.ClassName -ne '#32770' -or
        $metadata.Name -cne $title -or $metadata.NativeWindowHandle -eq 0) {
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
    [ordered]@{ schema = 1; scope = $title; controls = @($controls.ToArray()); truncated = ($pending.Count -gt 0) } |
        ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory $fileName)
    Write-Host "Exact native dialog control inventory written ($($controls.Count) elements)."
}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class ManoDialogControls {
    [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent, IntPtr child);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [StructLayout(LayoutKind.Sequential)] public struct GuiThreadInfo {
        public uint cbSize, flags;
        public IntPtr hwndActive, hwndFocus, hwndCapture, hwndMenuOwner, hwndMoveSize, hwndCaret;
        public int left, top, right, bottom;
    }
    [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint threadId, ref GuiThreadInfo info);
    public static bool FocusMatches(IntPtr dialog, IntPtr edit) {
        if (GetForegroundWindow() != dialog) return false;
        uint owner;
        uint thread = GetWindowThreadProcessId(dialog, out owner);
        GuiThreadInfo info = new GuiThreadInfo();
        info.cbSize = (uint)Marshal.SizeOf(typeof(GuiThreadInfo));
        return thread != 0 && GetGUIThreadInfo(thread, ref info) && info.hwndFocus == edit;
    }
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
    # WM_SETTEXT changed the visible Edit in the earlier probe but the dialog
    # accepted a different destination. Exercise normal keyboard paste instead.
    # This runs only on a disposable hosted Windows runner with synthetic paths.
    $dialogHandle = [IntPtr]$dialog.Current.NativeWindowHandle
    [void][ManoDialogControls]::SetForegroundWindow($dialogHandle)
    Wait-Probe { [ManoDialogControls]::GetForegroundWindow() -eq $dialogHandle } 'foreground owned Save As dialog' 5 | Out-Null
    # The raw Edit has no UIA keyboard-focus support on hosted Windows.
    # Alt+N is the English common dialog's File name accelerator.
    if (![ManoDialogControls]::FocusMatches($dialogHandle, $handle)) {
        [System.Windows.Forms.SendKeys]::SendWait('%n')
    }
    Wait-Probe { [ManoDialogControls]::FocusMatches($dialogHandle, $handle) } 'native filename Edit focus after File name accelerator' 5 | Out-Null
    [System.Windows.Forms.Clipboard]::SetText($path)
    try {
        [System.Windows.Forms.SendKeys]::SendWait('^a')
        if (![ManoDialogControls]::FocusMatches($dialogHandle, $handle)) { throw 'Native filename focus changed before paste' }
        [System.Windows.Forms.SendKeys]::SendWait('^v')
        Wait-Probe {
            $buffer = [Text.StringBuilder]::new(2048)
            $result = [IntPtr]::Zero
            $read = [ManoDialogControls]::GetText($handle, 0x000D, [IntPtr]$buffer.Capacity, $buffer, 2, 2000, [ref]$result)
            $read -ne [IntPtr]::Zero -and $buffer.ToString() -ceq $path
        } 'exact Unicode filename after keyboard paste' 5 | Out-Null
        if (![ManoDialogControls]::FocusMatches($dialogHandle, $handle)) { throw 'Native filename focus changed after paste' }
    } finally {
        [System.Windows.Forms.Clipboard]::Clear()
    }
}
function Click-NativeButton($dialog, [int]$id) {
    $handle = [ManoDialogControls]::GetDlgItem([IntPtr]$dialog.Current.NativeWindowHandle, $id)
    Assert-NativeControl $dialog $handle
    $element = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
    if ($element.Current.ClassName -ne 'Button' -or $element.Current.AutomationId -ne [string]$id) { throw 'Unexpected native dialog button' }
    if (![ManoDialogControls]::PostMessage($handle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)) { throw 'Native button rejected BM_CLICK' }
}
function Click-OverwriteChoice($dialog, [string]$choice) {
    if ($choice -cne 'Yes' -and $choice -cne 'No') { throw 'Unexpected overwrite choice' }
    $metadata = $dialog.Current
    if ($metadata.Name -cne 'Confirm Save As' -or $metadata.ClassName -ne '#32770' -or
        $metadata.ProcessId -ne $app.Id -or $metadata.NativeWindowHandle -eq 0) {
        throw 'Overwrite modal identity mismatch'
    }
    $handle = [IntPtr]$metadata.NativeWindowHandle
    [void][ManoDialogControls]::SetForegroundWindow($handle)
    Wait-Probe { [ManoDialogControls]::GetForegroundWindow() -eq $handle } 'foreground overwrite modal' 5 | Out-Null
    # The control-view name lookup failed in the previous hosted run. Inspect
    # raw-view controls (including access-key prefixes), not dialog message text.
    $raw = [System.Windows.Automation.TreeWalker]::RawViewWalker
    $queue = New-Object System.Collections.Queue
    $queue.Enqueue($dialog)
    $matches = @()
    $seen = 0
    while ($queue.Count -gt 0 -and $seen -lt 100) {
        $node = $queue.Dequeue()
        $seen++
        $info = $node.Current
        if ($info.ProcessId -ne $app.Id) { continue }
        $label = $info.Name.Replace('&','').Trim()
        if ($label -ceq 'Yes' -or $label -ceq 'No') {
            Write-Host ("Overwrite choice control: {0}, class={1}, id={2}, type={3}, enabled={4}, offscreen={5}" -f $label,$info.ClassName,$info.AutomationId,$info.ControlType.ProgrammaticName,$info.IsEnabled,$info.IsOffscreen)
            if ($label -ceq $choice -and $info.IsEnabled -and !$info.IsOffscreen) {
                $matches += $node
            }
        }
        $child = $raw.GetFirstChild($node)
        while ($null -ne $child) {
            $queue.Enqueue($child)
            $child = $raw.GetNextSibling($child)
        }
    }
    if ($queue.Count -gt 0 -or $matches.Count -gt 1) { throw 'Ambiguous overwrite choice inventory' }
    if ([ManoDialogControls]::GetForegroundWindow() -ne $handle) { throw 'Overwrite modal lost foreground' }
    if ($matches.Count -eq 1) {
        $button = $matches[0]
        if ($button.Current.NativeWindowHandle -ne 0) {
            Assert-NativeControl $dialog ([IntPtr]$button.Current.NativeWindowHandle)
        }
        $invoke = $null
        if ($button.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$invoke)) {
            Write-Host "Invoking owned raw-view overwrite choice: $choice."
            $invoke.Invoke()
            return
        }
    }
    # The English shell dialog also exposes Yes/No keyboard mnemonics.
    # This is allowed only on the already identified foreground modal in
    # the disposable test session. Disk assertions determine the outcome.
    Write-Host "Using foreground overwrite keyboard accelerator: $choice."
    $keys = if ($choice -ceq 'Yes') { '%y' } else { '%n' }
    [System.Windows.Forms.SendKeys]::SendWait($keys)
}
function DiskBytes([string]$p) {
    return [Convert]::ToBase64String([IO.File]::ReadAllBytes($p))
}
function Test-ExtensionBoundary([string]$extension, [string]$buttonName, [string]$title, [string]$expectedBytes) {
    $outcome = [ordered]@{ default_extension=$false; wrong_extension_rejected=$false }
    $report["${extension}_extension_boundary"] = $outcome
    $stem = Join-Path $documents ("extension-default-" + $extension)
    $destination = "$stem.$extension"
    $dialog = Open-SaveAs $buttonName $title
    Set-NativeFileName $dialog $stem
    Click-NativeButton $dialog 1
    Wait-Closed $title
    if ((Read-ExportOutcome $main $destination) -cne 'saved_requested_target' -or
        (Test-Path -LiteralPath $stem) -or
        !(Test-Path -LiteralPath $destination -PathType Leaf) -or
        (DiskBytes $destination) -cne $expectedBytes) {
        throw "$extension default extension or content mismatch"
    }
    $outcome.default_extension = $true

    # Synthetic existing target; neither it nor its extension-appended sibling
    # may be written by a mismatched-format export.
    $wrong = Join-Path $documents ("extension-wrong-" + $extension + ".txt")
    [IO.File]::WriteAllBytes($wrong,$sentinel)
    $dialog = Open-SaveAs $buttonName $title
    Set-NativeFileName $dialog $wrong
    Click-NativeButton $dialog 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } "$extension mismatched extension overwrite prompt"
    Click-OverwriteChoice $confirm 'Yes'
    Wait-Closed 'Confirm Save As'
    Wait-Closed $title
    $outcome['wrong_ui_outcome'] = Read-ExportOutcome $main $wrong
    $outcome['original_bytes_preserved'] = (DiskBytes $wrong) -ceq [Convert]::ToBase64String($sentinel)
    $outcome['appended_sibling_exists'] = Test-Path -LiteralPath "$wrong.$extension"
    $outcome['replaced_extension_sibling_exists'] = Test-Path -LiteralPath ([IO.Path]::ChangeExtension($wrong,$extension))
    if ($outcome.wrong_ui_outcome -cne 'failed' -or
        !$outcome.original_bytes_preserved -or
        $outcome.appended_sibling_exists -or
        $outcome.replaced_extension_sibling_exists) {
        throw "$extension mismatched extension did not fail safely"
    }
    $prefix = if ($extension -ceq 'mano') { 'Project save failed: ' } else { 'Save failed: ' }
    $message = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) "$($prefix)Choose a .$extension filename for this export"
    Wait-Probe { $main.FindFirst($descendants,$message) } "$extension useful extension error" | Out-Null
    $outcome.wrong_extension_rejected = $true
}
function Test-AdditionalExport([string]$extension, [string]$buttonName, [string]$title, [string]$literal) {
    $outcome = [ordered]@{save_unicode=$false;cancel_no_file=$false;decline_preserves_original=$false;confirm_replaces_exactly=$false}
    $report[$extension] = $outcome
    $path = Join-Path $documents ($persian + '.' + $extension)
    $cancelPath = Join-Path $documents ('cancelled.' + $extension)
    $bytes = [Convert]::ToBase64String($encoding.GetBytes($literal))
    $dialog = Open-SaveAs $buttonName $title
    Write-ExactDialogInventory $dialog $title "$extension-save-controls.json"
    Set-NativeFileName $dialog $path
    Click-NativeButton $dialog 1
    Wait-Closed $title
    if ((Read-ExportOutcome $main $path) -cne 'saved_requested_target') { throw "$extension save did not report requested target" }
    Wait-Probe { Test-Path -LiteralPath $path -PathType Leaf } "$extension saved file" | Out-Null
    if ((DiskBytes $path) -cne $bytes) { throw "$extension save bytes differ from literal fixture" }
    $outcome['saved_bytes'] = (Get-Item -LiteralPath $path).Length
    $outcome['saved_sha256'] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    $outcome.save_unicode = $true

    $dialog = Open-SaveAs $buttonName $title
    Set-NativeFileName $dialog $cancelPath
    Click-NativeButton $dialog 2
    Wait-Closed $title
    if ((Read-ExportOutcome $main $cancelPath) -cne 'cancelled' -or
        (Test-Path -LiteralPath $cancelPath) -or (DiskBytes $path) -cne $bytes) { throw "$extension cancel failed" }
    $outcome.cancel_no_file = $true

    [IO.File]::WriteAllBytes($path, $sentinel)
    $dialog = Open-SaveAs $buttonName $title
    Set-NativeFileName $dialog $path
    Click-NativeButton $dialog 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } "$extension overwrite confirmation"
    Click-OverwriteChoice $confirm 'No'
    Wait-Closed 'Confirm Save As'
    $stillOpen = Find-NativeModal $title
    if ($null -ne $stillOpen) { Click-NativeButton $stillOpen 2; Wait-Closed $title }
    if ((Read-ExportOutcome $main $path) -cne 'cancelled' -or
        (DiskBytes $path) -cne [Convert]::ToBase64String($sentinel)) { throw "$extension overwrite decline failed" }
    $outcome.decline_preserves_original = $true

    $dialog = Open-SaveAs $buttonName $title
    Set-NativeFileName $dialog $path
    Click-NativeButton $dialog 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } "$extension second overwrite confirmation"
    Click-OverwriteChoice $confirm 'Yes'
    Wait-Closed 'Confirm Save As'
    Wait-Closed $title
    if ((Read-ExportOutcome $main $path) -cne 'saved_requested_target' -or
        (DiskBytes $path) -cne $bytes) { throw "$extension confirmed overwrite failed" }
    $outcome.confirm_replaces_exactly = $true
    Test-ExtensionBoundary $extension $buttonName $title $bytes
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
    outer_artifact_id = 15935016837
    outer_artifact_sha256 = '5677cd0944147e5db2824d0580834364f662e50bc24a5cf6824ac3eae52be2e9'
    source_commit = $manifest.source_commit
    source_tree = $manifest.source_tree
    portable_sha256 = $portableHash
    executable_sha256 = $exeHash
    reference_portable_executable_sha256 = $portableExeHash
    input_method = 'foreground dialog File name accelerator, select all and Unicode clipboard paste'
    acceptance_kind = 'hosted Windows UI Automation; exact Portable, ASM/RTL/circuit dialogs'
    launched_without_smoke_arguments = $false
    save_unicode = $false
    cancel_no_file = $false
    decline_preserves_original = $false
    confirm_replaces_exactly = $false
    public_release_approved = $false
}
if ($InstalledReview) {
    $report.acceptance_kind = 'hosted Windows UI Automation; installed NSIS, ASM/RTL/circuit dialogs'
    $report['setup_outer_artifact_id'] = 15935495069
    $report['setup_outer_artifact_sha256'] = 'ef805303a97d423ba8f3b08b764906d13659d866549cda4ec250a5b1cd10f7b8'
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
    if ((Read-ExportOutcome $main $cancelled) -cne 'cancelled') { throw 'Cancel did not report cancellation in the app' }
    $report.cancel_no_file = $true

    [IO.File]::WriteAllBytes($target, $sentinel)
    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-NativeButton $save 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'native overwrite confirmation'
    $report['overwrite_prompt_observed'] = $true
    Write-ExactDialogInventory $confirm 'Confirm Save As' 'overwrite-dialog-controls.json'
    Click-OverwriteChoice $confirm 'No'
    Wait-Closed 'Confirm Save As'
    $stillOpen = Find-NativeModal 'Save Mano assembly'
    if ($null -ne $stillOpen) { Click-NativeButton $stillOpen 2; Wait-Closed 'Save Mano assembly' }
    if ((Read-ExportOutcome $main $target) -cne 'cancelled') { throw 'Decline did not return cancellation in the app' }
    if ((DiskBytes $target) -cne [Convert]::ToBase64String($sentinel)) { throw 'Decline did not preserve original file bytes' }
    $report.decline_preserves_original = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-NativeButton $save 1
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'second native overwrite confirmation'
    Click-OverwriteChoice $confirm 'Yes'
    Wait-Closed 'Confirm Save As'
    Wait-Closed 'Save Mano assembly'
    Wait-Probe { (DiskBytes $target) -ceq $expected } 'exact ASM replacement bytes' | Out-Null
    if ((Read-ExportOutcome $main $target) -cne 'saved_requested_target') { throw 'Confirmed overwrite did not report the requested destination' }
    $report.confirm_replaces_exactly = $true
    Test-ExtensionBoundary 'asm' 'Export assembly' 'Save Mano assembly' $expected

    $report['stage'] = 'circuit-navigation'
    Click-Named $main 'Circuit lab'
    $circuitLiteral = (@('{',
        '  "format": "mano-project",',
        '  "version": 1,',
        '  "kind": "circuit",',
        '  "payload": {',
        '    "nodes": [',
        '      {',
        '        "id": "A",',
        '        "type": "INPUT",',
        '        "x": 70,',
        '        "y": 110,',
        '        "value": 0',
        '      },',
        '      {',
        '        "id": "B",',
        '        "type": "INPUT",',
        '        "x": 70,',
        '        "y": 250,',
        '        "value": 0',
        '      },',
        '      {',
        '        "id": "X",',
        '        "type": "XOR",',
        '        "x": 300,',
        '        "y": 100',
        '      },',
        '      {',
        '        "id": "G",',
        '        "type": "AND",',
        '        "x": 300,',
        '        "y": 260',
        '      },',
        '      {',
        '        "id": "SUM",',
        '        "type": "PROBE",',
        '        "x": 550,',
        '        "y": 100',
        '      },',
        '      {',
        '        "id": "CARRY",',
        '        "type": "PROBE",',
        '        "x": 550,',
        '        "y": 260',
        '      }',
        '    ],',
        '    "wires": [',
        '      {',
        '        "from": "A",',
        '        "to": "X",',
        '        "pin": 0',
        '      },',
        '      {',
        '        "from": "B",',
        '        "to": "X",',
        '        "pin": 1',
        '      },',
        '      {',
        '        "from": "A",',
        '        "to": "G",',
        '        "pin": 0',
        '      },',
        '      {',
        '        "from": "B",',
        '        "to": "G",',
        '        "pin": 1',
        '      },',
        '      {',
        '        "from": "X",',
        '        "to": "SUM",',
        '        "pin": 0',
        '      },',
        '      {',
        '        "from": "G",',
        '        "to": "CARRY",',
        '        "pin": 0',
        '      }',
        '    ]',
        '  }',
        '}',
        '') -join "`n")
    $report['stage'] = 'circuit-export'
    Test-AdditionalExport 'mano' 'Export circuit project' 'Save Mano circuit project' $circuitLiteral
    Click-Named $main 'RTL / ASM'
    $report['stage'] = 'reverse-navigation'
    Switch-ReverseDirection $main
    $report['stage'] = 'reverse-translation'
    # The direction click is asynchronous. Wait for the reverse editor itself,
    # then use its documented Ctrl+Enter shortcut instead of a generic Translate
    # button that could still belong to the outgoing forward panel.
    $name = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) 'Assembly source'
    $edit = Wait-Probe {
        foreach ($candidate in $main.FindAll($descendants, $name)) {
            $info = $candidate.Current
            if ($info.ControlType -eq [System.Windows.Automation.ControlType]::Edit -and $info.IsEnabled -and $info.IsKeyboardFocusable) {
                return $candidate
            }
        }
    } 'reverse assembly source editor'
    $value = $null
    if (!$edit.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$value)) { throw 'Reverse editor has no value readback' }
    $expectedSource = "ORG 100`nLDA A`nADD B`nSTA SUM`nHLT`nORG 300`nA, DEC 5`nB, DEC 2`nSUM, DEC 0`nEND"
    if ($value.Current.Value.Replace("`r`n","`n") -cne $expectedSource) { throw 'Unexpected reverse sample source' }
    $handle = [IntPtr]$main.Current.NativeWindowHandle
    [void][ManoDialogControls]::SetForegroundWindow($handle)
    $edit.SetFocus()
    Wait-Probe {
        [ManoDialogControls]::GetForegroundWindow() -eq $handle -and
        [System.Windows.Automation.Automation]::Compare($edit,[System.Windows.Automation.AutomationElement]::FocusedElement)
    } 'verified reverse editor keyboard focus' 5 | Out-Null
    [System.Windows.Forms.SendKeys]::SendWait('^{ENTER}')
    $report['reverse_shortcut_sent'] = $true
    Wait-Probe { Find-Button $main 'Export RTL file' } 'enabled reverse export after editor shortcut' | Out-Null
    $rtlLiteral = (@('# LDA 300 | program address 100',
        'AC {ARROW} M[300]',
        '',
        '# ADD 301 | program address 101',
        'AC {ARROW} AC + M[301]',
        '',
        '# STA 302 | program address 102',
        'M[302] {ARROW} AC',
        '',
        '# HLT | program address 103',
        'S {ARROW} 0',
        '',
        '# Incomplete program listing: 3 data words and non-default program layout not reproduced. Keep the original assembly to rebuild the complete program.',
        '') -join "`n").Replace('{ARROW}',[string][char]0x2190)
    $report['stage'] = 'reverse-export'
    Test-AdditionalExport 'rtl' 'Export RTL file' 'Save Mano RTL source' $rtlLiteral

    $report['stage'] = 'guided-navigation'
    Switch-ReverseDirection $main 'RTL to assembly'
    # Use the normal mode selector and plain source editor rather than
    # depending on the example library's compound accessibility labels.
    Click-Named $main 'Use plain text editor'
    $comboKind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::ComboBox)
    $mode = Wait-Probe {
        $matches = @()
        foreach ($candidate in $main.FindAll($descendants,$comboKind)) {
            $info = $candidate.Current
            if ($info.IsEnabled -and $info.IsKeyboardFocusable -and $info.Name -ieq 'MODE') {
                $matches += $candidate
            }
        }
        if ($matches.Count -eq 1) { return $matches[0] }
    } 'unique forward mode selector'
    $handle = [IntPtr]$main.Current.NativeWindowHandle
    [void][ManoDialogControls]::SetForegroundWindow($handle)
    $mode.SetFocus()
    Wait-Probe {
        [ManoDialogControls]::GetForegroundWindow() -eq $handle -and
        [System.Windows.Automation.Automation]::Compare($mode,[System.Windows.Automation.AutomationElement]::FocusedElement)
    } 'verified mode selector keyboard focus' 5 | Out-Null
    # Guided is the last option of the actual forward mode selector.
    [System.Windows.Forms.SendKeys]::SendWait('{END}')
    $report['stage'] = 'guided-translation'
    $name = Match-Property ([System.Windows.Automation.AutomationElement]::NameProperty) 'RTL source'
    $edit = Wait-Probe {
        foreach ($candidate in $main.FindAll($descendants,$name)) {
            $info = $candidate.Current
            if ($info.ControlType -eq [System.Windows.Automation.ControlType]::Edit -and $info.IsEnabled -and $info.IsKeyboardFocusable) {
                return $candidate
            }
        }
    } 'forward plain source editor'
    $source = "M[200] " + [char]0x2190 + " 1"
    $report['guided_input_attempts'] = @()
    # Reacquire the live WebView edit and its value pattern after each paste.
    # A provider may replace its accessibility node on a React render.
    # Retain exact readback, verified foreground/focus and the real keyboard path.
    $readback = $false
    for ($attempt=1; $attempt -le 3; $attempt++) {
        $edit = Wait-Probe {
            foreach ($candidate in $main.FindAll($descendants,$name)) {
                if ($candidate.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit -and
                    $candidate.Current.IsEnabled -and $candidate.Current.IsKeyboardFocusable -and
                    !$candidate.Current.IsOffscreen) { return $candidate }
            }
        } 'live visible guided editor'
        [void][ManoDialogControls]::SetForegroundWindow($handle)
        $edit.SetFocus()
        Wait-Probe {
            [ManoDialogControls]::GetForegroundWindow() -eq $handle -and
            [System.Windows.Automation.Automation]::Compare($edit,[System.Windows.Automation.AutomationElement]::FocusedElement)
        } 'verified guided editor keyboard focus' 5 | Out-Null
        $observation = [ordered]@{attempt=$attempt;exact=$false;last_value=$null}
        $report.guided_input_attempts += $observation
        [System.Windows.Forms.Clipboard]::SetText($source)
        try {
            [System.Windows.Forms.SendKeys]::SendWait('^a')
            [System.Windows.Forms.SendKeys]::SendWait('^v')
            try {
                Wait-Probe {
                    foreach ($candidate in $main.FindAll($descendants,$name)) {
                        if ($candidate.Current.ControlType -ne [System.Windows.Automation.ControlType]::Edit -or
                            $candidate.Current.IsOffscreen -or !$candidate.Current.IsEnabled) { continue }
                        $liveValue = $null
                        if ($candidate.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$liveValue) -and !$liveValue.Current.IsReadOnly) {
                            $observation.last_value = $liveValue.Current.Value
                            if ($observation.last_value -ceq $source -and
                                [ManoDialogControls]::GetForegroundWindow() -eq $handle -and
                                [System.Windows.Automation.Automation]::Compare($candidate,[System.Windows.Automation.AutomationElement]::FocusedElement)) {
                                return $true
                            }
                        }
                    }
                } 'exact guided RTL source readback with verified focus' 5 | Out-Null
                $observation.exact = $true
                $readback = $true
            } catch {
                if (!$_.Exception.Message.Contains('UI Automation did not observe: exact guided RTL source readback')) { throw }
            }
        } finally { [System.Windows.Forms.Clipboard]::Clear() }
        if ($readback) { break }
    }
    if (!$readback) { throw 'Exact guided RTL source readback failed after bounded keyboard retries' }
    [System.Windows.Forms.SendKeys]::SendWait('^{ENTER}')
    Wait-Probe { Find-Button $main 'Export annotated guided ASM' } 'enabled annotated export' | Out-Null
    if ($null -ne (Find-Button $main 'Export assembly')) { throw 'Unannotated export enabled for guided result' }
    $literal = (@('# Mano Studio',
        '# Guided sequence; not a single Mano instruction',
        '# MANO_SEQUENCE_STORE_CLOBBERS_AC',
        '# This is not one named Mano instruction. The sequence reproduces the stated data result using standard instructions; timing, PC, SC and interrupt behavior are not equivalent.',
        '# The destination must be writable data memory. AC is overwritten.',
        'CLA','INC','STA 200','') -join "`n")
    $report['stage'] = 'guided-export'
    $guidedPath = Join-Path $documents ($persian + '.guided.asm')
    $guidedDialog = Open-SaveAs 'Export annotated guided ASM' 'Save guided Mano assembly'
    Set-NativeFileName $guidedDialog $guidedPath
    Click-NativeButton $guidedDialog 1
    Wait-Closed 'Save guided Mano assembly'
    if ((Read-ExportOutcome $main $guidedPath) -cne 'saved_requested_target' -or
        !(Test-Path -LiteralPath $guidedPath -PathType Leaf) -or
        (DiskBytes $guidedPath) -cne [Convert]::ToBase64String($encoding.GetBytes($literal))) {
        throw 'Guided export failed exact annotated bytes'
    }
    $report['guided_exact_save'] = $true
    $report['guided_bytes'] = (Get-Item -LiteralPath $guidedPath).Length
    $report['guided_sha256'] = (Get-FileHash -LiteralPath $guidedPath -Algorithm SHA256).Hash.ToLowerInvariant()
    $report['stage'] = 'guided-unwritable-directory'
    # Restrict only a disposable synthetic directory owned by this test.
    # Prove the write denial independently before attempting a native save.
    $blocked = Join-Path $documents 'No new files'
    New-Item -ItemType Directory -Path $blocked | Out-Null
    $blockedTarget = Join-Path $blocked 'existing.guided.asm'
    [IO.File]::WriteAllBytes($blockedTarget,$sentinel)
    $originalAcl = Get-Acl -LiteralPath $blocked
    $restrictedAcl = Get-Acl -LiteralPath $blocked
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $rule = [Security.AccessControl.FileSystemAccessRule]::new(
        $sid,[Security.AccessControl.FileSystemRights]::CreateFiles,
        [Security.AccessControl.AccessControlType]::Deny)
    $restrictedAcl.AddAccessRule($rule)
    $blockedResult = [ordered]@{create_denied=$false;writer_error_observed=$false;original_bytes_preserved=$false;temporary_files_absent=$false;retry_exact=$false}
    $report['unwritable_directory'] = $blockedResult
    try {
        Set-Acl -LiteralPath $blocked -AclObject $restrictedAcl
        $probe = Join-Path $blocked 'write-probe.tmp'
        try { [IO.File]::WriteAllBytes($probe,$sentinel) }
        catch [UnauthorizedAccessException] { $blockedResult.create_denied = $true }
        if (!$blockedResult.create_denied -or (Test-Path -LiteralPath $probe)) { throw 'Synthetic directory did not deny file creation' }
        $guidedDialog = Open-SaveAs 'Export annotated guided ASM' 'Save guided Mano assembly'
        Set-NativeFileName $guidedDialog $blockedTarget
        Click-NativeButton $guidedDialog 1
        $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'overwrite prompt in restricted directory'
        Click-OverwriteChoice $confirm 'Yes'
        Wait-Closed 'Confirm Save As'
        Wait-Closed 'Save guided Mano assembly'
        $blockedResult['ui_outcome'] = Read-ExportOutcome $main $blockedTarget
        $kind = Match-Property ([System.Windows.Automation.AutomationElement]::ControlTypeProperty) ([System.Windows.Automation.ControlType]::Text)
        foreach ($node in $main.FindAll($descendants,$kind)) {
            if (!$node.Current.IsOffscreen -and $node.Current.Name.StartsWith('Save failed: Unable to save export:',[StringComparison]::Ordinal)) {
                $blockedResult.writer_error_observed = $true
            }
        }
        $blockedResult.original_bytes_preserved = (DiskBytes $blockedTarget) -ceq [Convert]::ToBase64String($sentinel)
        $blockedResult.temporary_files_absent = @(Get-ChildItem -LiteralPath $blocked -Force).Count -eq 1
        if ($blockedResult.ui_outcome -cne 'failed' -or !$blockedResult.writer_error_observed -or
            !$blockedResult.original_bytes_preserved -or !$blockedResult.temporary_files_absent) {
            throw 'Restricted-directory native writer acceptance failed'
        }
    } finally { Set-Acl -LiteralPath $blocked -AclObject $originalAcl }
    $retry = Join-Path $blocked 'retry.guided.asm'
    $guidedDialog = Open-SaveAs 'Export annotated guided ASM' 'Save guided Mano assembly'
    Set-NativeFileName $guidedDialog $retry
    Click-NativeButton $guidedDialog 1
    Wait-Closed 'Save guided Mano assembly'
    if ((Read-ExportOutcome $main $retry) -cne 'saved_requested_target' -or
        (DiskBytes $retry) -cne [Convert]::ToBase64String($encoding.GetBytes($literal)) -or
        (DiskBytes $blockedTarget) -cne [Convert]::ToBase64String($sentinel)) {
        throw 'Retry after restoring directory access failed'
    }
    $blockedResult.retry_exact = $true
    $report['stage'] = 'complete'
} catch {
    $report['failure'] = $_.Exception.Message
    throw
} finally {
    if ($app -and !$app.HasExited) { Stop-Process -Id $app.Id -Force }
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
    $report | ConvertTo-Json -Depth 6 | Write-Host
    New-Item -ItemType Directory -Force -Path $EvidenceDirectory | Out-Null
    $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $EvidenceDirectory 'native-save-uia.json')
}
