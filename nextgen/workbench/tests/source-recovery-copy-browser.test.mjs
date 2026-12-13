import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Explicit source recovery across fresh pages, both locales, three workspaces and storage failures",async()=>{
 const url="http://127.0.0.1:4399";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4399","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    await context.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key.startsWith("mano.classroom.recovery-copy.v1.")&&window.failRecovery)throw new DOMException("Synthetic quota","QuotaExceededError");
      return write.call(this,key,value);
     };
     window.__TAURI__={core:{invoke:async(command)=>command==="translate_rtl"?{assembly:"CLA",lines:[1],guidance:null}:command==="translate_assembly"?{rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false}:{}}};
    },lang);
    let page=await context.newPage();page.setDefaultTimeout(7000);
    const get=id=>page.getByTestId(id);
    const key=k=>"mano.classroom.recovery-copy.v1."+k;
    const read=k=>page.evaluate(key=>localStorage.getItem(key),key(k));
    const go=async k=>{
     if(k==="cpu"){await get("nav-cpu").click();return;}
     await get("nav-rtl").click();
     if(k==="asm"){if(await get("direction-reverse").isVisible())await get("direction-reverse").click();}
     else{if(await get("direction-forward").isVisible())await get("direction-forward").click();if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();}
    };
    const open=async k=>{const panel=get("recovery-copy-"+k);if(await panel.getAttribute("open")===null)await panel.locator("summary").click();await get("recovery-copy-"+k+"-save").waitFor();};
    const action=async(k,act)=>{await get("recovery-copy-"+k+"-"+act).click();await get("recovery-copy-"+k+"-confirm").waitFor();await get("recovery-copy-"+k+"-confirm").click();};
    const defs=[
     {k:"rtl",source:"rtl-source",mode:"rtl-mode",value:"timed",text:"D2T4: DR ← M[AR]\n; ناتمام "+lang+"\n?"},
     {k:"asm",source:"reverse-source",mode:"reverse-mode",value:"program",text:"ORG 100\n; فارسی "+lang+"\n?"},
     {k:"cpu",source:"cpu-source",mode:"cpu-limit",value:"256",text:"ORG 100\n; incomplete "+lang+"\n?"}
    ];
    await page.goto(url);
    for(const d of defs){
     await go(d.k);await get(d.source).fill(d.text);await get(d.mode).selectOption(d.value);
     assert.equal(await read(d.k),null,"no automatic persistent copy");
     await open(d.k);await action(d.k,"save");
     await get("recovery-copy-"+d.k+"-stored").waitFor();
     const saved=JSON.parse(await read(d.k));
     assert.equal(saved.source,d.text);assert.equal(String(saved.mode),d.value);
    }
    await page.close();page=await context.newPage();page.setDefaultTimeout(7000);await page.goto(url);
    for(const d of defs){
     await go(d.k);assert.notEqual(await get(d.source).inputValue(),d.text,"fresh tab must not silently restore");
     await get(d.source).fill("live unsaved "+d.k);
     await open(d.k);await get("recovery-copy-"+d.k+"-restore").click();
     await get("recovery-copy-"+d.k+"-cancel").press("Escape");
     assert.equal(await get(d.source).inputValue(),"live unsaved "+d.k);
     await action(d.k,"restore");
     assert.equal(await get(d.source).inputValue(),d.text);assert.equal(await get(d.mode).inputValue(),d.value);
     const old=await read(d.k);
     await get(d.source).fill("new draft "+d.k);
     await page.evaluate(()=>window.failRecovery=true);
     await action(d.k,"save");
     assert.equal(await read(d.k),old);assert.equal(await get(d.source).inputValue(),"new draft "+d.k);
     await page.evaluate(()=>window.failRecovery=false);
     await get("recovery-copy-"+d.k+"-restore").click();
     await page.evaluate(({key,old})=>localStorage.setItem(key,JSON.stringify({...JSON.parse(old),source:"changed elsewhere"})),{key:key(d.k),old});
     await get("recovery-copy-"+d.k+"-confirm").click();
     assert.equal(await get(d.source).inputValue(),"new draft "+d.k,"stale confirmation must not restore a new copy");
     await action(d.k,"discard");
     assert.equal(await read(d.k),null);assert.equal(await get(d.source).inputValue(),"new draft "+d.k);
    }
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
