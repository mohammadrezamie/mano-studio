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
    if(command==="translate_assembly")return {rtl:"AC \u2190 0",lines:[1],data_words:0,symbolic:false};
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
   window.__TAURI__={core:{invoke:async command=>command==="translate_assembly"?{rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false}:{}}};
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
