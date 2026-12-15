import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

const origin="http://127.0.0.1:4337";
const recoveryKey="mano.classroom.session-draft.v1.architecture";
const selected=(name,text)=>({name,mimeType:"application/json",buffer:Buffer.from(text)});
const atStep=(raw,steps)=>{
 const project=JSON.parse(raw);
 project.payload.steps=steps;
 return JSON.stringify(project);
};

async function exercise(action){
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let listening=false;
  for(let i=0;i<60;i++){
   if(server.exitCode!==null)break;
   if(await fetch(origin).then(r=>r.ok,()=>false)){listening=true;break;}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert(listening,"Expected local workbench preview");
  browser=await chromium.launch(process.env.MANO_QA_CHROMIUM?{executablePath:process.env.MANO_QA_CHROMIUM}:{});
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    const outside=[],errors=[];
    await context.route("**/*",route=>{
     if(new URL(route.request().url()).origin===origin)return route.continue();
     outside.push(route.request().url());return route.abort();
    });
    const page=await context.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;
     const waiting=[];
     File.prototype.arrayBuffer=function(){
      if(!this.name.startsWith("pending-arch-"))return read.call(this);
      return new Promise((ok,no)=>waiting.push({ok,no,file:this}));
     };
     window.manoArchitectureReadCount=()=>waiting.length;
     window.finishManoArchitectureRead=async(fail=false)=>{
      const next=waiting.shift();
      if(fail)next.no(Error("Synthetic file read failure"));
      else next.ok(await read.call(next.file));
      await new Promise(ok=>requestAnimationFrame(ok));
     };
    },lang);
    await page.goto(origin);
    const get=id=>page.getByTestId(id);
    const stored=()=>page.evaluate(k=>sessionStorage.getItem(k),recoveryKey);
    await get("home-architecture").click();
    await get("arch-steps").fill("3");
    const replacement=await stored();
    await get("arch-steps").fill("7");
    const original=await stored();
    await action({get,page,stored,replacement,original});
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
}

test("Architecture Home replacement cannot overwrite changed or unreadable recovery",async()=>exercise(async({get,page,stored,replacement,original})=>{
 const choose=()=>get("home-project-input").setInputFiles(selected("reviewed-architecture.mano",replacement));
 const setDraft=text=>page.evaluate(({key,value})=>sessionStorage.setItem(key,value),{key:recoveryKey,value:text});
 await get("nav-home").click();
 const delayed=async()=>{
  await get("home-project-input").setInputFiles(selected("pending-arch-home.mano",replacement));
  await page.waitForFunction(()=>window.manoArchitectureReadCount()===1);
  await get("home-project-cancel").focus();
 };
 const finish=()=>page.evaluate(()=>window.finishManoArchitectureRead(false));
 const keep=get("home-architecture-keep"),search=get("home-search");
 await delayed();
 await search.fill("Man");
 await search.focus();
 await finish();
 await keep.waitFor();
 assert(await search.evaluate(el=>el===document.activeElement),"A delayed Architecture review must preserve current Home search focus");
 await page.keyboard.type("o");
 assert.equal(await search.inputValue(),"Mano");
 assert.equal(await stored(),original);
 await keep.press("Escape");
 assert.equal(await stored(),original);
 assert(await get("home-project-open").evaluate(el=>el===document.activeElement));
 await delayed();
 await finish();
 await keep.waitFor();
 assert(await keep.evaluate(el=>el===document.activeElement),"Cancel ownership transfers to the safe choice");
 await keep.press("Escape");
 assert.equal(await stored(),original);
 await choose();
 await get("home-architecture-keep").waitFor({timeout:3000});
 const newer=atStep(original,9);
 await setDraft(newer);
 await get("home-architecture-confirm").click();
 assert.equal(await get("home-panel").isVisible(),true,"A confirmation for the previous draft must not navigate away");
 assert.equal(await stored(),newer,"A stale confirmation must preserve the newer draft byte-for-byte");
 assert.equal(await get("home-project-status").getAttribute("data-state"),"draft-changed");
 assert(await get("home-project-open").evaluate(el=>el===document.activeElement));
 assert.equal(await get("home-architecture-replacement").count(),0);
 await choose();
 await get("home-architecture-keep").waitFor({timeout:3000});
 await get("home-architecture-confirm").click();
 await get("arch-steps").waitFor({timeout:3000});
 assert.equal(await get("arch-steps").inputValue(),"3");
 assert.equal(JSON.parse(await stored()).payload.steps,3);

 await get("nav-home").click();
 const unreadable="{\"incomplete\":";
 await setDraft(unreadable);
 await choose();
 await page.locator('[data-testid="home-project-status"][data-state="draft-unavailable"]').waitFor({timeout:3000});
 assert.equal(await stored(),unreadable,"Opening a good file cannot remove or replace unreadable recovery data");
 assert.equal(await get("home-architecture-replacement").count(),0);
 assert.equal(await get("home-panel").isVisible(),true);
}));

