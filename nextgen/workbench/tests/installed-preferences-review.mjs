// Real installed WebView2, not Vite, no mocked IPC or direct storage writes.
import assert from "node:assert/strict";
import {spawn,execFileSync} from "node:child_process";
import {createServer} from "node:net";
import {performance} from "node:perf_hooks";
import {setTimeout as delay} from "node:timers/promises";
import {writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {chromium} from "playwright";

const [exe,phase,output]=process.argv.slice(2);
assert.equal(process.platform,"win32");
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.RUNNER_ENVIRONMENT,"github-hosted");
assert.equal(process.env.GITHUB_REPOSITORY,"mohammadrezamie/mano-studio");
assert.equal(process.env.MANO_BETA2_REVIEW,"1");
assert.ok(exe&&output);
const profiles={
 "stable-set":{lang:"fa",theme:"dark",reduce:false,motion:true,set:true},
 "stable-check":{lang:"fa",theme:"dark",reduce:false,motion:true},
 "stable-after":{lang:"fa",theme:"dark",reduce:false,motion:true},
 "beta1-set":{lang:"en",theme:"light",reduce:true,motion:false,set:true},
 "beta1-check":{lang:"en",theme:"light",reduce:true,motion:false},
 "beta2-check":{lang:"en",theme:"light",reduce:true,motion:false},
 "beta2-persian":{lang:"fa",theme:"light",reduce:true,motion:false,set:true},
 "beta2-restart":{lang:"fa",theme:"light",reduce:true,motion:false},
};
const expected=profiles[phase];assert.ok(expected);
await mkdir(output,{recursive:true});
const server=createServer();
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const port=server.address().port;
await new Promise(resolve=>server.close(resolve));
const env={...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-port="+port+" --remote-debugging-address=127.0.0.1"};
// No private profile override: exercise the installed channel's normal storage.
delete env.WEBVIEW2_USER_DATA_FOLDER;
const start=performance.now();
const child=spawn(exe,[],{env,stdio:"ignore",windowsHide:false});
const exit=new Promise((resolve,reject)=>{child.once("error",reject);child.once("exit",(code,signal)=>resolve({code,signal}))});
let browser,page;
try {
  const endpoint="http://127.0.0.1:"+port;
  const deadline=performance.now()+45000;
  while(performance.now()<deadline){
    if(child.exitCode!==null)throw Error("Installed application exited before WebView connection");
    try{
      const response=await fetch(endpoint+"/json/version",{signal:AbortSignal.timeout(1000)});
      if(response.ok){browser=await chromium.connectOverCDP(endpoint,{timeout:5000});break;}
    }catch{}
    await delay(250);
  }
  assert.ok(browser,"Installed WebView2 CDP unavailable");
  const listeners=execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-Command",
    "Get-NetTCPConnection -State Listen -LocalPort "+port+" | Select-Object -ExpandProperty LocalAddress"],{encoding:"utf8"}).trim().split(/\s+/);
  assert.ok(listeners.length&&listeners.every(a=>a==="127.0.0.1"||a==="::1"),"Debug listener must be loopback only");
  while(performance.now()<deadline){
    page=browser.contexts().flatMap(c=>c.pages()).find(p=>/^https?:\/\/tauri\.localhost(?:\/|$)/.test(p.url())||p.url().startsWith("tauri://localhost/"));
    if(page)break;
    await delay(200);
  }
  assert.ok(page,"No real installed application page");
  await page.locator('[data-workbench="react"]').waitFor({state:"visible",timeout:30000});
  await page.getByTestId("startup-splash").waitFor({state:"hidden",timeout:30000});
  const readyMs=Math.round(performance.now()-start);
  const skip=page.getByTestId("startup-tour-skip");
  if(phase.endsWith("-set")&&await skip.isVisible())await skip.click();
  else assert.equal(await skip.count(),0,"Unexpected repeated onboarding");
  const dialog=page.getByRole("dialog");
  await page.locator('button[aria-label="Settings"],button[aria-label="تنظیمات"]').first().click();
  await dialog.waitFor({state:"visible"});
  if(expected.set){
    await dialog.getByRole("button",{name:expected.lang==="fa"?"فارسی":"English",exact:true}).click();
    await dialog.locator("button[aria-pressed]").nth(expected.theme==="light"?0:1).click();
    await dialog.getByTestId("reduce-toggle").setChecked(expected.reduce);
    await dialog.getByTestId("motion-toggle").setChecked(expected.motion);
  }
  const check=async()=>{
    await page.waitForFunction(e=>{
      const root=document.documentElement;
      return root.lang===e.lang&&root.dir===(e.lang==="fa"?"rtl":"ltr")&&
        root.dataset.theme===e.theme&&root.dataset.reduce===String(e.reduce)&&root.dataset.motion===String(e.motion)&&
        localStorage.getItem("mano.lang")===e.lang&&localStorage.getItem("mano.theme")===e.theme&&
        localStorage.getItem("mano.reduce")===String(e.reduce)&&localStorage.getItem("mano.motion")===String(e.motion)&&
        localStorage.getItem("mano.tour")==="done";
    },expected,{timeout:10000});
    assert.equal(await dialog.getByTestId("reduce-toggle").isChecked(),expected.reduce);
    assert.equal(await dialog.getByTestId("motion-toggle").isChecked(),expected.motion);
  };
  await check();
  await page.screenshot({path:join(output,phase+"-settings.png"),animations:"disabled",timeout:10000});
  await dialog.locator("button.primary").click();
  await dialog.waitFor({state:"hidden"});
  await page.screenshot({path:join(output,phase+"-workbench.png"),animations:"disabled",timeout:10000});
  // Real native IPC. No mock, no direct preference seeding.
  const native=await page.evaluate(async()=>{
    const invoke=window.__TAURI__?.core?.invoke;
    if(!invoke)throw Error("Native IPC unavailable");
    return invoke("simulate_circuit",{nodes:[{id:"A",type:"INPUT",value:1},{id:"B",type:"INPUT",value:1},{id:"SUM",type:"XOR"},{id:"CARRY",type:"AND"}],wires:[{from:"A",to:"SUM",pin:0},{from:"B",to:"SUM",pin:1},{from:"A",to:"CARRY",pin:0},{from:"B",to:"CARRY",pin:1}]});
  });
  assert.equal(native.SUM,0);assert.equal(native.CARRY,1);
  if(phase.startsWith("beta2")){
    const status=await page.evaluate(()=>window.__TAURI__.core.invoke("update_center_status"));
    assert.equal(status.installed_channel,"beta");assert.equal(status.app_version,"1.1.0-beta.2");
    assert.equal(status.automatic_checks_enabled,false);assert.equal(status.package_qualified,false);
  }
  // Request the normal native close, so the real profile has an opportunity
  // to flush. A forced kill never counts as a successful persistence test.
  execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-Command",
    "$p=Get-Process -Id "+child.pid+" -ErrorAction Stop; if(!$p.CloseMainWindow()){throw 'Native close refused'}"],{timeout:10000});
  const result=await Promise.race([exit,delay(15000).then(()=>{throw Error("Normal application close timed out")})]);
  assert.equal(result.code,0);
  await writeFile(join(output,phase+".json"),JSON.stringify({phase,expected,launch_to_visible_workbench_ms:readyMs,
    screenshot_scope:"actual installed WebView viewport, not OS screenshot",native_simulation_passed:true,
    preferences_observed:true,normal_close_passed:true,manual_acceptance:false},null,2)+"\n",{flag:"wx"});
}finally{
  if(child.exitCode===null&&child.signalCode===null){child.kill();await exit.catch(()=>{});}
  if(browser?.isConnected())await browser.close().catch(()=>{});
}
