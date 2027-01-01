# Interactive tests only on a disposable GitHub-hosted Windows desktop.
# Actual product mode never checks the agreement checkbox.
param(
    [Parameter(Mandatory=$true)][ValidateSet('synthetic','actual-cancel')][string]$Mode,
    [Parameter(Mandatory=$true)][string]$Installer,
    [Parameter(Mandatory=$true)][string]$Evidence
)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or $env:RUNNER_OS -cne 'Windows'){throw 'Disposable hosted Windows required'}
$exe=(Resolve-Path -LiteralPath $Installer).Path
if($Mode -eq 'synthetic' -and [IO.Path]::GetFileName($exe) -cne 'guard-fixture.exe'){throw 'Synthetic positive path is restricted to the test fixture'}
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Text;
using System.Runtime.InteropServices;
public static class ManoAgreementWindows {
  private delegate bool EnumProc(IntPtr h,IntPtr p);
  [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc f,IntPtr p);
  [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr h,EnumProc f,IntPtr p);
  [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr h,StringBuilder s,int n);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] private static extern IntPtr SendMessageTimeout(IntPtr h,uint m,UIntPtr w,StringBuilder l,uint flags,uint timeout,out UIntPtr result);
  [DllImport("user32.dll",EntryPoint="GetWindowLongW")] private static extern int GetWindowLong(IntPtr h,int index);
  [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] private static extern bool IsChild(IntPtr p,IntPtr h);
  [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr h,uint flag);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h,int id);
  [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
  [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
  public static uint Pid(IntPtr h){uint p;GetWindowThreadProcessId(h,out p);return p;}
  public static string ClassName(IntPtr h){var s=new StringBuilder(128);GetClassName(h,s,s.Capacity);return s.ToString();}
  public static string Text(IntPtr h){var s=new StringBuilder(40000);UIntPtr n;if(SendMessageTimeout(h,0x000D,(UIntPtr)(uint)s.Capacity,s,2,1000,out n)==IntPtr.Zero)return "";return s.ToString();}
  public static IntPtr[] Roots(int pid){
    var a=new List<IntPtr>();EnumWindows(delegate(IntPtr h,IntPtr p){if(Pid(h)==(uint)pid&&IsWindowVisible(h)&&ClassName(h)=="#32770")a.Add(h);return true;},IntPtr.Zero);return a.ToArray();
  }
  public static IntPtr[] Children(IntPtr root){
    var a=new List<IntPtr>();EnumChildWindows(root,delegate(IntPtr h,IntPtr p){if(Pid(h)==Pid(root)&&IsWindowVisible(h))a.Add(h);return true;},IntPtr.Zero);return a.ToArray();
  }
  public static IntPtr[] Checks(IntPtr root){
    var a=new List<IntPtr>();foreach(var h in Children(root)){
      int style=GetWindowLong(h,-16)&15;
      if(ClassName(h)=="Button"&&(style==2||style==3||style==5||style==6))a.Add(h);
    }return a.ToArray();
  }
  public static bool Checked(IntPtr h){
    UIntPtr result;
    if(SendMessageTimeout(h,0x00F0,UIntPtr.Zero,null,2,1000,out result)==IntPtr.Zero)
      throw new InvalidOperationException("Checkbox state query timed out");
    return result.ToUInt64()==1;
  }
  public static bool Click(IntPtr root,IntPtr h,int pid){
    if(h==IntPtr.Zero||root==IntPtr.Zero||Pid(root)!=(uint)pid||Pid(h)!=(uint)pid||GetAncestor(h,2)!=root||!IsChild(root,h)||!IsWindowVisible(h)||!IsWindowEnabled(h)||ClassName(h)!="Button")return false;
    return PostMessage(h,0x00F5,IntPtr.Zero,IntPtr.Zero);
  }
}
'@
# Use the literal type; PowerShell variable names are case-insensitive.
$root=Join-Path $env:RUNNER_TEMP ('mano-interactive-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
$report=[ordered]@{schema=2;mode=$Mode;setup_sha256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant();cases=@();current_case=$null;stage='preflight';failure=$null;completed=$false;publisher_assent=$false;publication_approved=$false}
$keys=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Mano Studio Gen2','HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Mano Studio Gen2 Beta','HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}','HKLM:\Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')
function Snapshot {
    $rows=[ordered]@{}
    foreach($key in $keys){
        if(Test-Path -LiteralPath $key -ErrorAction Stop){
            $item=Get-Item -LiteralPath $key -ErrorAction Stop
            $values=[ordered]@{}
            foreach($name in @($item.GetValueNames()|Sort-Object)){$values[$name]=$item.GetValue($name)}
            $rows[$key]=$values
        }else{$rows[$key]=$null}
    }
    return ($rows|ConvertTo-Json -Depth 8 -Compress)
}
function Wait-Until([scriptblock]$probe,[string]$failure,[int]$seconds=20){
    $until=[DateTime]::UtcNow.AddSeconds($seconds)
    do{
        $value=& $probe
        if($value){return $value}
        Start-Sleep -Milliseconds 150
    }while([DateTime]::UtcNow -lt $until)
    throw $failure
}
function Main-Dialog($process){
    $process.Refresh()
    if($process.HasExited){return}
    $windows=@([ManoAgreementWindows]::Roots($process.Id)|Where-Object {[ManoAgreementWindows]::GetDlgItem($_,1) -ne [IntPtr]::Zero -and [ManoAgreementWindows]::GetDlgItem($_,2) -ne [IntPtr]::Zero})
    if($windows.Count -eq 1){return $windows[0]}
}
function Click-Native($process,$window,[int]$id){
    if(![ManoAgreementWindows]::Click($window,[ManoAgreementWindows]::GetDlgItem($window,$id),$process.Id)){throw "Verified native button $id not available"}
}
function Captions($window){
    return (@([ManoAgreementWindows]::Children($window)|ForEach-Object {[ManoAgreementWindows]::Text($_)}) -join ' ')
}
function License-Page($process){
    $window=Main-Dialog $process
    if(!$window){return}
    $checks=@([ManoAgreementWindows]::Checks($window))
    if($checks.Count -ne 1){return}
    $text=Captions $window
    $expected=if($Mode -eq 'synthetic'){'Synthetic review fixture only'}else{'MICROSOFT SOFTWARE LICENSE TERMS'}
    if($text -notmatch [regex]::Escape($expected)){return}
    return [pscustomobject]@{window=$window;check=$checks[0]}
}
function Open-License($process){
    $window=Wait-Until {Main-Dialog $process} 'Installer welcome dialog not found'
    if((Captions $window) -notmatch '(?i)welcome'){throw 'Expected English welcome page; refusing to guess controls'}
    if(@([ManoAgreementWindows]::Checks($window)).Count -ne 0){throw 'Unexpected agreement on welcome page'}
    Click-Native $process $window 1
    return (Wait-Until {License-Page $process} 'Expected exact license page not found')
}
function Assert-Locked($page){
    if([ManoAgreementWindows]::Checked($page.check)){throw 'Agreement was prechecked'}
    if([ManoAgreementWindows]::IsWindowEnabled([ManoAgreementWindows]::GetDlgItem($page.window,1))){throw 'Forward button enabled without agreement'}
}
function Cancel-Dialog($process,$page){
    Click-Native $process $page.window 2
    [void](Wait-Until {
        $process.Refresh()
        if($process.HasExited){return $true}
        foreach($w in [ManoAgreementWindows]::Roots($process.Id)){
            if($w -eq $page.window){continue}
            $yes=[ManoAgreementWindows]::GetDlgItem($w,6)
            if($yes -ne [IntPtr]::Zero -and [ManoAgreementWindows]::GetDlgItem($w,7) -ne [IntPtr]::Zero -and (Captions $w) -match '(?i)cancel|quit|exit'){
                if(![ManoAgreementWindows]::Click($w,$yes,$process.Id)){throw 'Cannot confirm verified cancel dialog'}
            }
        }
        return $false
    } 'Installer did not exit after cancellation')
}
try{
    $sentinel=Join-Path $root 'prior-document.mano'
    [IO.File]::WriteAllText($sentinel,'synthetic existing document')
    $hash=(Get-FileHash -LiteralPath $sentinel).Hash
    $before=Snapshot
    $cases=if($Mode -eq 'synthetic'){@('decline','back-reenter-decline','synthetic-toggle-decline','synthetic-accept')}else{@('decline','back-reenter-decline')}
    foreach($case in $cases){
        $report.current_case=$case
        $report.stage='launch'
        $dest=Join-Path $root $case
        $p=Start-Process -FilePath $exe -ArgumentList "/D=$dest" -PassThru
        try{
            $report.stage='open-license'
            $page=Open-License $p
            $report.stage='initial-unchecked'
            Assert-Locked $page
            if($case -eq 'back-reenter-decline'){
                $report.stage='back-reenter'
                Click-Native $p $page.window 3
                [void](Wait-Until {$w=Main-Dialog $p;if($w -and (Captions $w) -match '(?i)welcome'){return $true}} 'Back did not return to welcome')
                $page=Open-License $p
                Assert-Locked $page
            }
            if($case -eq 'synthetic-toggle-decline'){
                if($Mode -cne 'synthetic'){throw 'Actual agreement checkbox interaction forbidden'}
                $report.stage='synthetic-toggle-on'
                if(![ManoAgreementWindows]::Click($page.window,$page.check,$p.Id)){throw 'Synthetic checkbox interaction failed'}
                [void](Wait-Until {[ManoAgreementWindows]::Checked($page.check) -and [ManoAgreementWindows]::IsWindowEnabled([ManoAgreementWindows]::GetDlgItem($page.window,1))} 'Synthetic agreement did not enable next')
                $report.stage='synthetic-toggle-off'
                if(![ManoAgreementWindows]::Click($page.window,$page.check,$p.Id)){throw 'Synthetic uncheck failed'}
                [void](Wait-Until {![ManoAgreementWindows]::Checked($page.check) -and ![ManoAgreementWindows]::IsWindowEnabled([ManoAgreementWindows]::GetDlgItem($page.window,1))} 'Unchecking did not disable next')
                Assert-Locked $page
            }
            if($case -eq 'synthetic-accept'){
                $report.stage='synthetic-accept'
                if($Mode -cne 'synthetic'){throw 'Actual agreement acceptance forbidden in this test'}
                if(![ManoAgreementWindows]::Click($page.window,$page.check,$p.Id)){throw 'Synthetic checkbox interaction failed'}
                [void](Wait-Until {[ManoAgreementWindows]::Checked($page.check) -and [ManoAgreementWindows]::IsWindowEnabled([ManoAgreementWindows]::GetDlgItem($page.window,1))} 'Synthetic agreement did not enable next')
                Click-Native $p $page.window 1
                [void](Wait-Until {Test-Path -LiteralPath (Join-Path $dest 'accepted.marker')} 'Synthetic accepted marker missing')
                [void](Wait-Until {$p.Refresh();if($p.HasExited){return $true};$w=Main-Dialog $p;if($w -and [ManoAgreementWindows]::IsWindowEnabled([ManoAgreementWindows]::GetDlgItem($w,1)) -and [ManoAgreementWindows]::Text([ManoAgreementWindows]::GetDlgItem($w,1)) -match '(?i)close|finish'){Click-Native $p $w 1};return $false} 'Synthetic installer did not finish')
                if($p.ExitCode -ne 0){throw 'Synthetic acceptance exit nonzero'}
            }else{
                $report.stage='cancel'
                Cancel-Dialog $p $page
                if(Test-Path -LiteralPath $dest){throw 'Cancellation created target directory'}
            }
            $report.stage='verify-no-side-effects'
            $same=((Snapshot) -ceq $before)
            $document=((Get-FileHash -LiteralPath $sentinel).Hash -ceq $hash)
            if(!$same -or !$document){throw 'Unexpected sampled registry or document changes'}
            $report.cases+= [ordered]@{case=$case;unchecked_initially=$true;forward_disabled=$true;exit_code=$p.ExitCode;target_created=(Test-Path -LiteralPath $dest);sampled_registry_unchanged=$same;document_unchanged=$document;actual_terms_accepted=$false}
            Write-Host "PASS: $Mode $case"
        }finally{
            $p.Refresh()
            if(!$p.HasExited){$p.Kill();$p.WaitForExit()}
        }
    }
    $report.completed=$true
    $report.stage='complete'
}catch{
    $report.failure=[ordered]@{message=$_.Exception.Message;line=$_.InvocationInfo.ScriptLineNumber;position=$_.InvocationInfo.PositionMessage;stack=$_.ScriptStackTrace}
    Write-Host ('FAILED stage: '+$report.stage+' case: '+$report.current_case)
    throw
}finally{
    $report|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $Evidence -Encoding utf8
    if($report.completed){Remove-Item -LiteralPath $root -Recurse -Force}
}
