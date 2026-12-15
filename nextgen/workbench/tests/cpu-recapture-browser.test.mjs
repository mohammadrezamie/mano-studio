import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
import {isCpuCapture} from "../src/cpu-capture.js";

test("CPU capture validation admits native records and refuses damaged or over-budget evidence",async()=>{
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 for(const trace of Object.values(fixtures))assert.equal(isCpuCapture(trace,32),true);
 assert.equal(isCpuCapture(fixtures.limit,31),false);
 assert.equal(isCpuCapture(fixtures.limit,513),false);
 for(const mutate of [
  trace=>{trace.stop="UNKNOWN";},
  trace=>{trace.initial.pc=4096;},
  trace=>{trace.initial.fgi=1;},
  trace=>{trace.image.push(trace.image[0]);},
  trace=>{trace.image[0][1]=65536;},
  trace=>{trace.frames[0].memory_read=[4096,0];},
  trace=>{trace.frames[0].source_line=0;},
  trace=>{trace.frames[0].registers=null;},
  trace=>{trace.frames[0].unexpected="unreviewed export field";},
  trace=>{trace.device_events=[{}];},
 ]){
  const trace=structuredClone(fixtures.halt);mutate(trace);
  assert.equal(isCpuCapture(trace,32),false);
 }
 assert.equal(isCpuCapture({},32),false);
});

