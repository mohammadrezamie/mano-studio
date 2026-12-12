# Windows accessibility-only driver, test profile, no debugging flags.
param([Parameter(Mandatory=$true)][int]$AppProcessId,[Parameter(Mandatory=$true)][ValidateSet('seed-stable','check-stable','seed-beta','check-beta')][string]$Phase)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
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
  $pattern=$null
  if($e.TryGetCurrentPattern($invokeId,[ref]$pattern)){ $pattern.Invoke();return }
  if($e.TryGetCurrentPattern($toggleId,[ref]$pattern)){ $pattern.Toggle();return }
  throw 'Accessible control does not expose a supported action'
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
    Open-Settings $en
    Check-Settings $en $false $false $true
    if($Phase -eq 'seed-beta'){
      Activate (Wait-Control 'فارسی' 'Button')
      $null=Wait-Control $fa.finish 'Button'
      Set-State $fa.light $true
      Set-State $fa.reduce $false
      Set-State $fa.motion $false
      Check-Settings $fa $true $false $false
      Activate (Wait-Control $fa.finish 'Button')
      $null=Wait-Control $fa.settings 'Button'
    }else{
      Set-State $en.reduce $true
      Check-Settings $en $false $true $true
      Activate (Wait-Control $en.finish 'Button')
    }
  }else{
    $l=if($Phase -eq 'check-beta'){$fa}else{$en}
    # Require the expected localized main Settings control, not a fallback default.
    $null=Wait-Control $l.settings 'Button' 45
    if(@(Find $en.skip 'Button').Count -or @(Find $fa.skip 'Button').Count){throw 'Onboarding returned unexpectedly'}
    Open-Settings $l
    if($Phase -eq 'check-beta'){Check-Settings $fa $true $false $false}
    else{Check-Settings $en $false $true $true}
    Activate (Wait-Control $l.finish 'Button')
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
