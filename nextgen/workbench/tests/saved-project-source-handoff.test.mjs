import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {preview} from "vite";
import {chromium,webkit} from "playwright";

const project=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.isBuffer(body)?body:Buffer.from(body)});
const fixture=async name=>project(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
const invalid=project("duplicate-values.mano",'{"format":"mano-studio","version":1,"kind":"karnaugh","payload":{"form":"SOP","values":[0,1,null,1],"values":[0,0,0,0]}}');

test("Only a validated Home project gets a Home hint in the three source editors",async()=>{
 const saved=await Promise.all([
  ["qt-karnaugh-two-sop.mano","karnaugh-preview"],
  ["qt-state-run-mealy.mano","state-file-preview"],
  ["qt-databus-checkpoint.mano","databus-preview"],
  ["qt-cpu-halted.mano","cpu-checkpoint-preview"]
 ].map(async ([name,view])=>[await fixture(name),view]));
 saved.push([project("portable-karnaugh.mano",JSON.stringify({format:"mano-exercise",version:1,kind:"karnaugh",form:"POS",values:[0,1,null,1]})),"karnaugh-preview"]);
 const server=await preview({preview:{host:"127.0.0.1",port:0,strictPort:true}});
 let browser;
 try{
  const address=server.httpServer.address();
  assert.ok(address&&typeof address!=="string"&&address.address==="127.0.0.1","Expected the owned loopback preview listener");
  const origin="http://127.0.0.1:"+address.port;
  browser=await (process.env.MANO_PROJECT_QA_ENGINE==="webkit"?webkit:chromium).launch();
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
    },lang);
    const get=id=>page.getByTestId(id);
    async function expectDiagnostic(id,code){
     await page.waitForFunction(([testId,expected])=>document.querySelector('[data-testid="'+testId+'"]')?.textContent?.includes(expected),[id,code],{timeout:5000})
      .catch(async()=>assert.match(await get(id).innerText(),new RegExp(code),"Unexpected project diagnostic"));
    }
    const workspaces=[
     {nav:"nav-rtl",file:"rtl-file-input",error:"rtl-error",editor:"rtl-source",draft:"AC ← M[100]",confirm:"rtl-file-confirm"},
     {nav:"nav-rtl",direction:"direction-reverse",file:"reverse-file",error:"reverse-error",editor:"reverse-source",draft:"ADD 100",confirm:"reverse-file-confirm"},
     {nav:"nav-cpu",file:"cpu-file",error:"cpu-file-error",editor:"cpu-source",draft:"INC\nHLT",confirm:"cpu-file-confirm"}
    ];
    await page.goto(origin);
    for(const ws of workspaces){
     await get(ws.nav).click();
     if(ws.direction)await get(ws.direction).click();
     await get(ws.editor).fill(ws.draft);
     for(const [file] of saved){
      await get(ws.file).setInputFiles(file);
      await expectDiagnostic(ws.error,"SOURCE_PROJECT_HOME");
      assert.match(await get(ws.error).innerText(),lang==="fa"?/خانه.*باز کردن پروژهٔ ذخیره‌شده/:/Home.*Open saved project/);
      assert.equal(await get(ws.editor).inputValue(),ws.draft);
      assert.equal(await get(ws.nav).getAttribute("aria-current"),"page");
      assert.equal(await get(ws.confirm).count(),0);
      await get(ws.file).setInputFiles(invalid);
      await expectDiagnostic(ws.error,"SOURCE_PROJECT_FORMAT");
      assert.equal(await get(ws.editor).inputValue(),ws.draft);
     }
    }
    await get("nav-home").click();
    for(const [file,view] of saved){
     await get("home-project-input").setInputFiles(file);
     const opened=get(view);
     await opened.waitFor();
     await page.keyboard.press("Escape");
     await opened.waitFor({state:"detached"});
    }
    await get("nav-cpu").click();
    assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");
    assert.deepEqual(errors,[]);
    assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{try{await browser?.close();}finally{await server.close();}}
});
