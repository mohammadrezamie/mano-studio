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
