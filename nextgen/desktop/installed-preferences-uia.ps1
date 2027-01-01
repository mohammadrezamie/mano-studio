# Windows UI Automation against the normal installed application.
# No CDP, debug arguments, profile overrides, storage writes or mock IPC.
param([Parameter(Mandatory)][string]$Exe,[Parameter(Mandatory)][string]$Phase,[Parameter(Mandatory)][string]$Output)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or
    $env:RUNNER_OS -cne 'Windows' -or $env:GITHUB_REPOSITORY -cne 'mohammadrezamie/mano-studio' -or
    $env:MANO_BETA2_REVIEW -cne '1') { throw 'Disposable hosted Windows review required' }
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$A=[System.Windows.Automation.AutomationElement]
$T=[System.Windows.Automation.ControlType]
$S=[System.Windows.Automation.TreeScope]
$profiles=@{
 'stable-set'=@{lang='fa';theme='dark';reduce=$false;motion=$true;set=$true}
 'stable-check'=@{lang='fa';theme='dark';reduce=$false;motion=$true}
 'stable-after'=@{lang='fa';theme='dark';reduce=$false;motion=$true}
 'beta1-set'=@{lang='en';theme='light';reduce=$true;motion=$false;set=$true}
 'beta1-check'=@{lang='en';theme='light';reduce=$true;motion=$false}
 'beta2-check'=@{lang='en';theme='light';reduce=$true;motion=$false}
 'beta2-persian'=@{lang='fa';theme='light';reduce=$true;motion=$false;set=$true}
 'beta2-restart'=@{lang='fa';theme='light';reduce=$true;motion=$false}
}
$expected=$profiles[$Phase]
if (!$expected) { throw 'Unknown preference phase' }
$path=(Resolve-Path -LiteralPath $Exe).Path
# Ensure the normal inherited profile, with no debugging environment added.
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS,Env:WEBVIEW2_USER_DATA_FOLDER -ErrorAction SilentlyContinue
$clock=[Diagnostics.Stopwatch]::StartNew()
$process=Start-Process -FilePath $path -PassThru
function Window {
    $process.Refresh()
    if ($process.HasExited) { throw 'Installed app exited before normal close' }
    if ($process.MainWindowHandle -eq [IntPtr]::Zero) { return }
    $A::FromHandle($process.MainWindowHandle)
}
function Find-Control([string[]]$names,$type) {
    $root=Window
    if (!$root) { return }
    $condition=[System.Windows.Automation.PropertyCondition]::new($A::ControlTypeProperty,$type)
    foreach($el in $root.FindAll($S::Descendants,$condition)) {
        try {
            if ($el.Current.Name -cin $names -and $el.Current.IsEnabled -and !$el.Current.IsOffscreen) { return $el }
        } catch [System.Windows.Automation.ElementNotAvailableException] {}
    }
}
function Wait-Control([string[]]$names,$type,[int]$seconds=20) {
    $end=[DateTime]::UtcNow.AddSeconds($seconds)
    do {
        $el=Find-Control $names $type
        if ($el) { return $el }
        Start-Sleep -Milliseconds 250
    } while ([DateTime]::UtcNow -lt $end)
    throw ('UI Automation control unavailable: '+($names -join ' / '))
}
function Invoke-Control($el) {
    $pattern=$null
    if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)) { $pattern.Invoke(); return }
    if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern,[ref]$pattern)) { $pattern.Toggle(); return }
    throw "Control has no supported action: $($el.Current.Name)"
}
function Read-State($el) {
    $pattern=$null
    if ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern,[ref]$pattern)) {
        if ($pattern.Current.ToggleState -eq [System.Windows.Automation.ToggleState]::Indeterminate) { throw 'Indeterminate toggle' }
        return $pattern.Current.ToggleState -eq [System.Windows.Automation.ToggleState]::On
    }
    # aria-pressed buttons may expose a legacy pressed or checked state.
    # Require explicit accessible state; absence is not evidence of false.
    $legacyType='System.Windows.Automation.LegacyIAccessiblePattern' -as [type]
    if ($legacyType -and $el.TryGetCurrentPattern($legacyType::Pattern,[ref]$pattern)) {
        $state=[uint32]$pattern.Current.State
        if (($state -band 0x20) -ne 0) { throw 'Mixed accessible state' }
        return ($state -band 0x18) -ne 0
    }
    throw "Accessible toggle state unavailable: $($el.Current.Name)"
}
function Set-State([string[]]$names,$type,[bool]$value,[bool]$change) {
    $el=Wait-Control $names $type
    if ($change -and (Read-State $el) -ne $value) { Invoke-Control $el }
    $end=[DateTime]::UtcNow.AddSeconds(8)
    do {
        $el=Wait-Control $names $type
        if ((Read-State $el) -eq $value) { return }
        Start-Sleep -Milliseconds 200
    } while ([DateTime]::UtcNow -lt $end)
    throw ('Preference not observed: '+($names -join ' / '))
}
function Snapshot([string]$name) {
    # Diagnostic accessibility tree only; do not capture unrelated windows.
    $root=Window
    if (!$root) { return }
    $list=[Collections.Generic.List[object]]::new()
    foreach($el in $root.FindAll($S::Descendants,[System.Windows.Automation.Condition]::TrueCondition)) {
        if ($list.Count -ge 500) { break }
        try {
            $list.Add([ordered]@{name=$el.Current.Name;type=$el.Current.ControlType.ProgrammaticName;
                enabled=$el.Current.IsEnabled;offscreen=$el.Current.IsOffscreen})
        } catch [System.Windows.Automation.ElementNotAvailableException] {}
    }
    ConvertTo-Json -InputObject @($list.ToArray()) -Depth 4 | Set-Content -LiteralPath (Join-Path $Output "$Phase-$name.json") -Encoding utf8
}
try {
    $skipNames=@('Skip tour','رد کردن راهنما')
    $settingsNames=@('Settings','تنظیمات')
    $deadline=[DateTime]::UtcNow.AddSeconds(60)
    $ready=$false
    do {
        $skip=Find-Control $skipNames $T::Button
        if ($skip) {
            if (!$expected.set) { throw 'Unexpected repeated onboarding' }
            Invoke-Control $skip
            Start-Sleep -Milliseconds 500
        }
        $setting=Find-Control $settingsNames $T::Button
        if ($setting -and !(Find-Control $skipNames $T::Button)) { $ready=$true;break }
        Start-Sleep -Milliseconds 250
    } while ([DateTime]::UtcNow -lt $deadline)
    if (!$ready) { throw 'Installed WebView accessibility tree not ready' }
    $readyMs=$clock.ElapsedMilliseconds
    $languageName=if ($expected.lang -eq 'fa') {'تنظیمات'} else {'Settings'}
    if (!$expected.set) { $null=Wait-Control @($languageName) $T::Button }
    Invoke-Control (Wait-Control $settingsNames $T::Button)
    if ($expected.set) {
        $languageButton=if ($expected.lang -eq 'fa') {'فارسی'} else {'English'}
        Invoke-Control (Wait-Control @($languageButton) $T::Button)
    }
    $finish=if ($expected.lang -eq 'fa') {'پایان'} else {'Finish'}
    $null=Wait-Control @($finish) $T::Button
    $light=@('Light','روشن')
    $dark=@('Dark','تیره')
    $wantLight=$expected.theme -eq 'light'
    $theme=if ($wantLight) {$light} else {$dark}
    if ($expected.set) { Invoke-Control (Wait-Control $theme $T::Button) }
    Set-State $light $T::Button $wantLight $false
    Set-State $dark $T::Button (!$wantLight) $false
    Set-State @('Reduce transparency','کاهش شفافیت') $T::CheckBox $expected.reduce ([bool]$expected.set)
    Set-State @('Interface animations','انیمیشن‌های نرم رابط') $T::CheckBox $expected.motion ([bool]$expected.set)
    Snapshot 'settings'
    Invoke-Control (Wait-Control @($finish) $T::Button)
    $null=Wait-Control @($languageName) $T::Button
    Snapshot 'workbench'
    $process.Refresh()
    if (!$process.CloseMainWindow() -or !$process.WaitForExit(15000) -or $process.ExitCode -ne 0) { throw 'Normal native close failed' }
    [ordered]@{phase=$Phase;expected=$expected;launch_to_accessible_workbench_ms=$readyMs;
        selected_preferences_observed=$true;normal_close_passed=$true;manual_acceptance=$false;
        screenshot_performed=$false;accessibility_tree_captured=$true} |
        ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $Output "$Phase.json") -Encoding utf8
} catch {
    try { Snapshot 'failure' } catch {}
    [ordered]@{phase=$Phase;error=$_.Exception.Message;passed=$false} | ConvertTo-Json |
        Set-Content -LiteralPath (Join-Path $Output "$Phase-failure-reason.json") -Encoding utf8
    throw
} finally {
    $process.Refresh()
    if (!$process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
}
