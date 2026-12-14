import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {maskExperiment,maskReplay} from "../src/mask-experiment.js";
test("Mask laboratory edits exact bits, preserves prediction secrecy and hands off only verified programs in both languages",async()=>{
 const url="http://127.0.0.1:4399",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4399","--strictPort"],{stdio:"ignore"});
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
    await get("rtl-example-search").fill("AC ← AC & 0x00FF");
    await page.locator('[data-example="mask-and"]').click();
    assert.equal(await get("mask-final").innerText(),"005A · E=1");
    assert.equal(await get("mask-compare-or").locator("td").nth(1).innerText(),"A5FF");
    assert.equal(await get("mask-compare-xor").locator("td").nth(1).innerText(),"A5A5");
    await get("mask-ac").fill("۸۰۰۱");await get("mask-preset-FFFF").click();
    await get("mask-value").fill("FFFE");assert.equal(await get("mask-final").innerText(),"8000 · E=1");
    await get("mask-next").click();assert.equal(await get("mask-current").innerText(),"C000 · E=1");assert.match(await get("mask-origin").innerText(),/0$/);
    await get("mask-next").click();assert.equal(await get("mask-current").innerText(),"C000 · E=0");
    await get("mask-last").click();assert.equal(await get("mask-current").innerText(),"8000 · E=1");
    await get("mask-mask-bit-0").press("Space");assert.equal(await get("mask-value").inputValue(),"FFFF");assert.equal(await get("mask-step").innerText(),"0/17 · START");
    await get("mask-input-bit-15").click();assert.equal(await get("mask-ac").inputValue(),"0001");
    await get("mask-operation").selectOption("xor");assert.equal(await get("mask-final").innerText(),"FFFE · E=1");
    await get("mask-predict").check();assert.equal(await get("mask-final").count(),0);assert.equal(await get("mask-replay").count(),0);assert.equal(await get("mask-output-bits").count(),0);
    await get("mask-guess").fill("FFFE");await get("mask-guess-e").selectOption("0");await get("mask-grade").click();assert.equal(await get("mask-feedback").getAttribute("data-correct"),"false");
    await get("mask-retry").click();await get("mask-guess").fill("FFFE");await get("mask-guess-e").selectOption("1");await get("mask-grade").click();assert.equal(await get("mask-feedback").getAttribute("data-correct"),"true");
    await get("mask-mask-bit-0").click();assert.equal(await get("mask-feedback").count(),0);assert.equal(await get("mask-final").count(),0);
    await get("mask-predict").uncheck();await get("mask-value").fill("G");await get("mask-invalid").waitFor();assert.equal(await get("mask-final").count(),0);
    await get("mask-preset-AAAA").click();assert.equal(await get("mask-final").innerText(),"AAAB · E=1");
    await get("mask-replay").locator("summary").click();assert.equal(await get("mask-send-cpu").isDisabled(),true);
    assert.equal(await get("mask-replay-program").textContent(),maskReplay(maskExperiment(1,1,0xaaaa,"xor"),lang));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   }finally{await page.close();}
   const nativePage=await browser.newPage({viewport:{width:720,height:900}});
   try{
    const ex=maskExperiment(0xa55a,1,0x00ff,"and"),frames=[];
    for(const b of ex.boundaries){
     const first=frames.length===0;
     while(frames.length+1<b.clock)frames.push({registers:{sc:1,running:true},memory_write:null});
     frames.push({timing:first?5:3,source_line:b.line,memory_write:null,registers:{ac:b.ac,e:b.e===1,pc:b.pc,sc:0,running:b.running}});
    }
    await nativePage.addInitScript(({lang,ex,frames})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.maskCalls=[];window.maskMode="defer";window.maskCopied=[];
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.maskCopyBlocked)throw Error("blocked");window.maskCopied.push(text);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"){
       window.maskCalls.push(command);
       if(window.maskMode==="defer")await new Promise(resolve=>window.finishMask=resolve);
       return {assembly:window.maskMode==="wrong"?"HLT":ex.assembly,lines:[1],guidance:ex.guidance};
      }
      if(command==="trace_cpu"){window.maskCalls.push(command);return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image,frames};}
      return null;
     }}};
    },{lang,ex,frames});
    const get=id=>nativePage.getByTestId(id);
    await nativePage.goto(url);await get("nav-rtl").click();await get("rtl-library-toggle").click();
    await get("rtl-example-search").fill("AC ∧ 0x00FF");await nativePage.locator('[data-example="mask-and"]').click();
    await get("mask-native-verify").click();await nativePage.waitForFunction(()=>typeof window.finishMask==="function");
    await get("mask-preset-AAAA").click();assert.equal(await get("mask-native-verify").isDisabled(),true);
    await nativePage.evaluate(()=>window.finishMask());await nativePage.waitForFunction(()=>!document.querySelector('[data-testid="mask-native-verify"]').disabled);
    assert.deepEqual(await nativePage.evaluate(()=>window.maskCalls),["translate_rtl"]);
    await get("mask-preset-00FF").click();await nativePage.evaluate(()=>window.maskMode="wrong");await get("mask-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="mask-native-status"]').dataset.status==="mismatch");
    await nativePage.evaluate(()=>window.maskMode="ok");await get("mask-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="mask-native-status"]').dataset.status==="match");
    assert.deepEqual(await nativePage.evaluate(()=>window.maskCalls),["translate_rtl","translate_rtl","translate_rtl","trace_cpu"]);
    await get("mask-replay").locator("summary").click();const replay=maskReplay(ex,lang);
    await get("mask-copy-output").click();await nativePage.waitForFunction(()=>window.maskCopied.length===1);assert.equal(await nativePage.evaluate(()=>window.maskCopied[0]),replay);
    await nativePage.evaluate(()=>window.maskCopyBlocked=true);await get("mask-copy-output").click();await get("mask-copy-fallback").waitFor();assert.equal(await get("mask-copy-fallback").inputValue(),replay);
    const before=await get("cpu-source").inputValue();await get("mask-send-cpu").click();await get("cpu-rtl-cancel").click();assert.equal(await get("cpu-source").inputValue(),before);
    await get("nav-rtl").click();await get("mask-send-cpu").click();await get("cpu-rtl-confirm").click();assert.equal(await get("cpu-source").inputValue(),replay);
    await get("cpu-incomplete-notice").waitFor();assert.equal(await get("cpu-incomplete-choice").isChecked(),false);assert.equal(await get("cpu-run").isDisabled(),true);
    await get("nav-rtl").click();await get("mask-e").uncheck();assert.equal(await get("mask-send-cpu").isDisabled(),true);
   }finally{await nativePage.close();}
  }
 }finally{await browser?.close();server.kill();}
});
