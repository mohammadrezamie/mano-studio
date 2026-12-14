import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Classroom overlays isolate the workspace, contain focus and restore their opener in both locales",async()=>{
 const port=46618,origin="http://127.0.0.1:"+port;
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);
    const background=page.locator('[data-workbench="react"] > :is(header,main,footer)');
    const focused=locator=>locator.evaluate(el=>document.activeElement===el);
    const locked=async expected=>{
     assert.equal(await background.count(),3);
     assert.equal(await background.evaluateAll((els,expected)=>els.every(el=>el.inert===expected&&(expected?el.getAttribute("aria-hidden")==="true":!el.hasAttribute("aria-hidden"))),expected),true);
    };
    const about=page.getByTestId("nav-about"),close=page.getByTestId("about-close");
    await about.click();await close.waitFor();await locked(true);
    assert.equal(await focused(close),true);
    await page.keyboard.press("Tab");assert.equal(await focused(close),true);
    await page.keyboard.press("Shift+Tab");assert.equal(await focused(close),true);
    await page.getByTestId("nav-rtl").evaluate(el=>el.focus());
    assert.equal(await focused(close),true);
    await page.keyboard.press("Escape");await close.waitFor({state:"detached"});
    await locked(false);assert.equal(await focused(about),true);
    const help=page.getByTestId("nav-help"),next=page.getByTestId("tour-next"),skip=page.getByTestId("startup-tour-skip");
    await help.click();await next.waitFor();await locked(true);
    assert.equal(await focused(next),true);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim().startsWith("English")),true);
    await page.keyboard.press("Shift+Tab");assert.equal(await focused(next),true);
    await next.click();await next.click();await next.click();
    assert.equal(await focused(next),true);
    await page.keyboard.press("Tab");assert.equal(await focused(skip),true);
    await page.keyboard.press("Shift+Tab");assert.equal(await focused(next),true);
    await page.keyboard.press("Escape");await next.waitFor({state:"detached"});
    await locked(false);assert.equal(await focused(help),true);
    const settings=page.locator("header .headerEnd").getByRole("button",{name:lang==="fa"?"تنظیمات":"Settings",exact:true});
    await settings.click();
    const modal=page.getByRole("dialog",{name:lang==="fa"?"تنظیمات":"Settings",exact:true});
    await modal.waitFor();await locked(true);
    const controls=modal.locator("button:not(:disabled),input:not(:disabled)");
    const first=controls.first(),last=controls.last();
    assert.equal(await focused(last),true);
    await page.keyboard.press("Tab");assert.equal(await focused(first),true);
    await page.keyboard.press("Shift+Tab");assert.equal(await focused(last),true);
    await page.keyboard.press("Escape");await modal.waitFor({state:"detached"});
    await locked(false);assert.equal(await focused(settings),true);
    await about.click();await close.click();await locked(false);assert.equal(await focused(about),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
