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

test("Circuit and sequential labs never replace unreadable checkpoints without current consent",async()=>{
 const url="http://127.0.0.1:4337";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 const kinds=["circuit","flip","register"];
 const raw={
  circuit:'{"version":2,"doc":"future circuit – exact bytes"}',
  flip:'{not-json: previous samples}',
  register:'{"version":1,"kind":"LEFT","width":40,"initial":7,"samples":[]}'
 };
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1360,height:840}});
   try{
    page.setDefaultTimeout(5000);
    const errors=[],egress=[];
    page.on("pageerror",error=>errors.push(String(error)));
    await page.route("**/*",route=>{
     if(new URL(route.request().url()).origin===url)return route.continue();
     egress.push(route.request().url());return route.abort();
    });
    await page.addInitScript(({lang,raw})=>{
     const prefix="mano.classroom.session-draft.v1.";
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
     if(!read.call(sessionStorage,"test.lab.seeded")){
      for(const [kind,value] of Object.entries(raw))write.call(sessionStorage,prefix+kind,value);
      write.call(sessionStorage,"test.lab.seeded","yes");
      if(lang==="fa")window.failLabRead="register";
     }
     Storage.prototype.getItem=function(key){
      if(this===sessionStorage&&key===prefix+window.failLabRead)throw new DOMException("Test read failure","SecurityError");
      return read.call(this,key);
     };
     Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key===prefix+window.failLabWrite)throw new DOMException("Test write failure","QuotaExceededError");
      return write.call(this,key,value);
     };
    },{lang,raw});
    const get=id=>page.getByTestId(id);
    const part=page.locator('[data-node="A"]');
    const enter={
     circuit:()=>get("nav-lab").click(),
     flip:async()=>{await get("nav-sequential").click();await page.locator(".seqDeviceTabs button").first().click();},
     register:async()=>{await get("nav-sequential").click();await get("seq-register-tab").click();}
    };
    const edit={
     circuit:async()=>{await part.focus();await part.press("ArrowRight");},
     flip:async()=>get("seq-kind").selectOption(await get("seq-kind").inputValue()==="JK"?"T":"JK"),
     register:async()=>get("reg-initial").fill(await get("reg-initial").inputValue()==="3"?"5":"3")
    };
    const live={
     circuit:()=>part.getAttribute("transform"),
     flip:()=>get("seq-kind").inputValue(),
     register:()=>get("reg-initial").inputValue()
    };
    const store=(kind,value)=>page.evaluate(({kind,value})=>{
     const key="mano.classroom.session-draft.v1."+kind;
     if(value===undefined)return sessionStorage.getItem(key);
     sessionStorage.setItem(key,value);
    },{kind,value});
    const flush=()=>page.evaluate(()=>{
     Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});
     document.dispatchEvent(new Event("visibilitychange"));
     window.dispatchEvent(new Event("pagehide"));
    });
    await page.goto(url);
    const accepted={};
    const focusTarget={circuit:"project-open",flip:"seq-example",register:"reg-example"};
    for(const kind of kinds){
     await enter[kind]();const original=await live[kind]();
     await edit[kind]();assert.notEqual(await live[kind](),original);await flush();
     if(lang==="fa"&&kind==="register"){
      await page.evaluate(()=>{window.failLabRead=null;});
      await flush();
     }
     assert.equal(await store(kind),raw[kind],kind+" automatic save destroyed the old bytes");
     const id="lab-recovery-"+kind,replace=get(id+"-replace"),keep=get(id+"-cancel"),confirm=get(id+"-confirm");
     const notice=get(id);await notice.waitFor();
     assert.match(await notice.textContent(),lang==="fa"?/بازیابی/:/recovery copy/);
     await replace.click();assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
     await keep.press("Escape");assert.equal(await replace.evaluate(e=>document.activeElement===e),true);
     assert.equal(await store(kind),raw[kind]);
     await replace.click();await get("nav-home").click();await enter[kind]();
     await replace.waitFor();assert.equal(await confirm.count(),0,"leaving the lab cancels consent");
     assert.equal(await store(kind),raw[kind]);
     await replace.click();await edit[kind]();await confirm.click();await get(id+"-failure").waitFor();
     assert.equal(await store(kind),raw[kind]);
     const changed=raw[kind]+" ";
     await replace.click();await store(kind,changed);await confirm.click();await get(id+"-failure").waitFor();
     assert.equal(await store(kind),changed);
     await replace.click();await page.evaluate(kind=>{window.failLabWrite=kind;},kind);
     await confirm.click();await get(id+"-failure").waitFor();
     await page.evaluate(()=>{window.failLabWrite=null;});
     assert.equal(await store(kind),changed);
     accepted[kind]=await live[kind]();
     await replace.click();await confirm.click();await notice.waitFor({state:"hidden"});
     assert.equal(await get(focusTarget[kind]).evaluate(e=>e===document.activeElement),true);
     assert.equal(JSON.parse(await store(kind)).version,1);
     assert.equal(await live[kind](),accepted[kind]);
    }
    await page.reload();
    for(const kind of kinds){await enter[kind]();assert.equal(await live[kind](),accepted[kind]);}
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Academy microprogram and DMA retain unreadable checkpoints on entry, import and edit",async()=>{
 const url="http://127.0.0.1:4338";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4338","--strictPort"],{stdio:"ignore"});
 const raw='{"version":2,"note":"unrecognized exact bytes"}';
 const micro={symbolic:"; preserved study note",control:"00:not a complete word",memory:"100:0007",
  registers:{car:"G",sbr:"00",ac:"0042",dr:"0000",ar:"000",pc:"000"},steps:"",watch:"100 ?"};
 const dma={source:"ORG 100\nCLA\nHLT\nEND",start:513,mode:"interleaved",
  direction:{kind:"to_memory",words:[17]},schedule:["D","C"],watch:[513]};
 const cases=[
  {kind:"microprogram",editor:"micro-control",edit:"00:unfinished",group:"micro-lab",payload:micro},
  {kind:"cpu-dma",editor:"cpu-dma-source",edit:"ORG 140\nINC\nHLT\nEND",group:"cpu-dma-lab",payload:dma}
 ];
 let browser;
 try{
  for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1360,height:840}});
   try{
    page.setDefaultTimeout(7500);
    const errors=[],egress=[];
    page.on("pageerror",error=>errors.push(String(error)));
    await page.route("**/*",route=>{
     if(new URL(route.request().url()).origin===url)return route.continue();
     egress.push(route.request().url());return route.abort();
    });
    await page.addInitScript(({lang,kinds,raw})=>{
     const prefix="mano.classroom.session-draft.v1.";
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
     if(!read.call(sessionStorage,"test.academy.seeded")){
      for(const kind of kinds)write.call(sessionStorage,prefix+kind,raw);
      write.call(sessionStorage,"test.academy.seeded","yes");
     }
     Storage.prototype.getItem=function(key){
      if(this===sessionStorage&&key===prefix+window.academyReadFailure)throw new DOMException("Test read failure","SecurityError");
      return read.call(this,key);
     };
     Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key===prefix+window.academyWriteFailure)throw new DOMException("Test write failure","QuotaExceededError");
      return write.call(this,key,value);
     };
    },{lang,kinds:cases.map(x=>x.kind),raw});
    const get=id=>page.getByTestId(id);
    const home=()=>get("nav-home").click();
    const enter=async test=>{
     await get("nav-learn").click();
     if(test.kind==="cpu-dma")await get("jump-academy-io").click();
     await get(test.group).waitFor();
    };
    const accepted={};
    await page.goto(url);
    for(const entry of cases){
     const {kind,editor,edit,group,payload}=entry;
     const key="mano.classroom.session-draft.v1."+kind;
     const stored=()=>page.evaluate(key=>sessionStorage.getItem(key),key);
     await enter(entry);
     assert.equal(await stored(),raw,"opening the Academy is not permission to erase user bytes");
     const input=get(editor),id="lab-recovery-"+kind,replace=get(id+"-replace"),keep=get(id+"-cancel"),confirm=get(id+"-confirm");
     await input.fill(edit);assert.equal(await stored(),raw);
     await replace.click();await keep.press("Escape");assert.equal(await stored(),raw);
     await replace.click();await home();assert.equal(await stored(),raw);
     if(lang==="fa")await page.evaluate(kind=>{window.academyReadFailure=kind;},kind);
     const file={name:"academy-sample.mano",mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify({format:"mano-project",version:1,kind,payload}))};
     await get("home-project-input").setInputFiles(file);
     await get(group).waitFor();
     const imported=kind==="microprogram"?micro.control:dma.source;
     assert.equal(await input.inputValue(),imported,"a valid file opens without displacing an unreadable checkpoint");
     if(lang==="fa"){
      await get(id).waitFor();
      assert.equal(await replace.count(),0,"cannot replace a previous copy without reading it");
      await page.evaluate(()=>{window.academyReadFailure=null;});
     }
     assert.equal(await stored(),raw);
     await input.fill(edit);
     await replace.waitFor();
     await replace.click();
     assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
     const edited=edit+"\n; newer classroom text";
     await input.fill(edited);
     await confirm.click();await get(id+"-failure").waitFor();
     assert.equal(await stored(),raw);
     await replace.click();await page.evaluate(kind=>{window.academyWriteFailure=kind;},kind);
     await confirm.click();await get(id+"-failure").waitFor();
     await page.evaluate(()=>{window.academyWriteFailure=null;});
     assert.equal(await stored(),raw);
     assert.equal(await input.inputValue(),edited);
     await replace.click();await confirm.click();await get(id).waitFor({state:"hidden"});
     assert.equal(await get(kind==="microprogram"?"micro-open":"cpu-dma-open").evaluate(e=>e===document.activeElement),true);
     const saved=JSON.parse(await stored());
     assert.equal(saved.version,1);
     accepted[kind]=kind==="microprogram"?saved.payload.control:saved.draft.source;
     assert.equal(accepted[kind],edited);
     await home();
    }
    await page.reload();
    for(const entry of cases){
     await enter(entry);
     assert.equal(await get(entry.editor).inputValue(),accepted[entry.kind]);
     await home();
    }
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Academy project reads can be cancelled without releasing a newer request",async()=>{
 const url="http://127.0.0.1:4342";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4342","--strictPort"],{stdio:"ignore"});
 const cases=[
  {kind:"microprogram",scope:"micro",field:"micro-control",oldInput:"00:unfinished",app:"micro-lab",
   payload:{symbolic:"NEXT",control:"00:60000",memory:"100:0007",registers:{car:"40",sbr:"00",ac:"0000",dr:"0000",ar:"000",pc:"000"},steps:"6",watch:"100"}},
  {kind:"cpu-dma",scope:"cpu-dma",field:"cpu-dma-source",oldInput:"ORG 140\nINC\nHLT\nEND",app:"cpu-dma-lab",
   payload:{source:"ORG 100\nCLA\nHLT\nEND",start:513,mode:"interleaved",direction:{kind:"to_memory",words:[17]},schedule:["D","C"],watch:[513]}}
 ];
 let browser;
 try{
  let ready=false;
  for(let i=0;i<65;i++){if(server.exitCode!==null)break;if(await fetch(url).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert(ready);
  browser=await chromium.launch(process.env.MANO_QA_CHROMIUM?{executablePath:process.env.MANO_QA_CHROMIUM}:{});
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1360,height:850}});
   try{
    page.setDefaultTimeout(4500);
    const outside=[],errors=[];
    await page.route("**/*",route=>{if(new URL(route.request().url()).origin===url)return route.continue();outside.push(route.request().url());return route.abort();});
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const standard=File.prototype.arrayBuffer,queue=[];
     File.prototype.arrayBuffer=function(){if(!this.name.startsWith("slow-"))return standard.call(this);return new Promise((ok,no)=>queue.push({ok,no,file:this}));};
     window.academyReads=()=>queue.length;
     window.finishAcademyRead=async failure=>{const next=queue.shift();if(failure)next.no(Error("Test read failure"));else next.ok(await standard.call(next.file));await new Promise(requestAnimationFrame);};
    },lang);
    await page.goto(url);const get=id=>page.getByTestId(id);
    for(const entry of cases){
     const {kind,scope,field,oldInput,app,payload}=entry;
     await get("nav-learn").click();
     if(kind==="cpu-dma")await get("jump-academy-io").click();
     await get(app).waitFor();
     const input=get(field),open=get(scope+"-open"),status=get(scope+"-file-status"),cancel=get(scope+"-cancel-project-read");
     const upload=async name=>get(scope+"-file").setInputFiles({name:"slow-"+name+".mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"mano-project",version:1,kind,payload}))});
     const count=async n=>page.waitForFunction(n=>window.academyReads()===n,n);
     const finish=async failure=>page.evaluate(v=>window.finishAcademyRead(v),failure);
     const key="mano.classroom.session-draft.v1."+kind;
     const stored=()=>page.evaluate(k=>sessionStorage.getItem(k),key);
     await input.fill(oldInput);const checkpoint=await stored();assert(checkpoint);
     await open.focus();await upload("old");await count(1);
     await cancel.waitFor({timeout:1800});
     assert.equal(await cancel.evaluate(e=>e===document.activeElement),true,"read cancellation must own keyboard focus from the initiating picker");
     assert.equal(await status.getAttribute("data-state"),"reading");assert(await input.isDisabled());
     await cancel.press("Escape");
     assert.equal(await status.getAttribute("data-state"),"read-cancelled");
     assert.equal(await open.evaluate(e=>e===document.activeElement),true);
     assert.equal(await input.inputValue(),oldInput);assert.equal(await stored(),checkpoint);
     await upload("newer");await count(2);
     await finish(false);
     assert.equal(await status.getAttribute("data-state"),"reading");assert(await open.isDisabled());
     assert.equal(await get(scope==="micro"?"micro-keep":"cpu-dma-keep").count(),0);
     await finish(false);
     const keep=get(scope==="micro"?"micro-keep":"cpu-dma-keep");await keep.waitFor();
     assert.equal(await input.inputValue(),oldInput);assert.equal(await stored(),checkpoint);
     await keep.click();assert.equal(await open.evaluate(e=>e===document.activeElement),true);
     await open.focus();await upload("moved-success");await count(1);
     const newerControl=get("nav-home");
     await newerControl.focus();await finish(false);
     await keep.waitFor();
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert.equal(await newerControl.evaluate(e=>e===document.activeElement),true,"A valid delayed Academy file must not steal newer focus");
     assert.equal(await input.inputValue(),oldInput);assert.equal(await stored(),checkpoint);
     await keep.press("Escape");assert.equal(await open.evaluate(e=>e===document.activeElement),true);
     await open.focus();await upload("invalid");await count(1);
     await get("nav-home").focus();await finish(true);
     assert.equal(await status.getAttribute("data-state"),"invalid");
     assert.equal(await get("nav-home").evaluate(e=>e===document.activeElement),true,"read errors must not steal focus moved elsewhere");
     assert.equal(await stored(),checkpoint);
     await get("nav-home").click();
    }
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
