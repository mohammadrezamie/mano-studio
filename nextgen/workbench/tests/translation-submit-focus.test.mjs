import test from "node:test";
import assert from "node:assert/strict";
import {preview} from "vite";
import {chromium,webkit} from "playwright";

test("Delayed translation returns keyboard focus only to the current initiating control",async()=>{
 const server=await preview({preview:{host:"127.0.0.1",port:0,strictPort:true}});
 let browser;
 try{
  const address=server.httpServer.address();
  assert.ok(address&&typeof address!=="string"&&address.address==="127.0.0.1","Expected the owned loopback preview listener");
  const origin="http://127.0.0.1:"+address.port;
  const engine=process.env.MANO_FOCUS_QA_ENGINE==="webkit"?webkit:chromium;
  browser=await engine.launch();
  for(const [lang,width] of [["en",1100],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840},reducedMotion:"reduce",serviceWorkers:"block"});
   try{
    const errors=[],egress=[];
    await context.route("**/*",route=>{
     if(new URL(route.request().url()).origin===origin)return route.continue();
     egress.push(new URL(route.request().url()).origin);return route.abort();
    });
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");localStorage.setItem("mano.rtl.editor","plain");
     window.translations=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"||command==="translate_assembly")return new Promise((resolve,reject)=>window.translations.push({command,args,resolve,reject}));
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    const focusId=()=>page.evaluate(()=>document.activeElement?.dataset.testid);
    let next=0;
    async function submit(id,command,key="Enter"){
     await get(id).focus();
     await page.keyboard.press(key);
     const index=next++;
     await page.waitForFunction(count=>window.translations.length===count,next);
     assert.equal(await page.evaluate(i=>window.translations[i].command,index),command);
     return index;
    }
    async function finish(index,kind){
     await page.evaluate(async ([i,outcome])=>{
      const call=window.translations[i];
      if(outcome==="failure")call.reject(Error("Synthetic translation transport failure"));
      else if(call.command==="translate_rtl")call.resolve({assembly:"CLA",lines:[1],guidance:null});
      else call.resolve({rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     },[index,kind]);
     assert.equal(await page.evaluate(()=>window.translations.length),next,"A focus transition must not submit another conversion");
    }
    await page.goto(origin);await get("nav-rtl").click();
    await get("rtl-source").fill("AC ← 0");
    let id=await submit("rtl-convert","translate_rtl");
    assert.equal(await get("rtl-convert").isDisabled(),true);
    await finish(id,"success");
    assert.equal(await get("rtl-output").inputValue(),"CLA");
    assert.equal(await focusId(),"rtl-convert","Forward submit must recover its keyboard focus after success");

    id=await submit("rtl-convert","translate_rtl");
    await get("rtl-output").focus();
    await finish(id,"failure");
    assert.equal(await focusId(),"rtl-output","Forward failure must not steal focus from the output");

    id=await submit("rtl-source","translate_rtl","Control+Enter");
    await finish(id,"success");
    assert.equal(await focusId(),"rtl-source","Forward keyboard shortcut must keep editor focus");

    await get("direction-reverse").click();
    await get("reverse-source").fill("CLA");
    id=await submit("reverse-convert","translate_assembly");
    assert.equal(await get("reverse-convert").isDisabled(),true);
    await finish(id,"failure");
    assert.equal(await focusId(),"reverse-convert","Reverse submit must recover its keyboard focus after failure");

    id=await submit("reverse-convert","translate_assembly");
    await get("reverse-source").fill("HLT");
    await finish(id,"success");
    assert.equal(await get("reverse-output").inputValue(),"");
    assert.equal(await focusId(),"reverse-source","An invalidated reply must not steal focus or replace output");

    id=await submit("reverse-source","translate_assembly","Control+Enter");
    await finish(id,"success");
    assert.equal(await get("reverse-output").inputValue(),"AC ← 0");
    assert.equal(await focusId(),"reverse-source","Reverse keyboard shortcut must keep editor focus");

    id=await submit("reverse-convert","translate_assembly");
    await get("nav-learn").focus();
    await page.keyboard.press("Enter");
    await finish(id,"success");
    assert.equal(await focusId(),"nav-learn","A hidden translator must not recover keyboard focus");
    assert.deepEqual(errors,[]);
    assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{try{await browser?.close();}finally{await server.close();}}
});
