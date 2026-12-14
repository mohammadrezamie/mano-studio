import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Both translators copy complete annotated output and handle clipboard denial and stale results",async()=>{
 const url="http://127.0.0.1:4318";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4318","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.copies=[];window.saves=[];window.clipMode="ok";window.clipboardValue=null;
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{
      window.copies.push(text);
      if(window.clipMode==="deny")throw Error("denied");
      if(window.clipMode==="defer")await new Promise((resolve,reject)=>{window.finishCopy=resolve;window.failCopy=()=>reject(Error("denied"));});
      window.clipboardValue=text;
     }}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl")return args.mode==="guided"?{assembly:"CLA\nINC",lines:[1,1],guidance:"MANO_SEQUENCE_DATA_STATE_ONLY"}:{assembly:"HLT",lines:[1],guidance:null};
      if(command==="translate_assembly")return {rtl:"# Round-trip notice: the original memory layout is not reproduced.\nS ← 0",lines:[1],data_words:0,symbolic:true,layout_omitted:true};
      if(command==="save_export_file"){window.saves.push(args.content);return "review";}
      if(command==="update_center_status")return {app_version:"1.1.0-beta.3",installed_channel:"beta",target:"windows-x86_64-nsis",supported:true,updater_configured:false,package_qualified:false,automatic_checks_enabled:false};
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 1");await get("rtl-mode").selectOption("guided");await get("rtl-convert").click();
    await get("rtl-copy-output").waitFor();
    await get("rtl-copy-output").click();
    await page.waitForFunction(()=>window.copies.length===1);
    await get("rtl-export-guided").click();await page.waitForFunction(()=>window.saves.length===1);
    const copied=await page.evaluate(()=>window.copies[0]);
    assert.equal(copied,await page.evaluate(()=>window.saves[0]));
    assert.ok(copied.startsWith("# Mano Studio\n"));assert.match(copied,/# MANO_SEQUENCE_DATA_STATE_ONLY/);
    assert.ok(copied.includes(lang==="fa"?"# توالی راهنما؛ خارج از دستور مستقل مانو":"# Guided sequence; not a single Mano instruction"));
    assert.ok(copied.endsWith("CLA\nINC\n"));
    await page.evaluate(()=>{window.clipMode="deny";});
    await get("rtl-copy-output").click();await get("rtl-copy-fallback").waitFor();
    assert.equal(await get("rtl-copy-fallback").inputValue(),copied);
    await get("rtl-copy-fallback").focus();assert.deepEqual(await get("rtl-copy-fallback").evaluate(el=>[el.selectionStart,el.selectionEnd]),[0,copied.length]);
    await get("rtl-source").fill("# Round-trip notice: the original memory layout is not reproduced.\nS ← 0");
    assert.equal(await get("rtl-copy-output").count(),0);
    await get("rtl-mode").selectOption("auto");await get("rtl-convert").click();await get("rtl-copy-output").waitFor();
    await page.evaluate(()=>{window.clipMode="defer";});
    const rtlKeyboard=get("rtl-copy-output");
    await rtlKeyboard.focus();await page.keyboard.press("Enter");
    await page.waitForFunction(()=>typeof window.finishCopy==="function");
    assert.equal(await rtlKeyboard.isDisabled(),true);
    assert.equal(await rtlKeyboard.evaluate(el=>document.activeElement===el),true,"Pending clipboard must not eject focus");
    const countBeforeRepeat=await page.evaluate(()=>window.copies.length);
    await page.keyboard.press("Enter");await page.keyboard.press("Space");
    await rtlKeyboard.dispatchEvent("click");
    assert.equal(await page.evaluate(()=>window.copies.length),countBeforeRepeat,"Pending clipboard must suppress duplicate keyboard and click activation");
    assert.match(await page.evaluate(()=>window.copies.at(-1)),/# Round-trip notice: the original memory layout is not reproduced\./);
    await get("rtl-source").fill("S ← 0");
    assert.equal(await get("rtl-copy-status").count(),0);
    await get("rtl-convert").click();await get("rtl-copy-output").waitFor();
    const newerCopy=get("rtl-copy-output");
    assert.equal(await newerCopy.getAttribute("aria-disabled"),"true","A rebuilt result must not race an older in-flight clipboard write");
    assert.match(await get("rtl-copy-status").innerText(),lang==="fa"?/تا پایان/:/Wait for/);
    await newerCopy.focus();await page.keyboard.press("Enter");await newerCopy.dispatchEvent("click");
    assert.equal(await page.evaluate(()=>window.copies.length),countBeforeRepeat);
    await page.evaluate(()=>{window.finishCopy();window.clipMode="ok";});
    await page.waitForFunction(()=>!document.querySelector('[data-testid="rtl-copy-output"]')?.hasAttribute("aria-disabled"));
    assert.equal(await get("rtl-copy-status").innerText(),"");
    assert.equal(await newerCopy.evaluate(el=>document.activeElement===el),true);
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.clipboardValue==="HLT\n");
    await get("rtl-example").click();await get("rtl-example-cancel").waitFor();assert.equal(await get("rtl-copy-output").isDisabled(),true);
    await get("rtl-example-cancel").click();
    await get("direction-reverse").click();await get("reverse-source").fill("HLT");await get("reverse-convert").click();
    await get("reverse-copy-output").waitFor();await get("reverse-copy-output").click();
    await page.waitForFunction(()=>window.copies.at(-1)?.startsWith("# Round-trip notice"));
    await get("reverse-export").click();await page.waitForFunction(()=>window.saves.length===2);
    assert.equal(await page.evaluate(()=>window.copies.at(-1)),await page.evaluate(()=>window.saves.at(-1)));
    assert.equal(await page.evaluate(()=>window.copies.at(-1)),"# Round-trip notice: the original memory layout is not reproduced.\nS ← 0\n");
    await page.evaluate(()=>{window.clipMode="deny";});await get("reverse-copy-output").click();await get("reverse-copy-fallback").waitFor();
    assert.equal(await get("reverse-copy-fallback").inputValue(),await page.evaluate(()=>window.saves.at(-1)));
    const reverseKeyboard=get("reverse-copy-output");
    await page.evaluate(()=>{window.clipMode="defer";window.failCopy=null;});
    await reverseKeyboard.focus();await page.keyboard.press("Space");
    await page.waitForFunction(()=>typeof window.failCopy==="function");
    assert.equal(await reverseKeyboard.evaluate(el=>document.activeElement===el),true);
    assert.equal(await get("reverse-copy-fallback").count(),0,"A pending write must reset the previous fallback");
    await page.evaluate(()=>window.failCopy());
    await get("reverse-copy-fallback").waitFor();
    assert.equal(await reverseKeyboard.evaluate(el=>document.activeElement===el),true,"Denial must leave focus in the current flow");
    await page.keyboard.press("Tab");
    assert.equal(await get("reverse-copy-fallback").evaluate(el=>document.activeElement===el),true);
    const fallback=await get("reverse-copy-fallback").inputValue();
    assert.deepEqual(await get("reverse-copy-fallback").evaluate(el=>[el.selectionStart,el.selectionEnd]),[0,fallback.length]);
    await page.evaluate(()=>{window.clipMode="defer";window.finishCopy=null;});
    await reverseKeyboard.focus();await page.keyboard.press("Enter");
    await page.waitForFunction(()=>typeof window.finishCopy==="function");
    await get("direction-forward").click();
    const acrossCopyCount=await page.evaluate(()=>window.copies.length);
    assert.equal(await get("rtl-copy-output").getAttribute("aria-disabled"),"true","A different translator must wait for the pending write");
    await get("rtl-copy-output").focus();await page.keyboard.press("Space");await get("rtl-copy-output").dispatchEvent("click");
    assert.equal(await page.evaluate(()=>window.copies.length),acrossCopyCount);
    await get("rtl-convert").focus();
    assert.equal(await get("rtl-convert").evaluate(el=>document.activeElement===el),true);
    await page.evaluate(async()=>{window.clipMode="ok";window.finishCopy();await new Promise(resolve=>requestAnimationFrame(resolve));});
    assert.equal(await get("rtl-convert").evaluate(el=>document.activeElement===el),true,"Late copy completion must not steal focus");
    await get("direction-reverse").click();
    assert.equal(await get("reverse-copy-status").innerText(),"");
    assert.equal(await get("reverse-copy-fallback").count(),0);
    await get("direction-forward").click();
    await get("rtl-copy-output").click();
    await page.waitForFunction(()=>window.clipboardValue==="HLT\n");
    assert.equal(await page.evaluate(()=>window.copies.length),acrossCopyCount+1);

    // A copy in the dialog owns the write even after the dialog is closed.
    await page.getByRole("button",{name:lang==="fa"?"به‌روزرسانی‌ها":"Updates",exact:true}).click();
    const updateCopy=get("update-manual-copy");
    await updateCopy.waitFor();
    await page.evaluate(()=>{window.finishCopy=null;window.clipMode="defer";});
    await updateCopy.press("Enter");
    await page.waitForFunction(()=>typeof window.finishCopy==="function");
    const updateCount=await page.evaluate(()=>window.copies.length);
    await page.getByRole("button",{name:lang==="fa"?"بستن مرکز به‌روزرسانی":"Close Update Center",exact:true}).first().click();
    assert.equal(await get("rtl-copy-output").getAttribute("aria-disabled"),"true");
    await get("rtl-copy-output").dispatchEvent("click");
    assert.equal(await page.evaluate(()=>window.copies.length),updateCount);
    await page.evaluate(()=>{window.clipMode="ok";window.finishCopy();});
    await get("rtl-copy-output").click();
    await page.waitForFunction(()=>window.clipboardValue==="HLT\n");
    assert.equal(await page.evaluate(()=>window.copies.length),updateCount+1);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
