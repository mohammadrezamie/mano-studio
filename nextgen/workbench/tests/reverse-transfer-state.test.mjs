import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Reverse transfer keeps the RTL draft and result until replacement is confirmed", async () => {
 const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4189", "--strictPort"], {stdio:"ignore"});
 let browser;
 try {
  for (let i=0;i<80;i++) {
   try { if ((await fetch("http://127.0.0.1:4189")).ok) break; } catch {}
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  browser = await chromium.launch();
  const page = await browser.newPage();
  // Fixture IPC isolates the frontend draft/replacement contract from native translation.
  await page.addInitScript(() => {
   window.__TAURI__ = {core:{invoke:async command => {
    if(command==="translate_rtl")return {assembly:"HLT",lines:[1],guidance:null};
    if(command==="translate_assembly")return {rtl:"AC \u2190 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    return {};
   }}};
  });
  await page.goto("http://127.0.0.1:4189");
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  await page.getByTestId("rtl-source").fill("");
  await page.getByTestId("rtl-file-input").setInputFiles({name:"classroom.rtl",mimeType:"text/plain",buffer:Buffer.from("S \u2190 0")});
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-source"]')?.value==="S \u2190 0");
  await page.getByTestId("rtl-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="HLT");
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-source").fill("CLA");
  await page.getByTestId("reverse-convert").click();
  await page.getByTestId("reverse-transfer").click();
  await page.getByTestId("reverse-transfer-cancel").waitFor();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"S \u2190 0");
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"HLT","opening the prompt must not discard the result");
  assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
  await page.getByTestId("reverse-transfer-cancel").click();
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"HLT","Keep source must preserve completed assembly");
  assert.equal(await page.getByTestId("rtl-file-name").innerText(),"Source file: classroom.rtl");
  assert.equal(await page.getByTestId("rtl-export").isEnabled(),true);
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-transfer").click();
  await page.getByTestId("reverse-transfer-confirm").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC \u2190 0");
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
  assert.equal(await page.getByTestId("rtl-file-name").count(),0);
  assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
 } finally { await browser?.close(); server.kill(); }
});

