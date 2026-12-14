import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {multiplyExperiment,multiplyReplay} from "../src/multiply-experiment.js";
test("Scratch multiplication edits factors, tracks memory and gates verified transfer in both languages",async()=>{
 const url="http://127.0.0.1:4401",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4401","--strictPort"],{stdio:"ignore"});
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
    await get("rtl-example-search").fill("AC × 5 USING M[300]");await page.locator('[data-example="multiply"]').click();
    assert.equal(await get("multiply-scratch").innerText(),"A55A");
    await get("multiply-next").click();assert.equal(await get("multiply-scratch").innerText(),"A55B");assert.match(await get("multiply-step").innerText(),/STA 300/);
    await get("multiply-ac").fill("۰۰۰۲");assert.equal(await get("multiply-final").innerText(),"000A · E=0");
    await get("multiply-factor-bit-0").press("Space");assert.equal(await get("multiply-factor").inputValue(),"0004");assert.equal(await get("multiply-final").innerText(),"0008 · E=0");
    await get("multiply-preset-0000").click();assert.equal(await get("multiply-final").innerText(),"0000 · E=1");
    await get("multiply-preset-0001").click();assert.equal(await get("multiply-final").innerText(),"0002 · E=1");
    await get("multiply-preset-FFFF").click();await get("multiply-ac").fill("FFFF");
    assert.equal(await get("multiply-wide").innerText(),"FFFE 0001");
    await get("multiply-predict").check();assert.equal(await get("multiply-final").count(),0);assert.equal(await get("multiply-wide").count(),0);assert.equal(await get("multiply-replay").count(),0);
    await get("multiply-guess").fill("0001");await get("multiply-guess-e").selectOption("1");await get("multiply-grade").click();assert.equal(await get("multiply-feedback").getAttribute("data-correct"),"true");
    await get("multiply-factor-bit-0").click();assert.equal(await get("multiply-feedback").count(),0);assert.equal(await get("multiply-final").count(),0);
    await get("multiply-predict").uncheck();await get("multiply-factor").fill("G");await get("multiply-invalid").waitFor();
    await get("multiply-preset-0005").click();await get("multiply-replay").locator("summary").click();
    assert.equal(await get("multiply-send-cpu").isDisabled(),true);
    assert.equal(await get("multiply-replay-program").textContent(),multiplyReplay(multiplyExperiment(65535,1,5),lang));
    await get("scratch-operation").selectOption("add");assert.equal(await get("multiply-final").innerText(),"0004 · E=1");assert.equal(await get("scratch-equation").innerText(),"65535 + 5 = 65540");
    await get("scratch-operation").selectOption("subtract");assert.equal(await get("multiply-final").innerText(),"FFFA · E=1");
    await get("multiply-preset-0000").click();assert.equal(await get("multiply-final").innerText(),"FFFF · E=0");
    await get("multiply-last").click();assert.equal(await get("multiply-scratch").innerText(),"FFFF");
    await get("multiply-predict").check();assert.equal(await get("scratch-equation").count(),0);
    await get("multiply-guess").fill("FFFF");await get("multiply-guess-e").selectOption("0");await get("multiply-grade").click();assert.equal(await get("multiply-feedback").getAttribute("data-correct"),"true");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   }finally{await page.close();}
   const nativePage=await browser.newPage({viewport:{width:720,height:900}});
   try{
    const ex=multiplyExperiment(0xa55b,1,5);
    const frames=ex.clocks.map(c=>({timing:c.timing,source_line:c.sourceLine,memory_read:c.read,memory_write:c.write,registers:{ac:c.ac,e:c.e===1,pc:c.pc,sc:c.sc,running:c.running}}));
    await nativePage.addInitScript(({lang,ex,frames})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.multiplyCalls=[];window.multiplyMode="defer";window.multiplyCopied=[];
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.multiplyCopyBlocked)throw Error("blocked");window.multiplyCopied.push(text);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"){
       window.multiplyCalls.push(command);
       if(window.multiplyMode==="defer")await new Promise(resolve=>window.finishMultiply=resolve);
       return {assembly:ex.assembly,lines:[1],guidance:ex.guidance};
      }
      if(command==="trace_cpu"){window.multiplyCalls.push(command);const rows=structuredClone(frames);if(window.multiplyMode==="wrong")rows.find(f=>f.memory_write).memory_write[0]=512;return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image,frames:rows};}
      return null;
     }}};
    },{lang,ex,frames});
    const get=id=>nativePage.getByTestId(id);
    await nativePage.goto(url);await get("nav-rtl").click();await get("rtl-library-toggle").click();
    await get("rtl-example-search").fill("AC × 5 USING M[300]");await nativePage.locator('[data-example="multiply"]').click();
    await get("multiply-native-verify").click();await nativePage.waitForFunction(()=>typeof window.finishMultiply==="function");
    await get("multiply-preset-0003").click();assert.equal(await get("multiply-native-verify").isDisabled(),true);
    await nativePage.evaluate(()=>window.finishMultiply());await nativePage.waitForFunction(()=>!document.querySelector('[data-testid="multiply-native-verify"]').disabled);
    assert.deepEqual(await nativePage.evaluate(()=>window.multiplyCalls),["translate_rtl"]);
    await get("multiply-preset-0005").click();await nativePage.evaluate(()=>window.multiplyMode="wrong");await get("multiply-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="multiply-native-status"]').dataset.status==="mismatch");
    await nativePage.evaluate(()=>window.multiplyMode="ok");await get("multiply-native-verify").click();
    await nativePage.waitForFunction(()=>document.querySelector('[data-testid="multiply-native-status"]').dataset.status==="match");
    await get("multiply-replay").locator("summary").click();const replay=multiplyReplay(ex,lang);
    await get("multiply-copy-output").click();await nativePage.waitForFunction(()=>window.multiplyCopied.length===1);assert.equal(await nativePage.evaluate(()=>window.multiplyCopied[0]),replay);
    await nativePage.evaluate(()=>window.multiplyCopyBlocked=true);await get("multiply-copy-output").click();await get("multiply-copy-fallback").waitFor();assert.equal(await get("multiply-copy-fallback").inputValue(),replay);
    const before=await get("cpu-source").inputValue();await get("multiply-send-cpu").click();await get("cpu-rtl-cancel").click();assert.equal(await get("cpu-source").inputValue(),before);
    await get("nav-rtl").click();await get("multiply-send-cpu").click();await get("cpu-rtl-confirm").click();assert.equal(await get("cpu-source").inputValue(),replay);
    await get("cpu-incomplete-notice").waitFor();assert.equal(await get("cpu-incomplete-choice").isChecked(),false);assert.equal(await get("cpu-run").isDisabled(),true);
    await get("nav-rtl").click();await get("multiply-e").uncheck();assert.equal(await get("multiply-send-cpu").isDisabled(),true);
   }finally{await nativePage.close();}
  }
 }finally{await browser?.close();server.kill();}
});
