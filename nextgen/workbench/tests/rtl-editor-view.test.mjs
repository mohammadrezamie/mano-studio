import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Switching RTL editor views preserves Monaco Undo until the plain draft changes",async()=>{
 const url="http://127.0.0.1:4294";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4294","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  const editor=page.getByTestId("rtl-monaco"), input=editor.locator("textarea.inputarea");
  const plain=page.getByTestId("rtl-source"), toggle=page.getByTestId("rtl-editor-toggle");
  const lines=editor.locator(".view-lines");
  const text=async expected=>page.waitForFunction(value=>
   document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"")===value,expected,{timeout:3500});
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("100"));
  const original=(await lines.textContent()).replace(/\s/g,"");
  const replaceWithKeystroke=async key=>{
   await input.focus();
   await page.keyboard.press("Control+a");
   await page.keyboard.press(key);
   await text(key);
  };
  await replaceWithKeystroke("s");
  await toggle.click();
  assert.equal(await plain.inputValue(),"s");
  assert.equal(await editor.isVisible(),false);
  assert.equal(await page.getByRole("textbox",{name:"RTL source",exact:true}).count(),1,"only the active editor is exposed");
  await page.getByText("RTL source",{exact:true}).click();
  assert.equal(await plain.evaluate(element=>element===document.activeElement),true,"the visible label focuses the plain editor");
  await toggle.click();
  await text("s");
  await input.focus();
  await page.keyboard.press("Control+z");
  await text(original);

  await replaceWithKeystroke("e");
  await toggle.click();
  await plain.fill("AC ← 0");
  await toggle.click();
  await text("AC←0");
  await input.focus();
  await page.keyboard.press("Control+z");
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal((await lines.textContent()).replace(/\s/g,""),"AC←0","Undo cannot revive an earlier source after a plain edit");
 }finally{await browser?.close();server.kill();}
});
