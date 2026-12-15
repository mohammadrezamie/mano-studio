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

    await file.focus();
    await file.setInputFiles(upload("pending-module-moved-success.mano",12));
    await count(1);
    await active.focus();await finish(false);
    await get("module-draft-keep").waitFor();
    assert(await focused(active),"A valid delayed Module Composer file must not steal newer focus");
    assert.equal(await form.inputValue(),"11");
    assert.equal(await active.inputValue(),"5");
    await get("module-draft-keep").press("Escape");
    assert.equal(await form.inputValue(),"11");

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

test("Module designer preserves unreadable authoring data without changing the active circuit",async()=>{
 const url="http://127.0.0.1:4359",key="mano.classroom.session-draft.v1.module-composer";
 const original='{"format":"mano-module-draft","version":2,"note":"future 🧪"}';
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4359","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let listening=false;
  for(let i=0;i<60;i++){
   if(server.exitCode!==null)break;
   if(await fetch(url).then(r=>r.ok,()=>false)){listening=true;break;}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert(listening);
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const page=await browser.newPage({viewport:{width,height:840}});
   try{
    page.setDefaultTimeout(7500);
    const errors=[],external=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",route=>{
     if(new URL(route.request().url()).origin===url)return route.continue();
     external.push(route.request().url());return route.abort();
    });
    await page.addInitScript(({lang,key,original})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
     if(!read.call(sessionStorage,"test.module.protected")){
      write.call(sessionStorage,key,original);
      write.call(sessionStorage,"test.module.protected","yes");
     }
     Storage.prototype.setItem=function(name,value){
      if(this===sessionStorage&&name===key&&window.failAuthoringCheckpoint)throw new DOMException("Test quota","QuotaExceededError");
      return write.call(this,name,value);
     };
    },{lang,key,original});
    const get=id=>page.getByTestId(id);
    const stored=()=>page.evaluate(k=>sessionStorage.getItem(k),key);
    const active=get("arch-steps"),form=get("module-edges"),panel=get("module-designer").locator(":scope > summary");
    const id="module-authoring-recovery",replace=get(id+"-replace"),keep=get(id+"-cancel"),confirm=get(id+"-confirm");
    await page.goto(url);await get("home-architecture").click();await active.fill("5");
    assert.equal(await stored(),original,"visiting either editor must not overwrite old authoring bytes");
    await panel.click();await form.fill("7");assert.equal(await stored(),original);
    await replace.click();assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
    await keep.press("Escape");assert.equal(await replace.evaluate(e=>document.activeElement===e),true);
    await replace.click();await panel.click();await panel.click();await replace.waitFor();
    assert.equal(await confirm.count(),0,"closing the designer must cancel replacement consent");
    await get("module-draft-open").setInputFiles(upload("new-authoring.mano",11));
    await get("module-draft-replace").click();
    assert.equal(await form.inputValue(),"11");
    assert.equal(await active.inputValue(),"5");
    assert.equal(await stored(),original,"loading a file only replaces the live authoring inputs");
    await replace.click();await form.fill("12");await confirm.click();
    await get(id+"-failure").waitFor();assert.equal(await stored(),original);
    await replace.click();await page.evaluate(()=>{window.failAuthoringCheckpoint=true;});await confirm.click();
    await get(id+"-failure").waitFor();assert.equal(await stored(),original);
    await page.evaluate(()=>{window.failAuthoringCheckpoint=false;});
    await replace.click();await confirm.click();await get(id).waitFor({state:"hidden"});
    assert.equal(await get("module-draft-save").evaluate(e=>e===document.activeElement),true);
    assert.deepEqual(JSON.parse(await stored()).recipe.steps,12);
    await page.reload();await get("home-architecture").click();await panel.click();
    assert.equal(await active.inputValue(),"5");assert.equal(await form.inputValue(),"12");
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
