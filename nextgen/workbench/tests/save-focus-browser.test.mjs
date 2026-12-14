import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Delayed native export returns keyboard focus without moving it from another control",async()=>{
 const url="http://127.0.0.1:4336";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4336","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.saves=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="save_export_file")return new Promise((ok,no)=>window.saves.push({args,ok,no}));
      if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
      if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    const focusId=()=>page.evaluate(()=>document.activeElement?.dataset.testid);
    let saves=0;
    async function save(id,format,content,outcome,move=null){
     const trigger=get(id);await trigger.focus();
     await page.keyboard.press("Enter");
     const index=saves++;
     await page.waitForFunction(count=>window.saves.length===count,saves);
     assert.equal(await trigger.isDisabled(),true);
     const args=await page.evaluate(i=>window.saves[i].args,index);
     assert.equal(args.format,format);assert.equal(args.content,content);
     if(move)await get(move).focus();
     await page.evaluate(([i,result])=>{
      const save=window.saves[i];
      if(result==="failure")save.no(Error("Synthetic save failure"));
      else save.ok(result==="cancel"?null:"synthetic."+save.args.format);
     },[index,outcome]);
     await page.waitForFunction(id=>!document.querySelector('[data-testid="'+id+'"]').disabled,id);
     assert.equal(await focusId(),move??id,id+" retains keyboard ownership after "+outcome);
     assert.equal(await page.evaluate(()=>window.saves.length),saves);
    }
    await page.goto(url);await get("nav-rtl").click();await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 0");
    await save("rtl-save-source","rtl","AC ← 0","cancel");
    await save("rtl-save-source","rtl","AC ← 0","failure","rtl-source");
    await get("rtl-convert").click();await get("rtl-export").waitFor();
    await page.waitForFunction(()=>!document.querySelector('[data-testid="rtl-export"]').disabled);
    await save("rtl-export","asm","CLA\n","success");
    await get("direction-reverse").click();await get("reverse-source").fill("CLA");
    await save("reverse-save-source","asm","CLA","failure");
    await get("reverse-convert").click();
    await page.waitForFunction(()=>!document.querySelector('[data-testid="reverse-export"]').disabled);
    await save("reverse-export","rtl","AC ← 0\n","cancel");
    await get("nav-cpu").click();await get("cpu-source").fill("CLA\nHLT");
    await save("cpu-save-source","asm","CLA\nHLT","success");
    await get("cpu-save-source").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(count=>window.saves.length===count+1,saves);
    await get("nav-rtl").click();
    await page.evaluate(i=>window.saves[i].ok(null),saves);
    await page.waitForFunction(()=>!document.querySelector('[data-testid="cpu-save-source"]').disabled);
    assert.equal(await focusId(),"nav-rtl","A completed save must not focus an inactive workspace");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
