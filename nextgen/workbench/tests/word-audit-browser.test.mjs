import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Both translator audits preserve scope, distinguish differences and suppress stale replies",async()=>{
 const url="http://127.0.0.1:4397",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4397","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.auditCalls=[];window.auditMode="ok";
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
      if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:1,symbolic:true,layout_omitted:true};
      if(command==="verify_translation_words"){
       window.auditCalls.push(args);
       if(window.auditMode==="block")throw {stage:"encode",line:1,column:1,code:"ASM_UNRESOLVED",message:"Unresolved operand"};
       if(window.auditMode==="defer")await new Promise(resolve=>window.finishAudit=resolve);
       const reverse=args.rtl!==null,changed=window.auditMode==="difference";
       return {program:false,provided_rtl:reverse,matches:!changed,expected_entry:null,actual_entry:null,omitted_data:reverse?1:0,omitted_layout:reverse,rows:[{key:1,expected:{word:0x7800,data:false},actual:{word:changed?0x7001:0x7800,data:false}}]};
      }
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 0");await get("rtl-convert").click();
    await get("rtl-audit-run").click();await get("rtl-audit-status").waitFor();
    assert.equal(await get("rtl-audit-status").getAttribute("data-match"),"true");
    assert.deepEqual(await page.evaluate(()=>window.auditCalls[0]),{assembly:"CLA",rtl:null,program:false});
    await page.evaluate(()=>window.auditMode="difference");await get("rtl-audit-run").click();await get("rtl-audit-status").waitFor();
    assert.equal(await get("rtl-audit-status").getAttribute("data-match"),"false");
    await get("rtl-audit-differences").check();assert.match(await get("rtl-audit-row-1").innerText(),/7001/);
    await page.evaluate(()=>window.auditMode="defer");await get("rtl-audit-run").click();await page.waitForFunction(()=>typeof window.finishAudit==="function");
    await get("rtl-source").fill("S ← 0");await page.evaluate(()=>window.finishAudit());assert.equal(await get("rtl-word-audit").count(),0);
    await page.evaluate(()=>window.auditMode="ok");
    await get("direction-reverse").click();await get("reverse-source").fill("CLA\nHEX 0001");await get("reverse-convert").click();await get("reverse-audit-run").click();await get("reverse-audit-omissions").waitFor();
    assert.deepEqual(await page.evaluate(()=>window.auditCalls.at(-1)),{assembly:"CLA\nHEX 0001",rtl:"AC ← 0",program:false});
    await page.evaluate(()=>window.auditMode="block");await get("reverse-audit-run").click();await get("reverse-audit-error").waitFor();assert.match(await get("reverse-audit-error").innerText(),/ASM_UNRESOLVED/);
    assert.equal(await get("reverse-audit-status").count(),0);assert.equal(await get("reverse-output").inputValue(),"AC ← 0");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