test("Assembly replacements start on Keep and cancel safely from the keyboard", async () => {
 const url="http://127.0.0.1:4147";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4147","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async command=>command==="translate_assembly"?{rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false}:{}}};
   const read=File.prototype.arrayBuffer;
   File.prototype.arrayBuffer=function(){
    if(this.name==="delayed.asm")return new Promise(resolve=>{window.finishAssemblyRead=()=>resolve(read.call(this));});
    return read.call(this);
   };
  });
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  await get("direction-reverse").click();
  const source=get("reverse-source"),keep=get("reverse-file-cancel"),replace=get("reverse-file-confirm");
  const output=get("reverse-output"),save=get("reverse-export");
  const focused=async locator=>assert.equal(await locator.evaluate(el=>document.activeElement===el),true);
  await source.fill("CLA");
  await get("reverse-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="AC ← 0");
  await get("reverse-example").press("Enter");
  await keep.waitFor();
  await focused(keep);
  await page.keyboard.press("Tab");
  await focused(replace);
  await page.keyboard.press("Escape");
  await keep.waitFor({state:"detached"});
  await focused(source);
  assert.equal(await source.inputValue(),"CLA");
  assert.equal(await output.inputValue(),"AC ← 0");
  assert.equal(await save.isEnabled(),true);

  await get("reverse-file").setInputFiles({name:"delayed.asm",mimeType:"text/plain",buffer:Buffer.from("HLT")});
  await page.waitForFunction(()=>typeof window.finishAssemblyRead==="function");
  await get("direction-forward").click();
  const toReverse=get("direction-reverse");
  await toReverse.focus();
  await page.evaluate(()=>window.finishAssemblyRead());
  await keep.waitFor({state:"attached"});
  await focused(toReverse);
  await toReverse.press("Enter");
  await focused(keep);
  await replace.press("Enter");
  await focused(source);
  assert.equal(await source.inputValue(),"HLT");
  assert.equal(await output.inputValue(),"");
  assert.equal(await save.isDisabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("A lossy reverse listing keeps its warning on forward conversion and ASM export", async () => {
 const url="http://127.0.0.1:4228";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4228","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const incomplete="# Incomplete program listing: 1 data word and non-default program layout not reproduced. Keep the original assembly to rebuild the complete program.";
  const operands="# Operand addresses are comments only: generic RTL reconverts memory operands to X. Choose Compact or Addressed output to retain exact addresses.";
  await page.addInitScript(({incomplete,operands})=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    // The local end-to-end relay separately supplies these results from Rust.
    if(command==="translate_assembly")return {
     rtl:"T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0\nT3: S ← 0, SC ← 0\n\n"+operands+"\n\n"+incomplete,
     lines:[2,3],data_words:1,symbolic:true,layout_omitted:true,
    };
    if(command==="translate_rtl")return args.source.includes("DR ← M[AR]")?
     {assembly:"LDA X\nHLT",lines:[1,3],guidance:null}:
     {assembly:"CLA",lines:[1],guidance:null};
    if(command==="save_export_file"){window.roundTripExports??=[];window.roundTripExports.push(args);return "round-trip.asm";}
    return {};
   }}};
  },{incomplete,operands});
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  await get("direction-reverse").click();
  await get("reverse-source").fill("ORG 100\nLDA VALUE\nHLT\nVALUE, DEC 21\nEND");
  await get("reverse-mode").selectOption("execution");
  await get("reverse-convert").click();
  await get("reverse-transfer").click();
  await get("reverse-transfer-confirm").click();
  const rtl=get("rtl-source"),output=get("rtl-output"),warning=get("rtl-round-trip-notice");
  const originalListing=await rtl.inputValue();
  await get("rtl-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA X\nHLT");
  await warning.waitFor({timeout:1500});
  assert.match(await warning.innerText(),/original data words/i);
  assert.match(await warning.innerText(),/original memory layout/i);
  assert.match(await warning.innerText(),/operand addresses/i);
  await get("rtl-export").click();
  await page.waitForFunction(()=>window.roundTripExports?.length===1);
  const [lossy]=await page.evaluate(()=>window.roundTripExports);
  assert.equal(lossy.content,[
   "LDA X","HLT","",
   "# Round-trip notice: original operand addresses are not reproduced; resolve X before assembly.",
   "# Round-trip notice: original data words are not reproduced. Keep the original assembly.",
   "# Round-trip notice: the original memory layout is not reproduced.","",
  ].join("\n"));
  assert.equal(lossy.format,"asm");
  assert.equal(await output.inputValue(),"LDA X\nHLT","the displayed assembly remains canonical");
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  const translated=await warning.innerText();
  assert.match(translated,/چیدمان حافظه/);
  assert.match(translated,/آدرس عملوند/);
  assert.doesNotMatch(translated,/original assembly|operand addresses/i);
  await rtl.fill("AC ← 0\n# Incomplete program listing: unrelated classroom note");
  assert.equal(await warning.count(),0,"an older loss notice must not survive source edits");
  await get("rtl-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
  assert.equal(await warning.count(),0,"an arbitrary lookalike comment is not a trusted notice");
  await get("rtl-export").click();
  await page.waitForFunction(()=>window.roundTripExports?.length===2);
  assert.equal(await page.evaluate(()=>window.roundTripExports[1].content),"CLA\n");
  for(const [name,note,include,exclude] of [
   ["data-only","# Incomplete program listing: 1 data word not reproduced. Keep the original assembly to rebuild the complete program.",/کلمه‌های دادهٔ اصلی/,/چیدمان حافظهٔ اصلی/],
   ["layout-only","# Incomplete program listing: non-default program layout not reproduced. Keep the original assembly to rebuild the complete program.",/چیدمان حافظهٔ اصلی/,/کلمه‌های دادهٔ اصلی/],
  ]){
   await get("rtl-file-input").setInputFiles({name:name+".rtl",mimeType:"text/plain",buffer:Buffer.from("AC ← 0\n"+note)});
   await get("rtl-file-confirm").click();
   await get("rtl-convert").click();
   await warning.waitFor();
   assert.match(await warning.innerText(),include);
   assert.doesNotMatch(await warning.innerText(),exclude);
  }
  await get("rtl-file-input").setInputFiles({name:"reopened.rtl",mimeType:"text/plain",buffer:Buffer.from(originalListing)});
  await get("rtl-file-confirm").click();
  await get("rtl-convert").click();
  await warning.waitFor();
  assert.match(await warning.innerText(),/چیدمان حافظه/);
  assert.match(await warning.innerText(),/آدرس عملوند/);
 }finally{await browser?.close();server.kill();}
});

