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

test("Overfull timed steps identify the offending row in both classroom languages",async()=>{
 const url="http://127.0.0.1:4295";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4295","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const valid="T3: AC ← 0, SC ← 0";
  const invalid="T3: SC ← 0, AC ← SHR AC, AC(15) ← E\nT3: E ← AC(0), AC ← AC + 1";
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   await page.addInitScript(({lang,valid,invalid})=>{
    localStorage.setItem("mano.lang",lang);
    localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_rtl"&&args.mode==="timed"){
      if(args.source===valid)return {assembly:"CLA",lines:[1],guidance:null};
      if(args.source===invalid)throw {line:2,column:1,code:"RTL_TRANSFER_LIMIT",message:"This timing step has more simultaneous transfers than any supported Mano step"};
     }
     throw Error("Unexpected native request: "+command);
    }}};
   },{lang,valid,invalid});
   await page.goto(url);
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("rtl-editor-toggle").click();
   await page.getByTestId("rtl-mode").selectOption("timed");
   const source=page.getByTestId("rtl-source");
   const convert=page.getByTestId("rtl-convert");
   await source.fill(valid);
   await convert.click();
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
   await source.fill(invalid);
   await convert.click();
   const error=page.getByTestId("rtl-error");
   await error.waitFor();
   assert.match(await error.textContent(),lang==="en"?/Line 2.*RTL_TRANSFER_LIMIT.*more simultaneous transfers/:/خط 2.*RTL_TRANSFER_LIMIT.*ریزعملیات هم‌زمان/);
   assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
   assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
   await error.press("Enter");
   assert.equal(await source.evaluate(element=>element.selectionStart),invalid.indexOf("\n")+1);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Settings keeps keyboard focus inside and returns it to either opener",async()=>{
 const url="http://127.0.0.1:4296";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4296","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  const editor=page.getByTestId("rtl-source");
  await editor.fill("AC ← 0");
  const openers=page.getByRole("button",{name:"Settings",exact:true});
  assert.equal(await openers.count(),2);
  const dialog=page.getByRole("dialog",{name:"Settings",exact:true});
  const first=dialog.getByRole("button",{name:"English",exact:true});
  const last=dialog.getByRole("button",{name:"Finish",exact:true});
  const focused=locator=>locator.evaluate(el=>document.activeElement===el);
  for(const [index,closeWithEscape] of [[0,true],[1,false]]){
   const opener=openers.nth(index);
   await opener.focus();
   await page.keyboard.press("Enter");
   await dialog.waitFor();
   assert.equal(await focused(last),true);
   await page.keyboard.press("Tab");
   assert.equal(await focused(first),true,"Tab from Finish must wrap to the first dialog control");
   await page.keyboard.press("Shift+Tab");
   assert.equal(await focused(last),true,"Shift+Tab from the first control must wrap to Finish");
   assert.equal(await page.locator("main").evaluate(el=>el.inert),true);
   if(closeWithEscape)await page.keyboard.press("Escape");else await page.keyboard.press("Enter");
   await dialog.waitFor({state:"detached"});
   assert.equal(await focused(opener),true,"focus must return to the opener that launched Settings");
   assert.equal(await page.locator("main").evaluate(el=>el.inert),false);
   assert.equal(await editor.inputValue(),"AC ← 0");
  }
 }finally{await browser?.close();server.kill();}
});

test("Switching RTL views keeps the chosen text and selects it for the next edit",async()=>{
 const url="http://127.0.0.1:4297";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4297","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  const editor=get("rtl-monaco"), input=editor.locator("textarea.inputarea");
  const plain=get("rtl-source"),toggle=get("rtl-editor-toggle");
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  await input.focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("# classroom 🔬\nAC ← M[100]");
  await page.keyboard.press("Control+End");
  await page.keyboard.press("ArrowLeft");
  for(let i=0;i<3;i++)await page.keyboard.press("Shift+ArrowLeft");
  await toggle.press("Enter");
  const snapshot=await plain.evaluate(el=>({selection:el.value.slice(el.selectionStart,el.selectionEnd),
   direction:el.selectionDirection,focused:el===document.activeElement}));
  assert.deepEqual(snapshot,{selection:"100",direction:"backward",focused:true});

  await page.keyboard.insertText("123");
  assert.equal(await plain.inputValue(),"# classroom 🔬\nAC ← M[123]");
  await plain.evaluate(el=>{const start=el.value.indexOf("123");el.setSelectionRange(start,start+3,"backward");});
  await toggle.press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"]')?.contains(document.activeElement));
  await page.keyboard.insertText("456");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("M[456]"));
  await toggle.press("Enter");
  assert.equal(await plain.inputValue(),"# classroom 🔬\nAC ← M[456]");
  // An initial marker belongs to the editable selection in either view.
  await plain.fill("\uFEFF# classroom 🔬\nAC ← M[100]");
  await plain.evaluate(el=>{const start=el.value.indexOf("100");el.setSelectionRange(start,start+3,"forward");});
  await toggle.press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"]')?.contains(document.activeElement));
  await page.keyboard.insertText("789");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("M[789]"));
  await toggle.press("Enter");
  assert.equal(await plain.inputValue(),"\uFEFF# classroom 🔬\nAC ← M[789]");
  await toggle.press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"]')?.contains(document.activeElement));
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("AC ← 0");
  await toggle.press("Enter");
  assert.equal(await plain.inputValue(),"AC ← 0","whole-draft replacement must not leave a hidden marker");


 }finally{await browser?.close();server.kill();}
});