test("Architecture lab cancels reads, ignores old completion and preserves a newer read",async()=>exercise(async({get,page,stored,replacement,original})=>{
 const cancel=get("arch-cancel-read"),file=get("arch-file"),status=get("arch-file-status");
 const count=async n=>page.waitForFunction(count=>window.manoArchitectureReadCount()===count,n);
 const finish=fail=>page.evaluate(fail=>window.finishManoArchitectureRead(fail),fail);
 const waitState=async state=>page.locator(`[data-testid="arch-file-status"][data-state="${state}"]`).waitFor({timeout:2500});
 await file.setInputFiles(selected("pending-arch-old.mano",replacement));
 await count(1);
 await cancel.waitFor({timeout:2500});
 await cancel.press("Escape");
 await waitState("read-cancelled");
 assert(await get("arch-open").evaluate(el=>el===document.activeElement));
 assert.equal(await stored(),original);

 await file.setInputFiles(selected("pending-arch-new.mano",atStep(replacement,4)));
 await count(2);
 await finish(false);
 assert.equal(await status.getAttribute("data-state"),"reading");
 assert.equal(await get("arch-replace").count(),0);
 assert.equal(await stored(),original);
 await finish(false);
 await get("arch-keep").waitFor({timeout:2500});
 assert(await get("arch-keep").evaluate(el=>el===document.activeElement));
 assert.equal(await stored(),original);
 await get("arch-keep").press("Escape");
 assert.equal(await stored(),original);

 await file.setInputFiles(selected("pending-arch-failure.mano","{}"));
 await count(1);
 await cancel.focus();
 await finish(true);
 await waitState("invalid");
 assert(await get("arch-open").evaluate(el=>el===document.activeElement));
 assert.equal(await stored(),original);

 await file.setInputFiles(selected("pending-arch-late-failure.mano","{}"));
 await count(1);
 await cancel.click();
 await get("arch-steps").focus();
 await finish(true);
 await waitState("read-cancelled");
 assert(await get("arch-steps").evaluate(el=>el===document.activeElement),"An old error must not steal focus");
 assert.equal(await stored(),original);

 await file.setInputFiles(selected("pending-arch-moved-success.mano",atStep(replacement,4)));
 await count(1);
 const newerControl=get("nav-home");
 await newerControl.focus();await finish(false);
 await get("arch-keep").waitFor();
 assert(await newerControl.evaluate(el=>el===document.activeElement),"A valid delayed Architecture file must not steal newer focus");
 assert.equal(await stored(),original);
 await get("arch-keep").press("Escape");
 assert.equal(await stored(),original);

 await file.setInputFiles(selected("new-classroom-architecture.mano",atStep(replacement,4)));
 await get("arch-keep").waitFor({timeout:2500});
 await get("arch-apply").press("Enter");
 await waitState("loaded");
 assert.equal(await get("arch-steps").inputValue(),"4");
 assert.equal(JSON.parse(await stored()).payload.steps,4);
 assert(await get("arch-open").evaluate(el=>el===document.activeElement));
}));

test("Architecture retains an unreadable checkpoint until a current explicit replacement",async()=>exercise(async({get,page,stored,replacement})=>{
 const key=recoveryKey;
 const raw='{"format":"mano-project","version":2,"kind":"architecture","future":"original 🧪"}';
 const write=value=>page.evaluate(({key,value})=>sessionStorage.setItem(key,value),{key,value});
 const enter=async()=>{await get("nav-home").click();await get("home-architecture").click();await get("arch-steps").waitFor();};
 await get("nav-home").click();await write(raw);
 await get("home-architecture").click();
 const steps=get("arch-steps");await steps.waitFor();
 assert.equal(await stored(),raw,"opening Architecture must not delete an unreadable checkpoint");
 const notice=get("arch-recovery-problem"),replace=get("arch-recovery-problem-replace");
 const keep=get("arch-recovery-problem-cancel"),confirm=get("arch-recovery-problem-confirm");
 await notice.waitFor();
 await steps.fill("");
 assert.equal(await replace.isEnabled(),false,"an invalid draft cannot replace the checkpoint");
 assert.equal(await stored(),raw);
 await steps.fill("6");
 await replace.click();assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
 await keep.press("Escape");assert.equal(await replace.evaluate(e=>document.activeElement===e),true);
 assert.equal(await stored(),raw);
 await replace.click();await steps.fill("8");await confirm.click();
 await get("arch-recovery-problem-failure").waitFor();assert.equal(await stored(),raw);
 const changed=raw+" ";
 await replace.click();await write(changed);await confirm.click();
 await get("arch-recovery-problem-failure").waitFor();assert.equal(await stored(),changed);
 await get("arch-file").setInputFiles(selected("working-architecture.mano",replacement));
 await get("arch-apply").click();
 assert.equal(await steps.inputValue(),"3");
 assert.equal(await stored(),changed,"opening a file changes the workspace, not its unreadable checkpoint");
 await replace.click();
 await page.evaluate(key=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(name,value){
   if(this===sessionStorage&&name===key&&window.failArchitectureCheckpoint)throw new DOMException("Test quota","QuotaExceededError");
   return set.call(this,name,value);
  };window.failArchitectureCheckpoint=true;
 },key);
 await confirm.click();assert.equal(await stored(),changed);await get("arch-recovery-problem-failure").waitFor();
 await page.evaluate(()=>{window.failArchitectureCheckpoint=false;});
 await replace.click();await confirm.click();await notice.waitFor({state:"hidden"});
 assert.equal(await get("arch-open").evaluate(e=>e===document.activeElement),true);
 assert.equal(JSON.parse(await stored()).payload.steps,3);
 await page.reload();await enter();
 assert.equal(await steps.inputValue(),"3");
}));
