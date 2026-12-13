import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Lab recovery failures are visible without clearing live circuit, flip-flop or register inputs",async()=>{
 const url="http://127.0.0.1:4264";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4264","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1360,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key==="mano.classroom.session-draft.v1."+window.blockLabDraft){
       window.failedLabWrites=(window.failedLabWrites??0)+1;
       throw new DOMException("Synthetic tab storage quota","QuotaExceededError");
      }
      return write.call(this,key,value);
     };
    },lang);
    const get=id=>page.getByTestId(id);
    const key=kind=>"mano.classroom.session-draft.v1."+kind;
    const saved=kind=>page.evaluate(key=>sessionStorage.getItem(key),key(kind));
    const setFailure=kind=>page.evaluate(kind=>{window.blockLabDraft=kind;window.failedLabWrites=0;},kind);
    const checkpoint=async(kind,property,expected)=>{
     await page.waitForFunction(({key,property,expected})=>{
      const record=JSON.parse(sessionStorage.getItem(key)??"null");
      return record?.[property]===expected;
     },{key:key(kind),property,expected},{timeout:3500});
    };
    async function failCheckpoint(kind,update){
     await setFailure(kind);await update();
     await page.waitForFunction(()=>window.failedLabWrites>0);
     const notice=get("lab-recovery-"+kind);
     await notice.waitFor({timeout:3500});
     assert.equal(await notice.getAttribute("role"),"status");
     assert.match(await notice.textContent(),lang==="fa"?/بازیابی/:/recovery copy/);
     assert.equal(await saved(kind),null,"do not offer an older draft as if it were current");
    }
    await page.goto(url);await get("nav-lab").click();
    const part=page.locator('[data-node="A"]');
    await part.focus();await part.press("ArrowRight");
    await checkpoint("circuit","example","half");
    const moved=await part.getAttribute("transform");
    await failCheckpoint("circuit",()=>part.press("ArrowRight"));
    assert.notEqual(await part.getAttribute("transform"),moved);
    assert.equal(await get("project-export").isEnabled(),true);
    await setFailure(null);await part.press("ArrowRight");
    await checkpoint("circuit","example","half");
    const restoredPart=await part.getAttribute("transform");
    await get("lab-recovery-circuit").waitFor({state:"hidden"});

    await get("nav-sequential").click();
    await get("seq-kind").selectOption("JK");
    await checkpoint("flip","kind","JK");
    await failCheckpoint("flip",()=>get("seq-kind").selectOption("SR"));
    assert.equal(await get("seq-kind").inputValue(),"SR");
    await setFailure(null);await get("seq-kind").selectOption("T");
    await checkpoint("flip","kind","T");
    await get("lab-recovery-flip").waitFor({state:"hidden"});

    await get("seq-register-tab").click();
    await get("reg-kind").selectOption("LEFT");
    await checkpoint("register","kind","LEFT");
    await failCheckpoint("register",()=>get("reg-initial").fill("3"));
    assert.equal(await get("reg-initial").inputValue(),"3");
    await setFailure(null);await get("reg-initial").fill("2");
    await checkpoint("register","initial",2);
    await get("lab-recovery-register").waitFor({state:"hidden"});

    await page.reload();await get("nav-lab").click();
    assert.equal(await part.getAttribute("transform"),restoredPart);
    await get("nav-sequential").click();
    assert.equal(await get("seq-kind").inputValue(),"T");
    await get("seq-register-tab").click();
    assert.equal(await get("reg-initial").inputValue(),"2");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Hiding the classroom window immediately checkpoints the latest unsaved drafts",async()=>{
 const url="http://127.0.0.1:4264";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4264","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1360,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     // Hold the normal debounce so a slow machine cannot mask a missing lifecycle flush.
     const delay=window.setTimeout;
     window.setTimeout=function(callback,ms,...args){return delay.call(this,callback,ms===350?60_000:ms,...args);};
     window.recoveryLifecycleWrites={};
     const set=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key.startsWith("mano.classroom.session-draft.v1.")){
       const draft=key.slice(key.lastIndexOf(".")+1);
       window.recoveryLifecycleWrites[draft]=(window.recoveryLifecycleWrites[draft]??0)+1;
       if(draft===window.blockedRecoveryLifecycle) throw new DOMException("Synthetic write failure","QuotaExceededError");
      }
      return set.call(this,key,value);
     };
    },lang);
    const get=id=>page.getByTestId(id);
    const saved=kind=>page.evaluate(kind=>JSON.parse(sessionStorage.getItem("mano.classroom.session-draft.v1."+kind)??"null"),kind);
    const announce=state=>page.evaluate(state=>{
     Object.defineProperty(document,"visibilityState",{configurable:true,value:state});
     document.dispatchEvent(new Event("visibilitychange"));
    },state);
    await page.goto(url);await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    const rtl="AC ← 0\n# classroom "+lang;
    await get("rtl-source").fill(rtl);
    await get("rtl-mode").selectOption("shorthand");
    await get("direction-reverse").click();
    const asm="ORG 100\nCLA\nHLT\nEND";
    await get("reverse-source").fill(asm);
    await get("reverse-mode").selectOption("program");
    await get("nav-cpu").click();
    const cpu="ORG 210\nINC\nHLT\nEND";
    await get("cpu-source").fill(cpu);
    await get("nav-lab").click();
    const part=page.locator('[data-node="A"]');
    const before=await part.getAttribute("transform");
    await part.focus();await part.press("ArrowRight");
    const moved=await part.getAttribute("transform");
    assert.notEqual(moved,before);
    await get("nav-sequential").click();
    await get("seq-kind").selectOption("JK");
    await get("seq-register-tab").click();
    await get("reg-kind").selectOption("LEFT");await get("reg-initial").fill("3");

    await announce("visible");
    assert.equal(await saved("rtl"),null,"a visible event must not checkpoint");
    await announce("hidden");
    const expected={rtl:{source:rtl,mode:"shorthand"},asm:{source:asm,mode:"program"},
      cpu:{source:cpu},circuit:{example:"half"},flip:{kind:"JK"},register:{kind:"LEFT",initial:3}};
    for(const [kind,fields] of Object.entries(expected)){
     const record=await saved(kind);
     assert.ok(record,`the hidden event must recover ${kind} immediately`);
     for(const [k,v] of Object.entries(fields))assert.equal(record[k],v);
    }
    await announce("hidden");
    assert.deepEqual(await page.evaluate(()=>window.recoveryLifecycleWrites),
      Object.fromEntries(Object.keys(expected).map(kind=>[kind,1])),"another hidden event must not rewrite a clean draft");

    await announce("visible");
    await page.evaluate(()=>{window.blockedRecoveryLifecycle="register";});
    await get("reg-initial").fill("5");await announce("hidden");
    assert.equal(await saved("register"),null,"failure must invalidate the old checkpoint");
    assert.equal(await get("reg-initial").inputValue(),"5","the live inputs stay intact");
    await get("lab-recovery-register").waitFor();
    await page.evaluate(()=>{window.blockedRecoveryLifecycle=null;});
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    assert.equal((await saved("register")).initial,5,"pagehide still retries a dirty checkpoint");
    await page.reload();await get("nav-lab").click();
    assert.equal(await part.getAttribute("transform"),moved,"circuit coordinates survive reload");
    await get("nav-sequential").click();await get("seq-register-tab").click();
    assert.equal(await get("reg-initial").inputValue(),"5");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("DMA keeps incomplete work across navigation and asks before a Home project replaces it",async()=>{
 const url="http://127.0.0.1:4264";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4264","--strictPort"],{stdio:"ignore"});
 const key="mano.classroom.session-draft.v1.cpu-dma";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const recipe={source:"ORG 100\nCLA\nHLT\nEND",start:513,mode:"interleaved",
   direction:{kind:"to_memory",words:[17]},schedule:["D","C"],watch:[513]};
  const incoming={name:"replacement.mano",mimeType:"application/json",
   buffer:Buffer.from(JSON.stringify({format:"mano-project",version:1,kind:"cpu-dma",payload:recipe}))};
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    const page=await context.newPage();page.setDefaultTimeout(5000);
    const errors=[],egress=[];
    page.on("pageerror",error=>errors.push(error.message));
    await context.route("**/*",route=>{if(new URL(route.request().url()).origin===url)return route.continue();egress.push(route.request().url());return route.abort();});
    await page.addInitScript(({lang,key})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(name,value){
      if(this===sessionStorage&&name===key&&window.failDmaStorage)throw new DOMException("Synthetic write failure","QuotaExceededError");
      return write.call(this,name,value);
     };
    },{lang,key});
    const get=id=>page.getByTestId(id);
    const home=()=>get("nav-home").click();
    const go=async()=>{await get("nav-learn").click();await get("jump-academy-io").click();};
    const open=()=>get("home-project-input").setInputFiles(incoming);
    const stored=()=>page.evaluate(key=>sessionStorage.getItem(key),key);
    const source="ORG 100\n; یادداشت "+lang+"\n  INC";
    await page.goto(url);await go();
    await get("cpu-dma-source").fill(source);
    await get("cpu-dma-direction").selectOption("from_memory");
    await get("cpu-dma-payload").fill("");
    await get("cpu-dma-schedule").fill("D ?");
    await home();await go();
    assert.equal(await get("cpu-dma-source").inputValue(),source);
    assert.equal(await get("cpu-dma-direction").inputValue(),"from_memory");
    assert.equal(await get("cpu-dma-payload").inputValue(),"");
    assert.equal(await get("cpu-dma-schedule").inputValue(),"D ?");
    assert.equal(await get("cpu-dma-save").isDisabled(),true);
    await page.reload();await go();
    assert.equal(await get("cpu-dma-schedule").inputValue(),"D ?");
    const before=await stored();
    await home();await open();
    const keep=get("cpu-dma-keep");
    await keep.waitFor();await page.waitForFunction(()=>document.activeElement?.dataset.testid==="cpu-dma-keep");
    assert.equal(await get("cpu-dma-source").inputValue(),source);
    assert.equal(await stored(),before);
    await keep.press("Escape");
    assert.equal(await get("cpu-dma-replace").count(),0);
    assert.equal(await stored(),before);
    await home();await open();await get("cpu-dma-apply").click();
    assert.equal(await get("cpu-dma-source").inputValue(),recipe.source);
    assert.equal(await get("cpu-dma-position").count(),0);
    await home();await open();await get("cpu-dma-source").waitFor();
    assert.equal(await get("cpu-dma-replace").count(),0,"same recipe must not create a replacement prompt");
    assert.equal(await get("cpu-dma-schedule").inputValue(),"D C");

    await page.evaluate(()=>{window.failDmaStorage=true;});
    await get("cpu-dma-schedule").fill("C D C");
    await get("lab-recovery-cpu-dma").waitFor();
    assert.equal(await stored(),null,"failed checkpoint must not advertise older data");
    assert.equal(await get("cpu-dma-schedule").inputValue(),"C D C");
    await page.evaluate(()=>{window.failDmaStorage=false;});
    await get("cpu-dma-schedule").fill("C D");
    await get("lab-recovery-cpu-dma").waitFor({state:"hidden"});
    assert.equal(JSON.parse(await stored()).draft.schedule,"C D");
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Microprogram drafts survive reload and only explicit replacement or reset changes them",async()=>{
 const url="http://127.0.0.1:4298";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4298","--strictPort"],{stdio:"ignore"});
 const key="mano.classroom.session-draft.v1.microprogram";
 const draft={symbolic:"# Draft 🔬 ریزبرنامه\nunfinished ?",control:"00:not a complete word",memory:"100:0007\ntrailing ?",registers:{car:"G",sbr:"00",ac:"0042",dr:"0000",ar:"000",pc:"000"},steps:"",watch:"100 ?"};
 const replacement={...draft,symbolic:"NEXT",control:"00:60000",steps:"6"};
 const pack=project=>JSON.stringify({format:"mano-project",version:1,kind:"microprogram",payload:project});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1280,height:900}});
   try{
    page.setDefaultTimeout(7500);
    await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const get=id=>page.getByTestId(id),lab=get("micro-lab");
    const go=async()=>{await get("nav-learn").click();await lab.waitFor();};
    const symbolic=async()=>{await get("micro-symbolic").evaluate(el=>el.closest("details").open=true);return get("micro-symbolic");};
    const memory=lab.getByLabel(lang==="fa"?/حافظه داده/:/Data memory/);
    const fields={car:/^CAR$/,ac:/^AC$/,steps:lang==="fa"?/حداکثر لبه‌ها/:/Maximum edges/,watch:lang==="fa"?/آدرس‌های دیده‌بانی/:/Watch addresses/};
    const assertDraft=async p=>{
     assert.equal(await (await symbolic()).inputValue(),p.symbolic);
     assert.equal(await get("micro-control").inputValue(),p.control);
     assert.equal(await memory.inputValue(),p.memory);
     for(const name of ["car","ac"])assert.equal(await lab.getByLabel(fields[name],{exact:true}).inputValue(),p.registers[name]);
     for(const name of ["steps","watch"])assert.equal(await lab.getByLabel(fields[name]).inputValue(),p[name]);
     assert.equal(await get("micro-stop").count(),0);
    };
    const blob=(name,content)=>({name,mimeType:"application/json",buffer:Buffer.from(content)});
    const openFromHome=async file=>{await get("nav-home").click();await get("home-project-input").setInputFiles(file);};
    await page.goto(url);await go();
    await (await symbolic()).fill(draft.symbolic);
    await get("micro-control").fill(draft.control);
    await memory.fill(draft.memory);
    for(const name of ["car","ac"])await lab.getByLabel(fields[name],{exact:true}).fill(draft.registers[name]);
    for(const name of ["steps","watch"])await lab.getByLabel(fields[name]).fill(draft[name]);
    await get("nav-home").click();
    await go();await assertDraft(draft);
    await page.reload();await go();await assertDraft(draft);
    const saved=await page.evaluate(key=>sessionStorage.getItem(key),key);
    assert.deepEqual(JSON.parse(saved).payload,draft);
    await openFromHome(blob("invalid.mano","{}"));
    await get("home-project-status").filter({hasText:lang==="fa"?/معتبر/:/valid/}).waitFor();
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),key),saved);
    await get("home-project-input").setInputFiles(blob("new.mano",pack(replacement)));
    const keep=get("micro-keep"),replace=get("micro-replace");
    await keep.waitFor();await page.waitForFunction(()=>document.activeElement?.dataset.testid==="micro-keep");
    await assertDraft(draft);
    assert(await get("micro-save").isDisabled());
    await page.keyboard.press("Escape");
    assert.equal(await keep.count(),0);
    assert.equal(await get("micro-open").evaluate(el=>el===document.activeElement),true);
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),key),saved);
    const reset=lab.getByRole("button",{name:lang==="fa"?"بازنشانی مثال":"Reset example",exact:true});
    await reset.click();await keep.waitFor();
    await keep.press("Enter");await assertDraft(draft);
    await openFromHome(blob("new.mano",pack(replacement)));
    await replace.click();await assertDraft(replacement);
    assert.deepEqual(JSON.parse(await page.evaluate(key=>sessionStorage.getItem(key),key)).payload,replacement);
    await reset.click();await replace.click();
    assert.notEqual(await get("micro-control").inputValue(),replacement.control);
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),key),null);
    await get("micro-control").fill("00:60000");
    assert.ok(await page.evaluate(key=>sessionStorage.getItem(key),key));
    await page.evaluate(key=>{
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(name,value){
      if(this===sessionStorage&&name===key)throw new DOMException("Synthetic quota","QuotaExceededError");
      return write.call(this,name,value);
     };
    },key);
    await get("micro-control").fill("00:unfinished");
    await get("lab-recovery-microprogram").waitFor();
    assert.equal(await get("micro-control").inputValue(),"00:unfinished");
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),key),null);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
