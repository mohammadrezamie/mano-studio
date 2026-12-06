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