test("Sending translated Assembly to Computer requires consent and never runs it automatically",async()=>{
 const url="http://127.0.0.1:4297";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4297","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const calls=[];
  await page.exposeBinding("recordCpuSource",(_,source)=>{calls.push(source);});
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_rtl"){
     if(args.source.includes("M[AR]"))return {assembly:"LDA X",lines:[1],guidance:null};
     if(args.source.includes("AC ← 1"))return {assembly:"CLA\nINC",lines:[1,1],guidance:"MANO_SEQUENCE_WRAP16"};
     const first=args.source.startsWith("#")?2:1;
     return {assembly:"CLA\nHLT",lines:[first,first+1],guidance:null};
    }
    if(command==="trace_cpu"){
     await window.recordCpuSource(args.source);
     return {image:[],initial:{ar:0,dr:0,ir:0,ac:0,pc:0,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0},frames:[],stop:"HALT"};
    }
    return {};
   }}};
  });
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  const old="ORG 100\nHLT";
  await get("nav-cpu").click();
  await get("cpu-source").fill(old);
  await get("cpu-run").click();
  await get("cpu-stop").waitFor();
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  const translate=async(source,assembly)=>{
   await get("rtl-source").fill(source);
   await get("rtl-convert").click();
   await page.waitForFunction(text=>document.querySelector('[data-testid="rtl-output"]')?.value===text,assembly);
  };
  await translate("AC ← 0\nS ← 0","CLA\nHLT");
  const send=get("rtl-send-computer");
  await send.waitFor({timeout:3000});
  await send.click();
  const keep=get("cpu-rtl-cancel"), replace=get("cpu-rtl-confirm");
  await keep.waitFor();
  assert.equal(await get("cpu-source").inputValue(),old);
  assert.equal(await get("cpu-run").isDisabled(),true);
  assert.equal(await get("cpu-stop").textContent(),"Halted");
  assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
  await keep.press("Escape");
  assert.equal(await get("cpu-source").inputValue(),old);
  assert.equal(await get("cpu-stop").textContent(),"Halted");
  assert.deepEqual(calls,[old]);
  await get("nav-rtl").click();
  await send.click();
  await replace.click();
  assert.equal(await get("cpu-source").inputValue(),"CLA\nHLT");
  assert.equal(await get("cpu-stop").count(),0);
  assert.deepEqual(calls,[old],"Taking the translation must not run it");
  await get("cpu-run").click();
  await get("cpu-stop").waitFor();
  assert.deepEqual(calls,[old,"CLA\nHLT"]);
  await get("nav-rtl").click();
  await send.click();
  await replace.click();
  assert.equal(await get("cpu-stop").textContent(),"Halted","An identical handoff must keep the trace");
  assert.deepEqual(calls,[old,"CLA\nHLT"]);
  await get("nav-rtl").click();
  await translate("DR ← M[AR]\nAC ← DR","LDA X");
  assert.equal(await send.isDisabled(),true,"An unresolved address must not be sent");
  await translate("AC ← 1","CLA\nINC");
  assert.equal(await send.isDisabled(),true,"An annotated guided sequence must not be sent as ordinary code");
  await translate("# Incomplete program listing: 1 data word not reproduced. Keep the original assembly to rebuild the complete program.\nAC ← 0\nS ← 0","CLA\nHLT");
  assert.equal(await send.isDisabled(),true,"A known incomplete reverse round-trip must not be sent");
 }finally{await browser?.close();server.kill();}
});

test("Reopened exported Assembly keeps loss warnings through another round trip",async()=>{
 const url="http://127.0.0.1:4296";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4296","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const data="# Round-trip notice: original data words are not reproduced. Keep the original assembly.";
  const layout="# Round-trip notice: the original memory layout is not reproduced.";
  const assembly=["CLA","HLT","",data,layout,""].join("\n");
  await page.addInitScript(({data,layout,assembly})=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_assembly"){
     if(args.source!==assembly)throw Error("Expected reopened Assembly");
     return {rtl:["AC ← 0","S ← 0","",data,"",layout].join("\n"),lines:[1,2],data_words:0,symbolic:false,layout_omitted:false};
    }
    if(command==="translate_rtl")return {assembly:"CLA\nHLT",lines:[1,2],guidance:null};
    if(command==="save_export_file"){window.roundTripFile=args.content;return "round-trip.asm";}
    return {};
   }}};
  },{data,layout,assembly});
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  await get("direction-reverse").click();
  await get("reverse-file").setInputFiles({name:"reopened.asm",mimeType:"text/plain",buffer:Buffer.from(assembly)});
  await get("reverse-file-confirm").click();
  await get("reverse-convert").click();
  const inherited=get("reverse-inherited-notice");
  await inherited.waitFor();
  assert.match(await inherited.innerText(),/earlier conversion/);
  assert.match(await inherited.innerText(),/data words/);
  assert.match(await inherited.innerText(),/memory layout/);
  assert.equal(await get("reverse-data-note").count(),0,"do not claim a new omission in the reopened file");
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await inherited.innerText(),/تبدیل قبلی/);
  assert.match(await inherited.innerText(),/چیدمان اصلی حافظه/);
  await get("reverse-transfer").click();
  await get("reverse-transfer-confirm").click();
  await get("rtl-convert").click();
  await get("rtl-round-trip-notice").waitFor();
  assert.equal(await get("rtl-output").inputValue(),"CLA\nHLT");
  assert.equal(await get("rtl-send-computer").isDisabled(),true);
  await get("rtl-export").click();
  await page.waitForFunction(()=>window.roundTripFile!==undefined);
  assert.equal(await page.evaluate(()=>window.roundTripFile),assembly);
 }finally{await browser?.close();server.kill();}
});

