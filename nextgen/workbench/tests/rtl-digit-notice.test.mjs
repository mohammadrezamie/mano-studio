import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("RTL digit diagnostics explain an explicit radix and select the original digit",async()=>{
 const url="http://127.0.0.1:4257";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4257","--strictPort"],{stdio:"ignore"});
 const bad="# یادداشت\nAC ← M[۱۰۰]",fixed="# یادداشت\nAC ← M[HEX(۱۰۰)]";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,bad,fixed})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="translate_rtl")return {};
      if(args.source===bad)throw {line:2,column:8,code:"RTL_LOCALIZED_DIGIT",message:"Use ASCII digits here. In an explicit address radix, such as HEX(۱۰۰), localized digits are allowed."};
      if(args.source===fixed)return {assembly:"LDA 100",lines:[2],guidance:null};
      throw Error("Unexpected input fixture");
     }}};
    },{lang,bad,fixed});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    const source=get("rtl-source");
    await source.fill(bad);await get("rtl-convert").click();
    const error=get("rtl-error");await error.waitFor();
    assert.match(await error.innerText(),/RTL_LOCALIZED_DIGIT/);
    assert.match(await error.innerText(),lang==="fa"?/رقم‌های لاتین/:/Use ASCII digits/);
    assert.match(await error.innerText(),/HEX\(۱۰۰\)/);
    assert.equal(await get("rtl-output").inputValue(),"");
    await error.click();
    assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"۱");
    await source.fill(fixed);await get("rtl-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA 100");
    assert.equal(await error.count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
