import test from "node:test";
import assert from "node:assert/strict";
import {preview} from "vite";
import {fileURLToPath} from "node:url";
import {chromium,webkit} from "playwright";

test("Only one native Save As owns the workbench, including across translator workspaces",async()=>{
 const server=await preview({preview:{host:"127.0.0.1",port:0,strictPort:true}});
 let browser;
 try{
  const address=server.httpServer.address();
  assert.ok(address&&typeof address!=="string"&&address.address==="127.0.0.1");
  const origin="http://127.0.0.1:"+address.port;
  browser=await (process.env.MANO_SAVE_QA_ENGINE==="webkit"?webkit:chromium).launch();
  for(const [lang,width] of [["en",1100],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840},reducedMotion:"reduce",serviceWorkers:"block"});
   try{
    const errors=[],egress=[];
    await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
    await context.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");localStorage.setItem("mano.rtl.editor","plain");
     window.saves=[];
     window.__TAURI__={core:{invoke:(command,args)=>{
      if(command!=="save_export_file")return Promise.resolve({});
      return new Promise((resolve,reject)=>window.saves.push({args,resolve,reject}));
     }}};
    },lang);
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(7500);
    const get=id=>page.getByTestId(id);
    const count=()=>page.evaluate(()=>window.saves.length);
    const busy=lang==="fa"?/اول ذخیرهٔ باز را تمام یا لغو کنید/:/Finish or cancel the open Save dialog first/;
    const saved=lang==="fa"?/ورودی ذخیره شد/:/Source saved/;
    const cancelled=lang==="fa"?/ذخیره لغو شد/:/Save cancelled/;
    const reverseDraft="ADD 100\nHLT", rtlDraft="AC ← M[100]\nS ← 0";
    await page.goto(origin);
    await get("nav-rtl").press("Enter");
    await get("rtl-source").fill(rtlDraft);
    await get("rtl-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===1,null,{timeout:5000});
    await get("direction-reverse").press("Enter");
    await get("reverse-source").fill(reverseDraft);
    await get("reverse-save-source").press("Enter");
    assert.equal(await count(),1,"a second workspace must not invoke Save As while the first save owns it");
    await get("reverse-status").filter({hasText:busy}).waitFor();
    assert.equal(await get("reverse-source").inputValue(),reverseDraft);
    await page.evaluate(()=>window.saves[0].resolve(null));
    await get("reverse-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===2,null,{timeout:5000});
    await get("direction-forward").press("Enter");
    await get("rtl-save-source").press("Enter");
    assert.equal(await count(),2,"ownership protects the opposite direction as well");
    await get("rtl-status").filter({hasText:busy}).waitFor();
    assert.equal(await get("rtl-source").inputValue(),rtlDraft);
    await page.evaluate(()=>window.saves[1].reject("synthetic Save failure"));
    await get("rtl-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===3,null,{timeout:5000});
    const requests=await page.evaluate(()=>window.saves.map(x=>[x.args.format,x.args.content]));
    assert.deepEqual(requests,[["rtl",rtlDraft],["asm",reverseDraft],["rtl",rtlDraft]]);
    await page.evaluate(()=>window.saves[2].resolve("C:/QA/source.rtl"));
    await get("rtl-status").filter({hasText:saved}).waitFor();
    await get("rtl-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===4,null,{timeout:5000});
    await page.evaluate(()=>window.saves[3].resolve(null));
    await get("rtl-status").filter({hasText:cancelled}).waitFor();
    await get("rtl-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===5,null,{timeout:5000});
    await get("nav-lab").press("Enter");
    await get("project-export").press("Enter");
    assert.equal(await count(),5,"the Circuit Lab shares the same native save ownership");
    await get("project-export-status").filter({hasText:busy}).waitFor();
    await page.evaluate(()=>window.saves[4].resolve(null));
    await get("project-export").press("Enter");
    await page.waitForFunction(()=>window.saves.length===6,null,{timeout:5000});
    const circuit=await page.evaluate(()=>window.saves[5].args);
    assert.equal(circuit.format,"mano");
    assert.equal(JSON.parse(circuit.content).kind,"circuit");
    // Native can also report its own busy lease, for example from another caller.
    await page.evaluate(()=>window.saves[5].reject("NATIVE_SAVE_BUSY"));
    await get("project-export-status").filter({hasText:busy}).waitFor();
    assert.doesNotMatch(await get("project-export-status").innerText(),/NATIVE_SAVE_BUSY/);
    await get("project-export").press("Enter");
    await page.waitForFunction(()=>window.saves.length===7,null,{timeout:5000});
    await page.evaluate(()=>window.saves[6].resolve(null));
    await get("project-export-status").filter({hasText:cancelled}).waitFor();
    // The disk oracle can finish before the first IPC reply reaches React.
    // The native test must not treat that counter alone as permission to save again.
    await page.addScriptTag({path:fileURLToPath(new URL("../../desktop/desktop-ready.mjs",import.meta.url))});
    await get("project-export").press("Enter");
    await page.waitForFunction(()=>window.saves.length===8,null,{timeout:5000});
    await page.evaluate(()=>{window.smokeDiskCount=1;});
    await get("nav-rtl").press("Enter");
    await get("rtl-save-source").press("Enter");
    assert.equal(await count(),8,"disk progress is not a settled Save As reply");
    await get("rtl-status").filter({hasText:busy}).waitFor();
    await get("nav-lab").press("Enter");
    await page.evaluate(()=>{
     window.smokeWait=window.waitForSavedOutput("project-export-status","circuit-second.mano")
       .then(()=>{window.smokeHandoff=true;},error=>{window.smokeHandoffError=error.message;});
    });
    assert.equal(await page.evaluate(()=>window.smokeHandoff),undefined);
    await page.evaluate(async()=>{
     window.saves[7].resolve("C:/QA/circuit-second.mano");
     await window.smokeWait;
     if(window.smokeHandoffError)throw Error(window.smokeHandoffError);
    });
    assert.equal(await page.evaluate(()=>window.smokeDiskCount===1&&window.smokeHandoff===true),true);
    await get("nav-rtl").press("Enter");
    await get("rtl-save-source").press("Enter");
    await page.waitForFunction(()=>window.saves.length===9,null,{timeout:5000});
    assert.deepEqual(await page.evaluate(()=>window.saves[8].args.content),rtlDraft);
    await page.evaluate(()=>window.saves[8].resolve(null));
    await get("rtl-status").filter({hasText:cancelled}).waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{try{await browser?.close();}finally{await server.close();}}
});
