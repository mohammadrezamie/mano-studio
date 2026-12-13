# Windows accessibility-only driver, test profile, no debugging flags.
param([Parameter(Mandatory=$true)][int]$AppProcessId,[Parameter(Mandatory=$true)][string]$OutputDirectory)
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

# Independent production Save As exercise. All paths are synthetic test fixtures.
Add-Type -AssemblyName System.Windows.Forms
$dir=(Resolve-Path -LiteralPath $OutputDirectory).Path
$runner=[IO.Path]::GetFullPath($env:RUNNER_TEMP).TrimEnd('\')+'\'
if(!$dir.StartsWith($runner,[StringComparison]::OrdinalIgnoreCase)){throw 'Output directory outside disposable runner'}
if(@(Get-ChildItem -LiteralPath $dir -Force).Count){throw 'Output directory must begin empty'}
$expected="# Mano Studio`n# توالی راهنما؛ خارج از دستور مستقل مانو`n# MANO_SEQUENCE_STORE_CLOBBERS_AC`n# این ریزعملیات یک دستور مستقل مانو نیست. توالی پیشنهادی با دستورهای استاندارد نتیجه داده‌ای موردنظر را ایجاد می‌کند؛ زمان‌بندی، PC، SC و رفتار وقفه معادل نیستند.`n# مقصد باید حافظه داده قابل‌نوشتن باشد. مقدار قبلی AC از بین می‌رود.`nCLA`nINC`nSTA 200`n"
$target=Join-Path $dir 'تمرین‌راهنما.asm'
$cancelTarget=Join-Path $dir 'لغو.asm'
$encoding=[Text.UTF8Encoding]::new($false)
$expectedBytes=$encoding.GetBytes($expected)
function Actual-Bytes {
  if(!(Test-Path -LiteralPath $target -PathType Leaf)){throw 'Actual guided output missing'}
  $actual=[IO.File]::ReadAllBytes($target)
  if([Convert]::ToBase64String($actual) -cne [Convert]::ToBase64String($expectedBytes)){throw 'Actual production guided output differs from literal Persian byte oracle'}
}
function Guarded-Paste($element,[string]$Value){
  Activate $element
  $hwnd=$proc.MainWindowHandle
  if([ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Editor not foreground'}
  [System.Windows.Forms.Clipboard]::SetText($Value)
  try {
    if([ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Editor lost foreground'}
    [System.Windows.Forms.SendKeys]::SendWait('^a')
    [System.Windows.Forms.SendKeys]::SendWait('^v')
  }finally{[System.Windows.Forms.Clipboard]::Clear()}
}
function Wait-Dialog([string]$Title,[int]$Seconds=20){
  $deadline=$clock.Elapsed.TotalSeconds+$Seconds
  do{
    $root=$A::RootElement
    $condition=[System.Windows.Automation.PropertyCondition]::new($A::ProcessIdProperty,$AppProcessId)
    $windows=@($root.FindAll([System.Windows.Automation.TreeScope]::Children,$condition) | Where-Object {$_.Current.Name -ceq $Title -and $_.Current.ClassName -eq '#32770' -and !$_.Current.IsOffscreen})
    if($windows.Count -gt 1){throw "Ambiguous modal: $Title"}
    if($windows.Count -eq 1){return $windows[0]}
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $deadline)
  throw "Native dialog unavailable: $Title"
}
function Dialog-Control($Dialog,[string]$Name,[string]$Kind){
  $c=[System.Windows.Automation.PropertyCondition]::new($A::NameProperty,$Name)
  $items=@($Dialog.FindAll($scope,$c) | Where-Object {$_.Current.IsEnabled -and !$_.Current.IsOffscreen -and $_.Current.ControlType.ProgrammaticName -ceq "ControlType.$Kind"})
  if($items.Count -ne 1){throw "Ambiguous or missing dialog control: $Name"}
  return $items[0]
}
function Dialog-Activate($Dialog,$Control){
  $handle=[IntPtr]$Dialog.Current.NativeWindowHandle
  if($Dialog.Current.ProcessId -ne $AppProcessId -or $handle -eq [IntPtr]::Zero){throw 'Unverified native dialog'}
  [void][ManoReviewPointer]::SetForegroundWindow($handle)
  Start-Sleep -Milliseconds 150
  $point=$Control.GetClickablePoint()
  if(![ManoReviewPointer]::Click($handle,[int][Math]::Round($point.X),[int][Math]::Round($point.Y))){throw 'Native dialog pointer target rejected'}
}
function Set-DialogPath($Dialog,[string]$Path){
  $edits=@($Dialog.FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {$_.Current.ControlType.ProgrammaticName -ceq 'ControlType.Edit' -and !$_.Current.IsOffscreen -and $_.Current.IsEnabled -and ($_.Current.AutomationId -eq '1001' -or $_.Current.Name -in @('File name:','File name'))})
  if($edits.Count -ne 1){throw "Missing or ambiguous filename edit ($($edits.Count))"}
  $pattern=$null
  if(!$edits[0].TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$pattern)){throw 'Filename edit has no ValuePattern'}
  $pattern.SetValue($Path)
  if($pattern.Current.Value -cne $Path){throw 'Filename readback mismatch'}
}
# Locate the exact localized control even when the editor layout clips it.
# ScrollItem is scoped to the verified app accessibility tree; never send global keys.
function Wait-GuidedExport {
  $name='خروجی راهنما همراه هشدار'
  $deadline=$clock.Elapsed.TotalSeconds+25
  $condition=[System.Windows.Automation.PropertyCondition]::new($A::NameProperty,$name)
  do {
    $window=Root
    if($window){
      $items=@($window.FindAll($scope,$condition) | Where-Object {$_.Current.ControlType.ProgrammaticName -ceq 'ControlType.Button'})
      if($items.Count -gt 1){throw 'Ambiguous annotated export controls'}
      if($items.Count -eq 1){
        $e=$items[0]
        Write-Host ("Guided export: enabled={0} offscreen={1} bounds={2}" -f $e.Current.IsEnabled,$e.Current.IsOffscreen,$e.Current.BoundingRectangle)
        if($e.Current.IsEnabled){
          if(!$e.Current.IsOffscreen){return $e}
          $pattern=$null
          if($e.TryGetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern,[ref]$pattern)){
            $proc.Refresh()
            $hwnd=$proc.MainWindowHandle
            [void][ManoReviewPointer]::SetForegroundWindow($hwnd)
            if([ManoReviewPointer]::GetForegroundWindow() -ne $hwnd){throw 'Cannot foreground verified app for accessibility scroll'}
            $pattern.ScrollIntoView()
          }else{
            Write-Host 'Annotated export does not expose ScrollItemPattern'
          }
        }
      }
    }
    Start-Sleep -Milliseconds 500
  }while($clock.Elapsed.TotalSeconds -lt $deadline)
  throw 'Annotated export unavailable after bounded accessibility discovery and scroll'
}
function Open-Save([string]$Path){
  Activate (Wait-GuidedExport)
  $dialog=Wait-Dialog 'Save guided Mano assembly'
  Set-DialogPath $dialog $Path
  return $dialog
}
function Wait-FileBytes {
  $until=$clock.Elapsed.TotalSeconds+15
  do{
    if(Test-Path -LiteralPath $target -PathType Leaf){
      if([Convert]::ToBase64String([IO.File]::ReadAllBytes($target)) -ceq [Convert]::ToBase64String($expectedBytes)){return}
    }
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $until)
  Actual-Bytes
}
try{
  $null=Wait-Control $fa.settings 'Button' 45
  if(@(Find $en.skip 'Button').Count -or @(Find $fa.skip 'Button').Count){throw 'Unexpected onboarding'}
  Activate (Wait-Control 'RTL / ASM' 'Button')
  Activate (Wait-Control 'ویرایشگر ساده' 'Button')
  $mode=Wait-Control 'حالت' 'ComboBox'
  Activate $mode
  if([ManoReviewPointer]::GetForegroundWindow() -ne $proc.MainWindowHandle){throw 'Mode selector lost app foreground'}
  [System.Windows.Forms.SendKeys]::SendWait('{END}{ENTER}')
  $editor=Wait-Control 'ورودی RTL' 'Edit'
  Guarded-Paste $editor 'M[200] ← 1'
  Activate (Wait-Control 'تبدیل' 'Button')
  $output=Wait-Control 'خروجی اسمبلی' 'Edit'
  $until=$clock.Elapsed.TotalSeconds+15
  do {
    $value=$null
    if($output.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern,[ref]$value)){
      if($value.Current.Value.Replace("`r`n","`n") -ceq "CLA`nINC`nSTA 200"){break}
    }
    if($clock.Elapsed.TotalSeconds -ge $until){throw 'Translated assembly readback did not match literal instructions'}
    Start-Sleep -Milliseconds 250
    $output=Wait-Control 'خروجی اسمبلی' 'Edit'
  }while($true)
  $dialog=Open-Save $target
  Dialog-Activate $dialog (Dialog-Control $dialog 'Save' 'Button')
  Wait-FileBytes
  Actual-Bytes
  $first=(Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
  # Cancel must not create an alternate target or modify the first file.
  $dialog=Open-Save $cancelTarget
  Dialog-Activate $dialog (Dialog-Control $dialog 'Cancel' 'Button')
  $null=Wait-GuidedExport
  if(Test-Path -LiteralPath $cancelTarget){throw 'Cancelled save created a file'}
  Actual-Bytes
  # A separate synthetic sentinel tests the real native overwrite prompt.
  [IO.File]::WriteAllText($target,'original sentinel',$encoding)
  $before=(Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
  $dialog=Open-Save $target
  Dialog-Activate $dialog (Dialog-Control $dialog 'Save' 'Button')
  $confirm=Wait-Dialog 'Confirm Save As'
  Dialog-Activate $confirm (Dialog-Control $confirm 'Yes' 'Button')
  Wait-FileBytes
  Actual-Bytes
  if($before -eq $first){throw 'Sentinel was not distinct'}
  if(@(Get-ChildItem -LiteralPath $dir -Force).Count -ne 1){throw 'Unexpected export residue'}
  [ordered]@{language='fa';guided_instruction_bytes_verified=$true;localized_warning_bytes_verified=$true;persian_filename_verified=$true;cancel_preserves_file=$true;overwrite_confirmed_and_verified=$true;file_sha256=$first;file_bytes=$expectedBytes.Length;publication_approved=$false} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path (Split-Path $dir -Parent) 'native-save-result.json') -Encoding utf8
}catch{
  try {
    $window=Root
    if($window){$window.FindAll($scope,[System.Windows.Automation.Condition]::TrueCondition) | Where-Object {!$_.Current.IsOffscreen -or $_.Current.Name -ceq 'خروجی راهنما همراه هشدار'} | Select-Object -First 150 | ForEach-Object {Write-Host ($_.Current.ControlType.ProgrammaticName+' '+$_.Current.Name+' '+$_.Current.AutomationId+' enabled='+$_.Current.IsEnabled+' offscreen='+$_.Current.IsOffscreen)}}
  }catch{}
  throw
}finally{[System.Windows.Forms.Clipboard]::Clear()}
