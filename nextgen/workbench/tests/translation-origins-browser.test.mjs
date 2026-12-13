import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Native instruction origins: bilingual navigation, guided repetition, reverse ranges and invalid map",async()=>{
 const url="http://127.0.0.1:4398";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4398","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.badOrigin=false;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl")return {assembly:"CLA\nINC\nSTA 200",lines:[2,2,2],guidance:"MANO_SEQUENCE_STORE_CLOBBERS_AC",origins:window.badOrigin?[[2,1,1],[2,2,2],[2,3,99]]:[[2,1,1],[2,2,2],[2,3,3]]};
      if(command==="translate_assembly")return {rtl:"# CLA\nAC ← 0\n\n# HLT\nS ← 0\n\n# notice",lines:[2,3],data_words:0,symbolic:false,layout_omitted:false,origins:[[2,1,2],[3,4,5]]};
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    const select=async id=>get(id).evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
    await page.goto(url);await get("nav-rtl").click();
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    const source="# فارسی\nM[200] ← 1";
    await get("rtl-source").fill(source);await get("rtl-mode").selectOption("guided");await get("rtl-convert").click();
    await get("rtl-origins").locator("summary").click();
    assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),3);
    await get("rtl-origin-source-2").click();assert.equal(await select("rtl-source"),"M[200] ← 1");
    await get("rtl-origin-output-3").click();assert.equal(await select("rtl-output"),"STA 200");
    await get("rtl-origin-search").fill("o:2");assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),1);
    await get("rtl-origin-search").fill("s:2");assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),3);
    await page.setViewportSize({width:520,height:768});
    assert.equal(await get("rtl-origins").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await get("rtl-source").fill(source+"\n");assert.equal(await get("rtl-origins").count(),0);
    await page.evaluate(()=>window.badOrigin=true);await get("rtl-convert").click();await get("rtl-error").waitFor();
    assert.equal(await get("rtl-origins").count(),0);assert.equal(await get("rtl-output").inputValue(),"");
    await get("direction-reverse").click();await get("reverse-source").fill("# comment\nCLA\nHLT");await get("reverse-convert").click();
    await get("reverse-origins").locator("summary").click();await get("reverse-origin-output-2").click();
    assert.equal(await select("reverse-output"),"# HLT\nS ← 0");
    await get("reverse-origin-source-1").click();assert.equal(await select("reverse-source"),"CLA");
    await get("reverse-origin-search").fill("o:7");assert.equal(await get("reverse-origin-list").locator("[data-testid^=reverse-origin-row-]").count(),0);
    await get("reverse-source").fill("HLT");assert.equal(await get("reverse-origins").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
