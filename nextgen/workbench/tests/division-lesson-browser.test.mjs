import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {divisionExperiment,divisionReplay} from "../src/division-experiment.js";
test("Unsigned division lab shows exact quotient and remainder, prediction, stale response protection and guided handoff in both languages",async()=>{
 const url="http://127.0.0.1:4400",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4400","--strictPort"],{stdio:"ignore"});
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
    await get("rtl-example-search").fill("AC % 8");await page.locator('[data-example="remainder-unsigned"]').click();
    assert.equal(await get("division-final").innerText(),"0003 · E=0");
    assert.equal(await get("division-equation").innerText(),"42331 = 8 × 5291 + 3");
    assert.equal(await get("division-input-bits").locator('[data-part="remainder"]').count(),3);
    await get("division-operation").selectOption("quotient");assert.equal(await get("division-final").innerText(),"14AB · E=0");
    await get("division-next").click();assert.equal(await get("division-current").innerText(),"A55B · E=0");
    await get("division-last").click();assert.equal(await get("division-current").innerText(),"14AB · E=0");
    await get("division-preset-FFFF").click();await get("division-bit-0").press("Space");
    assert.equal(await get("division-ac").inputValue(),"FFFE");assert.equal(await get("division-step").innerText(),"0/6 · START");
    await get("division-power").selectOption("0");assert.equal(await get("division-final").innerText(),"FFFE · E=1");
    await get("division-operation").selectOption("remainder");assert.equal(await get("division-final").innerText(),"0000 · E=1");
    await get("division-power").selectOption("15");assert.equal(await get("division-final").innerText(),"7FFE · E=0");
    await get("division-predict").check();assert.equal(await get("division-final").count(),0);assert.equal(await get("division-equation").count(),0);assert.equal(await get("division-replay").count(),0);
    await get("division-guess").fill("7FFE");await get("division-guess-e").selectOption("1");await get("division-grade").click();assert.equal(await get("division-feedback").getAttribute("data-correct"),"false");
    await get("division-retry").click();await get("division-guess").fill("۷FFE");await get("division-guess-e").selectOption("0");await get("division-grade").click();assert.equal(await get("division-feedback").getAttribute("data-correct"),"true");
    await get("division-e").uncheck();assert.equal(await get("division-feedback").count(),0);assert.equal(await get("division-final").count(),0);
    await get("division-predict").uncheck();await get("division-ac").fill("G");await get("division-invalid").waitFor();
    await get("division-ac").fill("۸۰۰۱");assert.equal(await get("division-final").innerText(),"0001 · E=0");
    await get("division-replay").locator("summary").click();assert.equal(await get("division-send-cpu").isDisabled(),true);
    assert.equal(await get("division-replay-program").textContent(),divisionReplay(divisionExperiment(0x8001,0,15,"remainder"),lang));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   }finally{await page.close();}
   const nativePage=await browser.newPage({viewport:{width:720,height:900}});
   try{
    const ex=divisionExperiment(0xa55b,1,3,"remainder"),frames=[];
    for(const b of ex.boundaries){
     const first=frames.length===0;
     while(frames.length+1<b.clock)frames.push({registers:{sc:1,running:true},memory_write:null});
     frames.push({timing:first?5:3,source_line:b.line,memory_write:null,registers:{ac:b.ac,e:b.e===1,pc:b.pc,sc:0,running:b.running}});
    }
    await nativePage.addInitScript(({lang,ex,frames})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.divisionCalls=[];window.divisionMode="defer";window.divisionCopied=[];
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.divisionCopyBlocked)throw Error("blocked");window.divisionCopied.push(text);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"){
       window.divisionCalls.push(command);
       if(window.divisionMode==="defer")await new Promise(resolve=>window.finishDivision=resolve);
       return {assembly:window.divisionMode==="wrong"?"HLT":ex.assembly,lines:[1],guidance:ex.guidance};
      }
      if(command==="trace_cpu"){window.divisionCalls.push(command);return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image,frames};}
      return null;
     }}};
    },{lang,ex,frames});
    const get=id=>nativePage.getByTestId(id);
    await nativePage.goto(url);await get("nav-rtl").click();await get("rtl-library-toggle").click();
    await get("rtl-example-search").fill("AC % 8");await nativePage.locator('[data-example="remainder-unsigned"]').click();
    await get("division-native-verify").click();await nativePage.waitForFunction(()=>typeof window.finishDivision==="function");
    await get("division-power").selectOption("4");assert.equal(await get("division-native-verify").isDisabled(),true);
    await nativePage.evaluate(()=>window.finishDivision());await nativePage.waitForFunction(()=>!document.querySelector('[data-testid="division-native-verify"]').disabled);
    assert.deepEqual(await nativePage.evaluate(()=>window.divisionCalls),["translate_rtl"]);
    await get("division-power").selectOption("3");await nativePage.evaluate(()=>window.divisionMode="wrong");await get("division-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="division-native-status"]').dataset.status==="mismatch");
    await nativePage.evaluate(()=>window.divisionMode="ok");await get("division-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="division-native-status"]').dataset.status==="match");
    assert.deepEqual(await nativePage.evaluate(()=>window.divisionCalls),["translate_rtl","translate_rtl","translate_rtl","trace_cpu"]);
    await get("division-replay").locator("summary").click();const replay=divisionReplay(ex,lang);
    await get("division-copy-output").click();await nativePage.waitForFunction(()=>window.divisionCopied.length===1);assert.equal(await nativePage.evaluate(()=>window.divisionCopied[0]),replay);
    await nativePage.evaluate(()=>window.divisionCopyBlocked=true);await get("division-copy-output").click();await get("division-copy-fallback").waitFor();assert.equal(await get("division-copy-fallback").inputValue(),replay);
    const before=await get("cpu-source").inputValue();await get("division-send-cpu").click();await get("cpu-rtl-cancel").click();assert.equal(await get("cpu-source").inputValue(),before);
    await get("nav-rtl").click();await get("division-send-cpu").click();await get("cpu-rtl-confirm").click();assert.equal(await get("cpu-source").inputValue(),replay);
    await get("cpu-incomplete-notice").waitFor();assert.equal(await get("cpu-incomplete-choice").isChecked(),false);assert.equal(await get("cpu-run").isDisabled(),true);
    await get("nav-rtl").click();await get("division-e").uncheck();assert.equal(await get("division-send-cpu").isDisabled(),true);
   }finally{await nativePage.close();}
  }
 }finally{await browser?.close();server.kill();}
});
