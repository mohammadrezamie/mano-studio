# Windows accessibility-only driver, test profile, no debugging flags.
param([Parameter(Mandatory=$true)][int]$AppProcessId,[Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes

# UIA InvokePattern returned without activating the WebView2 tour in the prior run.
# Use actual pointer input, but only on the verified foreground application window.
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Text;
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
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left,Top,Right,Bottom; }
  private delegate bool EnumProc(IntPtr hwnd,IntPtr lParam);
  [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr parent,EnumProc callback,IntPtr data);
  [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr hwnd,StringBuilder text,int max);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hwnd,StringBuilder text,int max);
  [DllImport("user32.dll")] private static extern IntPtr GetWindow(IntPtr hwnd,uint command);
  [DllImport("user32.dll")] private static extern IntPtr GetParent(IntPtr hwnd);
  [DllImport("user32.dll")] private static extern int GetDlgCtrlID(IntPtr hwnd);
  [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] private static extern bool IsWindowEnabled(IntPtr hwnd);
  [DllImport("user32.dll")] private static extern bool IsChild(IntPtr parent,IntPtr hwnd);
  [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hwnd,out RECT rect);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern IntPtr SendMessageTimeout(IntPtr hwnd,uint msg,UIntPtr wp,StringBuilder lp,uint flags,uint timeout,out UIntPtr result);
  public static uint Pid(IntPtr hwnd) {uint p;GetWindowThreadProcessId(hwnd,out p);return p;}
  public static string ClassName(IntPtr hwnd) {var s=new StringBuilder(256);GetClassName(hwnd,s,s.Capacity);return s.ToString();}
  public static string Caption(IntPtr hwnd) {var s=new StringBuilder(1024);GetWindowText(hwnd,s,s.Capacity);return s.ToString();}
  public static bool VerifiedDialog(IntPtr hwnd,IntPtr app,int pid,string title) {
    if(hwnd==IntPtr.Zero || app==IntPtr.Zero || hwnd==app || Pid(app)!=(uint)pid || Pid(hwnd)!=(uint)pid ||
      GetAncestor(hwnd,2)!=hwnd || ClassName(hwnd)!="#32770" || Caption(hwnd)!=title || !IsWindowVisible(hwnd))return false;
    // The production GetActiveWindow owner can be null on a worker thread.
    // If an owner exists, require its chain to reach the original app.
    IntPtr owner=GetWindow(hwnd,4);
    if(owner==IntPtr.Zero)return GetForegroundWindow()==hwnd;
    for(int i=0;i<16 && owner!=IntPtr.Zero;i++) {
      if(Pid(owner)!=(uint)pid)return false;
      if(owner==app)return true;
      owner=GetWindow(owner,4);
    }
    return false;
  }
  public static IntPtr[] Controls(IntPtr dialog,int id,bool filename) {
    var found=new List<IntPtr>();
    EnumChildWindows(dialog,delegate(IntPtr hwnd,IntPtr unused) {
      if(!IsWindowVisible(hwnd)||!IsWindowEnabled(hwnd)||Pid(hwnd)!=Pid(dialog))return true;
      int control=GetDlgCtrlID(hwnd);
      if(filename && ClassName(hwnd).Equals("Edit",StringComparison.OrdinalIgnoreCase)) {
        bool named=control==1001||control==1152;
        for(IntPtr parent=GetParent(hwnd);parent!=IntPtr.Zero&&parent!=dialog;parent=GetParent(parent)) {
          if(GetDlgCtrlID(parent)==1148)named=true;
          if(!IsChild(dialog,parent))break;
        }
        if(named)found.Add(hwnd);
      } else if(!filename && control==id && ClassName(hwnd).Equals("Button",StringComparison.OrdinalIgnoreCase))found.Add(hwnd);
      return true;
    },IntPtr.Zero);
    return found.ToArray();
  }
  public static bool ClickControl(IntPtr dialog,IntPtr control) {
    RECT r;
    if(!IsChild(dialog,control)||!IsWindowVisible(control)||!IsWindowEnabled(control)||Pid(control)!=Pid(dialog)||!GetWindowRect(control,out r)||r.Right<=r.Left||r.Bottom<=r.Top)return false;
    POINT pt=new POINT{X=(r.Left+r.Right)/2,Y=(r.Top+r.Bottom)/2};
    IntPtr hit=WindowFromPoint(pt);
    if(hit!=control&&!IsChild(control,hit))return false;
    return Click(dialog,pt.X,pt.Y);
  }
  [StructLayout(LayoutKind.Sequential)] private struct GUITHREADINFO {
    public uint cbSize,flags;public IntPtr active,focus,capture,menuOwner,moveSize,caret;public RECT caretRect;
  }
  [DllImport("user32.dll")] private static extern bool GetGUIThreadInfo(uint thread,ref GUITHREADINFO info);
  public static bool HasFocus(IntPtr dialog,IntPtr edit) {
    uint pid;uint thread=GetWindowThreadProcessId(dialog,out pid);
    var info=new GUITHREADINFO();info.cbSize=(uint)Marshal.SizeOf(typeof(GUITHREADINFO));
    return GetForegroundWindow()==dialog&&IsChild(dialog,edit)&&GetGUIThreadInfo(thread,ref info)&&info.focus==edit;
  }
  public static string ReadButton(IntPtr dialog,IntPtr button) {
    if(!IsChild(dialog,button)||Pid(dialog)!=Pid(button)||!ClassName(button).Equals("Button",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Unverified native button");
    var s=new StringBuilder(1024);UIntPtr result;
    if(SendMessageTimeout(button,0x000D,(UIntPtr)(uint)s.Capacity,s,2,2000,out result)==IntPtr.Zero)throw new InvalidOperationException("Button caption readback timed out");
    return s.ToString();
  }
  public static string ReadEdit(IntPtr dialog,IntPtr edit) {
    if(!IsChild(dialog,edit)||Pid(dialog)!=Pid(edit)||!ClassName(edit).Equals("Edit",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Unverified filename edit");
    var s=new StringBuilder(32768);UIntPtr result;
    if(SendMessageTimeout(edit,0x000D,(UIntPtr)(uint)s.Capacity,s,2,2000,out result)==IntPtr.Zero)throw new InvalidOperationException("Filename readback timed out");
    return s.ToString();
  }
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
# The previous UIA tree exposed the real native dialog as a nested Window
# and native controls as Pane. Use the actual foreground HWND, process,
# class, title and owner chain rather than inferring them from UIA roles.
$script:appWindow=[IntPtr]::Zero
function Wait-Dialog([string]$Title,[int]$Seconds=20){
  $deadline=$clock.Elapsed.TotalSeconds+$Seconds
  do{
    $handle=[ManoReviewPointer]::GetForegroundWindow()
    if([ManoReviewPointer]::VerifiedDialog($handle,$script:appWindow,$AppProcessId,$Title)){
      Write-Host "Verified native modal: $Title HWND=$handle PID=$AppProcessId"
      return $handle
    }
    Start-Sleep -Milliseconds 250
  }while($clock.Elapsed.TotalSeconds -lt $deadline)
  $actual=[ManoReviewPointer]::GetForegroundWindow()
  Write-Host "Foreground diagnostic: PID=$([ManoReviewPointer]::Pid($actual)) class=$([ManoReviewPointer]::ClassName($actual)) title=$([ManoReviewPointer]::Caption($actual))"
  throw "Native dialog unavailable: $Title"
}
function Assert-Dialog([IntPtr]$Dialog,[string]$Title){
  if([ManoReviewPointer]::GetForegroundWindow() -ne $Dialog -or ![ManoReviewPointer]::VerifiedDialog($Dialog,$script:appWindow,$AppProcessId,$Title)){throw 'Native dialog identity or foreground changed'}
}
function Dialog-Activate([IntPtr]$Dialog,[string]$Title,[int]$Id,[string]$Name){
  Assert-Dialog $Dialog $Title
  $items=@([ManoReviewPointer]::Controls($Dialog,$Id,$false))
  if($items.Count -ne 1){throw "Missing or ambiguous native button: $Name ($Id)"}
  $caption=[ManoReviewPointer]::ReadButton($Dialog,$items[0]).Replace('&','')
  if($caption -cne $Name){throw "Unexpected native button caption: $caption"}
  Assert-Dialog $Dialog $Title
  if(![ManoReviewPointer]::ClickControl($Dialog,$items[0])){throw "Native button pointer target rejected: $Name"}
}
# Explorer's overwrite prompt is a task dialog, not a classic Button
# hierarchy. Scope UIA to its already verified native foreground HWND.
function Confirm-Overwrite([IntPtr]$Dialog,[string]$Path){
  $title='Confirm Save As'
  Assert-Dialog $Dialog $title
  $root=$A::FromHandle($Dialog)
  if(!$root -or [IntPtr]$root.Current.NativeWindowHandle -ne $Dialog){throw 'Overwrite accessibility root mismatch'}
  $condition=[System.Windows.Automation.PropertyCondition]::new($A::AutomationIdProperty,'ContentText')
  $messages=@($root.FindAll($scope,$condition) | Where-Object {!$_.Current.IsOffscreen -and $_.Current.ControlType.ProgrammaticName -ceq 'ControlType.Text'})
  $expectedMessage=([IO.Path]::GetFileName($Path)+' already exists. Do you want to replace it?')
  if($messages.Count -ne 1 -or ($messages[0].Current.Name -replace '\s+',' ').Trim() -cne $expectedMessage){throw 'Overwrite prompt does not identify the exact expected file'}
  $condition=[System.Windows.Automation.PropertyCondition]::new($A::AutomationIdProperty,'CommandButton_6')
  $yes=@($root.FindAll($scope,$condition) | Where-Object {$_.Current.Name -ceq 'Yes' -and $_.Current.IsEnabled -and !$_.Current.IsOffscreen -and $_.Current.ControlType.ProgrammaticName -in @('ControlType.Pane','ControlType.Button')})
  if($yes.Count -ne 1){throw 'Missing or ambiguous verified overwrite Yes action'}
  $condition=[System.Windows.Automation.PropertyCondition]::new($A::AutomationIdProperty,'CommandButton_7')
  $no=@($root.FindAll($scope,$condition) | Where-Object {$_.Current.Name -ceq 'No' -and $_.Current.IsEnabled -and !$_.Current.IsOffscreen})
  if($no.Count -ne 1){throw 'Missing or ambiguous overwrite No action'}
  $bounds=$yes[0].Current.BoundingRectangle
  $other=$no[0].Current.BoundingRectangle
  $modalBounds=$root.Current.BoundingRectangle
  if($bounds.IsEmpty -or $bounds.Width -le 0 -or $bounds.Height -le 0 -or $other.IsEmpty -or $bounds.IntersectsWith($other) -or !$modalBounds.Contains($bounds)){throw 'Invalid overwrite action geometry'}
  $x=[int][Math]::Round($bounds.X+$bounds.Width/2)
  $y=[int][Math]::Round($bounds.Y+$bounds.Height/2)
  $point=[Windows.Point]::new($x,$y)
  $hit=$A::FromPoint($point)
  if(!$hit -or ![System.Windows.Automation.Automation]::Compare($hit,$yes[0])){throw 'Overwrite action accessibility hit-test mismatch'}
  Assert-Dialog $Dialog $title
  if(![ManoReviewPointer]::Click($Dialog,$x,$y)){throw 'Verified overwrite pointer rejected'}
}
function Set-DialogPath([IntPtr]$Dialog,[string]$Path){
  $title='Save guided Mano assembly'
  Assert-Dialog $Dialog $title
  if(!([IO.Path]::GetFullPath($Path).StartsWith($dir.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase))){throw 'Filename outside test output'}
  $edits=@([ManoReviewPointer]::Controls($Dialog,0,$true))
  if($edits.Count -ne 1){throw "Missing or ambiguous native filename edit ($($edits.Count))"}
  $edit=$edits[0]
  if(![ManoReviewPointer]::ClickControl($Dialog,$edit)){throw 'Filename pointer target rejected'}
  # UIA may report this edit as a Pane; native class and control ID are
  # independently verified. Normal paste remains confined to the modal.
  if(![ManoReviewPointer]::HasFocus($Dialog,$edit)){throw 'Filename edit focus could not be verified'}
  [System.Windows.Forms.Clipboard]::SetText($Path)
  try {
    Assert-Dialog $Dialog $title
    if(![ManoReviewPointer]::HasFocus($Dialog,$edit)){throw 'Filename focus changed before select'}
    [System.Windows.Forms.SendKeys]::SendWait('^a')
    Assert-Dialog $Dialog $title
    if(![ManoReviewPointer]::HasFocus($Dialog,$edit)){throw 'Filename focus changed before paste'}
    [System.Windows.Forms.SendKeys]::SendWait('^v')
    Start-Sleep -Milliseconds 150
    if([ManoReviewPointer]::ReadEdit($Dialog,$edit) -cne $Path){throw 'Filename native readback mismatch'}
  }finally{[System.Windows.Forms.Clipboard]::Clear()}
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
  $button=Wait-GuidedExport
  $proc.Refresh()
  $script:appWindow=$proc.MainWindowHandle
  if($script:appWindow -eq [IntPtr]::Zero -or [ManoReviewPointer]::Pid($script:appWindow) -ne $AppProcessId){throw 'Missing verified app window before modal'}
  Activate $button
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
  Dialog-Activate $dialog 'Save guided Mano assembly' 1 'Save'
  Wait-FileBytes
  Actual-Bytes
  $first=(Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
  Write-Host "Literal Persian UTF-8 output verified: SHA256=$first bytes=$($expectedBytes.Length)"
  # Cancel must not create an alternate target or modify the first file.
  $dialog=Open-Save $cancelTarget
  Dialog-Activate $dialog 'Save guided Mano assembly' 2 'Cancel'
  $null=Wait-GuidedExport
  if(Test-Path -LiteralPath $cancelTarget){throw 'Cancelled save created a file'}
  Actual-Bytes
  Write-Host 'Native Cancel verified: no alternate file and original exact bytes preserved'
  # A separate synthetic sentinel tests the real native overwrite prompt.
  [IO.File]::WriteAllText($target,'original sentinel',$encoding)
  $before=(Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
  $dialog=Open-Save $target
  Dialog-Activate $dialog 'Save guided Mano assembly' 1 'Save'
  $confirm=Wait-Dialog 'Confirm Save As'
  if((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -cne $before){throw 'Sentinel changed before overwrite confirmation'}
  Confirm-Overwrite $confirm $target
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
