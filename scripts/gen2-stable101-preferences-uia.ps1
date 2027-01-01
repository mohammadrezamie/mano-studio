# Windows accessibility-only driver, test profile, no debugging flags.
param([Parameter(Mandatory=$true)][int]$AppProcessId,[Parameter(Mandatory=$true)][ValidateSet('seed-stable','check-stable','seed-persian','check-persian')][string]$Phase)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes

# UIA InvokePattern returned without activating the WebView2 tour in the prior run.
# Use actual pointer input, but only on the verified foreground application window.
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

$A=[System.Windows.Automation.AutomationElement]
$scope=[System.Windows.Automation.TreeScope]::Descendants
$invokeId=[System.Windows.Automation.InvokePattern]::Pattern
$toggleId=[System.Windows.Automation.TogglePattern]::Pattern
$clock=[Diagnostics.Stopwatch]::StartNew()
$proc=Get-Process -Id $AppProcessId
function Root {
  $proc.Refresh()
  if($proc.HasExited){throw 'Installed application exited'}
  if($proc.MainWindowHandle -eq [IntPtr]::Zero){return $null}
  return $A::FromHandle($proc.MainWindowHandle)
}
function Find([string]$Name,[string]$Kind='') {
  $window=Root
  if(!$window){return}
  $c=[System.Windows.Automation.PropertyCondition]::new($A::NameProperty,$Name)
  foreach($e in $window.FindAll($scope,$c)){
    if(!$e.Current.IsOffscreen -and $e.Current.IsEnabled -and (!$Kind -or $e.Current.ControlType.ProgrammaticName -ceq "ControlType.$Kind")){ $e }
  }
}
function Wait-Control([string]$Name,[string]$Kind='', [int]$Seconds=20) {
  $deadline=$clock.Elapsed.TotalSeconds+$Seconds
  do{
    $items=@(Find $Name $Kind)
    if($items.Count){return $items[0]}
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $deadline)
  throw "UI Automation control unavailable: $Name [$Kind]"
}
function Activate($e){
  $proc.Refresh()
  $hwnd=$proc.MainWindowHandle
  if($proc.HasExited -or $hwnd -eq [IntPtr]::Zero){throw 'Missing verified application window'}
  [void][ManoReviewPointer]::SetForegroundWindow($hwnd)
  Start-Sleep -Milliseconds 150
  if([ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Hosted desktop cannot foreground the verified app'}
  $point=$e.GetClickablePoint()
  if($e.Current.IsOffscreen -or !$e.Current.IsEnabled){throw 'Control is not interactable'}
  if(![ManoReviewPointer]::Click($hwnd,[int][Math]::Round($point.X),[int][Math]::Round($point.Y))){throw 'Pointer target outside the verified app'}
  Start-Sleep -Milliseconds 250
}
function Wait-Gone([string]$Name,[string]$Kind='Button'){
  $until=$clock.Elapsed.TotalSeconds+12
  do{
    if(@(Find $Name $Kind).Count -eq 0){return}
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $until)
  throw "Control remained after activation: $Name"
}
function Toggle-State($e){
  $pattern=$null
  if(!$e.TryGetCurrentPattern($toggleId,[ref]$pattern)){throw "No toggle state: $($e.Current.Name)"}
  $state=$pattern.Current.ToggleState
  if($state -eq [System.Windows.Automation.ToggleState]::Indeterminate){throw 'Unexpected indeterminate toggle'}
  return ($state -eq [System.Windows.Automation.ToggleState]::On)
}
function Set-State([string]$Name,[bool]$Value){
  $e=Wait-Control $Name
  if((Toggle-State $e) -ne $Value){Activate $e}
  $until=$clock.Elapsed.TotalSeconds+8
  do{
    $e=Wait-Control $Name
    if((Toggle-State $e) -eq $Value){return}
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $until)
  throw "Setting did not change: $Name"
}
$en=@{settings='Settings';skip='Skip tour';light='Light';dark='Dark';reduce='Reduce transparency';motion='Interface animations';finish='Finish'}
$fa=@{settings='تنظیمات';skip='رد کردن راهنما';light='روشن';dark='تیره';reduce='کاهش شفافیت';motion='انیمیشن‌های نرم رابط';finish='پایان'}
function Open-Settings($l){Activate (Wait-Control $l.settings 'Button');$null=Wait-Control $l.finish 'Button'}
function Check-Settings($l,[bool]$Light,[bool]$Reduce,[bool]$Motion){
  foreach($pair in @(@($l.light,$Light),@($l.dark,(!$Light)),@($l.reduce,$Reduce),@($l.motion,$Motion))){
    if((Toggle-State (Wait-Control $pair[0])) -ne $pair[1]){throw "Unexpected persisted state: $($pair[0])"}
  }
}
try{
  if($Phase.StartsWith('seed-')){
    Activate (Wait-Control $en.skip 'Button' 45)
    Wait-Gone $en.skip
    Open-Settings $en
    Check-Settings $en $false $false $true
    if($Phase -eq 'seed-persian'){
      Activate (Wait-Control 'فارسی' 'Button')
      $null=Wait-Control $fa.finish 'Button'
      Set-State $fa.light $true
      Set-State $fa.reduce $false
      Set-State $fa.motion $false
      Check-Settings $fa $true $false $false
      Activate (Wait-Control $fa.finish 'Button')
      Wait-Gone $fa.finish
      $null=Wait-Control $fa.settings 'Button'
    }else{
      Set-State $en.reduce $true
      Check-Settings $en $false $true $true
      Activate (Wait-Control $en.finish 'Button')
      Wait-Gone $en.finish
    }
  }else{
    $l=if($Phase -eq 'check-persian'){$fa}else{$en}
    # Require the expected localized main Settings control, not a fallback default.
    $null=Wait-Control $l.settings 'Button' 45
    if(@(Find $en.skip 'Button').Count -or @(Find $fa.skip 'Button').Count){throw 'Onboarding returned unexpectedly'}
    Open-Settings $l
    if($Phase -eq 'check-persian'){Check-Settings $fa $true $false $false}
    else{Check-Settings $en $false $true $true}
    Activate (Wait-Control $l.finish 'Button')
    Wait-Gone $l.finish
  }
  Write-Host "UIA preference phase passed: $Phase"
}catch{
  try {
    $window=Root
    if($window){
      Write-Host 'Visible accessibility controls (diagnostic only):'
      $window.FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {!$_.Current.IsOffscreen} | Select-Object -First 100 | ForEach-Object {Write-Host ($_.Current.ControlType.ProgrammaticName+' '+$_.Current.Name)}
    }
  }catch{Write-Host 'Could not enumerate accessibility tree'}
  throw
}