test("Computer labels a reopened incomplete program and waits for a draft-specific choice",async()=>{
 const url="http://127.0.0.1:4294";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4294","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const calls=[];
  await page.exposeBinding("recordIncompleteCpuSource",(_,source)=>{calls.push(source);});
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="trace_cpu"){
     await window.recordIncompleteCpuSource(args.source);
     return {image:[],initial:{ar:0,dr:0,ir:0,ac:0,pc:0,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0},frames:[],stop:"HALT"};
    }
    return {};
   }}};
  });
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  const original="CLA\nHLT";
  const notices=[
   "# Round-trip notice: original operand addresses are not reproduced; resolve X before assembly.",
   "# Round-trip notice: original data words are not reproduced. Keep the original assembly.",
   "# Round-trip notice: the original memory layout is not reproduced.",
  ];
  const incomplete=[original,...notices].join("\n");
  await get("nav-cpu").click();
  const source=get("cpu-source"),run=get("cpu-run"),warning=get("cpu-incomplete-notice"),choice=get("cpu-incomplete-choice");
  const file={name:"incomplete.asm",mimeType:"text/plain",buffer:Buffer.from(incomplete)};
  await source.fill(original);
  await run.click();
  await get("cpu-stop").waitFor();
  await get("cpu-file").setInputFiles(file);
  await get("cpu-file-cancel").press("Escape");
  assert.equal(await source.inputValue(),original);
  assert.equal(await warning.count(),0);
  assert.equal(await get("cpu-stop").textContent(),"Halted");
  await get("cpu-file").setInputFiles(file);
  await get("cpu-file-confirm").click();
  assert.equal(await source.inputValue(),incomplete);
  await warning.waitFor({timeout:3000});
  assert.match(await warning.innerText(),/operand addresses/);
  assert.match(await warning.innerText(),/data words/);
  assert.match(await warning.innerText(),/memory layout/);
  assert.equal(await run.isDisabled(),true);
  assert.deepEqual(calls,[original]);
  await choice.press("Space");
  assert.equal(await choice.isChecked(),true);
  assert.equal(await run.isEnabled(),true);
  assert.deepEqual(calls,[original],"Acknowledging the notice must not run the file");
  await run.click();
  await get("cpu-stop").waitFor();
  assert.deepEqual(calls,[original,incomplete]);
  const changed=incomplete+"\n# classroom practice";
  await source.fill(changed);
  assert.equal(await choice.isChecked(),false);
  assert.equal(await run.isDisabled(),true);
  await choice.check();
  await page.reload();
  await get("nav-cpu").click();
  assert.equal(await source.inputValue(),changed);
  assert.equal(await choice.isChecked(),false,"Consent is never recovered with a draft");
  assert.equal(await run.isDisabled(),true);
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await warning.innerText(),/چیدمان اصلی حافظه/);
  assert.match(await warning.innerText(),/کلمه‌های دادهٔ اصلی/);
  assert.equal(await run.isDisabled(),true);
  const lookalike=original+"\n# Round-trip notice: history copied here.";
  await source.fill(lookalike);
  assert.equal(await warning.count(),0);
  assert.equal(await run.isEnabled(),true);
  assert.deepEqual(calls,[original,incomplete]);
 }finally{await browser?.close();server.kill();}
});

