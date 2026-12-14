import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Explicit source recovery across fresh pages, both locales, three workspaces and storage failures",async()=>{
 const url="http://127.0.0.1:4399";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4399","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    const egress=[];await context.route("**/*",route=>{if(new URL(route.request().url()).origin===url)return route.continue();egress.push(route.request().url());return route.abort();});
    await context.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key.startsWith("mano.classroom.recovery-copy.v1.")&&window.failRecovery)throw new DOMException("Synthetic quota","QuotaExceededError");
      return write.call(this,key,value);
     };
     const initial={ar:0,dr:0,ir:0,ac:0,pc:0,sc:0,i:false,e:false,running:true,fgi:false,fgo:true,ien:false,input:0,output:0,r:false,tr:0};
     window.__TAURI__={core:{invoke:async(command)=>{
      if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
      if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
      if(command==="trace_cpu")return {image:[[0,0x7001]],initial,stop:"LIMIT",frames:[{timing:0,registers:{...initial,sc:1},memory_read:null,memory_write:null,rtl:"AR ← PC",source_line:null}]};
      return {};
     }}};
    },lang);
    let page=await context.newPage();page.setDefaultTimeout(7000);
    const get=id=>page.getByTestId(id);
    const key=k=>"mano.classroom.recovery-copy.v1."+k;
    const read=k=>page.evaluate(key=>localStorage.getItem(key),key(k));
    const go=async k=>{
     if(k==="cpu"){await get("nav-cpu").click();return;}
     await get("nav-rtl").click();
     if(k==="asm"){if(await get("direction-reverse").isVisible())await get("direction-reverse").click();}
     else{if(await get("direction-forward").isVisible())await get("direction-forward").click();if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();}
    };
    const open=async k=>{const panel=get("recovery-copy-"+k);if(await panel.getAttribute("open")===null)await panel.locator("summary").click();await get("recovery-copy-"+k+"-save").waitFor();};
    const action=async(k,act)=>{await get("recovery-copy-"+k+"-"+act).click();await get("recovery-copy-"+k+"-confirm").waitFor();await get("recovery-copy-"+k+"-confirm").click();};
    const defs=[
     {k:"rtl",source:"rtl-source",mode:"rtl-mode",value:"timed",text:"D2T4: DR ← M[AR]\n; ناتمام "+lang+"\n?"},
     {k:"asm",source:"reverse-source",mode:"reverse-mode",value:"program",text:"ORG 100\n; فارسی "+lang+"\n?"},
     {k:"cpu",source:"cpu-source",mode:"cpu-limit",value:"256",text:"ORG 100\n; incomplete "+lang+"\n?"}
    ];
    await page.goto(url);
    for(const d of defs){
     await go(d.k);
     const fileId=d.k==="rtl"?"rtl-file-input":d.k==="asm"?"reverse-file":"cpu-file";
     const confirmId=d.k==="rtl"?"rtl-file-confirm":d.k==="asm"?"reverse-file-confirm":"cpu-file-confirm";
     const filename="درس-"+d.k+(d.k==="rtl"?".rtl":".asm");
     await get(fileId).setInputFiles({name:filename,mimeType:"text/plain",buffer:Buffer.from(d.text)});
     await get(confirmId).click();await get(d.mode).selectOption(d.value);
     assert.equal(await get(d.source).inputValue(),d.text);
     assert.equal(await read(d.k),null,"no automatic persistent copy");
     await open(d.k);await action(d.k,"save");
     await get("recovery-copy-"+d.k+"-stored").waitFor();
     const saved=JSON.parse(await read(d.k));
     assert.equal(saved.source,d.text);assert.equal(String(saved.mode),d.value);assert.equal(saved.sourceName,filename);
    }
    await page.close();page=await context.newPage();page.setDefaultTimeout(7000);await page.goto(url);
    for(const d of defs){
     await go(d.k);assert.notEqual(await get(d.source).inputValue(),d.text,"fresh tab must not silently restore");
     const liveText=d.k==="rtl"?"AC ← 0":d.k==="asm"?"CLA":"HLT";
     await get(d.source).fill(liveText);
     if(d.k==="rtl"){await get("rtl-mode").selectOption("auto");await get("rtl-convert").click();await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");}
     if(d.k==="asm"){await get("reverse-mode").selectOption("compact");await get("reverse-convert").click();await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="AC ← 0");}
     if(d.k==="cpu"){await get("cpu-run").click();await get("cpu-trace-endpoint").waitFor();}
     await open(d.k);await get("recovery-copy-"+d.k+"-restore").click();
     await get("recovery-copy-"+d.k+"-cancel").press("Escape");
     assert.equal(await get(d.source).inputValue(),liveText);
     assert.equal(await get("recovery-copy-"+d.k+"-restore").evaluate(e=>e===document.activeElement),true);
     await action(d.k,"restore");
     assert.equal(await get(d.source).inputValue(),d.text);assert.equal(await get(d.mode).inputValue(),d.value);
     if(d.k==="rtl")assert.equal(await get("rtl-output").inputValue(),"");
     if(d.k==="asm")assert.equal(await get("reverse-output").inputValue(),"");
     if(d.k==="cpu")assert.equal(await get("cpu-trace-endpoint").count(),0);
     await action(d.k,"save");
     assert.equal(JSON.parse(await read(d.k)).sourceName,"درس-"+d.k+(d.k==="rtl"?".rtl":".asm"));
     const old=await read(d.k);
     await get(d.source).fill("new draft "+d.k);
     await page.evaluate(()=>window.failRecovery=true);
     await action(d.k,"save");
     assert.equal(await read(d.k),old);assert.equal(await get(d.source).inputValue(),"new draft "+d.k);
     await page.evaluate(()=>window.failRecovery=false);
     await get("recovery-copy-"+d.k+"-restore").click();
     await page.evaluate(({key,old})=>localStorage.setItem(key,JSON.stringify({...JSON.parse(old),source:"changed elsewhere"})),{key:key(d.k),old});
     await get("recovery-copy-"+d.k+"-confirm").click();
     assert.equal(await get(d.source).inputValue(),"new draft "+d.k,"stale confirmation must not restore a new copy");
     await action(d.k,"discard");
     assert.equal(await read(d.k),null);assert.equal(await get(d.source).inputValue(),"new draft "+d.k);
    }
    await go("rtl");await open("rtl");
    await page.evaluate(key=>localStorage.setItem(key,"damaged"),key("rtl"));
    await get("recovery-copy-rtl-refresh").click();
    assert.equal(await get("recovery-copy-rtl-save").isDisabled(),true);
    assert.equal(await get("recovery-copy-rtl-restore").isDisabled(),true);
    await action("rtl","discard");assert.equal(await read("rtl"),null);
    assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Unreadable tab checkpoints stay protected until explicit replacement",async()=>{
 const url="http://127.0.0.1:4404";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4404","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.ok(ready);
  browser=await chromium.launch();
  const specimens={
   rtl:'{"version":1,"source":"damaged RTL",',
   asm:JSON.stringify({version:2,source:"future Assembly checkpoint",mode:"compact"}),
   cpu:JSON.stringify({version:1,source:"unknown simulator mode",mode:1024}),
  };
  const keys=Object.keys(specimens);
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1280,height:840}});
   try{
    const egress=[];
    await context.route("**/*",route=>{if(new URL(route.request().url()).origin===url)return route.continue();egress.push(route.request().url());return route.abort();});
    await context.addInitScript(({lang,specimens})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     if(!sessionStorage.getItem("recovery-test-seeded")){
      for(const [kind,value] of Object.entries(specimens))sessionStorage.setItem("mano.classroom.session-draft.v1."+kind,value);
      sessionStorage.setItem("recovery-test-seeded","yes");
     }
     const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
     Storage.prototype.getItem=function(key){
      if(this===sessionStorage&&key==="mano.classroom.session-draft.v1.cpu"&&window.rejectInitialCheckpointRead)
       throw new DOMException("Test blocked read","SecurityError");
      return read.call(this,key);
     };
     window.rejectInitialCheckpointRead=lang==="en"&&!sessionStorage.getItem("recovery-test-read-released");
     Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key==="mano.classroom.session-draft.v1."+window.rejectTabCheckpoint)throw new DOMException("Test quota","QuotaExceededError");
      return write.call(this,key,value);
     };
    },{lang,specimens});
    const page=await context.newPage();page.setDefaultTimeout(5000);
    const get=id=>page.getByTestId(id);
    const key=k=>"mano.classroom.session-draft.v1."+k;
    const read=k=>page.evaluate(key=>sessionStorage.getItem(key),key(k));
    const enter=async kind=>{
     if(kind==="cpu"){await get("nav-cpu").click();return get("cpu-source");}
     await get("nav-rtl").click();
     if(kind==="asm"){
      if(await get("direction-reverse").isVisible())await get("direction-reverse").click();
      return get("reverse-source");
     }
     if(await get("direction-forward").isVisible())await get("direction-forward").click();
     if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
     return get("rtl-source");
    };
    await page.goto(url);
    const drafts={rtl:"AC ← 0\n; restored",asm:"CLA\nHLT",cpu:"ORG 100\nCLA\nHLT\nEND"};
    for(const kind of keys){
     const input=await enter(kind),notice=get("source-recovery-"+kind);
     const replace=get("source-recovery-"+kind+"-replace");
     const cancel=get("source-recovery-"+kind+"-cancel"),confirm=get("source-recovery-"+kind+"-confirm");
     if(kind==="cpu"&&lang==="en"){
      await notice.waitFor();
      assert.match(await notice.innerText(),/could not keep/);
      await input.fill("a draft entered while storage cannot be read");
      await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
      await page.evaluate(()=>{window.rejectInitialCheckpointRead=false;sessionStorage.setItem("recovery-test-read-released","yes");});
      assert.equal(await read(kind),specimens[kind],"A blocked startup read is not permission to replace storage");
     }
     await input.fill(drafts[kind]);
     if(kind==="cpu"&&lang==="en"){
      await page.waitForFunction(()=>document.querySelector('[data-testid="source-recovery-cpu"]')?.textContent?.includes("could not be read"));
     }else await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
     assert.equal(await read(kind),specimens[kind],"Lifecycle must preserve the unreadable raw checkpoint");
     await notice.waitFor();
     assert.match(await notice.innerText(),lang==="fa"?/نسخه.*خوانده نشد/:/could not be read/i);
     assert.equal(await notice.getAttribute("role"),"status");
     assert.equal(await input.evaluate(el=>document.activeElement===el),true);
     await replace.press("Enter");
     await cancel.waitFor();
     assert.equal(await cancel.evaluate(el=>document.activeElement===el),true);
     await cancel.press("Escape");
     assert.equal(await replace.evaluate(el=>document.activeElement===el),true);
     assert.equal(await read(kind),specimens[kind]);
     if(kind==="rtl"){
      await replace.press("Enter");
      const newer=drafts[kind]+" now edited";
      await input.fill(newer);
      await confirm.press("Enter");
      assert.equal(await read(kind),specimens[kind],"An edit during confirmation must not authorize a different snapshot");
      assert.equal(await input.inputValue(),newer);
      await input.fill(drafts[kind]);
     }
     await page.evaluate(kind=>{window.rejectTabCheckpoint=kind;},kind);
     await replace.press("Enter");await confirm.press("Enter");
     assert.equal(await read(kind),specimens[kind],"A failed explicit replacement must not erase the old bytes");
     assert.equal(await input.inputValue(),drafts[kind]);
     await page.evaluate(()=>{window.rejectTabCheckpoint=null;});
     if(kind==="cpu"){
      const newer=JSON.stringify({version:2,source:"changed externally",mode:128});
      await replace.press("Enter");
      await page.evaluate(([key,value])=>sessionStorage.setItem(key,value),[key(kind),newer]);
      await confirm.press("Enter");
      assert.equal(await read(kind),newer,"Changed raw checkpoint must not be overwritten");
      assert.equal(await input.inputValue(),drafts[kind]);
     }else{
      await replace.press("Enter");await confirm.press("Enter");
      await notice.waitFor({state:"detached"});
      assert.equal(JSON.parse(await read(kind)).source,drafts[kind]);
      assert.equal(await input.evaluate(el=>document.activeElement===el),true);
     }
    }
    await page.reload();
    for(const kind of ["rtl","asm"]){
     assert.equal(await (await enter(kind)).inputValue(),drafts[kind]);
     assert.equal(await get("source-recovery-"+kind).count(),0);
    }
    assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