test("RTL digit keys insert ASCII operands in both editors and languages",async()=>{
 const url="http://127.0.0.1:4293";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4293","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="translate_rtl")return null;
      if(args.source!=="IEN ← 1; AC ← M[100]")throw {code:"RTL_SYNTAX",line:1,column:1,message:"Unexpected source"};
      return {assembly:"ION\nLDA 100",lines:[1,1],guidance:null};
     }}};
    },lang);
    await page.goto(url);
    const get=id=>page.getByTestId(id);
    await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    const source=get("rtl-source");
    await source.fill("IEN ← ?; AC ← M[?00]");
    await source.evaluate(el=>{el.focus();const start=el.value.indexOf("?");el.setSelectionRange(start,start+1);});
    await get("rtl-pad-toggle").click();
    const heading=page.getByRole("heading",{name:lang==="fa"?"رقم‌های انگلیسی":"Digits (0–9)"});
    await heading.waitFor({timeout:3000});
    const keys=heading.locator("..");
    assert.deepEqual(await keys.getByRole("button").allTextContents(),Array.from("0123456789"));
    const one=keys.getByRole("button",{name:"1",exact:true});
    await one.press("Enter");
    assert.equal(await source.inputValue(),"IEN ← 1; AC ← M[?00]");
    assert.equal(await one.evaluate(el=>el===document.activeElement),true);
    await source.evaluate(el=>{el.focus();const start=el.value.indexOf("?");el.setSelectionRange(start,start+1);});
    await get("rtl-editor-toggle").click();
    const monaco=get("rtl-monaco");
    await monaco.locator("textarea.inputarea").waitFor();
    await one.click();
    assert.equal(await monaco.locator("textarea.inputarea").evaluate(el=>el===document.activeElement),true);
    await get("rtl-editor-toggle").click();
    assert.equal(await source.inputValue(),"IEN ← 1; AC ← M[100]");
    await get("rtl-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="ION\nLDA 100");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("RTL diagnostics announce the source problem and do not invent a line after a bridge failure",async()=>{
 const url="http://127.0.0.1:4337";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const invalid="T3: SC ← 0, AC ← SHR AC, AC(15) ← E\nT3: E ← AC(0), AC ← AC + 1";
  const valid="T3: AC ← 0, SC ← 0";
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({reducedMotion:"reduce"});
   page.setDefaultTimeout(10_000);
   await page.addInitScript(({lang,valid,invalid})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_rtl"&&args.mode==="timed"&&args.source===invalid)return new Promise((_,reject)=>{
      window.finishRtlFailure=()=>reject({line:2,column:1,code:"RTL_TRANSFER_LIMIT",message:"This timing step has more simultaneous transfers than any supported Mano step"});
     });
     if(command==="translate_rtl"&&args.source==="# representative limit response")throw {line:1,column:1,code:"RTL_LIMIT",message:"RTL input exceeds one MiB"};
     if(command==="translate_rtl"&&args.source===valid&&!window.failRtlBridge)return {assembly:"CLA",lines:[1],guidance:null};
     throw Error("Native bridge unavailable");
    }}};
   },{lang,valid,invalid});
   await page.goto(url);
   const get=id=>page.getByTestId(id);
   await get("nav-rtl").click();
   await get("rtl-editor-toggle").click();
   await get("rtl-mode").selectOption("timed");
   const panel=get("rtl-panel"),source=get("rtl-source"),message=get("rtl-error");
   await source.fill(invalid);
   await source.press("Control+Enter");
   await page.waitForFunction(()=>typeof window.finishRtlFailure==="function");
   await page.evaluate(()=>window.finishRtlFailure());
   await message.waitFor();
   assert.equal(await source.getAttribute("aria-invalid"),"true");
   const describedBy=await source.getAttribute("aria-describedby");
   assert.ok(describedBy);
   const notice=panel.locator('[role="alert"][id="'+describedBy+'"]');
   assert.match(await notice.textContent(),lang==="en"?/Line 2.*RTL_TRANSFER_LIMIT.*more simultaneous transfers/:/خط 2.*RTL_TRANSFER_LIMIT.*ریزعملیات هم‌زمان/);
   assert.equal(await source.evaluate(node=>node===document.activeElement),true);
   assert.equal(await get("rtl-export").isDisabled(),true);
   await message.press("Enter");
   assert.equal(await source.evaluate(el=>el.selectionStart),invalid.indexOf("\n")+1);

   await get("rtl-file-input").setInputFiles({name:"broken.rtl",mimeType:"text/plain",buffer:Buffer.from([0])});
   await panel.getByRole("alert").filter({hasText:"SOURCE_FILE_BINARY"}).waitFor();
   assert.equal(await source.getAttribute("aria-describedby"),describedBy,"A rejected file must not erase the existing source diagnostic");
   assert.match(await notice.textContent(),/RTL_TRANSFER_LIMIT/);
   await source.fill(valid);
   assert.equal(await source.getAttribute("aria-describedby"),null);
   assert.equal(await notice.textContent(),"","Clear the same live region when the source changes");
   await page.evaluate(()=>window.failRtlBridge=true);
   await source.press("Control+Enter");
   await message.waitFor();
   assert.match(await notice.textContent(),/RTL_INTERNAL/);
   assert.doesNotMatch(await message.textContent(),/Line \d|خط [0-9۰-۹]/);
   assert.equal(await message.evaluate(node=>node.tagName),"P");
   assert.equal(await source.getAttribute("aria-invalid"),null);
   assert.equal(await source.evaluate(node=>node===document.activeElement),true);
   await get("rtl-editor-toggle").click();
   await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
   assert.match(await notice.textContent(),/RTL_INTERNAL/,"The shared alert remains available in the advanced editor");
   assert.equal(await get("rtl-monaco").locator(".squiggly-error").count(),0,"A bridge failure must not mark the code");
   await get("rtl-editor-toggle").click();
   await source.fill("# representative limit response");
   await source.press("Control+Enter");
   await message.waitFor();
   assert.match(await notice.textContent(),/RTL_LIMIT/);
   assert.doesNotMatch(await message.textContent(),/Line \d|خط [0-9۰-۹]/);
   assert.equal(await message.evaluate(node=>node.tagName),"P");
   assert.equal(await source.getAttribute("aria-invalid"),"true");
   await source.fill(valid);
   await page.evaluate(()=>window.failRtlBridge=false);
   await source.press("Control+Enter");
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
   assert.equal(await notice.textContent(),"");
   assert.equal(await get("rtl-export").isEnabled(),true);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("A saved plain RTL editor starts without loading Monaco and keeps the full draft",async()=>{
 const url="http://127.0.0.1:4298";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4298","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const key="mano.rtl.editor";
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({reducedMotion:"reduce",serviceWorkers:"block"});
   const external=[],errors=[],advancedChunks=new Set();
   context.on("request",request=>{
    const location=new URL(request.url());
    if(location.origin===url&&/\/assets\/MonacoRtl-[^/]+\.js$/.test(location.pathname))advancedChunks.add(location.pathname);
   });
   await context.route(location=>["http:","https:"].includes(location.protocol)&&location.origin!==url,route=>{
    external.push(new URL(route.request().url()).origin);return route.abort();
   });
   const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(({lang,key})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    if(localStorage.getItem(key)===null)localStorage.setItem(key,"plain");
   },{lang,key});
   const get=id=>page.getByTestId(id),plain=get("rtl-source"),advanced=get("rtl-monaco"),toggle=get("rtl-editor-toggle");
   await page.goto(url);await get("nav-rtl").press("Enter");
   await plain.waitFor({timeout:4500});
   await plain.fill("\uFEFF# classroom 🔬\nAC ← M[100]");
   await page.waitForLoadState("networkidle");
   assert.equal(await advanced.count(),0,"Initial plain mode must not instantiate the advanced editor");
   assert.equal(advancedChunks.size,0,"Initial plain mode must not load the advanced JavaScript");
   await get("direction-reverse").press("Enter");await get("direction-forward").press("Enter");
   assert.equal(await plain.inputValue(),"\uFEFF# classroom 🔬\nAC ← M[100]");
   assert.equal(advancedChunks.size,0);
   await plain.evaluate(el=>{const at=el.value.indexOf("100");el.setSelectionRange(at,at+3,"backward");});
   await toggle.press("Enter");
   await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"]')?.contains(document.activeElement));
   assert(advancedChunks.size>0,"Explicitly opening Monaco must load the actual advanced editor");
   await page.keyboard.insertText("123");
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("M[123]"));
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),"monaco");
   await toggle.press("Enter");
   assert.equal(await plain.inputValue(),"\uFEFF# classroom 🔬\nAC ← M[123]");
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),"plain");
   advancedChunks.clear();
   await page.reload();await get("nav-rtl").press("Enter");
   await plain.waitFor();
   assert.equal(await plain.inputValue(),"\uFEFF# classroom 🔬\nAC ← M[123]");
   await page.waitForLoadState("networkidle");
   assert.equal(await advanced.count(),0);
   assert.equal(advancedChunks.size,0);

   // A storage rejection only affects persistence, not the current workspace.
   await page.evaluate(k=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
     if(name===k)throw new DOMException("Test preference storage is full","QuotaExceededError");
     return save.apply(this,[name,value]);
    };
   },key);
   await toggle.press("Enter");
   await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("M[123]"));
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),"plain");
   await toggle.press("Enter");
   assert.equal(await plain.inputValue(),"\uFEFF# classroom 🔬\nAC ← M[123]");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});