test("Reopened guided instructions keep their practice-only origin through reverse transfer and export",async()=>{
 const url="http://127.0.0.1:4307";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4307","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const note="# Round-trip notice: these instructions came from a guided sequence, not a single Mano microoperation.";
  const assembly="# Mano Studio\n# Guided sequence; not a single Mano instruction\n# MANO_SEQUENCE_DATA_STATE_ONLY\nCLA\nINC";
  await page.addInitScript(({note,assembly})=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_assembly"){
     if(args.source!==assembly)throw Error("Expected the original annotated draft");
     return {rtl:"AC ← 0\nAC ← AC + 1\n\n"+note,lines:[4,5],data_words:0,symbolic:false,layout_omitted:false};
    }
    if(command==="translate_rtl")return {assembly:"CLA\nINC",lines:[1,2],guidance:null};
    if(command==="save_export_file"){window.roundTripFile=args.content;return "guided-reopened.asm";}
    return {};
   }}};
  },{note,assembly});
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  await get("direction-reverse").click();
  await get("reverse-file").setInputFiles({name:"guided.asm",mimeType:"text/plain",buffer:Buffer.from(assembly)});
  await get("reverse-file-confirm").click();
  await get("reverse-convert").click();
  const inherited=get("reverse-inherited-notice");
  await inherited.waitFor();
  assert.match(await inherited.innerText(),/guided sequence, not a single Mano/);
  assert.equal(await get("reverse-data-note").count(),0);
  await get("reverse-transfer").click();
  await get("reverse-transfer-confirm").click();
  await get("rtl-convert").click();
  const notice=get("rtl-round-trip-notice");
  await notice.waitFor();
  assert.match(await notice.innerText(),/guided sequence/);
  assert.equal(await get("rtl-output").inputValue(),"CLA\nINC");
  assert.equal(await get("rtl-send-computer").isDisabled(),true);
  assert.equal(await get("rtl-classification").count(),0);
  await get("rtl-export").click();
  await page.waitForFunction(()=>window.roundTripFile!==undefined);
  assert.equal(await page.evaluate(()=>window.roundTripFile),"CLA\nINC\n\n"+note+"\n");
  await get("nav-cpu").click();
  await get("cpu-file").setInputFiles({name:"guided.asm",mimeType:"text/plain",buffer:Buffer.from(assembly)});
  await get("cpu-file-confirm").click();
  await get("cpu-incomplete-notice").waitFor();
  assert.match(await get("cpu-incomplete-notice").innerText(),/guided sequence/);
  assert.equal(await get("cpu-run").isDisabled(),true);
  await get("cpu-incomplete-choice").check();
  assert.equal(await get("cpu-run").isEnabled(),true);
  assert.equal(await get("cpu-clock").count(),0);
  await get("cpu-source").fill(assembly+"\n# newly edited");
  assert.equal(await get("cpu-run").isDisabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("Save source is independent of translation and preserves exact draft bytes",async()=>{
 const url="http://127.0.0.1:4239";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4239","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.sourceSaves=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="save_export_file"){window.sourceSaves.push(args);return await new Promise(resolve=>{window.finishSourceSave=resolve;});}
    if(command==="translate_rtl"||command==="translate_assembly")throw new Error("Unexpected translation");
    return {};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-rtl").click();await get("rtl-editor-toggle").click();
  const rtl="AC ← ?\n# incomplete";
  await get("rtl-source").fill(rtl);
  await get("rtl-save-source").click();
  await page.waitForFunction(()=>window.sourceSaves.length===1);
  assert.deepEqual(await page.evaluate(()=>window.sourceSaves[0]),{content:rtl,fileName:"program.rtl",format:"rtl"});
  assert.equal(await get("rtl-save-source").isDisabled(),true);
  assert.equal(await get("rtl-export").isDisabled(),true);
  await get("rtl-source").fill("AC ← 0");
  await page.evaluate(()=>window.finishSourceSave("old.rtl"));
  await get("rtl-save-source").waitFor();
  await page.waitForFunction(()=>!document.querySelector('[data-testid="rtl-save-source"]').disabled);
  assert.doesNotMatch(await get("rtl-status").innerText(),/old.rtl/);
  assert.equal(await get("rtl-source").inputValue(),"AC ← 0");
  await get("direction-reverse").click();
  const asm="BAD\n# draft";
  await get("reverse-source").fill(asm);
  await get("reverse-save-source").click();
  await page.waitForFunction(()=>window.sourceSaves.length===2);
  assert.deepEqual(await page.evaluate(()=>window.sourceSaves[1]),{content:asm,fileName:"program.asm",format:"asm"});
  await page.evaluate(()=>window.finishSourceSave(null));
  await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-status"]').textContent.includes("cancelled"));
  assert.equal(await get("reverse-source").inputValue(),asm);
  assert.equal(await get("reverse-output").inputValue(),"");
  await get("reverse-example").click();
  await get("reverse-file-cancel").waitFor();
  assert.equal(await get("reverse-save-source").isDisabled(),true);
  await get("reverse-file-cancel").click();
  await get("reverse-source").fill("");
  assert.equal(await get("reverse-save-source").isDisabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("Assembly conversion errors are announced and linked to the invalid source until it is edited",async()=>{
 const url="http://127.0.0.1:4307";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4307","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const invalid="ORG 100\nCLA\nNOTANOP\nHLT";
  await page.addInitScript(invalid=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_assembly"&&args.source===invalid)return new Promise((_,reject)=>{
     window.finishAssemblyError=()=>reject({line:3,column:1,code:"ASM_OPCODE",message:"Unknown named Basic Computer instruction"});
    });
    if(command==="translate_assembly"&&args.source==="ORG 100\nCLA\nHLT")return {rtl:"AC ← 0\nS ← 0",lines:[2,3],data_words:0,symbolic:true,layout_omitted:true};
    throw Error("Unexpected native request: "+command);
   }}};
  },invalid);
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  await get("direction-reverse").click();
  const panel=get("reverse-panel"),source=get("reverse-source"),jump=get("reverse-error");
  await source.fill(invalid);
  await source.press("Control+Enter");
  await page.waitForFunction(()=>typeof window.finishAssemblyError==="function");
  await page.evaluate(()=>window.finishAssemblyError());
  await jump.waitFor();
  assert.equal(await source.evaluate(el=>document.activeElement===el),true,"a late parser error must not move keyboard focus");
  assert.equal(await source.getAttribute("aria-invalid"),"true");
  const alert=panel.getByRole("alert");
  const descriptionId=await alert.getAttribute("id");
  assert.equal(descriptionId,"mano-asm-source-diagnostic");
  assert.deepEqual((await source.getAttribute("aria-describedby"))?.split(/\s+/),["mano-asm-numeric-input",descriptionId]);
  assert.ok(await page.locator("#mano-asm-numeric-input").isVisible());
  assert.match(await alert.textContent(),/Line 3.*ASM_OPCODE/);
  assert.equal(await get("reverse-export").isDisabled(),true);
  await jump.press("Enter");
  assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"NOTANOP");

  await get("reverse-file").setInputFiles({name:"invalid.asm",mimeType:"text/plain",buffer:Buffer.from([0])});
  await panel.getByRole("alert").filter({hasText:/SOURCE_FILE_BINARY/}).waitFor();
  assert.equal(await source.getAttribute("aria-invalid"),"true","a failed import does not make the current source diagnostic disappear");
  const preservedDescription=await page.evaluate(id=>document.getElementById(id)?.textContent,descriptionId);
  assert.match(preservedDescription,/Line 3.*ASM_OPCODE/);
  await source.fill("ORG 100\nCLA\nHLT");
  assert.equal(await source.getAttribute("aria-invalid"),null);
  assert.equal(await source.getAttribute("aria-describedby"),"mano-asm-numeric-input","editing clears only the diagnostic; numeric help remains");
  assert.equal(await alert.textContent(),"","the live region must clear without being replaced");
  await get("reverse-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="AC ← 0\nS ← 0");
  assert.equal(await get("reverse-export").isEnabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("Assembly document and engine failures do not invent an offending source line",async()=>{
 const url="http://127.0.0.1:4333";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4333","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({reducedMotion:"reduce"});
  page.setDefaultTimeout(10_000);
  const cases=[
   {source:"; comment only",code:"ASM_EMPTY",line:1,message:"No instructions provided",invalid:true,fa:/هیچ دستور اجرایی/},
   {source:"ORG 100\nDATA, DEC 5\nEND",code:"ASM_EMPTY",line:1,message:"No executable instruction provided",invalid:true,fa:/هیچ دستور اجرایی/},
   {source:"; represent an oversized input",code:"ASM_LIMIT",line:1,message:"Assembly input exceeds one MiB",invalid:true,fa:/اندازه ورودی/},
   {source:"ISZ I 100\n".repeat(6),mode:"timed",code:"ASM_RTL_LIMIT",line:4,split:true,message:"Generated RTL exceeds one MiB; split the listing",invalid:false,fa:/خروجی RTL از سقف/},
   {source:"CLA\nHLT",code:"RTL_INTERNAL",line:1,message:"The translation engine did not return a result.",invalid:false,fa:/موتور تبدیل نتیجه معتبر/},
  ];
  // Simulate native replies only. A separate exact Rust check exercises real over-limit documents.
  await page.addInitScript(cases=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="translate_assembly")return {};
    const item=cases.find(value=>value.source.replace(/\n$/,"")===args.source);
    if(!item||item.code==="RTL_INTERNAL")throw Error("Native bridge unavailable");
    throw {line:item.line,column:1,code:item.code,message:item.message};
   }}};
  },cases.map(({fa,...item})=>item));
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-rtl").click();
  await get("direction-reverse").click();
  const source=get("reverse-source"),message=get("reverse-error");
  for(const item of cases){
   await get("reverse-mode").selectOption(item.mode??"compact");
   // Compact fixtures exercise the presentation of native limit diagnostics.
   await source.fill(item.source.replace(/\n$/,""));
   await source.press("Control+Enter");
   await message.waitFor();
   assert.match(await message.textContent(),new RegExp(item.code));
   assert.doesNotMatch(await message.textContent(),/Line \d/);
   assert.equal(await message.evaluate(node=>node.tagName),item.split?"BUTTON":"P");
   if(item.split)assert.match(await message.textContent(),/^Split before line 4/);
   assert.equal(await source.getAttribute("aria-invalid"),item.invalid?"true":null);
   assert.equal(await source.evaluate(node=>node===document.activeElement),true);
   if(item.code!=="ASM_LIMIT")assert.equal(await get("reverse-save-source").isEnabled(),true);
   assert.equal(await get("reverse-export").isDisabled(),true);
   assert.equal(await get("reverse-transfer").isDisabled(),true);
   await page.getByRole("button",{name:"Settings",exact:true}).first().click();
   await page.getByRole("button",{name:"فارسی"}).click();
   await page.getByRole("button",{name:"پایان",exact:true}).click();
   assert.match(await message.textContent(),item.fa);
   if(item.split){
    assert.match(await message.textContent(),/^تقسیم پیش از خط 4/);
    await message.press("Enter");
    const selection=await source.evaluate(el=>[el.selectionStart,el.selectionEnd]);
    assert.deepEqual(selection,[30,30],"Focus the start of the actual split line without selecting valid code");
   }else assert.doesNotMatch(await message.textContent(),/خط [0-9۰-۹]/);
   await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
   await page.getByRole("button",{name:"English",exact:true}).click();
   await page.getByRole("button",{name:"Finish",exact:true}).click();
  }
 }finally{await browser?.close();server.kill();}
});

