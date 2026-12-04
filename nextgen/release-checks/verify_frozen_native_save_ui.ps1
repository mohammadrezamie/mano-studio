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
function Open-SaveAs {
    Click-Named $main 'Export assembly'
    $dialog = Wait-Probe { Find-NativeModal 'Save Mano assembly' } 'real native Save As #32770 dialog in the app process'
    Write-Host "Observed native Save As class=$($dialog.Current.ClassName) process=$($dialog.Current.ProcessId)."
    return $dialog
}
function Set-NativeFileName($dialog, [string]$path) {
    $id = [System.Windows.Automation.AutomationElement]::AutomationIdProperty
    $control = [System.Windows.Automation.AutomationElement]::ControlTypeProperty
    $kind = Match-Property $control ([System.Windows.Automation.ControlType]::Edit)
    # The shell dialog can publish the filename field after its outer HWND appears.
    # An unlabeled inner edit is valid only under the dialog's filename combo.
    $field = Wait-Probe {
        $containers = @($dialog.FindAll($descendants, (Match-Property $id '1148')))
        $matches = @($dialog.FindAll($descendants, $kind) | Where-Object {
            $_.Current.ProcessId -eq $app.Id -and $_.Current.IsEnabled -and
                ($_.Current.Name -match '^File name\s*:?function DiskBytes([string]$p) {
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
    Click-Named $main 'Skip tour'
    Click-Named $main 'RTL / ASM'
    Click-Named $main 'Translate'

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    Wait-Closed 'Save Mano assembly'
    Wait-Probe { (Test-Path -LiteralPath $target -PathType Leaf) -and (DiskBytes $target) -ceq $expected } 'exact ASM bytes in Persian Unicode path' | Out-Null
    $report.save_unicode = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $cancelled
    Click-Named $save 'Cancel'
    Wait-Closed 'Save Mano assembly'
    if ((Test-Path -LiteralPath $cancelled) -or (DiskBytes $target) -cne $expected) { throw 'Cancel altered test files' }
    $report.cancel_no_file = $true

    [IO.File]::WriteAllBytes($target, $sentinel)
    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'native overwrite confirmation'
    Click-Named $confirm 'No'
    Wait-Closed 'Confirm Save As'
    $stillOpen = Find-NativeModal 'Save Mano assembly'
    if ($null -ne $stillOpen) { Click-Named $stillOpen 'Cancel'; Wait-Closed 'Save Mano assembly' }
    if ((DiskBytes $target) -cne [Convert]::ToBase64String($sentinel)) { throw 'Decline did not preserve original file bytes' }
    $report.decline_preserves_original = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'second native overwrite confirmation'
    Click-Named $confirm 'Yes'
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
 -or $_.Current.AutomationId -eq '1001')
        })
        foreach ($container in $containers) {
            if ($container.Current.ControlType -eq [System.Windows.Automation.ControlType]::Edit) {
                $matches += $container
            } else {
                $matches += @($container.FindAll($descendants, $kind))
            }
        }
        $patterns = @{}
        foreach ($candidate in $matches) {
            if ($candidate.Current.ProcessId -ne $app.Id -or !$candidate.Current.IsEnabled -or $candidate.Current.IsOffscreen) { continue }
            $value = $null
            if ($candidate.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$value) -and !$value.Current.IsReadOnly) {
                $patterns[($candidate.GetRuntimeId() -join ',')] = $value
            }
        }
        if ($patterns.Count -eq 1) { return @($patterns.Values)[0] }
    } 'one ready writable File name control in native Save As'
    $field.SetValue($path)
    if ($field.Current.Value -cne $path) { throw 'Visible Save As filename did not retain the exact test path' }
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
    Click-Named $main 'Skip tour'
    Click-Named $main 'RTL / ASM'
    Click-Named $main 'Translate'

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    Wait-Closed 'Save Mano assembly'
    Wait-Probe { (Test-Path -LiteralPath $target -PathType Leaf) -and (DiskBytes $target) -ceq $expected } 'exact ASM bytes in Persian Unicode path' | Out-Null
    $report.save_unicode = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $cancelled
    Click-Named $save 'Cancel'
    Wait-Closed 'Save Mano assembly'
    if ((Test-Path -LiteralPath $cancelled) -or (DiskBytes $target) -cne $expected) { throw 'Cancel altered test files' }
    $report.cancel_no_file = $true

    [IO.File]::WriteAllBytes($target, $sentinel)
    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'native overwrite confirmation'
    Click-Named $confirm 'No'
    Wait-Closed 'Confirm Save As'
    $stillOpen = Find-NativeModal 'Save Mano assembly'
    if ($null -ne $stillOpen) { Click-Named $stillOpen 'Cancel'; Wait-Closed 'Save Mano assembly' }
    if ((DiskBytes $target) -cne [Convert]::ToBase64String($sentinel)) { throw 'Decline did not preserve original file bytes' }
    $report.decline_preserves_original = $true

    $save = Open-SaveAs
    Set-NativeFileName $save $target
    Click-Named $save 'Save'
    $confirm = Wait-Probe { Find-NativeModal 'Confirm Save As' } 'second native overwrite confirmation'
    Click-Named $confirm 'Yes'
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
