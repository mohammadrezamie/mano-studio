import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {shiftExperiment,shiftReplayProgram} from "../src/shift-experiment.js";
test("Logical-shift mini-lab shows real bit changes, reset and locale independently of native IPC",async()=>{
 const url="http://127.0.0.1:4398",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4398","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:720,height:900}});
   try{
    await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();await get("rtl-library-toggle").click();
    await get("rtl-example-search").fill("AC << 3");await page.locator('[data-example="logical-shift-left"]').click();
    await get("shift-lesson").waitFor();assert.equal(await get("shift-current").innerText(),"A003 · E=1");assert.equal(await get("shift-final").innerText(),"0018 · E=1");
    await get("shift-preset-8000").click();assert.equal(await get("shift-current").innerText(),"8000 · E=0");
    await get("shift-toggle-bit-0").press("Space");assert.equal(await get("shift-initial-ac").inputValue(),"8001");
    assert.equal(await get("shift-toggle-bit-0").getAttribute("aria-pressed"),"true");
    await get("shift-toggle-e").click();assert.equal(await get("shift-current").innerText(),"8001 · E=1");
    await get("shift-predict").check();assert.equal(await get("shift-final").count(),0);
    await get("shift-toggle-bit-15").click();assert.equal(await get("shift-initial-ac").inputValue(),"0001");
    assert.equal(await get("shift-final").count(),0);
    await get("shift-predict").uncheck();await get("shift-preset-A003").click();
    assert.equal(await get("shift-current").innerText(),"A003 · E=1");
    assert.equal(await get("shift-bit-frame").locator("code").count(),17);
    await get("shift-next").click();assert.match(await get("shift-step-label").innerText(),/1\/6 · CLE/);assert.equal(await get("shift-current").innerText(),"A003 · E=0");assert.equal(await get("shift-bit-frame").locator('code[data-changed="true"]').count(),1);assert.equal(await get("shift-toggle-bit-0").count(),0);
    await get("shift-next").click();assert.equal(await get("shift-current").innerText(),"4006 · E=1");
    await get("shift-last").click();assert.equal(await get("shift-current").innerText(),"0018 · E=1");assert.ok(await get("shift-next").isDisabled());
    await get("shift-initial-ac").fill("G");await get("shift-invalid").waitFor();assert.equal(await get("shift-current").count(),0);
    await get("shift-initial-ac").fill("۰۰۰۱");assert.equal(await get("shift-current").innerText(),"0001 · E=1");assert.equal(await get("shift-final").innerText(),"0008 · E=0");
    await get("shift-initial-e").uncheck();assert.equal(await get("shift-current").innerText(),"0001 · E=0");
    await get("rtl-example-search").fill("AC >> 16");await page.locator('[data-example="logical-shift-full"]').click();assert.equal(await get("shift-current").innerText(),"A003 · E=1");assert.equal(await get("shift-final").innerText(),"0000 · E=1");
    await get("shift-last").click();assert.match(await get("shift-step-label").innerText(),/32\/32 · CIR/);
    await get("shift-reset").click();assert.equal(await get("shift-current").innerText(),"A003 · E=1");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    
    await get("rtl-example-search").fill("AC ASR 1");await page.locator('[data-example="arithmetic-shift-right"]').click();
    assert.equal(await get("shift-final").innerText(),"D001 · E=1");
    assert.match(await get("shift-signed-values").innerText(),/-24573 → -12287/);
    await get("shift-next").click();await get("shift-next").click();
    assert.match(await get("shift-step-label").innerText(),/2\/4 · SPA/);
    await get("shift-next").click();assert.match(await get("shift-step-label").innerText(),/3\/4 · CME/);
    await get("shift-initial-ac").fill("0001");assert.equal(await get("shift-final").innerText(),"0000 · E=1");
    await get("shift-next").click();await get("shift-next").click();await get("shift-next").click();
    assert.match(await get("shift-step-label").innerText(),/3\/3 · CIR/);
    await get("rtl-example-search").fill("AC ASR 16");await page.locator('[data-example="arithmetic-shift-full"]').click();
    assert.equal(await get("shift-final").innerText(),"FFFF · E=1");
    await get("shift-last").click();assert.match(await get("shift-step-label").innerText(),/64\/64 · CIR/);
    await get("shift-explore").check();await get("shift-count").selectOption("1");await get("shift-direction").selectOption("right");
    assert.equal(await get("shift-explore-rtl").innerText(),"AC ← AC >> 1");
    assert.equal(await get("shift-final").innerText(),"5001 · E=1");
    assert.equal(await get("shift-compare-arithmetic").locator("td").nth(1).innerText(),"D001");
    await get("shift-predict").check();assert.equal(await get("shift-final").count(),0);assert.equal(await get("shift-comparison").count(),0);assert.equal(await get("shift-last").count(),0);
    await get("shift-guess-ac").fill("D001");await get("shift-guess-e").selectOption("1");await get("shift-grade").click();assert.equal(await get("shift-feedback").getAttribute("data-correct"),"false");
    assert.equal(await get("shift-final").innerText(),"5001 · E=1");
    await get("shift-retry").click();assert.equal(await get("shift-final").count(),0);
    await get("shift-guess-ac").fill("۵۰۰۱");await get("shift-guess-e").selectOption("1");await get("shift-grade").click();assert.equal(await get("shift-feedback").getAttribute("data-correct"),"true");
    await get("shift-count").selectOption("0");assert.equal(await get("shift-feedback").count(),0);assert.equal(await get("shift-final").count(),0);
    await get("shift-predict").uncheck();assert.equal(await get("shift-final").innerText(),"A003 · E=1");
    assert.equal(await get("shift-native-verify").isDisabled(),true);
    await get("shift-replay").locator("summary").click();
    assert.equal(await get("shift-replay-program").textContent(),shiftReplayProgram(shiftExperiment(0xa003,1,"right",0),lang));
    assert.equal(await get("shift-send-cpu").isDisabled(),true);
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    const beforeRtl=await get("rtl-source").inputValue();
    await get("shift-load-rtl").click();
    if(beforeRtl.length&&beforeRtl!=="AC ← AC >> 0"){
     await get("rtl-example-cancel").click();assert.equal(await get("rtl-source").inputValue(),beforeRtl);
     await get("shift-load-rtl").click();await get("rtl-example-confirm").click();
    }
    assert.equal(await get("rtl-source").inputValue(),"AC ← AC >> 0");assert.equal(await get("rtl-mode").inputValue(),"guided");
    await get("shift-explore").uncheck();assert.equal(await get("shift-final").innerText(),"FFFF · E=1");
    await get("rtl-example-search").fill("AC RCR 17");await page.locator('[data-example="rotate-carry-full"]').click();
    assert.equal(await get("shift-final").innerText(),"A003 · E=1");
    assert.equal(await get("shift-comparison").locator("tbody tr").count(),2);
    await get("shift-last").click();assert.match(await get("shift-step-label").innerText(),/17\/17 · CIR/);
    await get("shift-explore").check();await get("shift-direction").selectOption("left");
    assert.equal(await get("shift-count").inputValue(),"16");assert.equal(await get("shift-comparison").locator("tbody tr").count(),5);
    await get("shift-direction").selectOption("rotate-left");await get("shift-count").selectOption("1");
    assert.equal(await get("shift-final").innerText(),"4007 · E=1");
    assert.equal(await get("shift-compare-left").locator("td").nth(1).innerText(),"4006");
    await get("shift-initial-e").uncheck();assert.equal(await get("shift-final").innerText(),"4006 · E=1");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await get("rtl-example-search").fill("Clear accumulator");assert.equal(await get("shift-lesson").count(),0);
   }finally{await page.close();}
   // Synthetic IPC responses test UI cancellation/mismatch handling only.
   // Native success is separately exercised by the installed desktop probe.
   const nativePage=await browser.newPage({viewport:{width:720,height:900}});
   try{
    const ex=shiftExperiment(0xa003,1,"arithmetic",1);
    const frames=[];
    for(const b of ex.boundaries){
     const first=frames.length===0;
     while(frames.length+1<b.clock)frames.push({registers:{sc:1,running:true},memory_write:null});
     frames.push({timing:first?5:3,source_line:b.line,memory_write:null,registers:{ac:b.ac,e:b.e===1,pc:b.pc,sc:0,running:b.running}});
    }
    await nativePage.addInitScript(({lang,ex,frames})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.shiftMode="defer";window.shiftCalls=[];window.shiftCopied=[];
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.shiftCopyBlocked)throw Error("blocked");window.shiftCopied.push(text);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"){
       window.shiftCalls.push(command);
       if(window.shiftMode==="defer")await new Promise(resolve=>window.finishShift=resolve);
       return {assembly:window.shiftMode==="wrong"?"HLT":ex.assembly,lines:[1],guidance:ex.guidance};
      }
      if(command==="trace_cpu"){window.shiftCalls.push(command);return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image,frames};}
      return null;
     }}};
    },{lang,ex,frames});
    const get=id=>nativePage.getByTestId(id);
    await nativePage.goto(url);await get("nav-rtl").click();await get("rtl-library-toggle").click();
    await get("rtl-example-search").fill("AC ASR 1");await nativePage.locator('[data-example="arithmetic-shift-right"]').click();
    await get("shift-native-verify").click();await nativePage.waitForFunction(()=>typeof window.finishShift==="function");
    await get("shift-initial-ac").fill("0001");
    assert.equal(await get("shift-native-verify").isDisabled(),true);
    await nativePage.evaluate(()=>window.finishShift());
    await nativePage.waitForFunction(()=>!document.querySelector('[data-testid="shift-native-verify"]').disabled);
    assert.deepEqual(await nativePage.evaluate(()=>window.shiftCalls),["translate_rtl"]);
    assert.equal(await get("shift-native-status").getAttribute("data-status"),"idle");
    await get("shift-initial-ac").fill("A003");
    await nativePage.evaluate(()=>window.shiftMode="wrong");await get("shift-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="shift-native-status"]').dataset.status==="mismatch");
    assert.deepEqual(await nativePage.evaluate(()=>window.shiftCalls),["translate_rtl","translate_rtl"]);
    await nativePage.evaluate(()=>window.shiftMode="ok");await get("shift-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="shift-native-status"]').dataset.status==="match");
    assert.deepEqual(await nativePage.evaluate(()=>window.shiftCalls),["translate_rtl","translate_rtl","translate_rtl","trace_cpu"]);
    await get("shift-replay").locator("summary").click();
    const replay=shiftReplayProgram(ex,lang);
    assert.equal(await get("shift-replay-program").textContent(),replay);
    await get("shift-copy-output").click();await nativePage.waitForFunction(()=>window.shiftCopied.length===1);
    assert.equal(await nativePage.evaluate(()=>window.shiftCopied[0]),replay);
    await nativePage.evaluate(()=>window.shiftCopyBlocked=true);
    await get("shift-copy-output").click();await get("shift-copy-fallback").waitFor();
    assert.equal(await get("shift-copy-fallback").inputValue(),replay);
    const previousCpu=await get("cpu-source").inputValue();
    await get("shift-send-cpu").click();await get("cpu-rtl-cancel").click();
    assert.equal(await get("cpu-source").inputValue(),previousCpu);
    await get("nav-rtl").click();assert.equal(await get("shift-native-status").getAttribute("data-status"),"match");
    await get("shift-send-cpu").click();await get("cpu-rtl-confirm").click();
    assert.equal(await get("cpu-source").inputValue(),replay);
    await get("cpu-incomplete-notice").waitFor();
    assert.equal(await get("cpu-incomplete-choice").isChecked(),false);
    assert.equal(await get("cpu-run").isDisabled(),true);
    await get("nav-rtl").click();
    await get("shift-predict").check();assert.equal(await get("shift-native-status").count(),0);assert.equal(await get("shift-replay").count(),0);
   }finally{await nativePage.close();}
  }
 }finally{await browser?.close();server.kill();}
});
