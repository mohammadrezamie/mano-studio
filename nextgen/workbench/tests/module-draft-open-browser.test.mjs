import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {emptyModuleDraft,encodeModuleDraft} from "../src/module-draft.js";

const origin="http://127.0.0.1:4338";
const fixture=steps=>encodeModuleDraft({...emptyModuleDraft(),steps});
const upload=(name,steps)=>({name,mimeType:"application/json",buffer:Buffer.from(fixture(steps))});

test("Canceling a module draft read preserves both editors and a newer request",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4338","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let listening=false;
  for(let i=0;i<60;i++){
   if(server.exitCode!==null)break;
   if(await fetch(origin).then(r=>r.ok,()=>false)){listening=true;break;}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert(listening);
  browser=await chromium.launch(process.env.MANO_QA_CHROMIUM?{executablePath:process.env.MANO_QA_CHROMIUM}:{});
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    const errors=[],external=[];
    await context.route("**/*",route=>{
     if(new URL(route.request().url()).origin===origin)return route.continue();
     external.push(route.request().url());return route.abort();
    });
    const page=await context.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer,queue=[];
     File.prototype.arrayBuffer=function(){
      if(!this.name.startsWith("pending-module-"))return read.call(this);
      return new Promise((ok,no)=>queue.push({ok,no,file:this}));
     };
     window.manoModuleReadCount=()=>queue.length;
     window.finishManoModuleRead=async(fail=false)=>{
      const next=queue.shift();
      if(fail)next.no(Error("Synthetic file read failure"));
      else next.ok(await read.call(next.file));
      await new Promise(ok=>requestAnimationFrame(ok));
     };
    },lang);
    await page.goto(origin);
    const get=id=>page.getByTestId(id);
    const count=n=>page.waitForFunction(count=>window.manoModuleReadCount()===count,n);
    const finish=fail=>page.evaluate(fail=>window.finishManoModuleRead(fail),fail);
    const focused=element=>element.evaluate(el=>el===document.activeElement);
    const file=get("module-draft-open"),cancel=get("module-draft-cancel-read"),form=get("module-edges"),status=get("module-draft-file-status");
    const active=get("arch-steps");
    await get("home-architecture").click();
    await active.fill("5");
    await get("module-designer").locator(":scope > summary").click();
    await form.fill("7");

    await file.setInputFiles(upload("pending-module-old.mano",10));
    await count(1);
    await cancel.waitFor({timeout:2600});
    assert.equal(await status.getAttribute("data-status"),"reading");
    await cancel.press("Escape");
    assert(await focused(file));
    assert.equal(await form.inputValue(),"7");
    assert.equal(await active.inputValue(),"5");

    await file.setInputFiles(upload("pending-module-new.mano",11));
    await count(2);
    await finish(false);
    assert.equal(await status.getAttribute("data-status"),"reading");
    assert.equal(await get("module-draft-confirm").count(),0);
    await finish(false);
    await get("module-draft-keep").waitFor();
    assert(await focused(get("module-draft-keep")));
    await get("module-draft-replace").click();
    assert.equal(await form.inputValue(),"11");
    assert.equal(await active.inputValue(),"5");
    assert(await focused(file));

    await file.setInputFiles(upload("pending-module-failed.mano",12));
    await count(1);
    await cancel.focus();
    await finish(true);
    await page.locator('[data-testid="module-draft-file-status"][data-status="invalid"]').waitFor();
    assert(await focused(file));

    const save=get("module-draft-save");
    await save.focus();
    await file.setInputFiles(upload("pending-module-invalid-focus.mano",12));
    await count(1);
    await finish(true);
    await page.locator('[data-testid="module-draft-file-status"][data-status="invalid"]').waitFor();
    assert(await focused(file),"An unchanged focus owner must get the picker back for a retry");

    await file.setInputFiles(upload("pending-module-invalid-moved.mano",12));
    await count(1);
    await active.focus();
    await finish(true);
    await page.locator('[data-testid="module-draft-file-status"][data-status="invalid"]').waitFor();
    assert(await focused(active),"An error must not steal focus moved outside the file controls");

    await file.setInputFiles(upload("pending-module-late-failure.mano",12));
    await count(1);
    await cancel.click();
    await form.focus();
    await finish(true);
    assert.equal(await status.getAttribute("data-status"),"read-cancelled");
    assert(await focused(form));
    assert.equal(await form.inputValue(),"11");
    assert.equal(await active.inputValue(),"5");
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
