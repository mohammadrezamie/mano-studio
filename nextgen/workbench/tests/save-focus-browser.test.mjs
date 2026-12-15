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

const circuitFixture={
 format:"mano-circuit",version:1,
 nodes:[{id:"Fixture",type:"INPUT",x:200,y:200,value:1}],wires:[],
};

async function withCircuitWorkspace(port,run){
 const origin="http://127.0.0.1:"+port;
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let n=0;n<80;n++){
   if(server.exitCode!==null)break;
   if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert.ok(ready,"Circuit preview server did not start");
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1100],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:850}});
   try{
    const requests=[],errors=[];
    await context.route("**/*",route=>{
     if(new URL(route.request().url()).origin===origin)return route.continue();
     requests.push(route.request().url());return route.abort();
    });
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;window.pendingCircuitReads=[];window.pendingCircuitSaves=[];
     File.prototype.arrayBuffer=function(){
      return new Promise((resolve,reject)=>window.pendingCircuitReads.push({finish:()=>read.call(this).then(resolve,reject),reject}));
     };
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="save_export_file")return new Promise((ok,no)=>window.pendingCircuitSaves.push({args,ok,no}));
      return {};
     }}};
    },lang);
    await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-lab").click();
    const focused=()=>page.evaluate(()=>document.activeElement?.dataset.testid??null);
    async function status(id,text){
     await page.waitForFunction(([id,text])=>document.querySelector('[data-testid="'+id+'"]')?.textContent?.includes(text),[id,text]);
    }
    await run({page,get,focused,status,lang});
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
}

test("Circuit file reading returns focus only to the surviving owner and keeps edited work",()=>withCircuitWorkspace(4471,async({page,get,focused,status,lang})=>{
 const cancel=get("project-cancel-import");
 const nodes=()=>page.locator("[data-node]").evaluateAll(items=>items.map(node=>node.getAttribute("data-node")));
 const original=await nodes();
 const file=body=>({name:"classroom.mano",mimeType:"application/json",buffer:Buffer.from(body)});
 async function start(body,index){
  await get("project-file").setInputFiles(file(body));
  await page.waitForFunction(n=>window.pendingCircuitReads.length===n,index+1);
  await cancel.focus();assert.equal(await focused(),"project-cancel-import");
 }
 const invalid=lang==="fa"?"نامعتبر":"Invalid circuit project";
 const loaded=lang==="fa"?"بارگذاری شد":"Project loaded";
 await start("{",0);
 await page.evaluate(()=>window.pendingCircuitReads[0].finish());
 await status("project-status",invalid);
 assert.equal(await focused(),"project-open");
 assert.equal(await get("project-open").getAttribute("aria-describedby"),"project-read-status");
 assert.deepEqual(await nodes(),original);
 await start("{",1);
 await get("project-new").focus();
 await page.evaluate(()=>window.pendingCircuitReads[1].finish());
 await status("project-status",invalid);
 assert.equal(await focused(),"project-new","Read completion must not steal deliberate focus");
 await start(JSON.stringify(circuitFixture),2);
 await page.evaluate(()=>window.pendingCircuitReads[2].finish());
 await status("project-status",loaded);
 assert.equal(await focused(),"project-open");
 assert.deepEqual(await nodes(),["Fixture"]);
 await page.getByRole("button",{name:/^(Add component|افزودن قطعه) AND$/}).click();
 const edited=await nodes();
 await start(JSON.stringify(circuitFixture),3);
 await page.evaluate(()=>window.pendingCircuitReads[3].finish());
 await get("project-replace-keep").waitFor();
 assert.equal(await focused(),"project-replace-keep","The consent prompt owns focus instead of the picker");
 await page.keyboard.press("Escape");
 assert.equal(await focused(),"project-open");
 assert.deepEqual(await nodes(),edited);
 await start(JSON.stringify(circuitFixture),4);
 await cancel.press("Escape");
 await status("project-status",lang==="fa"?"لغو شد":"Import cancelled");
 assert.equal(await focused(),"project-open");
 await page.evaluate(()=>window.pendingCircuitReads[4].finish());
 assert.deepEqual(await nodes(),edited,"A late read cannot replace the cancelled edited circuit");
 await start(JSON.stringify(circuitFixture),5);
 const search=page.locator(".librarySearch input");
 await search.fill("NO");
 await search.focus();
 await page.evaluate(()=>window.pendingCircuitReads[5].finish());
 const keep=get("project-replace-keep");
 await keep.waitFor();
 assert(await search.evaluate(el=>document.activeElement===el),"A delayed circuit review must not interrupt component search");
 await page.keyboard.type("T");
 assert.equal(await search.inputValue(),"NOT");
 assert.deepEqual(await nodes(),edited,"Showing the review must preserve the draft");
 await keep.press("Escape");
 assert.equal(await focused(),"project-open");
 assert.deepEqual(await nodes(),edited);
}));