test("Forward Assembly export and Computer handoff respect their separate limits", async()=>{
 const url="http://127.0.0.1:4265";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4265","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.boundarySaves=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="save_export_file"){
     window.boundarySaves.push({format:args.format,size:new TextEncoder().encode(args.content).length,source:args.format==="rtl"?args.content:null});
     return "C:\\Classroom\\verified."+args.format;
    }
    if(command!=="translate_rtl")return {};
    // Synthetic expansion isolates output byte and handoff limits from input
    // size. The count annotation belongs to the single physical transfer row.
    const count=Number(args.source.split("# ")[1]);
    return {assembly:"BUN 000\n".repeat(count).slice(0,-1),lines:Array(count).fill(1),guidance:null};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  const source=get("rtl-source"),output=get("rtl-output"),handoff=get("rtl-send-computer"),save=get("rtl-export");
  async function convert(count){
   await source.fill("PC=0 # "+count);
   await get("rtl-convert").click();
   await page.waitForFunction(count=>document.querySelector('[data-testid="rtl-output"]')?.value?.length===count*8-1,count);
  }
  await convert(4096);
  assert.equal(await handoff.isEnabled(),true);
  assert.equal(await save.isEnabled(),true);
  await convert(4097);
  assert.equal(await handoff.isDisabled(),true,"A listing that does not fit memory must not be offered as a runnable draft");
  assert.match(await get("rtl-computer-word-limit").innerText(),/4096/);
  assert.equal(await save.isEnabled(),true,"The memory limit is not a file export limit");

  await convert(131072);
  assert.equal(await save.isEnabled(),true);
  await save.click();
  await page.waitForFunction(()=>window.boundarySaves.length===1);
  assert.deepEqual(await page.evaluate(()=>window.boundarySaves),[{format:"asm",size:1048576,source:null}]);

  await source.fill("PC=0 # 131072\n# Incomplete program listing: 1 data word not reproduced. Keep the original assembly to rebuild the complete program.");
  await get("rtl-convert").click();
  await get("rtl-round-trip-notice").waitFor();
  assert.equal(await save.isDisabled(),true,"Required notices must never be dropped to make an export fit");
  assert.match(await get("rtl-assembly-export-limit").innerText(),/one MiB/);
  assert.equal(await page.evaluate(()=>window.boundarySaves.length),1);

  await convert(131073);
  assert.equal(await save.isDisabled(),true);
  assert.match(await get("rtl-assembly-export-limit").innerText(),/one MiB/);
  assert.equal((await output.inputValue()).length,1048583,"The complete result remains available to inspect or copy");
  assert.equal(await source.inputValue(),"PC=0 # 131073");
  assert.equal(await source.getAttribute("aria-invalid"),null,"Output size is not a source syntax failure");
  await get("rtl-save-source").click();
  await page.waitForFunction(()=>window.boundarySaves.length===2);
  assert.equal((await page.evaluate(()=>window.boundarySaves))[1].source,"PC=0 # 131073");

  await convert(4096);
  assert.equal(await get("rtl-computer-word-limit").count(),0);
  assert.equal(await get("rtl-assembly-export-limit").count(),0);
  assert.equal(await handoff.isEnabled(),true);
  assert.equal(await save.isEnabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("Desktop actions respect the UTF-8 limit without losing oversized drafts",async()=>{
 const url="http://127.0.0.1:4334";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4334","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.draftRequests=[];
   window.processingRequests=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="save_export_file"){window.draftRequests.push(args);return args.fileName;}
    if(["translate_rtl","translate_assembly","trace_cpu"].includes(command)){
     window.processingRequests.push({command,bytes:new TextEncoder().encode(args.source).length});
     throw {line:1,column:1,code:"TEST_BOUNDARY",message:"Transport fixture"};
    }
    return {};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-rtl").click();await get("rtl-editor-toggle").click();
  const exact=("# "+"ش".repeat(126)+"\n\n").repeat(4096);
  assert.equal(Buffer.byteLength(exact),1024*1024);
  const larger=exact+"a";
  const fill=async(input,text)=>input.evaluate((element,text)=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(element,text);
   element.dispatchEvent(new Event("input",{bubbles:true}));
  },text);
  for(const [kind,id,format,action,command,index] of [["rtl","rtl","rtl","convert","translate_rtl",0],["asm","reverse","asm","convert","translate_assembly",1],["cpu","cpu","asm","run","trace_cpu",2]]){
   if(kind==="asm")await get("direction-reverse").click();
   if(kind==="cpu")await get("nav-cpu").click();
   const input=get(id+"-source"), save=get(id+"-save-source"), process=get(id+"-"+action);
   await fill(input,larger);
   assert.equal(await save.isDisabled(),true,kind+" cannot offer a native source save that must fail");
   assert.equal(await process.isDisabled(),true,kind+" cannot offer a processing request beyond the native byte limit");
   const warning=get("source-recovery-"+kind);
   assert.equal(await warning.getAttribute("role"),"status");
   assert.match(await warning.innerText(),/1 MiB.*Copy the text/);
   const warningId=await warning.getAttribute("id");
   assert.equal(await save.getAttribute("aria-describedby"),warningId);
   assert.ok((await process.getAttribute("aria-describedby"))?.split(/\s+/).includes(warningId));
   if(kind!=="cpu")await input.press("Control+Enter");
   if(kind==="rtl"){
    await get("rtl-editor-toggle").click();
    const monaco=page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
    await monaco.waitFor();
    await monaco.press("Control+Enter");
    await get("rtl-editor-toggle").click();
   }
   assert.equal(await page.evaluate(()=>window.processingRequests.length),index,"shortcuts must not send oversized source");
   assert.equal(await input.getAttribute("aria-invalid"),null,"document size is not a syntax error");
   assert.ok(await input.evaluate((element,larger)=>element.value===larger,larger));
   assert.equal(await page.evaluate(()=>window.draftRequests.length),index);
   await fill(input,exact);
   assert.equal(await process.isEnabled(),true);
   await process.click();
   await page.waitForFunction(count=>window.processingRequests.length===count,index+1);
   assert.deepEqual(await page.evaluate(i=>window.processingRequests[i],index),{command,bytes:1024*1024});
   await page.waitForFunction(id=>!document.querySelector('[data-testid="'+id+'-save-source"]').disabled,id);
   assert.equal(await save.isEnabled(),true);
   await save.click();
   await page.waitForFunction(count=>window.draftRequests.length===count,index+1);
   const request=await page.evaluate(index=>window.draftRequests[index],index);
   assert.equal(request.format,format);
   assert.ok(request.content===exact,"an exact-size source is saved with no byte added");
  }

  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  await fill(get("cpu-source"),larger);
  assert.match(await get("source-recovery-cpu").innerText(),/سقف تبدیل یا اجرا.*۱ مِبی‌بایت/);
  assert.equal(await get("cpu-run").isDisabled(),true);
  assert.equal(await page.evaluate(()=>window.processingRequests.length),3);

  const web=await browser.newPage();
  await web.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   const make=URL.createObjectURL;
   URL.createObjectURL=function(blob){window.sourceBackup=blob.text();return make.call(this,blob);};
  });
  const w=id=>web.getByTestId(id);
  await web.goto(url);await w("nav-rtl").click();await w("direction-reverse").click();
  await fill(w("reverse-source"),larger);
  await w("source-recovery-asm").waitFor();
  assert.match(await w("source-recovery-asm").innerText(),/Draft recovery is limited/);
  assert.equal(await w("reverse-save-source").isEnabled(),true);
  const downloaded=web.waitForEvent("download");
  await w("reverse-save-source").click();
  assert.equal((await downloaded).suggestedFilename(),"program.asm");
  assert.ok(await web.evaluate(async expected=>await window.sourceBackup===expected,larger),"the browser backup preserves oversized source");
 }finally{await browser?.close();server.kill();}
});

