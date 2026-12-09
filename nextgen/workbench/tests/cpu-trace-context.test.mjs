import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";


test("CPU run flag describes the selected clock, not the trace endpoint",async()=>{
 const url="http://127.0.0.1:4255";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4255","--strictPort"],{stdio:"ignore"});
 // Responses generated from the real Rust trace function for HLT and
 // BUN 000, both with a 32-clock limit. IPC transport is simulated here.
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,traces})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.traceRequests=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="trace_cpu")return {};
      window.traceRequests.push(args);
      return traces[args.source==="HLT"?"halt":"limit"];
     }}};
    },{lang,traces});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-cpu").click();
    await get("cpu-limit").selectOption("32");
    const run=async(source,frames)=>{
     await get("cpu-source").fill(source);await get("cpu-run").click();
     await page.waitForFunction(count=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith("0 / "+count),frames);
    };
    await run("HLT",4);
    const flag=get("cpu-run-flag"),endpoint=get("cpu-trace-endpoint");
    assert.equal(await flag.count(),1,"the current run flag must be present");
    assert.equal(await flag.textContent(),"S = 1");
    assert.equal(await endpoint.textContent(),lang==="fa"?"نتیجهٔ رد اجرا: توقف HLT":"Trace outcome: Halted");
    await get("cpu-last").click();
    assert.equal(await flag.textContent(),"S = 0");
    await get("cpu-prev").click();
    assert.equal(await flag.textContent(),"S = 1");
    assert.equal(await get("cpu-stop").textContent(),lang==="fa"?"توقف HLT":"Halted");
    await run("BUN 000",32);
    await get("cpu-last").click();
    assert.equal(await flag.textContent(),"S = 1","an incomplete trace does not halt the CPU");
    assert.equal(await endpoint.textContent(),lang==="fa"?"نتیجهٔ رد اجرا: سقف چرخه؛ اجرا کامل نشده":"Trace outcome: Clock limit reached; execution incomplete");
    assert.deepEqual(await page.evaluate(()=>window.traceRequests),[{source:"HLT",limit:32},{source:"BUN 000",limit:32}]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