test("Circuit native export preserves its snapshot and restores only owned keyboard focus",()=>withCircuitWorkspace(4472,async({page,get,focused,status,lang})=>{
 const save=get("project-export");
 const action=async(index)=>{
  await save.focus();await save.press("Enter");
  await page.waitForFunction(n=>window.pendingCircuitSaves.length===n,index+1);
  assert.equal(await save.isDisabled(),true);
  const args=await page.evaluate(i=>window.pendingCircuitSaves[i].args,index);
  assert.equal(args.format,"mano");
  assert.equal(args.fileName,"circuit.mano");
  return JSON.parse(args.content);
 };
 const initial=await action(0);
 await page.evaluate(()=>window.pendingCircuitSaves[0].ok(null));
 await status("project-export-status",lang==="fa"?"ذخیره لغو شد":"Save cancelled");
 assert.equal(await focused(),"project-export");
 assert.ok(initial.payload.nodes.length>1);
 assert.deepEqual(await action(1),initial);
 const open=get("project-open");await open.focus();
 await page.evaluate(()=>window.pendingCircuitSaves[1].no(Error("Synthetic export failure")));
 await status("project-export-status","Synthetic export failure");
 assert.equal(await focused(),"project-open","Failure must not take focus from the open button");
 assert.deepEqual(await action(2),initial);
 const add=page.getByRole("button",{name:/^(Add component|افزودن قطعه) AND$/});
 await add.click();
 await page.evaluate(()=>window.pendingCircuitSaves[2].ok("older.mano"));
 await page.waitForFunction(()=>!document.querySelector('[data-testid="project-export"]').disabled);
 assert.equal(await get("project-export-status").count(),0,"A stale save cannot label the newer circuit saved");
 assert.equal(await add.evaluate(e=>document.activeElement===e),true);
 const edited=await action(3);
 assert.equal(edited.payload.nodes.length,initial.payload.nodes.length+1);
 await get("nav-home").click();
 await page.evaluate(()=>window.pendingCircuitSaves[3].ok("latest.mano"));
 await page.waitForFunction(()=>document.activeElement?.dataset.testid==="nav-home");
 await get("nav-lab").click();
 await status("project-export-status","latest.mano");
 assert.equal(await focused(),"nav-lab","Finishing away from the circuit cannot steal focus after returning");
 assert.equal(await page.evaluate(()=>window.pendingCircuitSaves.length),4);
}));

for(const [port,control,kind] of [[4473,"arch","architecture"],[4474,"micro","microprogram"],[4475,"cpu-dma","cpu-dma"]]){
 test("Academy "+kind+" Save As keeps the initiating keyboard action",()=>withCircuitWorkspace(port,async({page,get,focused,status,lang})=>{
  await get("nav-learn").click();
  const id=control+"-save",save=get(id),fileStatus=control+"-file-status";
  await save.waitFor();
  async function start(index){
   await save.focus();
   await save.press("Enter");
   await page.waitForFunction(count=>window.pendingCircuitSaves.length===count,index+1);
   assert.equal(await save.isDisabled(),true);
   const payload=await page.evaluate(i=>window.pendingCircuitSaves[i].args,index);
   assert.equal(payload.fileName,kind+".mano");
   assert.equal(payload.format,"mano");
   const parsed=JSON.parse(payload.content);
   assert.equal(parsed.format,"mano-project");
   assert.equal(parsed.kind,kind);
   assert.equal(parsed.version,1);
   return payload.content;
  }

  const original=await start(0);
  await page.evaluate(()=>window.pendingCircuitSaves[0].ok(null));
  await status(fileStatus,lang==="fa"?"ذخیره لغو شد":"Save cancelled");
  assert.equal(await focused(),id,"Cancel in the OS dialog returns ownership to the original action");

  assert.equal(await start(1),original,"Cancellation preserves the exact editable project bytes");
  await get("nav-learn").focus();
  await page.evaluate(()=>window.pendingCircuitSaves[1].no(Error("Synthetic file write failure")));
  await status(fileStatus,lang==="fa"?"ناموفق":"failed");
  assert.equal(await focused(),"nav-learn","A failure cannot take focus from another action");

  assert.equal(await start(2),original,"Failure must not replace the current project");
  await page.evaluate(kind=>window.pendingCircuitSaves[2].ok(kind+".mano"),kind);
  await status(fileStatus,lang==="fa"?"ذخیره شد":"saved");
  assert.equal(await focused(),id);

  assert.equal(await start(3),original);
  await get("nav-home").click();
  await page.evaluate(()=>window.pendingCircuitSaves[3].ok("old-academy-write.mano"));
  await get("home-panel").waitFor();
  assert.equal(await focused(),"nav-home","A completed save cannot focus an unmounted lab");
  await get("nav-learn").click();
  await save.waitFor();
  assert.equal(await get(fileStatus).count(),0);
  assert.equal(await focused(),"nav-learn");
  assert.equal(await start(4),original,"Returning to the academy keeps the original project");
  await page.evaluate(()=>window.pendingCircuitSaves[4].ok(null));
  await status(fileStatus,lang==="fa"?"ذخیره لغو شد":"Save cancelled");
  assert.equal(await focused(),id);
 }));
}

