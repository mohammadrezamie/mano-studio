# Actual UI only, on a disposable hosted desktop. Never edit WebView storage directly.
param([Parameter(Mandatory=$true)][string]$InputDirectory)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ManoReviewPointer {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flag);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
  public static bool Click(IntPtr root, int x, int y) {
    if(root == IntPtr.Zero || GetForegroundWindow()!=root) return false;
    POINT pt = new POINT { X=x, Y=y };
    IntPtr target=WindowFromPoint(pt);
    if(target==IntPtr.Zero || GetAncestor(target,2)!=root) return false;
    if(!SetCursorPos(x,y)) return false;
    if(GetForegroundWindow()!=root || GetAncestor(WindowFromPoint(pt),2)!=root) return false;
    mouse_event(2,0,0,0,UIntPtr.Zero);
    mouse_event(4,0,0,0,UIntPtr.Zero);
    return true;
  }
}
'@
[void][ManoReviewPointer]::SetProcessDPIAware()


$inputDir=(Resolve-Path -LiteralPath $InputDirectory).Path
$runner=[IO.Path]::GetFullPath($env:RUNNER_TEMP).TrimEnd('\')+'\'
if(!$inputDir.StartsWith($runner,[StringComparison]::OrdinalIgnoreCase)){throw 'Review input outside disposable runner'}
$proof=Get-Content -LiteralPath (Join-Path $inputDir 'provenance.json') -Raw | ConvertFrom-Json
$exe=Join-Path $inputDir 'app/mano-studio-gen2.exe'
if($proof.head -cne '9b9b70f8e4fb93773558bb203bcebb246afd8e89' -or $proof.public_release_approved -ne $false -or (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant() -cne $proof.exe_sha256){throw 'Wrong executable identity'}
$A=[System.Windows.Automation.AutomationElement]
$scope=[System.Windows.Automation.TreeScope]::Descendants
$clock=[Diagnostics.Stopwatch]::StartNew()
$script:proc=$null
$report=[ordered]@{schema=1;head=$proof.head;exe_sha256=$proof.exe_sha256;artifact_id=$proof.artifact_id;phase='preflight';cases=@();completed=$false;publication_approved=$false;upgrade_verified=$false;offline_bootstrap_verified=$false}
function Root {
    if(!$script:proc){return $null}
    $script:proc.Refresh()
    if($script:proc.HasExited){throw 'App exited unexpectedly'}
    if($script:proc.MainWindowHandle -eq [IntPtr]::Zero){return $null}
    return $A::FromHandle($script:proc.MainWindowHandle)
}
function Find-Named([string]$Name,[string]$Kind='',[bool]$Visible=$true){
    $window=Root
    if(!$window){return}
    $c=[System.Windows.Automation.PropertyCondition]::new($A::NameProperty,$Name)
    foreach($e in $window.FindAll($scope,$c)){
        if($e.Current.IsEnabled -and (!$Visible -or !$e.Current.IsOffscreen) -and (!$Kind -or $e.Current.ControlType.ProgrammaticName -ceq "ControlType.$Kind")){$e}
    }
}
function Foreground {
    $script:proc.Refresh()
    $hwnd=$script:proc.MainWindowHandle
    if($script:proc.HasExited -or $hwnd -eq [IntPtr]::Zero){throw 'Verified app HWND unavailable'}
    [void][ManoReviewPointer]::SetForegroundWindow($hwnd)
    Start-Sleep -Milliseconds 120
    if([ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Verified app cannot be foregrounded'}
    return $hwnd
}
function Wait-Control([string]$Name,[string]$Kind='',[int]$Seconds=20){
    $deadline=$clock.Elapsed.TotalSeconds+$Seconds
    do{
        $visible=@(Find-Named $Name $Kind)
        if($visible.Count -eq 1){return $visible[0]}
        if($visible.Count -gt 1){throw "Ambiguous visible control: $Name [$Kind]"}
        $all=@(Find-Named $Name $Kind $false)
        if($all.Count -eq 1){
            $pattern=$null
            if($all[0].TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$pattern)){
                [void](Foreground)
                $pattern.ScrollIntoView()
            }
        }
        Start-Sleep -Milliseconds 220
    }while($clock.Elapsed.TotalSeconds -lt $deadline)
    throw "UI Automation control unavailable: $Name [$Kind]"
}
function Activate($e){
    $hwnd=Foreground
    if($e.Current.IsOffscreen -or !$e.Current.IsEnabled){throw 'Control not interactable'}
    # Scroll the exact control, then try its physical point.
    $scroll=$null
    if($e.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$scroll)){
        $scroll.ScrollIntoView()
        Start-Sleep -Milliseconds 180
    }
    $point=[System.Windows.Point]::new(0.0,0.0)
    $hasPoint=$false
    try{$hasPoint=$e.TryGetClickablePoint([ref]$point)}catch{$hasPoint=$false}
    if($hasPoint -and [ManoReviewPointer]::Click($hwnd,[int][Math]::Round($point.X),[int][Math]::Round($point.Y))){
        Start-Sleep -Milliseconds 220
        return
    }
    if($e.Current.ControlType.ProgrammaticName -cne 'ControlType.Button'){throw 'No verified physical point for non-button control'}
    $e.SetFocus()
    Start-Sleep -Milliseconds 180
    if(!$e.Current.HasKeyboardFocus -or !$e.Current.IsEnabled -or [ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Cannot prove button keyboard focus'}
    [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
    Start-Sleep -Milliseconds 220
}
function Press-Button([string]$Name){Activate (Wait-Control $Name 'Button')}
function Press-Nav([string]$Name){
    # The activity rail intentionally duplicates some navigation captions.
    # Select only a unique button under the named Main menu group.
    $menu=Wait-Control 'Main menu' 'Group'
    $condition=[System.Windows.Automation.PropertyCondition]::new($A::NameProperty,$Name)
    $items=@($menu.FindAll($scope,$condition)|Where-Object {$_.Current.ControlType.ProgrammaticName -ceq 'ControlType.Button' -and $_.Current.IsEnabled -and !$_.Current.IsOffscreen})
    if($items.Count -ne 1){throw "Ambiguous main-menu control: $Name"}
    Activate $items[0]
}
function Guarded-Keys([string]$Keys){
    if([ManoReviewPointer]::GetForegroundWindow() -ne $script:proc.MainWindowHandle){throw 'Verified app lost foreground'}
    [System.Windows.Forms.SendKeys]::SendWait($Keys)
}
function Normalize-Editor([string]$Text){
    return $Text.Replace(([string][char]13+[char]10),[string][char]10).Replace([char]13,[char]10)
}
function Focus-Editor([string]$Name){
    $e=Wait-Control $Name 'Edit'
    Activate $e
    $e=Wait-Control $Name 'Edit'
    if(!$e.Current.HasKeyboardFocus){
        [void](Foreground)
        $e.SetFocus()
        Start-Sleep -Milliseconds 180
        $e=Wait-Control $Name 'Edit'
    }
    if(!$e.Current.HasKeyboardFocus -or [ManoReviewPointer]::GetForegroundWindow() -ne $script:proc.MainWindowHandle){throw "Verified editor lacks keyboard focus: $Name"}
    return $e
}
function Read-Editor([string]$Name){
    $e=Wait-Control $Name 'Edit'
    $pattern=$null
    if($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$pattern)){return (Normalize-Editor $pattern.Current.Value)}
    $pattern=$null
    if($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern,[ref]$pattern)){return (Normalize-Editor $pattern.DocumentRange.GetText(-1))}
    throw "No editor value readback: $Name"
}
function Copy-Editor([string]$Name){
    $null=Focus-Editor $Name
    # A unique sentinel prevents an unchanged clipboard from passing readback.
    $sentinel='mano-native-copy-sentinel-'+[Guid]::NewGuid().ToString('N')
    [System.Windows.Forms.Clipboard]::SetText($sentinel)
    try{
        Guarded-Keys '^a'
        Guarded-Keys '^c'
        $until=$clock.Elapsed.TotalSeconds+4
        do{
            $copied=[System.Windows.Forms.Clipboard]::GetText()
            if($copied -cne $sentinel){return (Normalize-Editor $copied)}
            Start-Sleep -Milliseconds 150
        }while($clock.Elapsed.TotalSeconds -lt $until)
        throw "Editor clipboard readback did not complete: $Name"
    }finally{[System.Windows.Forms.Clipboard]::Clear()}
}
function Assert-Editor([string]$Name,[string]$Expected){
    $deadline=$clock.Elapsed.TotalSeconds+5
    $actual=''
    do{
        $actual=Read-Editor $Name
        if($actual -ceq $Expected){return}
        Start-Sleep -Milliseconds 200
    }while($clock.Elapsed.TotalSeconds -lt $deadline)
    $copied=Copy-Editor $Name
    if($copied -ceq $Expected){
        Write-Host "Exact synthetic editor text verified through real copy: $Name"
        return
    }
    # The runner has only our synthetic source. Preserve diagnostic bytes,
    # including invisible marks/newlines, instead of guessing why UIA differs.
    $report.editor_diagnostic=[ordered]@{
        name=$Name;expected_utf8=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Expected))
        uia_utf8=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($actual))
        copied_utf8=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($copied))
    }
    Write-Host ('Synthetic editor mismatch: '+($report.editor_diagnostic|ConvertTo-Json -Compress))
    throw "Exact editor text did not match: $Name"
}
function Paste-Editor([string]$Name,[string]$Text){
    $null=Focus-Editor $Name
    [System.Windows.Forms.Clipboard]::SetText($Text)
    try{
        Guarded-Keys '^a'
        Guarded-Keys '^v'
        # WebView paste can finish asynchronously after SendWait returns.
        # Keep the synthetic clipboard value alive until text is read back.
        Start-Sleep -Milliseconds 500
        Assert-Editor $Name $Text
    }finally{[System.Windows.Forms.Clipboard]::Clear()}
}
function Read-Mode([string]$Name){
    $e=Wait-Control $Name 'ComboBox'
    $pattern=$null
    if($e.TryGetCurrentPattern([System.Windows.Automation.SelectionPattern]::Pattern,[ref]$pattern)){
        $selected=@($pattern.Current.GetSelection())
        if($selected.Count -eq 1){return $selected[0].Current.Name}
    }
    $pattern=$null
    if($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$pattern)){return $pattern.Current.Value}
    throw "No mode readback: $Name"
}
function Select-Mode([string]$Name,[bool]$Last,[string]$Expected){
    Activate (Wait-Control $Name 'ComboBox')
    if($Last){Guarded-Keys '{END}{ENTER}'}else{Guarded-Keys '{HOME}{ENTER}'}
    Start-Sleep -Milliseconds 300
    if((Read-Mode $Name) -cne $Expected){throw "Mode did not match: $Name"}
}
$nl=[string][char]10
$workspaces=@(
    @{kind='rtl';editor='RTL source';mode='MODE';first='Automatic detection';last='Guided sequence (non-standard)';text=('AC ← 1'+$nl+'; incomplete فارسی'+$nl+'?')},
    @{kind='asm';editor='Assembly source';mode='Output format';first='Compact, exact operands';last='Untimed microoperations';text=('ORG 100'+$nl+'; incomplete فارسی'+$nl+'?')},
    @{kind='cpu';editor='Assembly program';mode='Clock limit';first='32';last='512';text=('ORG 200'+$nl+'; incomplete فارسی'+$nl+'?')}
)
function Go-Workspace($spec){
    if($spec.kind -eq 'cpu'){Press-Nav 'Computer';$null=Wait-Control $spec.editor 'Edit';return}
    Press-Nav 'RTL / ASM'
    if($spec.kind -eq 'rtl'){
        if(@(Find-Named 'Assembly source' 'Edit').Count -eq 1){Press-Button 'RTL to assembly'}
        if(@(Find-Named 'Use plain text editor' 'Button' $false).Count -eq 1){Press-Button 'Use plain text editor'}
    }else{
        if(@(Find-Named 'Assembly source' 'Edit').Count -eq 0){Press-Button 'Assembly to RTL'}
    }
    $null=Wait-Control $spec.editor 'Edit'
}
function Open-Recovery {
    if(@(Find-Named 'Refresh' 'Button' $false).Count -eq 0){
        Press-Button 'Recovery across app restarts'
    }
    $null=Wait-Control 'Refresh' 'Button'
}
function Confirm-Action([string]$Action){Press-Button $Action;Press-Button 'Confirm'}
function Wait-Label([string]$Name){$null=Wait-Control $Name '' 12}
function Start-App([bool]$First){
    if((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant() -cne $proof.exe_sha256){throw 'Executable changed between launches'}
    $script:proc=Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe -Parent) -PassThru
    if($First){Activate (Wait-Control 'Skip tour' 'Button' 45)}
    $null=Wait-Control 'Settings' 'Button' 45
    if(!$First -and @(Find-Named 'Skip tour' 'Button').Count){throw 'Unexpected repeated onboarding'}
}
function Stop-App {
    if(!$script:proc){return}
    $script:proc.Refresh()
    if($script:proc.HasExited){throw 'App exited before normal close'}
    if(!$script:proc.CloseMainWindow() -or !$script:proc.WaitForExit(20000)){throw 'Normal app close failed'}
    if($script:proc.ExitCode -ne 0){throw 'Normal app close returned error'}
    $script:proc=$null
}
try{
    $report.phase='seed'
    Start-App $true
    foreach($spec in $workspaces){
        $report.phase='seed-'+$spec.kind
        Go-Workspace $spec
        Select-Mode $spec.mode $true $spec.last
        Paste-Editor $spec.editor $spec.text
        Open-Recovery
        Wait-Label 'No recovery copy yet.'
        Confirm-Action 'Keep recovery copy'
        Wait-Label 'Matches active source'
        # Leave a different live draft before closing so ordinary session
        # recovery cannot be mistaken for automatic restoration of the copy.
        Paste-Editor $spec.editor ("live before close "+$spec.kind)
        Wait-Label 'Different from active source'
        $report.cases+= [ordered]@{phase='seed';kind=$spec.kind;exact_source=$true;mode=$spec.last;explicit_keep=$true;live_changed_after_keep=$true}
    }
    Stop-App
    $report.phase='restart'
    Start-App $false
    foreach($spec in $workspaces){
        $report.phase='restore-'+$spec.kind
        Go-Workspace $spec
        if((Read-Editor $spec.editor) -ceq $spec.text -or (Copy-Editor $spec.editor) -ceq $spec.text){throw 'Source automatically restored; cannot establish explicit-only recovery'}
        $live="live unsaved "+$spec.kind
        Select-Mode $spec.mode $false $spec.first
        Paste-Editor $spec.editor $live
        Open-Recovery
        Wait-Label 'Different from active source'
        Press-Button 'Restore source'
        Press-Button 'Cancel'
        Assert-Editor $spec.editor $live
        Confirm-Action 'Restore source'
        Assert-Editor $spec.editor $spec.text
        if((Read-Mode $spec.mode) -cne $spec.last){throw 'Restored mode differs'}
        Wait-Label 'Matches active source'
        Confirm-Action 'Remove copy'
        Wait-Label 'No recovery copy yet.'
        Assert-Editor $spec.editor $spec.text
        $report.cases+= [ordered]@{phase='restore-remove';kind=$spec.kind;not_automatically_restored=$true;cancel_preserved_active=$true;exact_source=$true;mode=$spec.last;remove_preserved_active=$true}
    }
    Stop-App
    $report.phase='second-restart'
    Start-App $false
    foreach($spec in $workspaces){
        $report.phase='confirm-removal-'+$spec.kind
        Go-Workspace $spec
        Open-Recovery
        Wait-Label 'No recovery copy yet.'
        $report.cases+= [ordered]@{phase='second-restart';kind=$spec.kind;copy_remains_absent=$true}
    }
    Stop-App
    $report.phase='complete';$report.completed=$true
    Write-Host 'PASS: three actual launches, explicit source recovery and removal for all three editors'
}catch{
    $report.failure=[ordered]@{message=$_.Exception.Message;line=$_.InvocationInfo.ScriptLineNumber;stack=$_.ScriptStackTrace}
    try{
        $window=Root
        if($window){$window.FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {!$_.Current.IsOffscreen} | Select-Object -First 120 | ForEach-Object {Write-Host ($_.Current.ControlType.ProgrammaticName+' '+$_.Current.Name+' enabled='+$_.Current.IsEnabled)}}
    }catch{}
    throw
}finally{
    [System.Windows.Forms.Clipboard]::Clear()
    if($script:proc){$script:proc.Refresh();if(!$script:proc.HasExited){$script:proc.Kill();$script:proc.WaitForExit()}}
    $report|ConvertTo-Json -Depth 7|Set-Content -LiteralPath (Join-Path $inputDir 'native-recovery-result.json') -Encoding utf8
}