test("A failed CPU recapture preserves the prior source-bound result and a newer draft invalidates it",async()=>{
 const url="http://127.0.0.1:4287";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4287","--strictPort"],{stdio:"ignore"});
 const halt=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8")).halt;
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:850}:{width:1100,height:850}});
   try{
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(({lang,halt})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.captureCalls=[];window.finishCapture=null;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="trace_cpu")return {};
      window.captureCalls.push(args);
      if(window.captureCalls.length===1)return halt;
      return new Promise((resolve,reject)=>{window.finishCapture=success=>{
       window.finishCapture=null;
       if(success==="malformed")resolve({...halt,frames:[{...halt.frames[0],registers:null}]});
       else if(success)resolve(halt);else reject({code:"CPU_INTERNAL",message:"Synthetic recapture failure"});
      };});
     }}};
    },{lang,halt});
    const get=id=>page.getByTestId(id),run=get("cpu-run"),limit=get("cpu-limit"),source=get("cpu-source");
    const clock=n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n+" / "),n);
    const ready=()=>page.waitForFunction(()=>typeof window.finishCapture==="function");
    const settle=success=>page.evaluate(success=>window.finishCapture(success),success);
    await page.goto(url);await get("nav-cpu").click();await source.fill("HLT");await limit.selectOption("32");
    await run.click();await clock(0);await get("cpu-last").press("Enter");await clock(4);
    await limit.selectOption("128");
    assert.equal(await get("cpu-stop").count(),1,"Changing the next budget must not erase the existing capture");
    await clock(4);
    const evidence=get("cpu-capture-evidence");
    assert.deepEqual(await evidence.evaluate(e=>[e.dataset.recordedLimit,e.dataset.requestedLimit,e.dataset.captureState]),["32","128","earlier"]);
    await run.evaluate(button=>{button.focus();button.click();button.click();});await ready();
    assert.equal(await run.evaluate(el=>document.activeElement===el),true);
    assert.equal(await run.getAttribute("aria-disabled"),"true");
    assert.equal(await evidence.getAttribute("data-capture-state"),"pending");await clock(4);
    await get("cpu-trace-report").locator("summary").press("Enter");
    await get("cpu-report-json").waitFor();
    assert.equal(await get("cpu-report-json").isEnabled(),false,"No report may be saved while the replacement capture is pending");
    await run.focus();await page.keyboard.press("Enter");
    await settle(false);await get("cpu-error").waitFor();
    assert.equal(await evidence.getAttribute("data-capture-state"),"failed");await clock(4);
    assert.equal(await get("cpu-report-range").textContent(),"4 / 4");
    assert.equal(await get("cpu-report-json").isEnabled(),true,"Previously recorded evidence remains exportable after failure");
    await get("cpu-prev").press("Enter");await clock(3);
    await run.press("Enter");await ready();await settle("malformed");
    try{await get("cpu-error").filter({hasText:"CPU_CAPTURE_REPLY"}).waitFor({timeout:2600});}
    catch(cause){assert.deepEqual(errors,[],"A resolved malformed capture must not crash the workspace");throw cause;}
    await clock(3);
    assert.equal(await evidence.getAttribute("data-capture-state"),"failed");
    assert.equal(await get("cpu-report-json").isEnabled(),true,"Malformed replies cannot replace verified export evidence");
    await run.press("Enter");await ready();await settle(true);
    await clock(0);
    assert.deepEqual(await evidence.evaluate(e=>[e.dataset.recordedLimit,e.dataset.requestedLimit,e.dataset.captureState]),["128","128","current"]);
    assert.equal(await get("cpu-error").count(),0);
    await run.press("Enter");await ready();await source.fill("CLA\nHLT");await settle(true);
    assert.equal(await get("cpu-stop").count(),0,"A late native result for edited source must not restore stale evidence");
    assert.equal(await evidence.count(),0);
    assert.deepEqual(await page.evaluate(()=>window.captureCalls),[32,128,128,128,128].map(limit=>({source:"HLT",limit})));
    assert.deepEqual(errors,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Malformed live start, advance, watch and device receipts never erase acknowledged CPU evidence",async()=>{
 const url="http://127.0.0.1:4299";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 const halt=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8")).halt;
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:850}:{width:1100,height:850}});
   try{
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(({lang,halt})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.rejectNext="cpu_debug_start";window.sessionCalls=[];
     let session=0,rev=0;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_cpu")return halt;
      if(!command.startsWith("cpu_debug_"))return {};
      window.sessionCalls.push({command,args});
      const reject=window.rejectNext===command;
      if(reject)window.rejectNext="";
      const validStart={...halt,frames:[],stop:"READY"};
      if(command==="cpu_debug_start"){session++;rev=0;return {session,revision:0,trace:reject?{...validStart,initial:null}:validStart};}
      rev++;
      if(command==="cpu_debug_device"){
       const snapshot={...halt.initial,input:args.action.byte,fgi:true};
       return {session,revision:rev,trace:{...validStart,device_events:[{clock:reject?1:0,kind:"input",byte:args.action.byte,registers:snapshot}]}};
      }
      const frame=halt.frames[0];
      return {session,revision:rev,trace:{...halt,stop:command==="cpu_debug_watch"?"WATCHPOINT":"PAUSED",frames:[reject?{...frame,registers:null}:frame]}};
     }}};
    },{lang,halt});
    const get=id=>page.getByTestId(id);
    const clock=n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n),n);
    const invalid=async()=>{
     try{await get("cpu-error").filter({hasText:"CPU_DEBUG_REPLY"}).waitFor({timeout:2600});}
     catch(cause){assert.deepEqual(errors,[],"A resolved malformed live receipt must not crash the workspace");throw cause;}
     assert.equal(await get("cpu-live-end").count(),0,"An unconfirmed session cannot be resumed");
    };
    const start=async()=>{await get("cpu-live-start").click();await get("cpu-live-end").waitFor();await clock("0 / 0");};
    const reject=command=>page.evaluate(command=>window.rejectNext=command,command);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");
    await get("cpu-run").click();await clock("0 / 4");await get("cpu-last").click();await clock("4 / 4");
    await get("cpu-live-controls").locator("summary").click();await get("cpu-live-start").click();await invalid();await clock("4 / 4");
    await start();await reject("cpu_debug_advance");await get("cpu-live-clock").click();await invalid();await clock("0 / 0");
    await start();await reject("cpu_debug_watch");await get("cpu-live-watch").fill("300");
    await get("cpu-live-continue").click();await invalid();await clock("0 / 0");
    await start();await reject("cpu_debug_device");await get("cpu-device-byte").fill("42");
    await get("cpu-device-input").click();await invalid();await clock("0 / 0");
    assert.equal(await get("cpu-device-snapshot").count(),0,"Refused event must not add a recorded snapshot");
    await start();await get("cpu-device-input").click();await get("cpu-device-snapshot").waitFor();
    assert.equal(await get("cpu-error").count(),0);
    assert.deepEqual(errors,[]);
    const actions=await page.evaluate(()=>window.sessionCalls.filter(e=>e.command!=="cpu_debug_start").map(e=>[e.command,e.args.session,e.args.expectedRevision,e.args.expectedClocks]));
    assert.deepEqual(actions,[["cpu_debug_advance",2,0,0],["cpu_debug_watch",3,0,0],["cpu_debug_device",4,0,0],["cpu_debug_device",5,0,0]]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