test("Full program reverse mode transfers preserved layout and data to CPU with consent in both languages",async()=>{
 const url="http://127.0.0.1:4280";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4280","--strictPort"],{stdio:"ignore"});
 const source="ORG 100\nHLT\nORG 300\nHEX 7000\nEND";
 const rtl="MANO-PROGRAM 1\nENTRY 100\nWORD 100 7001\nD7 I' T3: S ← 0, SC ← 0\nDATA 300 7000\nEND-PROGRAM";
 const program={entry:256,words:2,data_words:1};
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,source,rtl,program})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.programCalls=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_assembly"){window.programCalls.push({command,args});return {rtl,lines:[2],data_words:0,symbolic:true,layout_omitted:false,program};}
      if(command==="translate_rtl"){window.programCalls.push({command,args});return {assembly:source,lines:[3],guidance:null,program};}
      if(command==="trace_cpu"){window.programCalls.push({command,args});return {};}
      return {};
     }}};
    },{lang,source,rtl,program});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 0");
    await get("direction-reverse").click();await get("reverse-source").fill(source);
    await get("reverse-mode").selectOption("program");await get("reverse-convert").click();
    await get("reverse-program-info").waitFor();
    assert.match(await get("reverse-program-info").textContent(),/ENTRY 100/);
    assert.equal(await get("reverse-output").inputValue(),rtl);
    assert.equal(await get("reverse-data-note").count(),0);
    await get("reverse-transfer").click();await get("reverse-transfer-cancel").click();
    assert.equal(await get("rtl-source").inputValue(),"AC ← 0");
    await get("direction-reverse").click();await get("reverse-transfer").click();await get("reverse-transfer-confirm").click();
    assert.equal(await get("rtl-mode").inputValue(),"auto");
    await get("rtl-convert").click();await get("rtl-program-info").waitFor();
    assert.equal(await get("rtl-output").inputValue(),source);
    assert.equal(await get("rtl-round-trip-notice").count(),0);
    await get("rtl-send-computer").click();await get("cpu-rtl-confirm").waitFor();await get("cpu-rtl-confirm").click();
    assert.equal(await get("cpu-source").inputValue(),source);assert.equal(await get("cpu-clock").count(),0);
    assert.deepEqual(await page.evaluate(()=>window.programCalls),[{command:"translate_assembly",args:{source,mode:"program"}},{command:"translate_rtl",args:{source:rtl,mode:"auto"}}]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