test("Architecture trace export keeps its graph and recovers keyboard focus after native Save As",async()=>{
 const origin="http://127.0.0.1:4492";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4492","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){
   if(server.exitCode!==null)break;
   if(await fetch(origin).then(response=>response.ok,()=>false)){ready=true;break;}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert.ok(ready,"Architecture preview did not start");
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1100],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:840}});
   try{
    const outbound=[],errors=[];
    await context.route("**/*",route=>{
     if(new URL(route.request().url()).origin===origin)return route.continue();
     outbound.push(route.request().url());return route.abort();
    });
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.traceSaves=[];window.architectureRuns=0;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="save_export_file")return new Promise((resolve,reject)=>window.traceSaves.push({args,resolve,reject}));
      if(command==="trace_architecture"){
       window.architectureRuns++;
       return {frames:Array.from({length:3},(_,edge)=>{
        const q=(14+edge)%16;
        return {edge,outputs:{Q:[q],One:[1],En:[1],Sum:[(q+1)%16,Number(q===15)],Display:[q]}};
       })};
      }
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    const focus=()=>page.evaluate(()=>document.activeElement?.dataset.testid);
    await page.goto(origin);await get("nav-learn").click();await get("jump-academy-capture").click();
    await get("arch-steps").fill("2");await get("arch-run").click();await get("arch-analyzer").waitFor();
    await get("arch-signal-Sum:1").check();
    await get("arch-next-change").click();assert.equal(await get("arch-position").textContent(),"1 / 2");
    await get("arch-trace-radix").selectOption("bin");
    const exportButton=get("arch-trace-export"),status=get("arch-export-status");
    for(const [index,outcome] of ["cancel","failure","success"].entries()){
     await exportButton.focus();await page.keyboard.press("Enter");
     await page.waitForFunction(count=>window.traceSaves.length===count,index+1);
     for(const id of ["arch-run","arch-empty","arch-open","arch-save","arch-trace-radix","arch-trace-export"]){
      assert.equal(await get(id).isDisabled(),true,id+" must not replace the export or open a second dialog");
     }
     await page.keyboard.press("Enter");
     assert.equal(await page.evaluate(()=>window.traceSaves.length),index+1);
     const args=await page.evaluate(i=>window.traceSaves[i].args,index);
     assert.equal(args.fileName,"architecture-trace.csv");assert.equal(args.format,"trace_csv");
     assert.match(args.content,/1,0b1111,0b0001,0b1,0b0000,0b1/);
     if(outcome==="failure")await get("arch-jump-run-section").focus();
     await page.evaluate(([i,outcome])=>{
      const save=window.traceSaves[i];
      if(outcome==="failure")save.reject(Error("Synthetic file system failure"));
      else save.resolve(outcome==="cancel"?null:"C:/synthetic/architecture-trace.csv");
     },[index,outcome]);
     await status.waitFor();await page.waitForFunction(()=>!document.querySelector('[data-testid="arch-trace-export"]').disabled);
     const expected=lang==="fa"?{cancel:"ذخیره لغو شد.",failure:"ذخیره ناموفق بود.",success:"ذخیره شد."}:{cancel:"Save cancelled.",failure:"Export failed.",success:"Saved."};
     assert.equal(await status.textContent(),expected[outcome]);
     assert.equal(await focus(),outcome==="failure"?"arch-jump-run-section":"arch-trace-export");
     assert.equal(await get("arch-position").textContent(),"1 / 2");
     assert.equal(await get("arch-trace-radix").inputValue(),"bin");
     assert.equal(await page.evaluate(()=>window.architectureRuns),1);
    }
    await page.getByRole("button",{name:lang==="fa"?"تنظیمات":"Settings",exact:true}).first().click();
    const settings=page.getByRole("dialog");
    await settings.getByRole("button",{name:lang==="fa"?"English":"فارسی",exact:true}).click();
    assert.equal(await status.textContent(),lang==="fa"?"Saved.":"ذخیره شد.","The completed export result stays in the current locale");
    await page.keyboard.press("Escape");
    await get("arch-empty").click();
    assert.equal(await get("arch-analyzer").count(),0,"The graph is editable again after the export settles");
    assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
