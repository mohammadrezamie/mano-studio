import "./academy-discovery.test.mjs";
import "./translation-submit-focus.test.mjs";
import "./saved-project-source-handoff.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,readFile} from "node:fs/promises";
import {chromium} from "playwright";
test("Clearing an RTL draft asks first and preserves the translation when cancelled",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4199","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4199")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async command=>command==="translate_rtl"?{assembly:"CLA",lines:[1],guidance:null}:{}}};
  });
  await page.goto("http://127.0.0.1:4199");
  await page.getByTestId("nav-rtl").click();
  const output=page.getByTestId("rtl-output"),convert=page.getByTestId("rtl-convert"),exportButton=page.getByTestId("rtl-export");
  const clear=page.getByRole("button",{name:"Clear",exact:true});
  const keep=page.getByRole("button",{name:"Keep source",exact:true});
  const confirm=page.getByRole("button",{name:"Clear source",exact:true});
  // The actual file picker establishes the filename that accompanies the draft.
  await page.getByTestId("rtl-file-input").setInputFiles({name:"class.rtl",mimeType:"text/plain",buffer:Buffer.from("AC ← 0")});
  await page.getByTestId("rtl-file-confirm").click();
  const monaco=page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
  await monaco.waitFor();
  for(const [which,sourceBox] of [["Monaco",monaco],["plain",page.getByTestId("rtl-source")]]){
   if(which==="plain")await page.getByTestId("rtl-editor-toggle").click();
   await convert.click();
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
   await clear.click();
   assert.equal(await output.inputValue(),"CLA","the first Clear request must not discard the result or draft");
   await keep.waitFor();
   assert.equal(await keep.evaluate(e=>document.activeElement===e),true,"the safe action receives keyboard focus");
   assert.equal(await convert.isDisabled(),true);
   assert.equal(await exportButton.isDisabled(),true);
   await keep.press("Escape");
   assert.equal(await keep.count(),0);
   assert.equal(await sourceBox.evaluate(e=>document.activeElement===e),true,"cancel returns focus to the active editor");
   assert.equal(await output.inputValue(),"CLA");
   assert.equal(await exportButton.isEnabled(),true);
   assert.match(await page.getByTestId("rtl-file-name").innerText(),/class\.rtl/);
  }
  await clear.click();
  await confirm.click();
  const source=page.getByTestId("rtl-source");
  assert.equal(await source.inputValue(),"");
  assert.equal(await output.inputValue(),"");
  assert.equal(await page.getByTestId("rtl-file-name").count(),0);
  assert.equal(await exportButton.isDisabled(),true);
  assert.equal(await source.evaluate(e=>document.activeElement===e),true);
 }finally{await browser?.close();server.kill();}
});


test("Both translator editors recover from incomplete native conversion replies",async()=>{
 const url="http://127.0.0.1:4189";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4189","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const forward={assembly:"HLT",lines:[1],guidance:null};
  const reverse={rtl:"S ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   const errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async command=>{
     if(command==="translate_rtl"||command==="translate_assembly"){
      if(window.__translationTestDiagnostic)throw {code:command==="translate_rtl"?"RTL_BOM":"ASM_OPCODE",line:1,column:1,message:"A source diagnostic"};
      return window.__translationTestReply;
     }
     return {};
    }}};
   },lang);
   try{
    await page.goto(url);
    await page.getByTestId("nav-rtl").click();
    await page.getByTestId("rtl-editor-toggle").click();
    for(const [which,valid,text,invalid] of [
     ["rtl",forward,"S ← 0",[{}, {assembly:"HLT",guidance:null}, {...forward,guidance:true},{...forward,guidance:"MANO_SEQUENCE_UNKNOWN"},{...forward,assembly:" "},{...forward,lines:[0]},{...forward,program:{entry:4096,words:1,data_words:0}}]],
     ["reverse",reverse,"HLT",[{}, {rtl:"S ← 0",data_words:0,symbolic:false,layout_omitted:false},{...reverse,layout_omitted:null},{...reverse,data_words:-1},{...reverse,rtl:123},{...reverse,symbolic:"false"}]],
    ]){
     if(which==="reverse")await page.getByTestId("direction-reverse").click();
     const src=page.getByTestId(which+"-source"),output=page.getByTestId(which+"-output");
     const convert=page.getByTestId(which+"-convert"),error=page.getByTestId(which+"-error");
     const download=page.getByTestId(which+"-export");
     const setReply=value=>page.evaluate(value=>{window.__translationTestReply=value;window.__translationTestDiagnostic=false;},value);
     await src.fill(text);
     await setReply(valid);
     await convert.click();
     assert.equal(await output.inputValue(),valid.assembly??valid.rtl);
     for(const result of invalid){
      await setReply(result);
      await convert.click();
      await error.filter({hasText:"RTL_INTERNAL"}).waitFor({timeout:2000});
      assert.equal(await output.inputValue(),"");
      assert.equal(await src.inputValue(),text);
      assert.equal(await src.getAttribute("aria-invalid"),null);
      assert.equal(await download.isDisabled(),true);
      if(which==="reverse")assert.equal(await page.getByTestId("reverse-transfer").isDisabled(),true);
     }
     await page.evaluate(()=>{window.__translationTestDiagnostic=true;});
     await convert.click();
     await error.filter({hasText:which==="rtl"?"RTL_BOM":"ASM_OPCODE"}).waitFor();
     assert.equal(await src.getAttribute("aria-invalid"),"true");
     await setReply(valid);
     await convert.click();
     assert.equal(await output.inputValue(),valid.assembly??valid.rtl);
     assert.equal(await download.isEnabled(),true);
     assert.equal(await error.count(),0);
    }
    assert.deepEqual(errors,[]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Padded bilingual guided Assembly keeps the explicit Computer practice gate",async()=>{
 const url="http://127.0.0.1:4168";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4168","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const [lang,subtitle] of [["en","Guided sequence; not a single Mano instruction"],["fa","توالی راهنما؛ خارج از دستور مستقل مانو"]]){
   const page=await browser.newPage();
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async()=>({})}};
   },lang);
   try{
    await page.goto(url);
    await page.getByTestId("nav-cpu").click();
    const source=page.getByTestId("cpu-source"), run=page.getByTestId("cpu-run");
    const notice=page.getByTestId("cpu-incomplete-notice"), consent=page.getByTestId("cpu-incomplete-choice");
    const padded=" \t\n\n  # Mano Studio \t\n\t# "+subtitle+" \n # MANO_SEQUENCE_DATA_STATE_ONLY \t\nCLA\nHLT";
    await source.fill(padded);
    assert.equal(await notice.isVisible(),true,lang+" must keep the original guided warning");
    assert.equal(await run.isDisabled(),true,"an unreviewed guided listing cannot start as ordinary Assembly");
    await consent.check();
    assert.equal(await run.isEnabled(),true);
    await source.fill(padded+"\n# edited");
    assert.equal(await consent.isChecked(),false,"edits invalidate the existing practice choice");
    assert.equal(await run.isDisabled(),true);
    await source.fill("CLA\n"+padded);
    assert.equal(await notice.count(),0,"a later literal wrapper is not leading lineage");
    await source.fill(padded.replace("MANO_SEQUENCE_DATA_STATE_ONLY","MANO_SEQUENCE_UNKNOWN"));
    assert.equal(await notice.count(),0,"an unknown identifier does not become a known guided variant");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Circuit dragging remains owned by the initiating pointer",async()=>{
 const url="http://127.0.0.1:4145";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4145","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({hasTouch:true,viewport:{width:1360,height:840}});
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-lab").click();
  const a=page.locator('[data-node="A"]'),b=page.locator('[data-node="B"]');
  const originalA=await a.getAttribute("transform"),originalB=await b.getAttribute("transform");
  const coordinates=(node,id)=>node.evaluate((el,id)=>{
   const p=new DOMPoint(50,30).matrixTransform(el.getScreenCTM());
   return {x:p.x,y:p.y,id};
  },id);
  const a1=await coordinates(a,1),b2=await coordinates(b,2);
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
  await touch("touchStart",[a1]);
  await touch("touchStart",[a1,b2]);
  await touch("touchMove",[a1,{...b2,x:b2.x+25}]);
  assert.equal(await a.getAttribute("transform"),originalA,"moving the other contact must not drag A");
  assert.equal(await b.getAttribute("transform"),originalB,"a secondary contact must not take over the drag");
  await touch("touchMove",[{...a1,x:a1.x+35},{...b2,x:b2.x+25}]);
  await touch("touchEnd",[]);
  assert.notEqual(await a.getAttribute("transform"),originalA,"the original contact can still drag A");
  assert.equal(await b.getAttribute("transform"),originalB);
  const undo=page.getByRole("button",{name:"Undo",exact:true});
  await undo.click();
  assert.equal(await a.getAttribute("transform"),originalA);
  assert.equal(await undo.isDisabled(),true,"only the owned drag is an undoable edit");

  const canvas=page.locator(".canvasWrap > svg");
  const point=await coordinates(a,1);
  await page.evaluate(()=>document.querySelector(".canvasWrap > svg").addEventListener("pointerdown",e=>{
   window.__manoPointer=e.pointerId;
  },{once:true}));
  await page.mouse.move(point.x,point.y);
  await page.mouse.down();
  const aValue=a.locator(".nodeValue");
  await page.waitForFunction(()=>/^[01]$/.test(document.querySelector('[data-node="A"] .nodeValue')?.textContent??""));
  const value=await aValue.textContent();
  assert.equal(await canvas.evaluate(el=>{
   const id=window.__manoPointer;
   if(!el.hasPointerCapture(id))return false;
   el.releasePointerCapture(id);
   return true;
  }),true,"the test must interrupt an actual captured mouse gesture");
  await page.mouse.move(point.x+1,point.y);
  await page.mouse.up();
  assert.equal(await aValue.textContent(),value,"an interrupted capture is not an input click");
  await page.mouse.click(point.x,point.y);
  await page.waitForFunction(old=>document.querySelector('[data-node="A"] .nodeValue')?.textContent!==old,value);
 }finally{await browser?.close();server.kill();}
});

test("Restricted preference storage does not block startup or the update interface",async()=>{
 const url="http://127.0.0.1:4138";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4138","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(String(error)));
  await page.addInitScript(()=>{
   Object.defineProperty(window,"localStorage",{configurable:true,get(){
    throw new DOMException("Storage denied by browser policy","SecurityError");
   }});
  });
  await page.goto(url);
  const tour=page.getByRole("dialog",{name:"Quick tour"});
  await tour.waitFor({timeout:5000});
  await tour.getByRole("button",{name:"فارسی"}).click();
  assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
  await page.getByTestId("startup-tour-skip").click();
  await page.getByTestId("nav-lab").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]')?.dataset.engine==="browser");
  await page.locator("header").getByRole("button",{name:"تنظیمات"}).click();
  const settings=page.getByRole("dialog",{name:"تنظیمات"});
  await settings.getByRole("status").getByText(/فقط تا زمانی که این صفحه باز است/).waitFor();
  await settings.getByRole("button",{name:"روشن",exact:true}).click();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
  assert.equal(await page.getByTestId("automatic-update-toggle").isChecked(),false);
  await settings.getByRole("button",{name:"پایان",exact:true}).click();
  await page.getByRole("button",{name:"به‌روزرسانی‌ها",exact:true}).click();
  const browserUpdater=page.getByRole("dialog",{name:/مرکز به‌روزرسانی/});
  await browserUpdater.waitFor();
  assert.equal(await browserUpdater.getByRole("button",{name:"بررسی به‌روزرسانی",exact:true}).isDisabled(),true);
  assert.deepEqual(errors,[]);
  await page.close();

  const nativePreview=await browser.newPage();
  const nativeErrors=[];nativePreview.on("pageerror",error=>nativeErrors.push(String(error)));
  await nativePreview.addInitScript(()=>{
   localStorage.setItem("mano.tour","done");
   Storage.prototype.setItem=function(){throw new DOMException("Storage quota exhausted","QuotaExceededError");};
   window.__manoStorageCheckCalls=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    window.__manoStorageCheckCalls.push([command,args]);
    if(command==="update_center_status")return {app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:false};
    if(command==="check_for_update")return {ok:true,available:false,code:"UP_TO_DATE",channel:"stable",current_version:"1.0.0",update:null};
    return {};
   }}};
  });
  await nativePreview.goto(url);
  assert.equal(await nativePreview.getByTestId("startup-splash").count(),0);
  await nativePreview.getByRole("button",{name:"Updates"}).click();
  const nativeUpdater=nativePreview.getByRole("dialog",{name:"Update Center"});
  const check=nativeUpdater.getByRole("button",{name:"Check for updates"});
  await check.click();
  await nativePreview.waitForFunction(()=>window.__manoStorageCheckCalls.some(([command])=>command==="check_for_update"));
  await nativeUpdater.getByRole("status").getByText(/already using the latest qualified version/i).waitFor();
  assert.equal(await check.isEnabled(),true,"an unavailable preference write must not leave checking latched");
  assert.deepEqual(await nativePreview.evaluate(()=>window.__manoStorageCheckCalls.filter(([command])=>command==="check_for_update")),[["check_for_update",{channel:"stable"}]]);
  assert.deepEqual(nativeErrors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Forward RTL replacement prompts keep keyboard focus on the safe choice and restore the active editor",async()=>{
 const url="http://127.0.0.1:4146";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4146","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const plain of [false,true]){
   const page=await browser.newPage();
   await page.addInitScript(()=>{
    localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_rtl"){
      window.__observedRtlSource=args.source;
      return {assembly:"CLA",lines:[1],guidance:null};
     }
     if(command==="translate_assembly")return {rtl:"S ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
     return {};
    }}};
   });
   await page.goto(url);
   const get=id=>page.getByTestId(id);
   await get("nav-rtl").click();
   if(plain)await get("rtl-editor-toggle").click();
   const editor=plain?get("rtl-source"):page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
   await editor.waitFor();
   const convert=get("rtl-convert"), output=get("rtl-output"), mode=get("rtl-mode");
   const pick=async(name,text)=>{
    // A real keyboard-initiated file selection starts at the opener.
    // Writing the hidden input directly would leave focus in the editor.
    const selecting=page.waitForEvent("filechooser");
    await get("rtl-open-source").press("Enter");
    await (await selecting).setFiles({name,mimeType:"text/plain",buffer:Buffer.from(text)});
   };
   const expectFocus=async(locator,label)=>assert.equal(await locator.evaluate(el=>document.activeElement===el),true,label);
   const remember=async()=>{
    await convert.click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
   };
   const reverse=async()=>{
    await get("direction-reverse").click();
    await get("reverse-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="S ← 0");
    await get("reverse-transfer").press("Enter");
   };
   await pick("original.rtl","AC ← 0");
   await get("rtl-file-confirm").click();
   await mode.selectOption("shorthand");
   await remember();
   for(const [id,open,expected] of [
    ["rtl-example",()=>get("rtl-example").press("Enter"),null],
    ["rtl-file",()=>pick("new.rtl","E ← 0"),"E ← 0"],
    ["reverse-transfer",reverse,"S ← 0"],
   ]){
    const keep=get(id+"-cancel"),replace=get(id+"-confirm");
    await open();
    await keep.waitFor();
    await expectFocus(keep,id+" starts on the safe choice");
    assert.equal(await convert.isDisabled(),true);
    await page.keyboard.press("Tab");
    await expectFocus(replace,id+" reaches Replace with Tab");
    await page.keyboard.press("Escape");
    await keep.waitFor({state:"detached"});
    await expectFocus(editor,id+" returns focus after Escape");
    assert.equal(await output.inputValue(),"CLA");
    assert.match(await get("rtl-file-name").innerText(),/original\.rtl/);
    assert.equal(await mode.inputValue(),"shorthand");

    await open();
    await keep.waitFor();
    await page.keyboard.press("Enter");
    await keep.waitFor({state:"detached"});
    await expectFocus(editor,id+" returns focus after Keep");
    assert.equal(await output.inputValue(),"CLA");
    assert.match(await get("rtl-file-name").innerText(),/original\.rtl/);
    await remember();
    assert.equal(await page.evaluate(()=>window.__observedRtlSource),"AC ← 0");

    await open();
    await keep.waitFor();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await keep.waitFor({state:"detached"});
    await expectFocus(editor,id+" returns focus after Replace");
    assert.equal(await output.inputValue(),"");
    await remember();
    const accepted=await page.evaluate(()=>window.__observedRtlSource);
    if(expected===null)assert.notEqual(accepted,"AC ← 0");
    else assert.equal(accepted,expected);
    assert.equal(await mode.inputValue(),id==="reverse-transfer"?"auto":"shorthand");
    if(id!=="reverse-transfer"){
     await pick("original.rtl","AC ← 0");
     await get("rtl-file-confirm").click();
     await remember();
    }
   }
   await page.context().close();
  }
 }finally{await browser?.close();server.kill();}
});

test("File imports preserve completed translations unless new source is accepted",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4177","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4177")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   window.__TAURI__={core:{invoke:async command=>{
    if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
    if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    return {};
   }}};
  });
  await page.goto("http://127.0.0.1:4177");
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  const sides=[
   {init:"AC ← 0",next:"S ← 0",output:"CLA",source:"rtl-source",target:"rtl-output",convert:"rtl-convert",picker:"rtl-file-input",cancel:"rtl-file-cancel",confirm:"rtl-file-confirm",error:"rtl-error",export:"rtl-export",kind:"rtl"},
   {init:"CLA",next:"HLT",output:"AC ← 0",source:"reverse-source",target:"reverse-output",convert:"reverse-convert",picker:"reverse-file",cancel:"reverse-file-cancel",confirm:"reverse-file-confirm",error:"reverse-error",export:"reverse-export",kind:"asm"},
  ];
  for(const s of sides){
   if(s.kind==="asm")await page.getByTestId("direction-reverse").click();
   const source=page.getByTestId(s.source),target=page.getByTestId(s.target),picker=page.getByTestId(s.picker),exportButton=page.getByTestId(s.export);
   const pick=(kind,text)=>picker.setInputFiles({name:"incoming.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind,payload:text}))});
   await source.fill(s.init);
   await page.getByTestId(s.convert).click();
   await page.waitForFunction(([id,text])=>document.querySelector('[data-testid="'+id+'"]')?.value===text,[s.target,s.output]);

   for (const invalid of [
    {name:"utf16-no-bom."+s.kind,mimeType:"text/plain",buffer:Buffer.from("HLT","utf16le")},
    {name:"binary-payload.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind:s.kind,payload:"draft\u0000binary"}))},
   ]) {
    await picker.setInputFiles(invalid);
    await page.waitForFunction(([errorId,promptId])=>document.querySelector('[data-testid="'+errorId+'"]')||document.querySelector('[data-testid="'+promptId+'"]'),[s.error,s.confirm]);
    assert.equal(await page.getByTestId(s.confirm).count(),0,"NUL-containing input must not offer to replace the draft");
    assert.match(await page.getByTestId(s.error).innerText(),/SOURCE_FILE_BINARY.*UTF-8/);
    assert.equal(await source.inputValue(),s.init);
    assert.equal(await target.inputValue(),s.output);
    assert.equal(await exportButton.isEnabled(),true);
   }

   // A file decoder must not hide a second BOM from the engine.
   const qtBody=payload=>JSON.stringify({format:"mano-studio",version:1,kind:s.kind,payload});
   for(const invalid of [
    {name:"duplicate-bom."+s.kind,mimeType:"text/plain",buffer:Buffer.from("\uFEFF\uFEFF"+s.next)},
    {name:"duplicate-source-bom.mano",mimeType:"application/json",buffer:Buffer.from(qtBody("\uFEFF\uFEFF"+s.next))},
   ]){
    await picker.setInputFiles(invalid);
    await page.waitForFunction(([errorId,promptId])=>document.querySelector('[data-testid="'+errorId+'"]')||document.querySelector('[data-testid="'+promptId+'"]'),[s.error,s.confirm]);
    assert.equal(await page.getByTestId(s.confirm).count(),0,"duplicate BOMs must not offer to replace the draft");
    assert.match(await page.getByTestId(s.error).innerText(),/SOURCE_FILE_BOM.*UTF-8/);
    assert.equal(await source.inputValue(),s.init);
    assert.equal(await target.inputValue(),s.output);
    assert.equal(await exportButton.isEnabled(),true);
   }
   for(const valid of [
    {name:"single-bom."+s.kind,mimeType:"text/plain",buffer:Buffer.from("\uFEFF"+s.init)},
    {name:"single-envelope-bom.mano",mimeType:"application/json",buffer:Buffer.from("\uFEFF"+qtBody(s.init))},
   ]){
    await picker.setInputFiles(valid);
    await page.waitForFunction(([errorId,promptId,exportId])=>!document.querySelector('[data-testid="'+errorId+'"]')&&!document.querySelector('[data-testid="'+promptId+'"]')&&document.querySelector('[data-testid="'+exportId+'"]')?.disabled===false,[s.error,s.confirm,s.export]);
    assert.equal(await source.inputValue(),s.init);
    assert.equal(await target.inputValue(),s.output);
   }

   await pick(s.kind,s.next);
   await page.getByTestId(s.cancel).waitFor();
   assert.equal(await exportButton.isDisabled(),true);
   if(s.kind==="asm"){
    await page.getByTestId(s.cancel).press("Enter");
    assert.equal(await source.evaluate(el=>el===document.activeElement),true,"Keeping an Assembly draft returns keyboard focus to the editor");
   }else await page.getByTestId(s.cancel).click();
   assert.equal(await source.inputValue(),s.init);
   assert.equal(await target.inputValue(),s.output);
   assert.equal(await exportButton.isEnabled(),true);

   await pick(s.kind==="rtl"?"asm":"rtl",s.next);
   await page.getByTestId(s.error).waitFor();
   assert.equal(await source.inputValue(),s.init);
   assert.equal(await target.inputValue(),s.output);
   assert.equal(await exportButton.isEnabled(),true);

   await pick(s.kind,s.init);
   await page.waitForFunction(id=>!document.querySelector('[data-testid="'+id+'"]')?.disabled&&document.querySelector('[data-testid="'+id+'"]')!==null,s.export);
   assert.equal(await target.inputValue(),s.output);

   await pick(s.kind,s.next);
   if(s.kind==="asm"){
    await page.getByTestId(s.confirm).press("Enter");
    assert.equal(await source.evaluate(el=>el===document.activeElement),true,"Replacing an Assembly draft returns keyboard focus to the editor");
   }else await page.getByTestId(s.confirm).click();
   assert.equal(await source.inputValue(),s.next);
   assert.equal(await target.inputValue(),"");
   assert.equal(await exportButton.isDisabled(),true);
  }
 }finally{await browser?.close();server.kill();}
});

test("Assembly BOM diagnostics keep their exact position while changing the app language",async()=>{
 const url="http://127.0.0.1:4143";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4143","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const message="Remove this byte-order marker (BOM). Only one is allowed at the start of the document.";
  const malformed="ORG 100\n\uFEFFCLA\nHLT";
  // A native IPC fixture exercises localization, not Rust correctness.
  // The actual assembler boundary is independently covered in #345.
  await page.addInitScript(({message,malformed})=>{
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if((command==="translate_assembly"||command==="trace_cpu")&&args.source===malformed){
     throw {line:2,column:1,code:"ASM_BOM",message};
    }
    throw Error("Unexpected native request: "+command);
   }}};
  },{message,malformed});
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  const reverse=page.getByTestId("reverse-source");
  const numericNote=page.getByTestId("reverse-numeric-input-note");
  assert.match(await numericNote.textContent(),/Persian and Arabic-Indic digits/);
  assert.match(await reverse.getAttribute("aria-describedby"),/mano-asm-numeric-input/);
  await reverse.fill(malformed);
  await page.getByTestId("reverse-convert").click();
  const reverseError=page.getByTestId("reverse-error");
  await reverseError.waitFor();
  assert.match(await reverseError.textContent(),/Line 2, column 1.*ASM_BOM.*Remove this byte-order marker/);
  assert.equal(await page.getByTestId("reverse-output").inputValue(),"");
  assert.equal(await page.getByTestId("reverse-export").isDisabled(),true);
  await reverseError.press("Enter");
  assert.equal(await reverse.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"\uFEFF");
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await numericNote.textContent(),/رقم‌های فارسی و عربی/);
  assert.match(await reverse.getAttribute("aria-describedby"),/mano-asm-numeric-input/);
  assert.match(await reverse.getAttribute("aria-describedby"),/mano-asm-source-diagnostic/);
  assert.match(await reverseError.textContent(),/خط 2, ستون 1.*ASM_BOM.*فقط یک نشانگر در ابتدای متن/);
  assert.doesNotMatch(await reverseError.textContent(),/خطای ناشناخته|Remove this byte-order marker/);
  assert.equal(await reverse.inputValue(),malformed);
  await page.getByTestId("nav-cpu").click();
  const cpu=page.getByTestId("cpu-source");
  await cpu.fill(malformed);
  await page.getByTestId("cpu-run").click();
  const cpuError=page.getByTestId("cpu-error");
  await cpuError.waitFor();
  assert.match(await cpuError.textContent(),/خط 2, ستون 1.*ASM_BOM.*فقط یک نشانگر در ابتدای متن/);
  await page.getByTestId("cpu-jump-error").press("Enter");
  assert.equal(await cpu.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"\uFEFF");
  await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
  await page.getByRole("button",{name:"English"}).click();
  await page.getByRole("button",{name:"Finish"}).click();
  assert.match(await cpuError.textContent(),/Line 2, column 1.*ASM_BOM.*Remove this byte-order marker/);
  assert.equal(await cpu.inputValue(),malformed);
 }finally{await browser?.close();server.kill();}
});

test("RTL diagnostic selection allows replacing an entire unsupported Unicode character",async()=>{
 const url="http://127.0.0.1:4144";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4144","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const cases=[
   {bad:"AC ← 0\nAC ← 🧪 # keep",fixed:"AC ← 0\nAC ← 0 # keep",selection:"🧪"},
   {bad:"AC ← 0\nAC ← ",fixed:"AC ← 0\nAC ← 0",selection:""},
  ];
  await page.addInitScript(cases=>{
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="translate_rtl")throw Error("Unexpected native request");
    window.lastDiagnosticInput=args.source;
    if(cases.some(({bad})=>args.source===bad))throw {line:2,column:6,code:"RTL_SYNTAX",message:"Unrecognized token in instruction-level RTL"};
    if(cases.some(({fixed})=>args.source===fixed))return {assembly:"CLA\nCLA",lines:[1,2],guidance:null};
    throw Error("Unexpected RTL input");
   }}};
  },cases);
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  for(const editor of ["Monaco","plain"]){
   if(editor==="plain")await page.getByTestId("rtl-editor-toggle").click();
   const source=editor==="plain"?page.getByTestId("rtl-source"):page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
   await source.waitFor();
   for(const {bad,fixed,selection} of cases){
    await page.getByTestId("rtl-file-input").setInputFiles({name:"diagnostic.rtl",mimeType:"text/plain",buffer:Buffer.from(bad)});
    await page.getByTestId("rtl-file-confirm").click();
    await page.getByTestId("rtl-convert").click();
    const diagnostic=page.getByTestId("rtl-error");
    await diagnostic.waitFor();
    assert.match(await diagnostic.textContent(),/Line 2, Column 6.*RTL_SYNTAX/);
    await diagnostic.press("Enter");
    assert.equal(await source.evaluate(el=>document.activeElement===el),true,editor);
    if(editor==="plain")assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),selection);
    await page.keyboard.insertText("0");
    await page.getByTestId("rtl-convert").click();
    await page.waitForFunction(bad=>window.lastDiagnosticInput!==bad,bad);
    assert.equal(await page.evaluate(()=>window.lastDiagnosticInput),fixed,editor);
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA\nCLA");
   }
  }
 }finally{await browser?.close();server.kill();}
});

test("RTL error navigation accounts for a pasted UTF-8 marker without moving later diagnostics",async()=>{
 const url="http://127.0.0.1:4144";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4144","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const cases=[
   {bad:"\uFEFFAC ← 🧪",fixed:"\uFEFFAC ← 0",line:1,column:6},
   {bad:"\uFEFFAC ← 0\nAC ← 🧪",fixed:"\uFEFFAC ← 0\nAC ← 0",line:2,column:6},
  ];
  // Fixture coordinates were captured from the actual strict Rust translator.
  await page.addInitScript(cases=>{
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="translate_rtl")throw Error("Unexpected native request");
    window.lastDiagnosticInput=args.source;
    const malformed=cases.find(({bad})=>args.source===bad);
    if(malformed)throw {line:malformed.line,column:malformed.column,code:"RTL_SYNTAX",message:"Unrecognized token in instruction-level RTL"};
    const amended=cases.find(({fixed})=>args.source===fixed);
    if(amended)return {assembly:amended.line===1?"CLA":"CLA\nCLA",lines:Array.from({length:amended.line},(_,i)=>i+1),guidance:null};
    throw Error("Unexpected RTL input");
   }}};
  },cases);
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  for(const editor of ["plain","Monaco"]){
   await page.getByTestId("rtl-editor-toggle").click();
   const source=editor==="plain"?page.getByTestId("rtl-source"):page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
   await source.waitFor();
   for(const {bad,fixed,line,column} of cases){
    if(editor==="plain")await source.fill(bad);
    else{await source.focus();await source.press("ControlOrMeta+a");await page.keyboard.insertText(bad);}
    await page.getByTestId("rtl-convert").click();
    const diagnostic=page.getByTestId("rtl-error");
    await diagnostic.waitFor();
    assert.equal(await page.evaluate(()=>window.lastDiagnosticInput),bad,editor);
    assert.match(await diagnostic.textContent(),new RegExp("Line "+line+", Column "+column+".*RTL_SYNTAX"));
    await diagnostic.press("Enter");
    if(editor==="plain")assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"🧪");
    await page.keyboard.insertText("0");
    await page.getByTestId("rtl-convert").click();
    await page.waitForFunction(bad=>window.lastDiagnosticInput!==bad,bad);
    assert.equal(await page.evaluate(()=>window.lastDiagnosticInput),fixed,editor);
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value.startsWith("CLA"));
   }
  }
 }finally{await browser?.close();server.kill();}
});

test("RTL clock navigation repairs a missing digit or a selected sign without replacing the colon",async()=>{
 const url="http://127.0.0.1:4397";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4397","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const input="# clock on the next line\nT{clock}: AC ← 0, SC ← 0";
  const fixed=input.replace("{clock}","۳");
  const cases=[
   {clock:"",code:"RTL_TIMING_MISSING_CLOCK",message:"Add a clock number after T (T0 through T15)",en:/Line 2, Column 2.*Add a clock number after T/,fa:/خط 2.*پس از T شماره/},
   {clock:"−۳",code:"RTL_TIMING_SIGN",message:"Clock numbers cannot have a sign; use T0 through T15",en:/Line 2, Column 2.*Clock numbers cannot have a sign/,fa:/خط 2.*نباید علامت داشته باشد/},
  ];
  for(const [lang,editor] of [["en","Monaco"],["fa","plain"]])for(const {clock,code,message,...messages} of cases){
   const bad=input.replace("{clock}",clock);
   const page=await browser.newPage();
   await page.addInitScript(({lang,bad,fixed,code,message})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command!=="translate_rtl")return {};
     window.lastClockSource=args.source;
     if(args.source===bad)throw {line:2,column:2,code,message};
     if(args.source===fixed)return {assembly:"CLA",lines:[2],guidance:null};
     throw Error("Unexpected RTL input");
    }}};
   },{lang,bad,fixed,code,message});
   await page.goto(url);
   await page.getByTestId("nav-rtl").click();
   if(editor==="plain")await page.getByTestId("rtl-editor-toggle").click();
   await page.getByTestId("rtl-file-input").setInputFiles({name:"missing-clock.rtl",mimeType:"text/plain",buffer:Buffer.from(bad)});
   await page.getByTestId("rtl-file-confirm").click();
   await page.getByTestId("rtl-convert").click();
   const diagnostic=page.getByTestId("rtl-error");
   await diagnostic.waitFor();
   assert.match(await diagnostic.textContent(),messages[lang]);
   assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
   await diagnostic.press("Enter");
   const source=editor==="plain"?page.getByTestId("rtl-source"):page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
   assert.equal(await source.evaluate(el=>document.activeElement===el),true,editor);
   if(editor==="plain")assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),clock?"−":"");
   if(clock)await page.keyboard.press("Backspace");
   else await page.keyboard.insertText("۳");
   await page.getByTestId("rtl-convert").click();
   await page.waitForFunction(bad=>window.lastClockSource!==bad,bad);
   assert.equal(await page.evaluate(()=>window.lastClockSource),fixed,editor);
   await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
   assert.equal(await page.getByTestId("rtl-export").isEnabled(),true);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Localized RTL punctuation finds examples without confusing group boundaries",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4287","--strictPort"],{stdio:"ignore"});
 const url="http://127.0.0.1:4287";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","fa");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-library-toggle").click();
  const search=page.getByTestId("rtl-example-search");
  const prefix="R′T₀: AR ← PC";
  const memory="R′T₁: IR ← M[AR]";
  const increment="PC ← PC + 1";
  for(const [seq,parallel] of [["؛","،"],[";",","],[" ؛ "," , "]]){
   await search.fill(prefix+seq+memory+parallel+increment);
   assert.equal(await page.locator('[data-preview-example="normal-fetch"] .rtlExampleCode pre').last().textContent({timeout:3000}),"CLE");
  }
  for(const wrong of [prefix+"،"+memory,prefix+"؛"+memory+"؛"+increment]){
   await search.fill(wrong);
   assert.equal(await page.locator("[data-example]").count(),0,wrong);
  }
 }finally{await browser?.close();server.kill();}
});

test("Localized RTL punctuation is available in both editors without losing the selection",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4288","--strictPort"],{stdio:"ignore"});
 const url="http://127.0.0.1:4288";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","fa");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  const source=page.getByTestId("rtl-source");
  const original="AC ← 0; E ← 0";
  await source.fill(original);
  await source.evaluate(el=>{el.focus();el.setSelectionRange(6,7);});
  await page.getByTestId("rtl-pad-toggle").click();
  const semicolon=page.locator('[data-symbol="؛"]');
  await semicolon.waitFor({timeout:3000});
  assert.match(await semicolon.getAttribute("aria-label"),/ترتیبی/);
  await semicolon.press("Enter");
  assert.equal(await source.inputValue(),"AC ← 0؛ E ← 0");
  assert.equal(await semicolon.evaluate(el=>el===document.activeElement),true);
  const simultaneous="OUTR ← AC(0-7), FGO ← 0";
  await source.fill(simultaneous);
  await source.evaluate(el=>{el.focus();const start=el.value.indexOf(",");el.setSelectionRange(start,start+1);});
  await page.getByTestId("rtl-editor-toggle").click();
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  const comma=page.locator('[data-symbol="،"]');
  assert.match(await comma.getAttribute("aria-label"),/هم‌زمان/);
  await comma.press("Space");
  await page.getByTestId("rtl-editor-toggle").click();
  assert.equal(await source.inputValue(),"OUTR ← AC(0-7)، FGO ← 0");
 }finally{await browser?.close();server.kill();}
});

test("RTL library search matches the accepted Unicode assignment arrows without merging tokens",async()=>{
 const url="http://127.0.0.1:4144";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4144","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem("mano.tour","done"));
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-library-toggle").click();
  const search=page.getByTestId("rtl-example-search");
  for(const arrow of ["←","<-","<=",":=","⟵","⇐","⟸","≔"]){
   await search.fill("AC "+arrow+" M[ ۱۰۰ ]");
   assert.equal(await page.locator('[data-example="load"]').isVisible(),true,arrow);
   await search.fill("AC "+arrow+" AC' ");
   assert.equal(await page.locator('[data-example="complement"]').isVisible(),true,arrow);
  }
  await search.fill("AC ≔ M[BIN(۱۱۰۰۱۰۰)]");
  const binary=page.locator('[data-preview-example="binary-address"]');
  assert.equal(await binary.getAttribute("data-preview-mode"),"auto");
  assert.equal(await binary.locator(".rtlExampleCode pre").last().textContent(),"LDA 064");
  for(const query of ["D0...D7","D₀…D₇","D۰ … D۷","d٠ ... d٧","D₀, …, D₇","D۰، …، D۷","d٠، ...، d٧","D₀ – D۷","d٠-d٧","D0, D1, D2, D3, D4, D5, D6, D7","D۰، d١, D₂, d3، D۴, D٥، D₆, D۷"]){
   await search.fill(query);
   const preview=page.locator('[data-preview-example="normal-fetch"]');
   assert.equal(await preview.getAttribute("data-preview-mode",{timeout:3000}),"timed",query);
   assert.match(await preview.locator(".rtlExampleCode pre").first().textContent(),/R′T₀: AR ← PC; R′T₁:/u);
   assert.equal(await preview.locator(".rtlExampleCode pre").last().textContent(),"CLE");
  }
  for(const broken of ["D 0…D7","D۰، … D۷","D۰ …، D۷","D0 — D7","D0-D 7","D0,D1,D2,D3,D4,D6,D5,D7","D0,D1,D2,D3,D4,D5,D6,D7,D8","D0,D1,D2,D3,D4,D5,D 6,D7"]){
   await search.fill(broken);
   assert.equal(await page.locator("[data-example]").count(),0,broken);
  }
  await search.fill("AC ⇐ AC ÷ ٢");
  const division=page.locator('[data-preview-example="divide-unsigned"]');
  assert.equal(await division.getAttribute("data-preview-mode"),"guided");
  assert.equal(await division.locator(".rtlExampleCode pre").last().textContent(),"CLE\nCIR");
  for(const [query,id,expected] of [["AC := AC<<۳","logical-shift-left","CLE\nCIL\nCLE\nCIL\nCLE\nCIL"],["AC <- AC >> ٢","logical-shift-right","CLE\nCIR\nCLE\nCIR"],["AC ← AC << 0","logical-shift-zero","CMA\nCMA"],["AC ⇐ AC >> ۱۶","logical-shift-full","CLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR\nCLE\nCIR"]]){
   await search.fill(query);const preview=page.locator(`[data-preview-example="${id}"]`);assert.equal(await preview.getAttribute("data-preview-mode"),"guided");assert.equal(await preview.locator(".rtlExampleCode pre").last().textContent(),expected);
  }
  await search.fill("AC := AC ASR ۱");
  assert.equal(await page.locator('[data-preview-example="arithmetic-shift-right"] .rtlExampleCode pre').last().textContent(),"CLE\nSPA\nCME\nCIR");
  await search.fill("AC ← AC < < 3");assert.equal(await page.locator("[data-example]").count(),0);
  await search.fill("A C ⟸ M[100]");
  assert.equal(await page.locator("[data-example]").count(),0);
  await search.fill("IF AC = 0 THEN PC ⟵ PC + 1");
  assert.equal(await page.locator('[data-example="skip"]').isVisible(),true,"conditional equality stays searchable");
  assert.equal(await page.locator('[data-preview-example="skip"] .rtlExampleCode pre').first().textContent(),"IF AC = 0 THEN PC ← PC + 1");
  await page.getByTestId("rtl-library-load").click();
  await page.getByTestId("rtl-example-confirm").click();
  await page.getByTestId("rtl-editor-toggle").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"IF AC = 0 THEN PC ← PC + 1");
 }finally{await browser?.close();server.kill();}
});

test("A circuit import cannot carry an in-progress gesture into the replacement",async()=>{
 const url="http://127.0.0.1:4142";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4142","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   const read=File.prototype.arrayBuffer;
   File.prototype.arrayBuffer=function(){
    if(this.name!=="gesture-fixture.mano")return read.call(this);
    return read.call(this).then(bytes=>new Promise(resolve=>{window.finishGestureRead=()=>resolve(bytes);}));
   };
  });
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByRole("complementary",{name:"Activities"}).getByRole("button",{name:"Circuit lab",exact:true}).click();
  const input=page.locator('[data-node="A"]');
  const fixture={format:"mano-circuit",version:1,
   nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id:"AFTER",type:"PROBE",x:230,y:70}],
   wires:[{from:"A",to:"AFTER",pin:0}]};
  for(const move of [false,true]){
   await page.getByTestId("project-file").setInputFiles({name:"gesture-fixture.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
   await page.waitForFunction(()=>typeof window.finishGestureRead==="function");
   const center=await input.evaluate(el=>{
    const p=new DOMPoint(50,30).matrixTransform(el.getScreenCTM());
    return {x:p.x,y:p.y};
   });
   await page.mouse.move(center.x,center.y);
   await page.mouse.down();
   await page.evaluate(()=>{window.finishGestureRead();delete window.finishGestureRead;});
   await page.waitForFunction(()=>document.querySelector('[data-probe="AFTER"]')?.textContent==="1");
   if(move)await page.mouse.move(center.x+35,center.y,{steps:3});
   await page.mouse.up();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await input.getAttribute("transform"),"translate(40 70)","stale pointer movement must not reposition the new part");
   assert.equal(await page.locator('[data-probe="AFTER"]').textContent(),"1","stale pointer release must not toggle the new input");
   await page.getByRole("button",{name:"Undo",exact:true}).click();
   assert.equal(await page.locator('[data-probe="AFTER"]').count(),0,"Undo should restore the prior circuit in one step");
  }
 }finally{await browser?.close();server.kill();}
});

test("Startup and the quick tour keep the underlying workspace out of keyboard navigation",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4199","--strictPort"],{stdio:"ignore"});
 const url="http://127.0.0.1:4199";
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   const schedule=window.setTimeout.bind(window);
   window.setTimeout=(callback,delay,...args)=>{
    if(delay!==1100||typeof callback!=="function")return schedule(callback,delay,...args);
    const id=schedule(callback,60_000,...args);
    window.releaseStartupSplash=()=>{clearTimeout(id);callback(...args);};
    return id;
   };
  });
  const workspace=page.getByTestId("nav-rtl");
  const quickTour=page.getByRole("dialog",{name:"Quick tour"});
  async function assertWorkspaceBlocked(){
   assert.equal(await page.getByRole("button",{name:"RTL / ASM",exact:true}).count(),0);
   await workspace.evaluate(button=>button.focus());
   assert.equal(await workspace.evaluate(button=>document.activeElement===button),false);
  }
  await page.goto(url);
  await page.getByTestId("startup-splash").waitFor();
  await assertWorkspaceBlocked();
  await page.evaluate(()=>window.releaseStartupSplash());
  await quickTour.waitFor();
  await assertWorkspaceBlocked();
  for(let i=0;i<6;i++){
   await page.keyboard.press("Tab");
   assert.equal(await page.evaluate(()=>Boolean(document.activeElement?.closest("header, main"))),false);
  }
  await quickTour.getByRole("button",{name:"Skip tour"}).press("Enter");
  await quickTour.waitFor({state:"detached"});
  await workspace.waitFor({state:"visible"});
  await workspace.focus();
  assert.equal(await workspace.evaluate(button=>document.activeElement===button),true);
  await page.getByRole("button",{name:"Quick tour",exact:true}).press("Enter");
  await quickTour.waitFor();
  await assertWorkspaceBlocked();
  await quickTour.getByRole("button",{name:"Skip tour"}).press("Enter");
  await page.reload();
  await workspace.waitFor();
  assert.equal(await page.getByTestId("startup-splash").count(),0);
  assert.equal(await quickTour.count(),0);
  assert.ok(await page.getByRole("button",{name:"RTL / ASM",exact:true}).count()>0);
 }finally{await browser?.close();server.kill();}
});

test("React workbench: real interaction, separate lesson, persisted language and appearance",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4173","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4173")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  async function assertEditorTabNavigation(){
    const input=page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
    await input.focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-testid")),"rtl-output","Tab should leave the RTL editor");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await input.evaluate(el=>document.activeElement===el),true);
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-testid")),"rtl-editor-toggle","Shift+Tab should leave the RTL editor");
  }
  const errors=[],remoteRequests=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith("http://127.0.0.1:4173/"))remoteRequests.push(r.url());});
  await page.goto("http://127.0.0.1:4173");
  await page.getByRole("dialog",{name:"Quick tour"}).waitFor();
  await page.getByRole("button",{name:"فارسی"}).click();
  assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
  assert.ok(await page.evaluate(async()=>{const f=await document.fonts.load('400 14px "Vazirmatn Variable"',"آزمایشگاه");return f.length>0&&f.every(x=>x.status==="loaded")&&getComputedStyle(document.documentElement).fontFamily.includes("Vazirmatn");}));
  await page.getByRole("button",{name:"رد کردن راهنما"}).click();
  await page.reload();
  assert.equal(await page.getByRole("dialog").count(),0);
  await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
  await page.getByRole("button",{name:"English"}).click();
  await page.getByRole("button",{name:"Light",exact:true}).click();
  await page.getByRole("button",{name:"Finish"}).click();
  assert.equal(await page.locator("html").getAttribute("data-theme"),"light");
  assert.ok(await page.evaluate(async()=>{const f=await document.fonts.load('400 13px "Inter Variable"',"Mano Studio");return f.length>0&&f.every(x=>x.status==="loaded")&&getComputedStyle(document.documentElement).fontFamily.includes("Inter");}));
  assert.ok(await page.evaluate(async()=>{const f=await document.fonts.load('400 14px "JetBrains Mono Variable"',"AC 123");return f.length>0&&f.every(x=>x.status==="loaded");}));
  await mkdir("visual-evidence",{recursive:true});
  await page.getByTestId("home-panel").waitFor();
  assert.equal(await page.locator(".homeTile").count(),5);
  await page.getByTestId("home-search").fill("decoder");
  assert.equal(await page.locator(".homeTile").count(),1);
  await page.getByTestId("home-search").fill("no-such-tool");
  assert.equal(await page.locator(".homeTile").count(),0);
  await page.getByTestId("home-search").fill("");
  // Contrast must hold immediately after switching themes, not just after a delay.
  const motionTitle=page.getByTestId("home-motion-title");
  const motionName=()=>motionTitle.evaluate(el=>getComputedStyle(el).animationName);
  await page.emulateMedia({reducedMotion:"no-preference"});
  assert.equal(await motionName(),"graphite-type");
  assert.equal(await motionTitle.evaluate(el=>getComputedStyle(el).animationIterationCount),"2");
  await page.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await motionName(),"none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  // Verify the global persisted animation setting's CSS contract without
  // changing any simulator state; restore the actual attribute immediately.
  const preference=await page.locator("html").getAttribute("data-motion");
  await page.evaluate(()=>document.documentElement.dataset.motion="false");
  assert.equal(await motionName(),"none");
  await page.evaluate(v=>{if(v===null)delete document.documentElement.dataset.motion;else document.documentElement.dataset.motion=v;},preference);
  const homeContrast=()=>page.evaluate(()=>{
    const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
    const luminance=s=>rgb(s).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
    const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
    return [...document.querySelectorAll(".homeTile")].flatMap(tile=>[tile.querySelector("strong"),...tile.querySelectorAll(":scope > span:not(.homeTileIcon)")].map(el=>ratio(getComputedStyle(el).color,getComputedStyle(tile).backgroundColor)));
  });
  await page.locator(".homeSectionHead h2").click();
  assert.ok((await homeContrast()).every(v=>v>=4.5),"Light home card contrast");
  await page.screenshot({path:"visual-evidence/home-light.png",animations:"disabled"});
  await page.getByTestId("theme-toggle").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
  assert.ok((await homeContrast()).every(v=>v>=4.5),"Dark home card contrast immediately after switch");
  await page.screenshot({path:"visual-evidence/home-dark.png",animations:"disabled"});
  await page.getByTestId("theme-toggle").click();
  assert.ok((await homeContrast()).every(v=>v>=4.5),"Light home card contrast immediately after switch");
  await page.getByTestId("home-lab").click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="SUM"]')?.textContent==="0");
  await page.screenshot({path:"visual-evidence/refined-lab-light.png"});
  assert.ok(await page.evaluate(()=>{const r=document.querySelector(".resultsHead").getBoundingClientRect(),c=document.querySelector(".canvasWrap").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&c.height>=235;}));
  await page.getByTestId("theme-toggle").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
  await page.screenshot({path:"visual-evidence/refined-lab-dark.png"});
  await page.getByTestId("nav-rtl").click();
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  assert.equal(await page.getByTestId("nav-rtl").getAttribute("aria-current"),"page");
  await page.screenshot({path:"visual-evidence/refined-rtl-dark.png"});
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  await page.screenshot({path:"visual-evidence/refined-rtl-fa.png"});
  await assertEditorTabNavigation();
  await page.getByTestId("nav-cpu").click();
  await page.getByTestId("cpu-panel").waitFor();
  await page.screenshot({path:"visual-evidence/refined-cpu-fa.png"});
  await page.getByTestId("nav-sequential").click();
  await page.getByTestId("seq-panel").waitFor();
  await page.screenshot({path:"visual-evidence/refined-sequential-fa.png"});
  await page.getByRole("button",{name:"آموزش",exact:true}).first().click();
  await page.screenshot({path:"visual-evidence/refined-learn-fa.png"});
  await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
  await page.getByRole("button",{name:"English"}).click();
  await page.getByRole("button",{name:"Light",exact:true}).click();
  await page.getByRole("button",{name:"Finish",exact:true}).click();
  await page.getByRole("button",{name:"Circuit lab",exact:true}).first().click();
  await page.getByTestId("truth-toggle").click();
  await page.getByTestId("truth-generate").click();
  await page.getByTestId("truth-table").waitFor();
  assert.equal(await page.locator("[data-truth-row]").count(),4);
  const truthRows=await page.locator("[data-truth-row]").evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll("td")].slice(0,4).map(c=>c.textContent)));
  assert.deepEqual(truthRows,[["0","0","0","0"],["0","1","1","0"],["1","0","1","0"],["1","1","0","1"]]);
  await page.getByTestId("truth-apply-3").click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="CARRY"]')?.textContent==="1");
  assert.equal(await page.locator('[data-truth-row="3"]').getAttribute("data-current"),"true");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="CARRY"]')?.textContent==="0");
  assert.equal(await page.locator('[data-truth-row="0"]').getAttribute("data-current"),"true");
  await mkdir("visual-evidence",{recursive:true});
  await page.screenshot({path:"visual-evidence/workbench-truth-table.png"});
  await page.getByTestId("truth-toggle").click();
  await page.locator('[data-node="A"] rect').click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]').textContent.includes("SUM1"));
  await page.locator('[data-node="X"]').focus();
  await page.waitForFunction(()=>document.querySelector('[data-inspect-pin="0"]')?.dataset.signal==="1"&&document.querySelector('[data-inspect-pin="1"]')?.dataset.signal==="0");
  assert.equal(await page.locator("[data-inspect-output]").getAttribute("data-signal"),"1");
  await page.getByRole("button",{name:"Trace net A",exact:true}).click();
  assert.equal(await page.locator('.tracedWire[data-wire-source="A"]').count(),2);
  assert.equal(await page.locator(".dimmedWire").count(),4);
  assert.equal(await page.locator('.tracedWire[data-signal="1"]').count(),2);
  await page.getByTestId("clear-net-trace").click();
  assert.equal(await page.locator(".tracedWire,.dimmedWire").count(),0);
  // Replace only after explicit confirmation; cancel and rejected cycles preserve original net.
  const wireCount=await page.locator(".wire").count();
  const xPin=page.locator('[data-in="X"][data-pin="0"]');
  const wireDriver=()=>page.locator('[data-wire-target="X"][data-wire-pin="0"]').getAttribute("data-wire-source");
  await page.locator('[data-out="B"]').focus();await page.keyboard.press("Enter");
  await xPin.focus();await page.keyboard.press("Enter");
  await page.getByTestId("keep-wire").waitFor();
  assert.equal(await wireDriver(),"A");
  await page.getByTestId("keep-wire").click();
  assert.equal(await wireDriver(),"A");
  await page.locator('[data-out="B"]').focus();await page.keyboard.press("Enter");
  await xPin.focus();await page.keyboard.press("Enter");
  await page.getByTestId("replace-wire").click();
  await page.waitForFunction(()=>document.querySelector('[data-wire-target="X"][data-wire-pin="0"]')?.dataset.wireSource==="B");
  assert.equal(await page.locator(".wire").count(),wireCount);
  await page.waitForFunction(()=>document.querySelector('[data-probe="SUM"]')?.textContent==="0");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await wireDriver(),"A");
  await page.waitForFunction(()=>document.querySelector('[data-probe="SUM"]')?.textContent==="1");
  await page.locator('[data-out="X"]').focus();await page.keyboard.press("Enter");
  await xPin.focus();await page.keyboard.press("Enter");
  await page.getByTestId("replace-wire").click();
  await page.locator(".resultsHead .error").waitFor();
  assert.equal(await wireDriver(),"A");
  assert.equal(await page.locator(".wire").count(),wireCount);
  await page.locator(".cancelWire").click();
  const path=page.locator(".wire").first(),before=await path.getAttribute("d");
  const box=await page.locator('[data-node="X"] rect').boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+40,box.y+box.height/2+40,{steps:8});await page.mouse.up();
  assert.notEqual(await path.getAttribute("d"),before);
  await page.getByRole("button",{name:"Undo",exact:true}).click();assert.equal(await path.getAttribute("d"),before);
  await page.getByRole("button",{name:"Learn",exact:true}).first().click();
  await page.getByTestId("academy-nav").waitFor();
  assert.equal(await page.getByTestId("academy-nav").getByRole("button").count(),15);
  await page.getByTestId("jump-academy-logic").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-logic");
  assert.equal(await page.locator(".learnChapters > div").count(),13);
  await page.getByTestId("half-lesson").waitFor();
  await page.getByTestId("half-a-1").click();
  await page.getByTestId("half-b-1").click();
  await page.getByTestId("half-predict-0").click();
  await page.getByTestId("half-reveal").click();
  assert.equal(await page.getByTestId("half-result").textContent(),"SUM=0 · CARRY=1");
  await page.getByTestId("half-q-0-2").click();
  await page.getByTestId("half-q-1-1").click();
  await page.getByTestId("half-q-2-0").click();
  await page.getByTestId("half-submit").click();
  assert.equal(await page.getByTestId("half-score").textContent(),"3/3");
  assert.equal(await page.getByTestId("half-best").textContent(),"3/3");
  await page.screenshot({path:"visual-evidence/half-adder-lesson.png"});
  await page.getByTestId("jump-academy-representation").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-representation");
  await page.getByTestId("representation-lesson").waitFor();
  await page.screenshot({path:"visual-evidence/representation-live.png",animations:"disabled"});
  assert.equal(await page.getByTestId("repr-hex").textContent(),"80");
  assert.equal(await page.getByTestId("repr-unsigned").textContent(),"128");
  assert.equal(await page.getByTestId("repr-signed").textContent(),"?");
  await page.getByTestId("repr-negative").click();
  await page.getByTestId("repr-reveal").click();
  assert.equal(await page.getByTestId("repr-signed").textContent(),"-128");
  await page.getByTestId("repr-all").click();
  assert.equal(await page.getByTestId("repr-signed").textContent(),"?");
  await page.getByTestId("repr-negative").click();
  await page.getByTestId("repr-reveal").click();
  assert.equal(await page.getByTestId("repr-signed").textContent(),"-1");
  await page.getByTestId("repr-16").click();
  await page.getByTestId("repr-all").click();
  assert.equal(await page.getByTestId("repr-hex").textContent(),"FFFF");
  assert.equal(await page.getByTestId("repr-unsigned").textContent(),"65535");
  await page.getByTestId("repr-bit-15").click();
  assert.equal(await page.getByTestId("repr-hex").textContent(),"7FFF");
  await page.getByTestId("repr-nonnegative").click();
  await page.getByTestId("repr-reveal").click();
  assert.equal(await page.getByTestId("repr-signed").textContent(),"32767");
  await page.getByTestId("repr-q-0-1").click();
  await page.getByTestId("repr-q-1-2").click();
  await page.getByTestId("repr-q-2-0").click();
  await page.getByTestId("repr-submit").click();
  assert.equal(await page.getByTestId("repr-score").textContent(),"3/3");
  assert.equal(await page.getByTestId("repr-best").textContent(),"3/3");
  // Capture the visible app viewport, not a tall element clipped by the inner scroll container.
  await page.screenshot({path:"visual-evidence/representation-assessment.png",animations:"disabled"});
  await page.getByTestId("chapter-7").locator("summary").click();
  assert.equal(await page.getByTestId("chapter-7").getAttribute("open"),"");
  assert.equal(await page.getByTestId("chapter-7").getByRole("button").count(),1);
  await page.getByTestId("chapter-7").locator("summary").click();
  // Integrated Chapter 7–9 Academy and introductory assessment.
  await page.getByTestId("jump-academy-micro").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-micro");
  await page.getByTestId("micro-lab").waitFor();
  await page.getByTestId("chapter-8").locator("summary").click();
  await page.getByTestId("learn-cpu-organization").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-cpu-organization");
  await page.getByTestId("org-transfer").click();
  assert.match(await page.getByTestId("org-output").textContent(),/ALU=0003/);
  await page.getByTestId("org-push").click();
  await page.getByTestId("org-pop").click();
  assert.match(await page.getByTestId("org-stack-event").textContent(),/ABCD/);
  await page.getByTestId("org-resolve").click();
  assert.match(await page.getByTestId("org-address-result").textContent(),/EA=0200.*Operand=ABCD/);
  await page.getByTestId("chapter-9").locator("summary").click();
  await page.getByTestId("learn-pipeline").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-pipeline");
  await page.getByTestId("pipeline-run").click();
  assert.match(await page.getByTestId("pipeline-metrics").textContent(),/DONE.*6 retired/);
  await page.getByTestId("vector-run").click();
  assert.equal(await page.getByTestId("vector-output").textContent(),"58 64\n139 154");
  await page.getByTestId("float-run").click();
  assert.match(await page.getByTestId("float-output").textContent(),/3E00/);
  await page.getByTestId("jump-academy-practice").click();
  await page.getByTestId("assessment-chapter").selectOption("7");
  await page.getByTestId("assessment-start").click();
  assert.equal(await page.getByTestId("assessment-progress").textContent(),"0/3");
  assert.equal(await page.getByTestId("assessment-submit").isEnabled(),false);
  for(let i=0;i<3;i++){await page.getByTestId("assessment-option-0").click();if(i<2)await page.getByTestId("assessment-next").click();}
  await page.getByTestId("assessment-submit").click();
  await page.getByTestId("assessment-score").waitFor();
  await page.getByTestId("assessment-done").click();
  await page.getByTestId("jump-guided-academy").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-guided");
  await page.getByTestId("guided-search").fill("Effective addresses");
  await page.getByTestId("guided-chapter-8").click();
  assert.equal(await page.getByTestId("guided-check-0").isEnabled(),false);
  await page.getByTestId("guided-option-0-0").click();
  await page.getByTestId("guided-check-0").click();
  assert.match(await page.getByTestId("guided-feedback-0").textContent(),/Not quite/);
  await page.getByTestId("guided-question-0").getByRole("button",{name:"Try again"}).click();
  await page.getByTestId("guided-option-0-1").click();
  await page.getByTestId("guided-check-0").click();
  assert.match(await page.getByTestId("guided-feedback-0").textContent(),/Correct/);
  assert.match(await page.getByTestId("guided-progress").textContent(),/1\/26/);
  await page.getByTestId("guided-open-lab").click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-cpu-organization");
  await page.getByRole("button",{name:"Open RTL workbench and examples"}).click();
  await page.getByTestId("rtl-panel").waitFor();
  await page.getByRole("button",{name:"Learn",exact:true}).first().click();
  await page.getByRole("button",{name:"Open experiment"}).click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]').textContent.includes("SUM1"));
  await page.getByRole("button",{name:"Full adder",exact:true}).click();
  await page.getByTestId("project-replace-confirm").click();
  await page.getByTestId("truth-toggle").click();
  assert.equal(await page.getByTestId("truth-table").count(),0);
  await page.getByTestId("truth-generate").click();
  await page.getByTestId("truth-table").waitFor();
  assert.equal(await page.locator("[data-truth-row]").count(),8);
  await page.getByTestId("truth-toggle").click();
  await page.locator('[data-node="A"] rect').click();await page.locator('[data-node="B"] rect').click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]').textContent.includes("CARRY1"));
  await page.getByRole("button",{name:"New circuit",exact:true}).last().click();
  await page.getByTestId("project-replace-confirm").click();
  await page.getByRole("button",{name:"Add component INPUT"}).click();
  await page.getByRole("button",{name:"Add component PROBE"}).click();
  await page.locator("[data-out]").click();await page.locator("[data-in]").click();
  await page.waitForFunction(()=>document.querySelectorAll(".wire").length===1);
  const probe=page.locator("[data-in]").locator("..");
  await probe.focus();
  await page.getByRole("button",{name:/^Disconnect /}).click();
  await page.waitForFunction(()=>document.querySelectorAll(".wire").length===0);
  await page.waitForFunction(()=>document.querySelector("[data-inspect-pin]")?.dataset.signal==="?");
  assert.match(await page.locator("[data-inspect-pin]").textContent(),/Unconnected/);
  const outputPin=page.locator("[data-out]"),inputPin=page.locator("[data-in]");
  await outputPin.focus();await page.keyboard.press("Enter");
  assert.equal(await outputPin.getAttribute("aria-pressed"),"true");
  await page.keyboard.press("Escape");
  assert.equal(await outputPin.getAttribute("aria-pressed"),"false");
  await outputPin.focus();await page.keyboard.press("Space");
  await inputPin.focus();await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelectorAll(".wire").length===1);
  const inputPart=outputPin.locator(".."),position=await inputPart.getAttribute("transform");
  await inputPart.focus();await page.keyboard.press("ArrowRight");
  assert.notEqual(await inputPart.getAttribute("transform"),position);
  await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-probe]')?.textContent==="1");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-probe]')?.textContent==="0");
  // Import and export a versioned offline project; malformed input cannot replace it.
  const project={format:"mano-circuit",version:1,nodes:[{id:"N1",type:"INPUT",x:40,y:70,value:1},{id:"N2",type:"NOT",x:230,y:70},{id:"P",type:"PROBE",x:430,y:70}],wires:[{from:"N1",to:"N2",pin:0},{from:"N2",to:"P",pin:0}]};
  const pickerProject=page.getByTestId("project-file");
  const importFixture=async value=>pickerProject.setInputFiles({name:"fixture.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))});
  await importFixture(project);
  await page.getByTestId("project-replace-confirm").click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="P"]')?.textContent==="0");
  assert.equal(await page.getByTestId("project-status").textContent(),"Project loaded");
  const download=page.waitForEvent("download");
  await page.getByTestId("project-export").click();
  const saved=await download;
  assert.equal(saved.suggestedFilename(),"circuit.mano");
  const {readFile}=await import("node:fs/promises");
  const manoProject=JSON.parse(await readFile(await saved.path(),"utf8"));
  assert.deepEqual(manoProject,{format:"mano-project",version:1,kind:"circuit",payload:{nodes:project.nodes,wires:project.wires}});
  await pickerProject.setInputFiles({name:"fixture.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(manoProject))});
  await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.textContent==="Project loaded");
  await page.waitForFunction(()=>document.querySelector('[data-probe="P"]')?.textContent==="0");
  await pickerProject.setInputFiles({name:"transitional.datmano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...manoProject,format:"datmano"}))});
  await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.textContent==="Project loaded");
  await page.waitForFunction(()=>document.querySelector('[data-probe="P"]')?.textContent==="0");
  for(const bad of [{...manoProject,kind:"rtl"},{...manoProject,version:2},{...manoProject,payload:null},{...project,version:2},{...project,nodes:[...project.nodes,project.nodes[0]]},{...project,wires:[...project.wires,{from:"N2",to:"N2",pin:0}]},{...project,wires:[{from:"N2",to:"N2",pin:0}]}]){
   await importFixture(bad);
   await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert");
   assert.equal(await page.locator("[data-node]").count(),3);
   assert.equal(await page.locator('[data-probe="P"]').textContent(),"0");
  }
  const legacyBytes=await readFile(new URL("./fixtures/qt-beta-full-adder.mano",import.meta.url));
  await pickerProject.setInputFiles({name:"qt-beta-full-adder.mano",mimeType:"application/json",buffer:legacyBytes});
  await page.waitForFunction(()=>document.querySelector('[data-probe="S"]')?.textContent==="0"&&document.querySelector('[data-probe="Cout"]')?.textContent==="0");
  assert.equal(await page.locator("[data-node]").count(),10);
  assert.equal(await page.locator(".wire").count(),12);
  assert.equal(await page.locator('[data-node="A"]').getAttribute("transform"),"translate(26 35)");
  assert.equal(await page.locator('[data-node="S"]').getAttribute("transform"),"translate(760 50)");
  let previous=0;
  for(let row=0;row<8;row++){
   for(const [bit,id] of [[4,"A"],[2,"B"],[1,"Cin"]]){
    if((row^previous)&bit)await page.locator('[data-node="'+id+'"]').press("Enter");
   }
   const total=Number(Boolean(row&4))+Number(Boolean(row&2))+Number(Boolean(row&1));
   await page.waitForFunction(([s,c])=>document.querySelector('[data-probe="S"]')?.textContent===String(s)&&document.querySelector('[data-probe="Cout"]')?.textContent===String(c),[total%2,Math.floor(total/2)]);
   previous=row;
  }
  const rawQt=await readFile(new URL("./fixtures/qt-beta-full-adder.mano-logic.json",import.meta.url));
  await pickerProject.setInputFiles({name:"qt-beta-full-adder.mano-logic.json",mimeType:"application/json",buffer:rawQt});
  await page.getByTestId("project-replace-confirm").click();
  // Reloading the Qt design alone resets all inputs; saved Qt files hold topology, not current input values.
  await page.waitForFunction(()=>document.querySelector('[data-probe="S"]')?.textContent==="0"&&document.querySelector('[data-probe="Cout"]')?.textContent==="0");
  assert.equal(await page.getByTestId("project-status").textContent(),"Project loaded");
  assert.equal(await page.locator("[data-node]").count(),10);
  assert.equal(await page.locator(".wire").count(),12);
  // Qt v2 also accepts an omitted positions field, which is equivalent to an empty layout.
  const layoutless=JSON.parse(rawQt.toString("utf8"));
  delete layoutless.positions;
  const versionOne={...layoutless,version:1};
  let generatedPositions;
  for(const [name,payload] of [
   ["layoutless.mano-logic.json",layoutless],
   ["layoutless.mano",{format:"mano-studio",version:1,kind:"circuit",payload:layoutless}],
   ["legacy-v1.mano-logic.json",versionOne],
   ["legacy-v1.mano",{format:"mano-studio",version:1,kind:"circuit",payload:versionOne}],
  ]){
   await pickerProject.setInputFiles({name,mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))});
   await page.waitForFunction(()=>{
    const status=document.querySelector('[data-testid="project-status"]');
    return status?.textContent==="Project loaded"||status?.getAttribute("role")==="alert";
   });
   assert.equal(await page.getByTestId("project-status").textContent(),"Project loaded",name);
   await page.waitForFunction(()=>document.querySelector('[data-probe="S"]')?.textContent==="0"&&document.querySelector('[data-probe="Cout"]')?.textContent==="0");
   const capture=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const migrated=JSON.parse(await readFile(await (await capture).path(),"utf8")).payload;
   assert.deepEqual(migrated.wires,[
    ...layoutless.gates.flatMap(gate=>gate.inputs.map((from,pin)=>({from,to:gate.output,pin}))),
    ...layoutless.outputs.map(([to,from])=>({from,to,pin:0})),
   ]);
   assert.equal(new Set(migrated.nodes.map(n=>n.x+":"+n.y)).size,10);
   assert.ok(migrated.nodes.filter(n=>n.type==="INPUT").every(n=>n.value===0));
   if(generatedPositions)assert.deepEqual(migrated.nodes,generatedPositions);
   generatedPositions=migrated.nodes;
  }
  await page.locator('[data-node="Cin"]').press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-probe="S"]')?.textContent==="1");
  // A v1 file with unexpected layout data cannot be silently reinterpreted.
  await pickerProject.setInputFiles({name:"v1-with-layout.mano-logic.json",mimeType:"application/json",
   buffer:Buffer.from(JSON.stringify({...versionOne,positions:[["A",17,27]]}))});
  await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert");
  assert.equal(await page.locator('[data-probe="S"]').textContent(),"1");
  assert.equal(await page.locator('[data-probe="Cout"]').textContent(),"0");
  assert.equal(await page.locator('[data-node="A"]').getAttribute("transform"),"translate("+generatedPositions[0].x+" "+generatedPositions[0].y+")");
  const legacy=JSON.parse(legacyBytes.toString("utf8"));
  const atEdge=structuredClone(legacy);
  const aPosition=atEdge.payload.positions.find(([id])=>id==="A");
  aPosition.splice(1,2,820,384);
  await importFixture(atEdge);
  await page.getByTestId("project-replace-confirm").click();
  const edgeGate=page.locator('[data-node="A"]');
  await page.waitForFunction(()=>document.querySelector('[data-node="A"]')?.getAttribute("transform")==="translate(820 384)");
  await edgeGate.press("ArrowRight");
  await edgeGate.press("ArrowDown");
  assert.equal(await edgeGate.getAttribute("transform"),"translate(820 384)","outward arrow keys must not move an edge part inward");
  await edgeGate.press("ArrowLeft");
  assert.equal(await edgeGate.getAttribute("transform"),"translate(810 384)","a horizontal movement must preserve the imported vertical coordinate");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await edgeGate.getAttribute("transform"),"translate(820 384)");
  const center=await edgeGate.evaluate(el=>{
   const matrix=el.getScreenCTM();
   const origin=new DOMPoint(50,30).matrixTransform(matrix);
   return {x:origin.x,y:origin.y};
  });
  const dragFromEdge=async(dx)=>{
   await page.mouse.move(center.x,center.y);
   await page.mouse.down();
   await page.mouse.move(center.x+dx,center.y,{steps:4});
   await page.mouse.up();
  };
  await dragFromEdge(18);
  assert.equal(await edgeGate.getAttribute("transform"),"translate(820 384)");
  assert.equal(await edgeGate.locator(".nodeValue").textContent(),"0","an outward drag is not an input click");
  await dragFromEdge(-18);
  const moved=await edgeGate.getAttribute("transform");
  assert.notEqual(moved,"translate(820 384)");
  assert.match(moved,/ 384\)$/,"a horizontal drag must preserve the imported vertical coordinate");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await edgeGate.getAttribute("transform"),"translate(820 384)");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.notEqual(await edgeGate.getAttribute("transform"),"translate(820 384)","outward no-ops must not add undo entries");
  // The maximum Qt gate arity is four; three and four have their own positive fixture.
  const tooWide=structuredClone(legacy);
  tooWide.payload.gates[0].inputs.push("Cin","A","B");
  const outside=structuredClone(legacy);
  // Larger valid Qt diagrams are supported, but the explicit world bound still applies.
  outside.payload.positions[0][1]=6000;
  for(const payload of [
   JSON.stringify({...legacy,kind:"cpu-run",payload:{steps:[]}}),
   JSON.stringify(tooWide),
   JSON.stringify(outside),
   JSON.stringify({...layoutless,positions:null}),
   JSON.stringify({...layoutless,unexpected:true}),
   legacyBytes.toString("utf8").replace('"version": 1','"version": 9, "version": 1'),
   rawQt.toString("utf8").replace('"version": 2','"version": 9, "version": 2'),
  ]){
   await pickerProject.setInputFiles({name:"unsupported-qt.mano",mimeType:"application/json",buffer:Buffer.from(payload)});
   await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert");
   assert.equal(await page.locator("[data-node]").count(),10);
   assert.equal(await page.locator(".wire").count(),12);
   assert.equal(await page.locator('[data-probe="S"]').textContent(),"1");
   assert.equal(await page.locator('[data-probe="Cout"]').textContent(),"0");
  }
  await importFixture(project);
  await page.getByTestId("project-replace-confirm").click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="P"]')?.textContent==="0");
  await page.getByRole("button",{name:"Add component INPUT"}).click();
  const ids=await page.locator("[data-node]").evaluateAll(ns=>ns.map(n=>n.dataset.node));
  assert.equal(new Set(ids).size,4);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await page.locator("[data-node]").count(),3);
  await page.getByRole("button",{name:"Half adder",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]').textContent.includes("SUM0"));
  await mkdir("visual-evidence",{recursive:true});await page.screenshot({path:"visual-evidence/workbench-light.png"});
  await page.getByRole("button",{name:"New circuit",exact:true}).last().click();
  for(const kind of ["INPUT","AND","OR","XOR","NAND","NOR","XNOR","NOT","PROBE"]){
   await page.getByRole("button",{name:"Add component "+kind,exact:true}).click();
   const part=page.locator('[data-node]').last();
   assert.equal(await part.locator('[data-symbol]').getAttribute("data-symbol"),kind);
   assert.equal(await part.locator('[data-in]').count(),kind==="INPUT"?0:["NOT","PROBE"].includes(kind)?1:2);
   assert.equal(await part.locator('[data-out]').count(),kind==="PROBE"?0:1);
   assert.equal(await part.locator('[data-symbol-detail="inversion"]').count(),["NOT","NAND","NOR","XNOR"].includes(kind)?1:0);
   assert.equal(await part.locator('[data-symbol-detail="xor-curve"]').count(),["XOR","XNOR"].includes(kind)?1:0);
   if(["AND","OR","XOR","NAND","NOR","XNOR","NOT"].includes(kind))assert.equal(await part.locator('.gateGraphic path.node').count(),1);
  }
  await page.screenshot({path:"visual-evidence/workbench-gate-symbols.png"});
  for(const [kind,expected] of [["NAND",[1,1,1,0]],["NOR",[1,0,0,0]],["XNOR",[1,0,0,1]]]){
   await page.getByRole("button",{name:"New circuit",exact:true}).last().click();
   await page.getByTestId("project-replace-confirm").click();
   for(const type of ["INPUT","INPUT",kind,"PROBE"])await page.getByRole("button",{name:"Add component "+type,exact:true}).click();
   const parts=page.locator("[data-node]");
   for(const [from,to,pin] of [[0,2,0],[1,2,1],[2,3,0]]){
    await parts.nth(from).locator("[data-out]").focus();await page.keyboard.press("Enter");
    await parts.nth(to).locator('[data-in][data-pin="'+pin+'"]').focus();await page.keyboard.press("Enter");
    await page.waitForFunction(count=>document.querySelectorAll(".wire").length===count,from+1);
   }
   for(const [i,toggle] of [[0,-1],[1,1],[3,0],[2,1]]){
    if(toggle>=0){await parts.nth(toggle).focus();await page.keyboard.press("Enter");}
    await page.waitForFunction(v=>document.querySelector("[data-probe]")?.textContent===String(v),expected[i]);
   }
  }
  await page.getByRole("button",{name:"Half adder",exact:true}).click();
  await page.getByTestId("project-replace-confirm").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="outputs"]').textContent.includes("SUM0"));
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();await page.getByRole("button",{name:"Dark",exact:true}).click();await page.getByRole("button",{name:"Finish"}).click();
  await page.screenshot({path:"visual-evidence/workbench-dark.png"});
  await page.getByTestId("nav-rtl").click();
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  assert.equal(await page.getByTestId("rtl-mode").inputValue(),"auto");
  const codeInput=page.locator('[data-testid="rtl-monaco"] textarea.inputarea');
  await assertEditorTabNavigation();
  await codeInput.focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("AC ← 0");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"").includes("AC←0"));
  await page.getByTestId("rtl-pad-toggle").click();
  const drKey=page.locator('[data-symbol="DR"]');
  await codeInput.focus();await page.keyboard.press("End");await page.keyboard.press("Shift+ArrowLeft");
  await drKey.focus();await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"")==="AC←DR");
  assert.equal(await drKey.evaluate(el=>document.activeElement===el),true,"Keyboard symbol insertion should retain pad focus");
  await page.keyboard.press("Space");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"")==="AC←DRDR");
  await codeInput.focus();await page.keyboard.press("Control+z");await page.keyboard.press("Control+z");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"")==="AC←0");
  await codeInput.focus();await page.keyboard.press("End");await page.keyboard.press("Shift+ArrowLeft");
  await page.locator('[data-symbol="DR"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"").includes("AC←DR"));
  await page.keyboard.press("Control+z");
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"").includes("AC←0"));
  await page.getByTestId("rtl-pad-toggle").click();
  await page.getByTestId("rtl-editor-toggle").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-pad-toggle").click();
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();el.setSelectionRange(3,4);});
  await page.locator('[data-symbol="←"]').click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();el.setSelectionRange(5,6);});
  await page.locator('[data-symbol="DR"]').click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← DR");
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();el.setSelectionRange(5,7);});
  const acKey=page.locator('[data-symbol="AC"]');
  await acKey.focus();await page.keyboard.press("Enter");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC");
  assert.equal(await acKey.evaluate(el=>document.activeElement===el),true,"Plain text insertion should retain keyboard focus");
  await page.keyboard.press("Space");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← ACAC");
  await page.getByTestId("rtl-source").fill("AC ← 0");
  await page.getByTestId("rtl-pad-toggle").click();
  await page.getByTestId("rtl-editor-toggle").click();
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  await page.screenshot({path:"visual-evidence/workbench-monaco.png"});
  await page.getByTestId("rtl-editor-toggle").click();
  await page.getByTestId("rtl-source").fill("AC ← 0");
  assert.equal(await page.getByTestId("rtl-convert").isDisabled(),true);
  assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
  await page.getByRole("button",{name:"Learn",exact:true}).first().click();
  await page.getByTestId("nav-rtl").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-mode").selectOption("untimed");
  await page.getByTestId("rtl-example").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-example-cancel").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-example").click();
  await page.getByTestId("rtl-example-confirm").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"DR ← M[AR]\nAC ← DR");
  await page.getByTestId("rtl-mode").selectOption("timed");
  await page.getByTestId("rtl-example").click();
  await page.getByTestId("rtl-example-confirm").click();
  assert.match(await page.getByTestId("rtl-source").inputValue(),/D2T4/);
  const picker=page.locator('[data-testid="rtl-panel"] input[type="file"]');
  const valid="D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, E ← Cout, SC ← 0";
  await picker.setInputFiles({name:"bom-crlf.rtl",mimeType:"text/plain",buffer:Buffer.from("\uFEFF"+valid.replace(/\n/g,"\r\n"))});
  await page.getByTestId("rtl-file-cancel").click();
  assert.match(await page.getByTestId("rtl-source").inputValue(),/D2T4/);
  await picker.setInputFiles({name:"bom-crlf.rtl",mimeType:"text/plain",buffer:Buffer.from("\uFEFF"+valid.replace(/\n/g,"\r\n"))});
  await page.getByTestId("rtl-file-confirm").click();
  await page.waitForFunction(expected=>document.querySelector('[data-testid="rtl-source"]')?.value===expected,valid);
  assert.match(await page.getByTestId("rtl-file-name").textContent(),/bom-crlf.rtl/);
  const qtRtl=new URL("./fixtures/qt-beta-source-rtl.mano",import.meta.url);
  const qtAsm=new URL("./fixtures/qt-beta-source-asm.mano",import.meta.url);
  const qtFile=async (url,name)=>({name,mimeType:"application/json",buffer:await readFile(url)});
  await picker.setInputFiles(await qtFile(qtRtl,"lesson.MANO"));
  await page.getByTestId("rtl-file-cancel").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),valid);
  await picker.setInputFiles(await qtFile(qtRtl,"lesson.MANO"));
  await page.getByTestId("rtl-file-confirm").click();
  const qtRtlText="D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0";
  assert.equal(await page.getByTestId("rtl-source").inputValue(),qtRtlText);
  await picker.setInputFiles(await qtFile(qtAsm,"wrong-editor.mano"));
  await page.getByTestId("rtl-error").filter({hasText:"SOURCE_PROJECT_ASM"}).waitFor({timeout:4000});
  assert.match(await page.getByTestId("rtl-error").textContent(),/Assembly to RTL/);
  assert.equal(await page.getByTestId("rtl-source").inputValue(),qtRtlText);
  assert.equal(await page.getByTestId("rtl-file-confirm").count(),0);
  await picker.setInputFiles(await qtFile(new URL("./fixtures/qt-beta-full-adder.mano",import.meta.url),"circuit.mano"));
  await page.getByTestId("rtl-error").filter({hasText:"SOURCE_PROJECT_CIRCUIT"}).waitFor({timeout:4000});
  assert.match(await page.getByTestId("rtl-error").textContent(),/Circuit lab/);
  assert.equal(await page.getByTestId("rtl-source").inputValue(),qtRtlText);
  assert.equal(await page.getByTestId("rtl-file-confirm").count(),0);
  for(const file of [
   {name:"duplicate.mano",mimeType:"application/json",buffer:Buffer.from('{"format":"mano-studio","version":1,"kind":"rtl","payload":"first","payload":"last"}')},
   {name:"wrong-version.mano",mimeType:"application/json",buffer:Buffer.from('{"format":"mano-studio","version":2,"kind":"rtl","payload":"bad"}')},
   {name:"invalid-circuit.mano",mimeType:"application/json",buffer:Buffer.from('{"format":"mano-project","version":1,"kind":"circuit","payload":{"nodes":[{}],"wires":[]}}')}]) {
   await picker.setInputFiles(file);
   await page.getByTestId("rtl-error").filter({hasText:"SOURCE_PROJECT_FORMAT"}).waitFor({timeout:4000});
   assert.match(await page.getByTestId("rtl-error").textContent(),/SOURCE_PROJECT_FORMAT/);
   assert.equal(await page.getByTestId("rtl-source").inputValue(),qtRtlText);
   assert.equal(await page.getByTestId("rtl-file-confirm").count(),0);
  }
  await picker.setInputFiles({name:"same.rtl",mimeType:"text/plain",buffer:Buffer.from(valid)});
  await page.getByTestId("rtl-file-confirm").click();
  await picker.setInputFiles({name:"invalid.rtl",mimeType:"text/plain",buffer:Buffer.from([0xc3,0x28])});
  await page.getByTestId("rtl-error").waitFor();
  assert.match(await page.getByTestId("rtl-error").textContent(),/^SOURCE_FILE_UTF8 · This source file is not valid UTF-8/);
  assert.equal(await page.getByTestId("rtl-error").getAttribute("role"),"alert");
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await page.getByTestId("rtl-error").textContent(),/^SOURCE_FILE_UTF8 · این فایل UTF-8 معتبر نیست/);
  assert.match(await page.getByTestId("rtl-error").getAttribute("title"),/This source file is not valid UTF-8/);
  await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
  await page.getByRole("button",{name:"English"}).click();
  await page.getByRole("button",{name:"Finish"}).click();
  assert.match(await page.getByTestId("rtl-error").textContent(),/This source file is not valid UTF-8/);
  assert.equal(await page.getByTestId("rtl-source").inputValue(),valid);
  assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
  await picker.setInputFiles({name:"oversize.rtl",mimeType:"text/plain",buffer:Buffer.alloc(1048577,65)});
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-error"]')?.textContent.includes("RTL_LIMIT"));
  assert.equal(await page.getByTestId("rtl-source").inputValue(),valid);
  await picker.setInputFiles({name:"recovered.rtl",mimeType:"text/plain",buffer:Buffer.from("AC ← 0")});
  await page.getByTestId("rtl-file-confirm").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-source"]')?.value==="AC ← 0");
  assert.equal(await page.getByTestId("rtl-error").count(),0);
  await page.screenshot({path:"visual-evidence/workbench-rtl.png"});
  const rtlLibraryToggle=page.getByTestId("rtl-library-toggle");
  await rtlLibraryToggle.click();
  const declaredCatalogCount=Number(await rtlLibraryToggle.getAttribute("data-example-count"));
  assert.equal(declaredCatalogCount,43);
  assert.equal(await page.locator("[data-example]").count(),declaredCatalogCount);
  const exampleSearch=page.getByTestId("rtl-example-search");
  for(const [query,id] of [["ac<- m[ 100 ]","load"],["AC := AC'","complement"],["LDA I ۲۰۰","indirect"],["خواندن غيرمستقيم حافظه","indirect"],["پاك كردن انباره","clear"]]){
   await exampleSearch.fill(query);
   assert.ok(await page.locator('[data-example="'+id+'"]').isVisible(),`Expected ${id} for ${query}`);
  }
  await exampleSearch.fill("AC := AC'");
  assert.equal(await page.locator('[data-preview-example="complement"] .rtlExampleCode pre').first().textContent(),"AC ← AC′");
  await exampleSearch.fill("A C <- M[100]");
  assert.equal(await page.locator("[data-example]").count(),0);
  await exampleSearch.fill("");

  const expectedAddStore=(await readFile(new URL("../../../examples/add_store.asm",import.meta.url),"utf8")).trimEnd().replace(/\r\n/g,"\n");
  const previousExampleMode=await page.getByTestId("rtl-mode").inputValue();
  for(const [id,mode] of [["add-store-timed","timed"],["add-store-untimed","untimed"]]){
   await exampleSearch.fill(mode==="timed"?"full timed trace":"untimed trace");
   await page.locator('[data-example="'+id+'"]').click();
   const preview=page.locator('[data-preview-example="'+id+'"]');
   assert.equal(await preview.getAttribute("data-preview-mode"),mode);
   const fixture=(await readFile(new URL("../../../examples/add_store_"+mode+".rtl",import.meta.url),"utf8")).trimEnd().replace(/\r\n/g,"\n");
   const panes=preview.locator(".rtlExampleCode pre");
   assert.equal(await panes.first().textContent(),fixture);
   assert.equal(await panes.last().textContent(),expectedAddStore);
   await page.getByTestId("rtl-library-load").click();
   assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
   await page.getByTestId("rtl-example-cancel").click();
   assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
   await page.getByTestId("rtl-library-load").click();
   await page.getByTestId("rtl-example-confirm").click();
   assert.equal(await page.getByTestId("rtl-source").inputValue(),fixture);
   assert.equal(await page.getByTestId("rtl-mode").inputValue(),mode);
   assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
   await page.getByTestId("rtl-source").fill("AC ← 0");
   await page.getByTestId("rtl-mode").selectOption(previousExampleMode);
  }
  await exampleSearch.fill("");
  await page.getByTestId("rtl-example-category").selectOption("guided");
  assert.equal(await page.locator("[data-example]").count(),24);
  await page.getByTestId("rtl-example-search").fill("scratch");
  assert.deepEqual(await page.locator("[data-example]").evaluateAll(rows=>rows.map(row=>row.dataset.example).sort()),["multiply","multiply-scratch-full","multiply-scratch-zero","scratch-add","scratch-subtract"]);
  await page.locator('[data-example="multiply"]').click();
  await page.getByTestId("rtl-library-load").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-example-cancel").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← 0");
  await page.getByTestId("rtl-library-load").click();
  await page.getByTestId("rtl-example-confirm").click();
  assert.equal(await page.getByTestId("rtl-mode").inputValue(),"guided");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC × 5 USING M[300]");
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
  await page.screenshot({path:"visual-evidence/workbench-examples.png"});
  await exampleSearch.fill("AC ← AC >> 2");
  await page.getByTestId("rtl-library-load").click();await page.getByTestId("rtl-example-confirm").click();
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC >> 2");assert.equal(await page.getByTestId("rtl-mode").inputValue(),"guided");
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();const start=el.value.indexOf(">>");el.setSelectionRange(start,start+2);});
  if(!await page.locator('[data-symbol="<<"]').isVisible())await page.getByTestId("rtl-pad-toggle").click();
  const shiftLeft=page.locator('[data-symbol="<<"]');assert.match(await shiftLeft.getAttribute("aria-label"),/guided/);await shiftLeft.press("Enter");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC << 2");
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();const start=el.value.indexOf(" << ");el.setSelectionRange(start,start+4);});
  const asr=page.locator('[data-symbol=" ASR "]');assert.match(await asr.getAttribute("aria-label"),/guided/);await asr.press("Enter");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC ASR 2");
  await page.getByTestId("rtl-source").evaluate(el=>{el.focus();const start=el.value.indexOf(" ASR ");el.setSelectionRange(start,start+5);});
  const rcl=page.locator('[data-symbol=" RCL "]');assert.match(await rcl.getAttribute("aria-label"),/guided/);await rcl.press("Enter");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),"AC ← AC RCL 2");
  await page.getByTestId("rtl-pad-toggle").click();
  await page.getByTestId("rtl-example-search").fill("nonexistent fixture");
  assert.equal(await page.locator("[data-example]").count(),0);
  await page.getByTestId("rtl-example-search").fill("ضرب");
  assert.deepEqual(await page.locator("[data-example]").evaluateAll(rows=>rows.map(row=>row.dataset.example).sort()),["multiply","multiply-scratch-full","multiply-scratch-zero"]);
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await page.getByTestId("rtl-library-toggle").textContent(),/کتابخانه/);
  await page.getByTestId("rtl-example-category").selectOption("all");
  await exampleSearch.fill("پاك كردن انباره");
  assert.equal(await page.locator('[data-preview-example="clear"]').count(),1);
  await exampleSearch.fill("LDA I ٢٠٠");
  assert.equal(await page.locator('[data-preview-example="indirect"]').count(),1);
  await exampleSearch.fill("شیفت منطقی راست تمام ۱۶ بیت");
  assert.equal(await page.locator('[data-preview-example="logical-shift-full"]').count(),1);
  await exampleSearch.fill("رد زمان‌دار کامل");
  assert.equal(await page.locator('[data-preview-example="add-store-timed"]').count(),1);
  await exampleSearch.fill("LDA I ٢٠٠");


  await page.screenshot({path:"visual-evidence/workbench-examples-fa.png"});
  await page.setViewportSize({width:720,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.getByTestId("rtl-library-toggle").click();
  await page.getByTestId("nav-cpu").click();
  await page.getByTestId("cpu-panel").waitFor();
  assert.equal(await page.getByTestId("cpu-run").isDisabled(),true);
  assert.match(await page.getByTestId("cpu-source").inputValue(),/ORG 100/);
  await page.getByTestId("cpu-source").fill("CLA\nHLT");
  await page.getByTestId("cpu-limit").selectOption("32");
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("nav-cpu").click();
  assert.equal(await page.getByTestId("cpu-source").inputValue(),"CLA\nHLT");
  assert.equal(await page.getByTestId("cpu-limit").inputValue(),"32");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.screenshot({path:"visual-evidence/workbench-cpu-fa.png"});
  await page.getByRole("button",{name:"آموزش",exact:true}).first().click();
  await page.getByTestId("learn-mux").click();
  await page.getByTestId("circuit-experiment").waitFor();
  assert.equal(await page.getByTestId("circuit-experiment").inputValue(),"mux");
  await page.getByTestId("truth-toggle").click();
  await page.getByTestId("truth-generate").click();
  await page.getByTestId("truth-table").waitFor();
  const mux=await page.locator("[data-truth-row]").evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll("td")].slice(0,4).map(c=>Number(c.textContent))));
  assert.deepEqual(mux,[[0,0,0,0],[0,0,1,0],[0,1,0,0],[0,1,1,1],[1,0,0,1],[1,0,1,1],[1,1,0,0],[1,1,1,1]]);
  await page.getByTestId("truth-apply-7").click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="Y"]')?.textContent==="1");
  await page.getByTestId("circuit-experiment").selectOption("decoder");
  await page.getByTestId("project-replace-confirm").click();
  assert.equal(await page.getByTestId("truth-table").count(),0);
  await page.getByTestId("truth-generate").click();
  await page.getByTestId("truth-table").waitFor();
  const dec=await page.locator("[data-truth-row]").evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll("td")].slice(0,6).map(c=>Number(c.textContent))));
  assert.deepEqual(dec,[[0,0,1,0,0,0],[0,1,0,1,0,0],[1,0,0,0,1,0],[1,1,0,0,0,1]]);
  await page.getByRole("button",{name:"بازگشت",exact:true}).click();
  assert.equal(await page.getByTestId("circuit-experiment").inputValue(),"mux");
  await page.waitForFunction(()=>document.querySelector('[data-probe="Y"]')?.textContent==="1");
  await page.getByRole("button",{name:"بازنشانی",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="Y"]')?.textContent==="0");
  await page.setViewportSize({width:1366,height:900});
  await page.screenshot({path:"visual-evidence/workbench-mux-fa.png"});
  await page.getByTestId("circuit-experiment").selectOption("decoder");
  await page.screenshot({path:"visual-evidence/workbench-decoder-fa.png"});
  await page.getByRole("button",{name:"آموزش",exact:true}).first().click();
  await page.getByTestId("learn-sequential").click();
  await page.getByTestId("seq-panel").waitFor();
  assert.equal(await page.getByTestId("seq-run").isDisabled(),true);
  assert.equal(await page.locator("[data-seq-row]").count(),5);
  await page.getByTestId("seq-kind").selectOption("JK");
  await page.getByTestId("seq-b-0").click();
  assert.equal(await page.getByTestId("seq-b-0").textContent(),"1");
  await page.getByTestId("seq-add").click();
  assert.equal(await page.locator("[data-seq-row]").count(),6);
  await page.getByTestId("nav-cpu").click();
  await page.getByTestId("nav-sequential").click();
  assert.equal(await page.getByTestId("seq-kind").inputValue(),"JK");
  assert.equal(await page.locator("[data-seq-row]").count(),6);
  await page.getByTestId("seq-example").click();
  assert.equal(await page.locator("[data-seq-row]").count(),6);
  const keepPersianDraft=page.getByRole("button",{name:"پیش‌نویس بماند",exact:true});
  await keepPersianDraft.waitFor();
  assert.equal(await keepPersianDraft.evaluate(e=>document.activeElement===e),true);
  await page.getByRole("button",{name:"جایگزینی با مثال",exact:true}).click();
  assert.equal(await page.locator("[data-seq-row]").count(),5);
  await page.setViewportSize({width:720,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.screenshot({path:"visual-evidence/workbench-sequential-fa.png"});
  await page.getByTestId("seq-register-tab").click();
  assert.equal(await page.getByTestId("reg-run").isDisabled(),true);
  assert.equal(await page.locator("[data-reg-row]").count(),6);
  await page.getByTestId("reg-width").selectOption("3");
  assert.match(await page.getByRole("alert").filter({hasText:"مقادیر اولیه"}).textContent(),/7/);
  await page.getByTestId("reg-initial").fill("5");
  await page.getByTestId("reg-kind").selectOption("RIGHT");
  await page.getByTestId("reg-serial-0").click();
  await page.getByTestId("reg-add").click();
  assert.equal(await page.locator("[data-reg-row]").count(),7);
  await page.getByRole("button",{name:"فلیپ‌فلاپ",exact:true}).click();
  await page.getByTestId("seq-register-tab").click();
  assert.equal(await page.getByTestId("reg-initial").inputValue(),"5");
  assert.equal(await page.getByTestId("reg-kind").inputValue(),"RIGHT");
  assert.equal(await page.locator("[data-reg-row]").count(),7);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  await page.screenshot({path:"visual-evidence/workbench-register-fa.png"});
  await page.getByTestId("nav-about").click();
  assert.equal(await page.locator(".aboutTeam>div").count(),4);
  assert.match(await page.getByRole("dialog",{name:"درباره مانو استودیو"}).textContent(),/سیاوش اسحقی/);
  await page.getByTestId("about-close").click();
  await page.getByRole("button",{name:"آموزش",exact:true}).first().click();
  await page.getByTestId("practice-option-0").click();
  await page.getByTestId("practice-check").click();
  await page.getByTestId("practice-retry").click();
  assert.equal(await page.getByTestId("practice-progress").textContent(),"0/5");
  await page.getByTestId("practice-option-2").click();
  await page.getByTestId("practice-check").click();
  await page.getByTestId("practice-next").click();
  assert.equal(await page.getByTestId("practice-progress").textContent(),"1/5");
  await page.getByTestId("nav-rtl").click();
  await page.getByRole("button",{name:"آموزش",exact:true}).first().click();
  assert.equal(await page.getByTestId("practice-progress").textContent(),"1/5");
  for(const answer of [1,2,3,1]){
    await page.getByTestId("practice-option-"+answer).click();
    await page.getByTestId("practice-check").click();
    await page.getByTestId("practice-next").click();
  }
  assert.equal(await page.getByTestId("practice-progress").textContent(),"5/5");
  await page.getByTestId("practice-reset").click();
  assert.equal(await page.getByTestId("practice-progress").textContent(),"0/5");
  await page.setViewportSize({width:1366,height:900});
  await page.screenshot({path:"visual-evidence/learning-practice-fa.png"});
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-panel").waitFor();
  assert.equal(await page.getByTestId("reverse-convert").isDisabled(),true);
  assert.equal(await page.getByTestId("reverse-export").isDisabled(),true);
  await page.getByTestId("reverse-source").fill("LDA 100\nINC\nHLT");
  await page.getByTestId("reverse-example").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"LDA 100\nINC\nHLT");
  await page.getByTestId("reverse-file-cancel").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"LDA 100\nINC\nHLT");
  await page.getByTestId("reverse-example").click();
  await page.getByTestId("reverse-file-confirm").click();
  assert.match(await page.getByTestId("reverse-source").inputValue(),/^ORG 100/);
  await page.getByTestId("reverse-source").fill("LDA 100\nINC\nHLT");
  await page.getByTestId("reverse-mode").selectOption("timed");
  await page.getByTestId("direction-forward").click();
  await page.getByTestId("direction-reverse").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"LDA 100\nINC\nHLT");
  assert.equal(await page.getByTestId("reverse-mode").inputValue(),"timed");
  await page.getByTestId("reverse-file").setInputFiles({name:"demo.asm",mimeType:"text/plain",buffer:Buffer.from("\uFEFFCLA\r\nHLT")});
  await page.getByTestId("reverse-file-cancel").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"LDA 100\nINC\nHLT");
  await page.getByTestId("reverse-file").setInputFiles({name:"demo.asm",mimeType:"text/plain",buffer:Buffer.from("\uFEFFCLA\r\nHLT")});
  await page.getByTestId("reverse-file-confirm").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"CLA\nHLT");
  await page.getByTestId("reverse-file").setInputFiles({name:"bad.asm",mimeType:"text/plain",buffer:Buffer.from([0xc3,0x28])});
  await page.getByTestId("reverse-error").waitFor();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"CLA\nHLT");
  const reversePicker=page.getByTestId("reverse-file");
  await reversePicker.setInputFiles(await qtFile(qtAsm,"program.mano"));
  await page.getByTestId("reverse-file-cancel").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"CLA\nHLT");
  await reversePicker.setInputFiles(await qtFile(qtAsm,"program.mano"));
  await page.getByTestId("reverse-file-confirm").click();
  const qtAsmText="// مثال آموزشی\nINC\nHLT";
  assert.equal(await page.getByTestId("reverse-source").inputValue(),qtAsmText);
  await reversePicker.setInputFiles(await qtFile(qtRtl,"wrong-editor.mano"));
  await page.getByTestId("reverse-error").waitFor();
  assert.match(await page.getByTestId("reverse-error").textContent(),/SOURCE_PROJECT_RTL.*مبدل RTL به اسمبلی/);
  assert.equal(await page.getByTestId("reverse-error").getAttribute("role"),"alert");
  assert.equal(await page.getByTestId("reverse-source").inputValue(),qtAsmText);
  await page.getByTestId("reverse-source").fill("LDA 100\nINC\nHLT");
  await page.screenshot({path:"visual-evidence/workbench-reverse-fa.png"});
  assert.deepEqual(remoteRequests,[],"Fonts and all workbench assets must be local");
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();server.kill();}
});

test("Sequential input drafts recover in the same tab without replaying traces",async()=>{
 const url="http://127.0.0.1:4148";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4148","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.__traceRequests=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="trace_flip_flop"||command==="trace_register"){
     window.__traceRequests.push({command,args});
     return args.samples.map(row=>command==="trace_flip_flop"
      ?{...row,q:true,rising:false,forbidden:false}:{value:3,rising:false,shifted_out:null});
    }
    return {};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-sequential").click();
  await get("seq-kind").selectOption("JK");
  await get("seq-initial").click();
  await get("seq-b-0").click();
  await get("seq-add").click();
  await get("seq-run").click();
  await page.getByText("Calculated timing waveform",{exact:true}).waitFor();
  await get("seq-register-tab").click();
  await get("reg-kind").selectOption("RIGHT");
  await get("reg-width").selectOption("3");
  await get("reg-initial").fill("3");
  await get("reg-serial-0").click();
  await get("reg-add").click();
  await get("reg-run").click();
  await page.getByText("Bit timing diagram",{exact:true}).waitFor();
  await page.getByRole("spinbutton",{name:"DATA 1",exact:true}).fill("");
  await page.getByRole("spinbutton",{name:"DATA 2",exact:true}).fill("9");
  assert.equal(await get("reg-run").isDisabled(),true);
  await page.reload();
  await get("nav-sequential").click();
  assert.equal(await get("seq-kind").inputValue(),"JK");
  assert.equal(await get("seq-initial").getAttribute("aria-pressed"),"true");
  assert.equal(await get("seq-b-0").getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator("[data-seq-row]").count(),6);
  assert.equal(await page.getByText("Calculated timing waveform",{exact:true}).count(),0);
  await get("seq-register-tab").click();
  assert.equal(await get("reg-kind").inputValue(),"RIGHT");
  assert.equal(await get("reg-width").inputValue(),"3");
  assert.equal(await get("reg-initial").inputValue(),"3");
  assert.equal(await get("reg-serial-0").getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator("[data-reg-row]").count(),7);
  assert.equal(await page.getByRole("spinbutton",{name:"DATA 1",exact:true}).inputValue(),"");
  assert.equal(await page.getByRole("spinbutton",{name:"DATA 2",exact:true}).inputValue(),"9");
  assert.equal(await get("reg-run").isDisabled(),true);
  assert.equal(await page.evaluate(()=>window.__traceRequests.length),0);
  await page.getByRole("spinbutton",{name:"DATA 1",exact:true}).fill("1");
  await page.getByRole("spinbutton",{name:"DATA 2",exact:true}).fill("2");
  await get("reg-run").click();
  await page.getByText("Bit timing diagram",{exact:true}).waitFor();
  const req=await page.evaluate(()=>window.__traceRequests[0]);
  assert.equal(req.command,"trace_register");
  assert.deepEqual([req.args.kind,req.args.width,req.args.initial,req.args.samples.length,req.args.samples[0].serial],["RIGHT",3,3,7,true]);

  const fresh=await browser.newPage();
  await fresh.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   sessionStorage.setItem("mano.classroom.session-draft.v1.flip",JSON.stringify({
    version:1,kind:"SR",initial:true,samples:Array(257).fill({clock:false,a:false,b:false})
   }));
   sessionStorage.setItem("mano.classroom.session-draft.v1.register",JSON.stringify({
    version:1,kind:"LEFT",width:37,initial:4,samples:[]
   }));
  });
  await fresh.goto(url);
  await fresh.getByTestId("nav-sequential").click();
  assert.equal(await fresh.getByTestId("seq-kind").inputValue(),"D");
  assert.equal(await fresh.locator("[data-seq-row]").count(),5);
  await fresh.getByTestId("seq-register-tab").click();
  assert.equal(await fresh.getByTestId("reg-width").inputValue(),"4");
  assert.equal(await fresh.locator("[data-reg-row]").count(),6);
 }finally{await browser?.close();server.kill();}
});

test("CPU Assembly and clock limit survive a same-session reload",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4195","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4195")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const url="http://127.0.0.1:4195";
  const page=await browser.newPage();
  const program="ORG 120\nCLA\nHLT\nEND";
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-cpu").click();
  await page.getByTestId("cpu-source").fill(program);
  await page.getByTestId("cpu-limit").selectOption("512");
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-source").fill("CLA\nEND");
  await page.reload();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"CLA\nEND","CPU and translator drafts must remain separate");
  await page.getByTestId("nav-cpu").click();
  assert.equal(await page.getByTestId("cpu-source").inputValue(),program,"reload must keep the CPU Assembly draft");
  assert.equal(await page.getByTestId("cpu-limit").inputValue(),"512");
  assert.equal(await page.getByTestId("cpu-clock").count(),0);
  await page.getByTestId("cpu-source").fill("");
  await page.reload();
  await page.getByTestId("nav-cpu").click();
  assert.equal(await page.getByTestId("cpu-source").inputValue(),"");
  const fresh=await browser.newPage();
  await fresh.goto(url);
  await fresh.getByRole("button",{name:"Skip tour"}).click();
  await fresh.getByTestId("nav-cpu").click();
  assert.match(await fresh.getByTestId("cpu-source").inputValue(),/^ORG 100\nLDA A\n/);
  assert.equal(await fresh.getByTestId("cpu-limit").inputValue(),"128");

  const damaged=await browser.newPage();
  await damaged.addInitScript(()=>sessionStorage.setItem("mano.classroom.session-draft.v1.cpu",
    JSON.stringify({version:1,source:"do not restore",mode:1024})));
  await damaged.goto(url);
  await damaged.getByRole("button",{name:"Skip tour"}).click();
  await damaged.getByTestId("nav-cpu").click();
  assert.notEqual(await damaged.getByTestId("cpu-source").inputValue(),"do not restore");
  assert.equal(await damaged.getByTestId("cpu-limit").inputValue(),"128");
 }finally{await browser?.close();server.kill();}
});

test("CPU inspector validates memory addresses and links verified trace frames to source", async()=>{
 const url="http://127.0.0.1:4179";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4179","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   const initial={ar:0,dr:0,ir:0,ac:0,pc:0x100,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0};
   window.__TAURI__={core:{invoke:async (command,args)=>{
    if(command==="trace_cpu"){
     if(args.source.includes("UNKNOWN"))throw {line:2,code:"ASM_OPCODE",message:"Unknown named Basic Computer instruction"};
     if(args.source.startsWith(";"))throw {line:1,code:"ASM_EMPTY",message:"No words provided"};
     return {
     image:[[0x100,0x7001],[0x302,0xCAFE],[0xFFF,0x1234]],initial,stop:"LIMIT",
     frames:[
      {timing:0,registers:{...initial,ar:0x100,sc:1},memory_read:null,memory_write:null,rtl:"AR ← PC",source_line:null},
      {timing:1,registers:{...initial,ar:0x100,ir:0x7001,pc:0x101,sc:2},memory_read:[0x100,0x7001],memory_write:null,rtl:"IR ← M[AR], PC ← PC + 1",source_line:2}
     ]
    };}
    return {};
   }}};
  });
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-cpu").click();
  const program="ORG 100\n  HLT   ; target\nEND";
  const source=page.getByTestId("cpu-source");
  await source.fill(program);
  await page.getByTestId("cpu-run").click();
  const address=page.getByTestId("cpu-memory-address");
  await address.waitFor();
  const cpuPageErrors=[];
  page.on("pageerror",error=>cpuPageErrors.push(error.name));
  const traceClock=page.getByTestId("cpu-clock");
  const burstClock=async testId=>{
   await page.getByTestId(testId).evaluate(async button=>{
    // Deliver several activations before a commit can disable the control.
    for(let i=0;i<12;i++)button.click();
    await new Promise(resolve=>requestAnimationFrame(resolve));
   });
  };
  await burstClock("cpu-next");
  assert.deepEqual(cpuPageErrors,[],"A burst must not destabilize the trace workbench");
  assert.match(await traceClock.textContent(),/^2 \/ 2/);
  assert.equal(await page.getByTestId("cpu-next").isDisabled(),true);
  await burstClock("cpu-prev");
  assert.deepEqual(cpuPageErrors,[]);
  assert.match(await traceClock.textContent(),/^0 \/ 2/);
  assert.equal(await page.getByTestId("cpu-prev").isDisabled(),true);
  await page.getByTestId("cpu-next").click();
  const exampleButton=page.getByTestId("cpu-panel").getByRole("button",{name:"Example",exact:true});
  const keepDraft=page.getByTestId("cpu-example-cancel");
  await exampleButton.press("Enter");
  assert.equal(await source.inputValue(),program,"Requesting an example must not discard the current Assembly draft");
  assert.match(await page.getByTestId("cpu-clock").textContent(),/^1 \/ 2/);
  assert.equal(await page.getByTestId("cpu-run").isDisabled(),true);
  assert.equal(await keepDraft.evaluate(el=>document.activeElement===el),true,"Focus the safe choice before offering replacement");
  // Exercise both cancellation paths using actual keyboard focus, not a locator press that moves it.
  for(const key of ["Escape","Enter"]){
   await page.keyboard.press(key);
   assert.equal(await keepDraft.count(),0);
   assert.equal(await exampleButton.evaluate(el=>document.activeElement===el),true);
   assert.equal(await source.inputValue(),program);
   assert.match(await page.getByTestId("cpu-clock").textContent(),/^1 \/ 2/);
   assert.equal(await page.getByTestId("cpu-run").isEnabled(),true);
   if(key==="Escape")await page.keyboard.press("Enter");
  }
  await exampleButton.press("Enter");
  await page.getByTestId("nav-rtl").click();
  assert.equal(await keepDraft.evaluate(el=>document.activeElement===el),false);
  await page.getByTestId("nav-cpu").click();
  assert.equal(await keepDraft.evaluate(el=>document.activeElement===el),true,"Resuming the prompt restores its safe choice");
  await page.keyboard.press("Escape");
  await page.getByTestId("cpu-prev").click();
  async function type(value){
   await address.focus();
   await page.keyboard.press("Control+a");
   await page.keyboard.insertText(value);
  }
  async function verifyAddresses(){
   await type("1000");
   assert.equal(await address.inputValue(),"1000","Do not truncate an unsupported address to 100");
   assert.equal(await address.getAttribute("aria-invalid"),"true");
   assert.equal(await page.getByTestId("cpu-memory-table").count(),0);
   await type("0x302");
   assert.equal(await address.getAttribute("aria-invalid"),"false");
   assert.match(await page.locator('[data-memory-address="302"]').textContent(),/CAFE/);
   await type("FFF");
   assert.equal(await page.locator("[data-memory-address]").count(),1);
   assert.match(await page.locator('[data-memory-address="FFF"]').textContent(),/1234/);
   await type("0x1000");
   assert.equal(await address.getAttribute("aria-invalid"),"true");
   assert.equal(await page.getByTestId("cpu-memory-table").count(),0);
   await type("0x");
   assert.equal(await address.getAttribute("aria-invalid"),"true");
   await type("100");
   assert.equal(await address.getAttribute("aria-invalid"),"false");
   assert.match(await page.locator('[data-memory-address="100"]').textContent(),/7001/);
  }
  await verifyAddresses();
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  await verifyAddresses();
  await type("1234");
  assert.match(await page.getByTestId("cpu-panel").getByRole("alert").textContent(),/آدرس ۱۲ بیتی/);
  const sourceLink=page.getByTestId("cpu-jump-source");
  for(const lang of ["fa","en"]){
   if(lang==="en"){
    await page.getByRole("button",{name:"تنظیمات",exact:true}).first().click();
    await page.getByRole("button",{name:"English"}).click();
    await page.getByRole("button",{name:"Finish"}).click();
   }
   assert.equal(await sourceLink.count(),0,"Initial state has no verified source line");
   await page.getByTestId("cpu-next").click();
   assert.equal(await sourceLink.count(),0,"T0 has not fetched a source line");
   await page.getByTestId("cpu-next").click();
   assert.equal(await sourceLink.count(),1,"A verified instruction fetch should link to its source");
   assert.match(await sourceLink.textContent(),lang==="fa"?/رفتن به خط 2/:/Go to source line 2/);
   await sourceLink.focus();
   await page.keyboard.press("Enter");
   assert.equal(await source.evaluate(el=>document.activeElement===el),true);
   assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"  HLT   ; target");
   assert.equal(await source.inputValue(),program);
   assert.match(await page.getByTestId("cpu-clock").textContent(),/^2 \/ 2/);
   await page.getByTestId("cpu-prev").click();
   await page.getByTestId("cpu-prev").click();
  }
  await source.fill("ORG 100\nCLA\nEND");
  assert.equal(await sourceLink.count(),0,"Editing source invalidates the displayed trace");
  const invalidProgram="ORG 100\n  UNKNOWN ; invalid\nEND";
  await source.fill(invalidProgram);
  await page.getByTestId("cpu-run").click();
  const error=page.getByTestId("cpu-error");
  await error.waitFor();
  assert.match(await error.textContent(),/Line 2.*ASM_OPCODE.*Unknown named/);
  const errorLink=page.getByTestId("cpu-jump-error");
  assert.equal(await errorLink.count(),1,"A line-specific assembler fault should offer a source action");
  await errorLink.focus();
  await page.keyboard.press("Enter");
  assert.equal(await source.evaluate(el=>document.activeElement===el),true);
  assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"  UNKNOWN ; invalid");
  assert.equal(await source.inputValue(),invalidProgram);
  assert.equal(await page.getByTestId("cpu-clock").count(),0);
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await error.textContent(),/خط 2.*ASM_OPCODE.*دستور اسمبلی/);
  assert.doesNotMatch(await error.textContent(),/Unknown named/);
  assert.match(await errorLink.textContent(),/رفتن به خط 2/);
  await source.fill("; comment only");
  assert.equal(await error.count(),0);
  await page.getByTestId("cpu-run").click();
  await error.waitFor();
  assert.match(await error.textContent(),/ASM_EMPTY/);
  assert.doesNotMatch(await error.textContent(),/خط 1/);
  assert.equal(await errorLink.count(),0,"A document-level fault must not claim line 1");
  await page.getByTestId("cpu-panel").getByRole("button",{name:"مثال",exact:true}).click();
  assert.equal(await source.inputValue(),"; comment only");
  assert.equal(await keepDraft.evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press("Tab");
  assert.equal(await page.getByTestId("cpu-example-confirm").evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press("Enter");
  assert.equal(await source.evaluate(el=>document.activeElement===el),true);
  assert.match(await source.inputValue(),/^ORG 100\nLDA A\n/);
  assert.equal(await error.count(),0);
  assert.equal(await page.getByTestId("cpu-clock").count(),0);


 }finally{await browser?.close();server.kill();}
});

test("The active RTL editor keeps its undo history across workspace navigation",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4198","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4198")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  // Fixture only for the native reverse result; all editor interactions are real.
  await page.addInitScript(()=>{
   window.__TAURI__={core:{invoke:async command=>command==="translate_assembly"
    ? {rtl:"AC \u2190 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false}
    : {}}};
  });
  const flushFrames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.goto("http://127.0.0.1:4198");
  await page.getByRole("button",{name:"Skip tour"}).click();
  assert.equal(await page.getByTestId("rtl-monaco").count(),0,"do not load the editor before visiting it");
  await page.getByTestId("nav-rtl").click();
  const editor=page.getByTestId("rtl-monaco");
  const input=editor.locator("textarea.inputarea");
  const lines=editor.locator(".view-lines");
  const expectText=async expected=>{
   await page.waitForFunction(text=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.replace(/\s/g,"")===text,expected);
  };
  await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-monaco"] .view-lines')?.textContent?.includes("100"));
  const original=await lines.textContent();
  await editor.evaluate(el=>{el.dataset.testInstanceMarker="first mount";});
  await input.focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("s");
  await expectText("s");
  await page.getByTestId("nav-home").click();
  assert.equal(await editor.isVisible(),false);
  assert.equal(await page.getByRole("textbox",{name:"RTL source",exact:true}).count(),0);
  await page.keyboard.press("Tab");
  assert.equal(await editor.evaluate(el=>el.contains(document.activeElement)),false);
  await page.getByTestId("nav-rtl").click();
  assert.equal(await editor.getAttribute("data-test-instance-marker"),"first mount","the same editor must survive navigation");
  await input.focus();
  await page.keyboard.press("Control+z");
  await flushFrames();
  await expectText(original.replace(/\s/g,""));
  await page.keyboard.press("Control+a");
  await page.keyboard.press("e");
  await expectText("e");
  await page.getByTestId("direction-reverse").click();
  assert.equal(await editor.isVisible(),false);
  await page.getByTestId("direction-forward").click();
  await input.focus();
  await page.keyboard.press("Control+z");
  await flushFrames();
  await expectText(original.replace(/\s/g,""));

  const undoMustKeepReplacement=async expected=>{
   await expectText(expected);
   await input.focus();
   await page.keyboard.press("Control+z");
   await flushFrames();
   assert.equal((await lines.textContent()).replace(/\s/g,""),expected,"Undo must not revive the source before a confirmed replacement");
  };
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-source").fill("CLA");
  await page.getByTestId("reverse-convert").click();
  await page.getByTestId("reverse-transfer").click();
  await expectText(original.replace(/\s/g,""));
  await page.getByTestId("reverse-transfer-confirm").click();
  await undoMustKeepReplacement("AC\u21900");

  await page.getByTestId("rtl-file-input").setInputFiles({name:"class.rtl",mimeType:"text/plain",buffer:Buffer.from("E \u2190 0")});
  await page.getByTestId("rtl-file-confirm").click();
  await undoMustKeepReplacement("E\u21900");

  await page.getByTestId("rtl-example").click();
  await page.getByTestId("rtl-example-confirm").click();
  await undoMustKeepReplacement(original.replace(/\s/g,""));
 }finally{await browser?.close();server.kill();}
});

test("RTL and Assembly drafts survive reload only in their current browser session",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4191","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4191")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const url="http://127.0.0.1:4191";
  const page=await browser.newPage();
  const enterForward=async p=>{
   await p.getByTestId("nav-rtl").click();
   await p.getByTestId("rtl-editor-toggle").click();
  };
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await enterForward(page);
  const rtl="T4: S \u2190 0",asm="ORG 100\nCLA\nHLT\nEND";
  await page.getByTestId("rtl-mode").selectOption("timed");
  await page.getByTestId("rtl-source").fill(rtl);
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-mode").selectOption("addressed");
  await page.getByTestId("reverse-source").fill(asm);
  await page.reload();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-source").waitFor();
  assert.equal(await page.getByTestId("rtl-monaco").count(),0,"reload must reopen the chosen plain editor without mounting Monaco");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),rtl,"reload must keep the active RTL draft");
  assert.equal(await page.getByTestId("rtl-mode").inputValue(),"timed");
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
  await page.getByTestId("direction-reverse").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),asm);
  assert.equal(await page.getByTestId("reverse-mode").inputValue(),"addressed");
  assert.equal(await page.getByTestId("reverse-output").inputValue(),"");

  await page.getByTestId("reverse-source").fill("");
  await page.reload();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),"","clear must not revive an earlier draft");

  const escapeHeavy=('/ Class notes: '+'"'.repeat(65)+' ←\n').repeat(10_000)+"HLT\n";
  assert.ok(Buffer.byteLength(escapeHeavy)<1024*1024);
  assert.ok(Buffer.byteLength(JSON.stringify(escapeHeavy))>1024*1024);
  await page.getByTestId("reverse-file").setInputFiles({name:"class-notes.asm",mimeType:"text/plain",buffer:Buffer.from(escapeHeavy)});
  await page.waitForFunction(length=>document.querySelector('[data-testid="reverse-source"]')?.value.length===length,escapeHeavy.length);
  await page.reload();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("direction-reverse").click();
  const recovered=await page.getByTestId("reverse-source").inputValue();
  assert.equal(recovered.length,escapeHeavy.length,"the UTF-8 source limit does not count JSON escaping");
  assert.ok(recovered===escapeHeavy,"all original text must survive unchanged");
  assert.equal(await page.getByTestId("reverse-mode").inputValue(),"addressed");
  assert.equal(await page.getByTestId("reverse-output").inputValue(),"");

  const fresh=await browser.newPage();
  await fresh.goto(url);
  await fresh.getByRole("button",{name:"Skip tour"}).click();
  await enterForward(fresh);
  assert.notEqual(await fresh.getByTestId("rtl-source").inputValue(),rtl);
  assert.equal(await fresh.getByTestId("rtl-mode").inputValue(),"auto");
  await fresh.getByTestId("direction-reverse").click();
  assert.notEqual(await fresh.getByTestId("reverse-source").inputValue(),asm);
  assert.equal(await fresh.getByTestId("reverse-mode").inputValue(),"compact");

  const tooLarge=await browser.newPage();
  await tooLarge.addInitScript(()=>{
   const source="\u2190".repeat(349_526);
   sessionStorage.setItem("mano.classroom.session-draft.v1.asm",JSON.stringify({version:1,source,mode:"addressed"}));
  });
  await tooLarge.goto(url);
  await tooLarge.getByRole("button",{name:"Skip tour"}).click();
  await tooLarge.getByTestId("nav-rtl").click();
  await tooLarge.getByTestId("direction-reverse").click();
  assert.ok((await tooLarge.getByTestId("reverse-source").inputValue()).length<349_526,"reject UTF-8 source above one MiB even when its character count fits");
  assert.equal(await tooLarge.getByTestId("reverse-mode").inputValue(),"compact");

  const damaged=await browser.newPage();
  await damaged.addInitScript(()=>{
   const key="mano.classroom.session-draft.v1.rtl";
   sessionStorage.setItem(key,JSON.stringify({version:1,source:"should not restore",mode:"unknown"}));
   const write=Storage.prototype.setItem;
   Storage.prototype.setItem=function(name,value){
    if(this===sessionStorage&&name.startsWith("mano.classroom.session-draft.v1."))throw new DOMException("Test quota","QuotaExceededError");
    return write.call(this,name,value);
   };
  });
  await damaged.goto(url);
  await damaged.getByRole("button",{name:"Skip tour"}).click();
  await enterForward(damaged);
  assert.notEqual(await damaged.getByTestId("rtl-source").inputValue(),"should not restore");
  await damaged.getByTestId("rtl-source").fill(rtl);
  assert.equal(await damaged.getByTestId("rtl-source").inputValue(),rtl,"quota failure must not block editing");
  await damaged.reload();
  await damaged.getByTestId("nav-rtl").click();
  await damaged.getByTestId("rtl-source").waitFor();
  assert.equal(await damaged.getByTestId("rtl-monaco").count(),0,"session quota failure must not discard the separate editor preference");
  assert.notEqual(await damaged.getByTestId("rtl-source").inputValue(),rtl);
  assert.equal(await damaged.getByTestId("rtl-mode").inputValue(),"auto");
 } finally {await browser?.close();server.kill();}
});

for(const operation of ["open","export"]){
 test("A later circuit drag frame invalidates a pending project "+operation,async()=>{
  const url="http://127.0.0.1:4142";
  const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4142","--strictPort"],{stdio:"ignore"});
  let browser;
  try{
   for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
   browser=await chromium.launch();
   const page=await browser.newPage({viewport:{width:1360,height:840}});
   await page.addInitScript(nativeSave=>{
    localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
    const read=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=async function(){
     if(this.name==="later.mano")await new Promise(resolve=>{window.__finishProjectRead=resolve;});
     const bytes=await read.call(this);
     if(this.name==="later.mano")window.__projectReadFinished=true;
     return bytes;
    };
    if(nativeSave)window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="save_export_file")return new Promise(resolve=>{
      window.__finishProjectSave=()=>resolve(args.fileName);
     });
     return {};
    }}};
   },operation==="export");
   await page.goto(url);
   const get=id=>page.getByTestId(id);
   await get("nav-lab").click();
   const input=page.locator('[data-node="A"]');
   const original=await input.getAttribute("transform");
   const {x,y}=await input.evaluate(el=>{
    const point=new DOMPoint(50,30).matrixTransform(el.getScreenCTM());
    return {x:point.x,y:point.y};
   });
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+22,y);
   const first=await input.getAttribute("transform");
   assert.notEqual(first,original,"the gesture already committed its first movement");
   const save=get("project-export"),state=get(operation==="open"?"project-status":"project-export-status");
   if(operation==="open"){
    const replacement={format:"mano-project",version:1,kind:"circuit",payload:{nodes:[{id:"OTHER",type:"INPUT",x:80,y:80,value:1}],wires:[]}};
    await get("project-file").setInputFiles({name:"later.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(replacement))});
    await page.waitForFunction(()=>typeof window.__finishProjectRead==="function");
    assert.match(await state.innerText(),/Reading project/);
   }else{
    await save.press("Enter");
    await page.waitForFunction(()=>typeof window.__finishProjectSave==="function");
    assert.match(await state.innerText(),/Saving project/);
   }
   await page.mouse.move(x+52,y);await page.mouse.up();
   assert.notEqual(await input.getAttribute("transform"),first);
   await page.evaluate(kind=>{
    if(kind==="open")window.__finishProjectRead();else window.__finishProjectSave();
   },operation);
   if(operation==="open")await page.waitForFunction(()=>window.__projectReadFinished===true);
   else await page.waitForFunction(()=>!document.querySelector('[data-testid="project-export"]')?.disabled);
   assert.equal(await state.count(),0,"no stale reading or saving message remains after completion");
   assert.equal(await save.isEnabled(),true,"export remains available after either operation settles");
   assert.equal(await page.locator('[data-node="OTHER"]').count(),0);
   const undo=page.getByRole("button",{name:"Undo",exact:true});
   await undo.click();
   assert.equal(await input.getAttribute("transform"),original);
   assert.equal(await undo.isDisabled(),true,"both movements still form one undoable gesture");
  }finally{await browser?.close();server.kill();}
 });
}

test("Circuit import rejects ambiguous or unsupported project fields without replacing the active circuit",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4196","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4196")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.goto("http://127.0.0.1:4196");
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByRole("complementary",{name:"Activities"}).getByRole("button",{name:"Circuit lab",exact:true}).click();
  const picker=page.getByTestId("project-file");
  const pick=(name,text)=>picker.setInputFiles({name,mimeType:"application/json",buffer:Buffer.from(text)});
  const project=(id,format="mano-project")=>({format,version:1,kind:"circuit",payload:{
    nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id,type:"PROBE",x:230,y:70}],
    wires:[{from:"A",to:id,pin:0}],
  }});
  await pick("current.mano",JSON.stringify(project("CURRENT")));
  await page.waitForFunction(()=>document.querySelector('[data-probe="CURRENT"]')?.textContent==="1");
  const replacement=JSON.stringify(project("SHADOWED"));
  const ambiguous=[
   ["conflicting-format.mano",'{"format":"mano-studio",'+replacement.slice(1)],
   ["duplicate-payload.mano",replacement.replace('"payload":','"payload":{"nodes":[],"wires":[]},"payload":')],
   ["duplicate-bit.datmano",JSON.stringify(project("SHADOWED","datmano")).replace('"value":1','"value":0,"value":1')],
   ["unknown-envelope.mano",JSON.stringify({...project("SHADOWED"),notes:"Keep this annotation"})],
   ["unknown-payload.mano",JSON.stringify({...project("SHADOWED"),payload:{...project("SHADOWED").payload,clock:1}})],
   ["unknown-node.mano",replacement.replace('"type":"PROBE"','"type":"PROBE","label":"Keep this label"')],
   ["unknown-wire.mano",replacement.replace('"pin":0','"pin":0,"delay":10')],
   ["unsupported-gate-value.mano",replacement.replace('"type":"PROBE"','"type":"PROBE","value":1')],
   ["unknown-transitional.datmano",JSON.stringify({...project("SHADOWED","datmano"),extra:true})],
   ["unknown-raw.json",JSON.stringify({format:"mano-circuit",version:1,...project("SHADOWED").payload,notes:"Keep this"})],
  ];
  for (const [name,text] of ambiguous) {
   await pick(name,text);
   await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert"||!!document.querySelector('[data-probe="SHADOWED"]'));
   assert.equal(await page.getByTestId("project-status").getAttribute("role"),"alert","unsupported circuit JSON must not be loaded");
   assert.equal(await page.locator('[data-probe="CURRENT"]').textContent(),"1");
   assert.equal(await page.locator('[data-probe="SHADOWED"]').count(),0);
  }
  // Older editors saved zero placeholders on non-input components.
  const compatible=project("RECOVERED","datmano");
  compatible.payload.nodes[1].value=0;
  await pick("clean.datmano",JSON.stringify(compatible));
  await page.waitForFunction(()=>document.querySelector('[data-probe="RECOVERED"]')?.textContent==="1");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="CURRENT"]')?.textContent==="1");
 }finally{await browser?.close();server.kill();}
});

test("The circuit editor preserves export and recovery at the component limit",async()=>{
 const url="http://127.0.0.1:4143";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4143","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({acceptDownloads:true});
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  const lab=()=>page.getByTestId("nav-lab").click();
  await lab();
  const get=id=>page.getByTestId(id);
  const parts=page.locator(".canvasWrap [data-node]");
  const add=page.getByRole("button",{name:"Add component NOT",exact:true});
  const project={format:"mano-project",version:1,kind:"circuit",payload:{
    nodes:Array.from({length:499},(_,i)=>({id:"G"+i,type:"NOT",x:i%800,y:i%380})),wires:[],
  }};
  await get("project-file").setInputFiles({name:"limit.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
  await get("project-status").filter({hasText:"Project loaded"}).waitFor();
  assert.equal(await parts.count(),499);
  await add.click();
  const canvas=page.locator(".canvasWrap > svg");
  const data=await page.evaluateHandle(()=>{const transfer=new DataTransfer();transfer.setData("application/x-mano-part","NOT");return transfer;});
  await canvas.dispatchEvent("drop",{dataTransfer:data,clientX:240,clientY:180});
  assert.equal(await parts.count(),500,"no edit can create a circuit that .mano cannot export");
  assert.equal(await add.isDisabled(),true);
  assert.match(await get("component-limit").innerText(),/500/);
  const [download]=await Promise.all([page.waitForEvent("download"),get("project-export").click()]);
  const exported=JSON.parse(await readFile(await download.path(),"utf8"));
  assert.equal(download.suggestedFilename(),"circuit.mano");
  assert.equal(exported.payload.nodes.length,500);
  assert.equal(exported.payload.nodes.at(-1).type,"NOT");
  await page.reload();await lab();
  assert.equal(await parts.count(),500,"the largest editable circuit survives a same-tab reload");
  await page.locator('[data-node="G0"]').focus();
  await page.getByRole("button",{name:"Delete selected",exact:true}).click();
  assert.equal(await parts.count(),499);
  assert.equal(await add.isEnabled(),true);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await parts.count(),500);
  assert.equal(await add.isDisabled(),true);
 }finally{await browser?.close();server.kill();}
});

test("A circuit import finishing in the background does not interrupt a newer workspace choice",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4192","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4192")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   let resume;
   const pending=new Promise(resolve=>{resume=resolve;});
   const read=File.prototype.arrayBuffer;
   File.prototype.arrayBuffer=function(){
    if(this.name==="delayed-example.mano")return read.call(this).then(bytes=>pending.then(()=>bytes));
    return read.call(this);
   };
   window.finishDelayedManoRead=resume;
  });
  await page.goto("http://127.0.0.1:4192");
  await page.getByRole("button",{name:"Skip tour"}).click();
  const circuitNav=page.getByRole("complementary",{name:"Activities"}).getByRole("button",{name:"Circuit lab",exact:true});
  await circuitNav.click();
  const fixture={format:"mano-circuit",version:1,
   nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id:"WAIT_OUTPUT",type:"PROBE",x:230,y:70}],
   wires:[{from:"A",to:"WAIT_OUTPUT",pin:0}]};
  await page.getByTestId("project-file").setInputFiles({name:"delayed-example.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
  await page.getByTestId("project-status").waitFor();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  const draft="T4: S \u2190 0";
  await page.getByTestId("rtl-source").fill(draft);
  // Release only the synthetic file read and allow React to commit the result.
  await page.evaluate(()=>new Promise(resolve=>{
   window.finishDelayedManoRead();
   requestAnimationFrame(()=>requestAnimationFrame(resolve));
  }));
  assert.equal(await page.getByTestId("rtl-source").isVisible(),true,"completed circuit import must not switch away from the latest workspace");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),draft);
  await circuitNav.click();
  await page.waitForFunction(()=>document.querySelector('[data-probe="WAIT_OUTPUT"]')?.textContent==="1");
  assert.equal(await page.getByTestId("project-status").textContent(),"Project loaded");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await page.locator('[data-probe="WAIT_OUTPUT"]').count(),0);
 }finally{await browser?.close();server.kill();}
});

test("Desktop smoke respects first-run startup while an ordinary launch keeps the tour",async()=>{
 const url="http://127.0.0.1:4141";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4141","--strictPort"],{stdio:"ignore"});
 const probe=await readFile(new URL("../../desktop/desktop-ready.mjs",import.meta.url),"utf8");
 assert.doesNotThrow(()=>new Function(probe),"Installed readiness script must parse before WebView startup");
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const enabled of [true,false]){
   const page=await browser.newPage();
   await page.addInitScript(enabled=>{
    const schedule=window.setTimeout.bind(window);
    window.setTimeout=(callback,delay,...args)=>{
     if(delay!==1100||typeof callback!=="function")return schedule(callback,delay,...args);
     const id=schedule(callback,60_000,...args);
     window.releaseStartupSplash=()=>{clearTimeout(id);callback(...args);};
     return id;
    };
    window.smokeRequests=0;
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="smoke_enabled"){window.smokeRequests++;return enabled;}
     if(command==="update_center_status")return {app_version:"0.2.0",installed_channel:"preview",target:"windows-x86_64-nsis",supported:true,updater_configured:false,package_qualified:false,automatic_checks_enabled:false};
     if(command==="simulate_circuit"){
      if(args.nodes.some(node=>node.value===1)&&args.nodes.find(node=>node.id==="B")?.value===1){
       window.probeStart={tour:localStorage.getItem("mano.tour"),locked:document.querySelector("main").inert,updateOpen:!!document.querySelector(".updateDialog"),openerFocused:document.activeElement===document.querySelector('button[aria-label="Updates"]')};
       return new Promise(()=>{}); // Stop at the native boundary, not a Windows smoke pass.
      }
      return {SUM:0,CARRY:0};
     }
     throw Error("Unexpected native request: "+command);
    }}};
   },enabled);
   await page.goto(url);
   await page.getByTestId("startup-splash").waitFor();
   await page.addScriptTag({content:probe,type:"module"});
   await page.waitForFunction(()=>window.smokeRequests>0);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await page.getByTestId("home-lab").count(),1,"smoke must not navigate behind the splash");
   assert.equal(await page.evaluate(()=>window.probeStart),undefined);
   await page.evaluate(()=>window.releaseStartupSplash());
   if(enabled){
    await page.waitForFunction(()=>window.probeStart);
    assert.deepEqual(await page.evaluate(()=>window.probeStart),{tour:null,locked:false,updateOpen:false,openerFocused:true});
    assert.equal(await page.getByRole("dialog",{name:"Quick tour"}).count(),0);
    await page.reload();
    await page.getByTestId("startup-splash").waitFor();
    await page.evaluate(()=>window.releaseStartupSplash());
    await page.getByRole("dialog",{name:"Quick tour"}).waitFor();
   }else{
    await page.getByRole("dialog",{name:"Quick tour"}).waitFor();
    assert.equal(await page.getByTestId("home-lab").count(),1);
    assert.equal(await page.evaluate(()=>localStorage.getItem("mano.tour")),null);
   }
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});


test("Native Save As UI preserves Persian filenames and exact payloads in both translation directions",async()=>{
 const url="http://127.0.0.1:4193";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4193","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   window.__manoSaveCalls=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
    if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    if(command==="save_export_file"){
     window.__manoSaveCalls.push({command,args});
     return "saved-path";
    }
    return {};
   }}};
  });
  await page.goto(url);
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();

  const halfSpaceName="تمرین‌نهایی نهایی.rtl";
  await page.getByTestId("rtl-file-input").setInputFiles({name:halfSpaceName,mimeType:"text/plain",buffer:Buffer.from("AC ← 0")});
  await page.getByTestId("rtl-file-confirm").click();
  await page.getByTestId("rtl-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
  await page.getByTestId("rtl-export").click();
  await page.waitForFunction(()=>window.__manoSaveCalls?.length===1);
  const forward=await page.evaluate(()=>window.__manoSaveCalls[0].args);
  assert.equal(forward.fileName,"تمرین‌نهایی نهایی.asm");
  assert.equal(forward.format,"asm");
  assert.equal(forward.content,"CLA\n");

  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-file").setInputFiles({name:"تمرین‌نهایی نهایی.asm",mimeType:"text/plain",buffer:Buffer.from("CLA")});
  await page.getByTestId("reverse-file-confirm").click();
  await page.getByTestId("reverse-convert").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="AC ← 0");
  await page.getByTestId("reverse-export").click();
  await page.waitForFunction(()=>window.__manoSaveCalls?.length===2);
  const reverse=await page.evaluate(()=>window.__manoSaveCalls[1].args);
  assert.equal(reverse.fileName,"تمرین‌نهایی نهایی.rtl");
  assert.equal(reverse.format,"rtl");
  assert.equal(reverse.content,"AC ← 0\n");

  await page.getByTestId("nav-lab").click();
  await page.getByTestId("project-export").click();
  await page.waitForFunction(()=>window.__manoSaveCalls?.length===3);
  const project=await page.evaluate(()=>window.__manoSaveCalls[2].args);
  assert.equal(project.fileName,"circuit.mano");
  assert.equal(project.format,"mano");
  assert.ok(project.content.endsWith("\n"));
  const envelope=JSON.parse(project.content);
  assert.equal(envelope.format,"mano-project");
  assert.equal(envelope.version,1);
  assert.equal(envelope.kind,"circuit");
  assert.equal(envelope.payload.nodes.length,6);
  assert.equal(envelope.payload.wires.length,6);
 }finally{await browser?.close();server.kill();}
});

test("Circuit import explains Qt migration limits without changing the open circuit",async()=>{
 const url="http://127.0.0.1:4201";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4201","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const decoder=await readFile(new URL("./fixtures/qt-beta-enabled-low-decoder.mano",import.meta.url));
  const fullAdder=await readFile(new URL("./fixtures/qt-beta-full-adder.mano",import.meta.url));
  const unsupportedDecoder=JSON.parse(decoder);
  unsupportedDecoder.payload.gates.find(gate=>gate.op==="NAND").inputs.push("EN","A0");
  const fiveInputDecoder=Buffer.from(JSON.stringify(unsupportedDecoder));
  for(const [lang,lab,messages] of [
   ["en","Circuit lab",["Project loaded",/open it in the Qt edition/i,/RTL workspace/,/Assembly workspace/,/Invalid circuit project/,/exceeds size/i]],
   ["fa","آزمایشگاه مدار",["پروژه بارگذاری شد",/نسخهٔ Qt باز کنید/,/محیط RTL/,/محیط اسمبلی/,/پروژه مدار نامعتبر است/,/بیش از حد مجاز/]],
  ]){
   const page=await browser.newPage();
   await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
   await page.goto(url);
   await page.locator(".rail").getByRole("button",{name:lab,exact:true}).click();
   const picker=page.getByTestId("project-file"),status=page.getByTestId("project-status");
   const pick=(buffer,name="qt-project.mano")=>picker.setInputFiles({name,mimeType:"application/json",buffer});
   await pick(fullAdder);
   await page.waitForFunction(label=>document.querySelector('[data-testid="project-status"]')?.textContent===label,messages[0]);
   const topology=()=>page.locator('[data-node],.wire').evaluateAll(elements=>elements.map(e=>e.outerHTML));
   const previous=await topology();
   const qtText=(kind,payload)=>Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind,payload}));
   for(const [data,expected] of [
    [fiveInputDecoder,messages[1]], [qtText("cpu-run",{steps:[]}),messages[1]],
    [qtText("rtl","AC ← 0"),messages[2]], [qtText("asm","CLA"),messages[3]],
    [qtText("rtl",{}),messages[4]], [Buffer.from("{broken"),messages[4]],
   ]){
    await pick(data);
    await page.waitForFunction(()=>document.querySelector('[data-testid="project-status"]')?.getAttribute("role")==="alert");
    assert.match(await status.textContent(),expected);
    assert.deepEqual(await topology(),previous,"failed migration leaves the imported topology untouched");
   }
   const comment=("# "+"x".repeat(868)+"\\".repeat(130)+"\r\n").repeat(1000);
   const largeRtl=qtText("rtl",comment+"AC ← 0"),largeAsm=qtText("asm",comment+"CLA");
   assert.ok(largeRtl.length>1_048_576&&largeRtl.length<2_000_000);
   for(const [data,expected,name] of [
    [largeRtl,messages[2],"large-rtl.MANO"],
    [largeAsm,messages[3],"large-asm.mano"],
    [Buffer.from(largeRtl.toString().replace('"kind":"rtl"','"kind":"rtl","kind":"rtl"')),messages[4],"ambiguous-source.mano"],
    [qtText("asm",comment+"x".repeat(100_000)),messages[5],"oversized-text.mano"],
    [Buffer.alloc(1_048_577),messages[5],"oversized-circuit.json"],
    [qtText("rtl","\\".repeat(1_000_000)),messages[5],"oversized-envelope.mano"],
    [Buffer.from('{"format":"mano-project","version":1,"kind":"circuit","payload":{"nodes":[],"wires":[]}}'+" ".repeat(1_048_576)),messages[5],"oversized-circuit.mano"],
   ]){
    // Distinguish each asynchronous outcome from a previous size error.
    if(expected===messages[5]){
     await pick(largeRtl,"large-rtl.MANO");
     await status.filter({hasText:messages[2]}).waitFor({timeout:4000});
    }
    await pick(data,name);
    await status.filter({hasText:expected}).waitFor({timeout:4000});
    assert.deepEqual(await topology(),previous,"a routing hint never changes the circuit");
   }
   await pick(fullAdder);
   await page.waitForFunction(label=>document.querySelector('[data-testid="project-status"]')?.textContent===label,messages[0]);
   await pick(decoder,"enabled-low-decoder.mano");
   await page.locator('[data-node="d3"]').waitFor();
   assert.equal(await status.textContent(),messages[0]);
   await page.getByTestId("truth-toggle").click();
   await page.getByTestId("truth-generate").click();
   const truth=page.getByTestId("truth-table");
   await truth.waitFor();
   assert.deepEqual((await truth.getByRole("columnheader").allTextContents()).slice(0,7),
    ["A1","A0","EN","Y0","Y1","Y2","Y3"]);
   const rows=await truth.locator("[data-truth-row]").evaluateAll(items=>
    items.map(row=>Array.from(row.querySelectorAll("td")).slice(0,7).map(cell=>Number(cell.textContent))));
   assert.deepEqual(rows,Array.from({length:8},(_,i)=>{
    const a1=(i>>2)&1,a0=(i>>1)&1,en=i&1;
    return [a1,a0,en,...Array.from({length:4},(_,out)=>Number(!en||out!==2*a1+a0))];
   }),"the original Qt decoder retains every active-low result");
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Assembly-to-RTL reports only the program content that is not reproduced",async()=>{
 const url="http://127.0.0.1:4202";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4202","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const cases=[
   {source:"ORG 000\nENTRY, CLA\nHLT\nEND",data_words:0,layout_omitted:false},
   {source:"ORG 100\nCLA\nHLT\nEND",data_words:0,layout_omitted:true},
   {source:"ORG 000\nCLA\nHLT\nDATA, DEC 2\nEND",data_words:1,layout_omitted:false},
   {source:"ORG 100\nCLA\nHLT\nDATA, DEC 2\nEND",data_words:1,layout_omitted:true},
  ];
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   await page.addInitScript(({lang,cases})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command!=="translate_assembly")return {};
     const result=cases.find(c=>c.source===args.source);
     if(!result)throw new Error("Missing test source");
     return {rtl:"AC ← 0\nS ← 0",lines:[2,3],symbolic:true,data_words:result.data_words,layout_omitted:result.layout_omitted};
    }}};
   },{lang,cases});
   await page.goto(url);
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("direction-reverse").click();
   const source=page.getByTestId("reverse-source"),warning=page.getByTestId("reverse-data-note");
   for(const c of cases){
    await source.fill(c.source);
    await page.getByTestId("reverse-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value.includes("AC"));
    const losesData=c.data_words>0;
    assert.equal(await warning.count(),Number(losesData||c.layout_omitted));
    if(losesData||c.layout_omitted){
     const copy=await warning.textContent();
     assert.equal((lang==="fa"?/کلمهٔ داده/:/data word/).test(copy),losesData);
     assert.equal((lang==="fa"?/چیدمان اصلی حافظه/:/original memory layout/).test(copy),c.layout_omitted);
    }
    await page.getByTestId("reverse-symbols-note").waitFor();
    assert.equal(await page.getByTestId("reverse-export").isEnabled(),true);
    assert.equal(await page.getByTestId("reverse-transfer").isEnabled(),true);
   }
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Circuit drafts recover the current circuit and Reset baseline within one session",async()=>{
 const url="http://127.0.0.1:4201";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4201","--strictPort"],{stdio:"ignore"});
 let browser;
 try {
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  async function open({corrupt=false}={}){
   const page=await browser.newPage();
   await page.addInitScript(corrupt=>{
    localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
    if(corrupt)sessionStorage.setItem("mano.classroom.session-draft.v1.circuit",JSON.stringify({version:1,example:"custom",doc:"{}",baseline:"{}"}));
   },corrupt);
   await page.goto(url);
   await lab(page);
   return page;
  }
  async function lab(page){await page.locator(".rail").getByRole("button",{name:"Circuit lab",exact:true}).click();}
  const page=await open();
  const project={format:"mano-circuit",version:1,
   nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id:"DRAFT",type:"PROBE",x:230,y:70}],
   wires:[{from:"A",to:"DRAFT",pin:0}]};
  await page.getByTestId("project-file").setInputFiles({name:"draft.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
  const probeValue=value=>page.waitForFunction(value=>document.querySelector('[data-probe="DRAFT"]')?.textContent===value,value,{timeout:4000});
  await probeValue("1");
  const input=page.locator('[data-node="A"]');
  const starting=await input.getAttribute("transform");
  await input.focus();
  await input.press("ArrowRight");
  await input.press("Enter");
  await probeValue("0");
  const moved=await input.getAttribute("transform");
  assert.notEqual(moved,starting);
  await page.reload();
  await lab(page);
  await probeValue("0");
  assert.equal(await input.getAttribute("transform"),moved);
  assert.equal(await page.getByTestId("project-status").count(),0);
  assert.equal(await page.getByRole("button",{name:"Undo",exact:true}).isDisabled(),true);
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await probeValue("1");
  assert.equal(await input.getAttribute("transform"),starting);
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await probeValue("0");
  assert.equal(await input.getAttribute("transform"),moved);
  for(const other of [await open(),await open({corrupt:true})]){
   await other.locator('[data-probe="SUM"]').waitFor();
   assert.equal(await other.locator('[data-probe="DRAFT"]').count(),0);
   await other.close();
  }
 }finally{await browser?.close();server.kill();}
});

for(const workspace of ["rtl","assembly","circuit"]){
 test("A pending export does not mark a newer "+workspace+" draft as saved",async()=>{
  const url="http://127.0.0.1:4197";
  const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4197","--strictPort"],{stdio:"ignore"});
  let browser;
  try{
   for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
   browser=await chromium.launch();
   const page=await browser.newPage();
   await page.addInitScript(()=>{
    localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
    window.__saveSnapshotCount=0;
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
     if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
     if(command==="save_export_file"){
      window.__saveSnapshotCount++;
      return new Promise((resolve,reject)=>{
       window.__finishSnapshot=success=>{
        window.__finishSnapshot=null;
        if(success)resolve(args.fileName);else reject(new Error("Earlier snapshot failed"));
       };
      });
     }
     return {};
    }}};
   });
   await page.goto(url);
   const get=id=>page.getByTestId(id);
   const waitForSave=count=>page.waitForFunction(count=>window.__saveSnapshotCount===count&&typeof window.__finishSnapshot==="function",count);
   const finish=success=>page.evaluate(success=>window.__finishSnapshot(success),success);
   let save,status,change;
   if(workspace==="circuit"){
    await get("nav-lab").click();
    save=get("project-export");status=get("project-export-status");
    change=()=>page.getByRole("button",{name:"Add component PROBE"}).click();
   }else{
    await get("nav-rtl").click();
    if(workspace==="rtl")await get("rtl-editor-toggle").click();
    else await get("direction-reverse").click();
    const [convert,output,source,exportId,statusId]=workspace==="rtl"
     ?["rtl-convert","rtl-output","rtl-source","rtl-export","rtl-status"]
     :["reverse-convert","reverse-output","reverse-source","reverse-export","reverse-status"];
    save=get(exportId);status=get(statusId);
    await get(convert).click();
    await page.waitForFunction(id=>!!document.querySelector('[data-testid="'+id+'"]')?.value,output);
    change=async()=>{
     await get(source).fill(workspace==="rtl"?"AC ← 0":"CLA");
     await get(convert).click();
     await page.waitForFunction(id=>!!document.querySelector('[data-testid="'+id+'"]')?.value,output);
    };
   }
   await save.click();await waitForSave(1);await change();
   await finish(workspace!=="assembly");
   await page.waitForFunction(node=>!node.disabled,await save.elementHandle());
   assert.doesNotMatch((await status.allTextContents()).join(" "),/Saved:|Saving|Earlier snapshot failed/);
   await save.click();await waitForSave(2);await finish(true);
   await status.filter({hasText:"Saved:"}).waitFor();
  }finally{await browser?.close();server.kill();}
 });
}


test("Update Center is fail-closed in the browser preview and makes no remote request",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4174","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4174")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1100,height:800}});
  const remoteRequests=[];page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith("http://127.0.0.1:4174/"))remoteRequests.push(r.url());});
  await page.goto("http://127.0.0.1:4174");
  await page.getByRole("dialog",{name:"Quick tour"}).waitFor();
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByRole("button",{name:"Updates"}).click();
  await page.getByRole("dialog",{name:"Update Center"}).waitFor();
  await page.getByText("Update checks are available only in the installed desktop application.").waitFor();
  assert.equal(await page.getByRole("button",{name:"Check for updates"}).isDisabled(),true);
  await page.getByRole("button",{name:"Close Update Center"}).first().click();
  assert.equal(await page.getByRole("dialog",{name:"Update Center"}).count(),0);
  assert.deepEqual(remoteRequests,[]);
 }finally{if(browser)await browser.close();server.kill();}
});


test("Update Center disables cancellation once signature verification begins",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4173","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4173")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1100,height:800}});
  await page.addInitScript(()=>{
   window.__TAURI__={
    core:{invoke:async(command)=>{
     if(command==="update_center_status")return {app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:false};
     if(command==="check_for_update")return {ok:true,code:"UPDATE_AVAILABLE",message:"Available",current_version:"1.0.0",channel:"stable",available:true,update:{version:"1.0.1",notes:"Test notes",published_at:null,size_bytes:1024,sha256:"a".repeat(64)}};
     if(command==="install_update")return new Promise(resolve=>{window.__finishUpdate=resolve;});
     if(command==="cancel_update")return {ok:false,code:"CANCEL_NOT_AVAILABLE",message:"Verification or installation has started."};
     throw new Error("Unexpected native command: "+command);
    }},
    event:{listen:async(_name,handler)=>{window.__updateProgress=handler;return ()=>{};}}
   };
  });
  page.on("dialog",dialog=>void dialog.accept());
  await page.goto("http://127.0.0.1:4173");
  await page.getByRole("dialog",{name:"Quick tour"}).waitFor();
  await page.getByRole("button",{name:"Skip tour"}).click();
  await page.getByRole("button",{name:"Updates"}).click();
  await page.getByRole("dialog",{name:"Update Center"}).waitFor();
  await page.getByRole("button",{name:"Check for updates"}).click();
  await page.getByText("1.0.1",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Install and restart"}).click();
  const cancel=page.getByRole("button",{name:"Cancel download"});
  await cancel.waitFor();
  assert.equal(await cancel.isDisabled(),false);
  await page.evaluate(()=>window.__updateProgress?.({payload:{phase:"verifying",downloaded:1024,total:1024}}));
   await page.getByText("Verifying signature and digest",{exact:true}).waitFor();
  assert.equal(await cancel.isDisabled(),true);
  await page.evaluate(()=>window.__updateProgress?.({payload:{phase:"installing",downloaded:1024,total:1024}}));
   await page.getByText("Launching installer",{exact:true}).waitFor();
  assert.equal(await cancel.isDisabled(),true);
  await page.evaluate(()=>window.__finishUpdate?.({ok:false,code:"UPDATE_SIGNATURE_INVALID",message:"Signature rejected"}));
  await page.getByText("The installer signature or signed version did not verify.").waitFor();
  assert.equal(await cancel.isDisabled(),true);
  await page.getByRole("button",{name:"Close Update Center"}).first().click();
 }finally{if(browser)await browser.close();server.kill();}
});


test("Update Center keeps the active operation reachable and restores keyboard focus in both locales",async()=>{
 const url="http://127.0.0.1:4319";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4319","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:520,height:760}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.cancelCount=0;
     window.__TAURI__={core:{invoke:async command=>{
      if(command==="update_center_status")return {app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:false};
      if(command==="check_for_update")return {ok:true,code:"UPDATE_AVAILABLE",channel:"stable",current_version:"1.0.0",available:true,update:{version:"1.0.1",notes:"Release notes",published_at:null,size_bytes:1024,sha256:"a".repeat(64)}};
      if(command==="install_update")return new Promise(resolve=>{window.finishInstall=resolve;});
      if(command==="cancel_update"){window.cancelCount++;return new Promise(resolve=>{window.finishCancel=resolve;});}
      return {};
     }},event:{listen:async(_name,fn)=>{window.progressEvent=fn;return ()=>{};}}};
    },lang);
    page.on("dialog",d=>void d.accept());
    await page.goto(url);
    const trigger=page.getByRole("button",{name:lang==="fa"?"به‌روزرسانی‌ها":"Updates",exact:true});
    await trigger.click();
    const modal=page.locator(".updateDialog"),close=modal.locator(".updateHeader button"),footerClose=modal.locator(".updateFooter button");
    await modal.waitFor();assert.equal(await close.evaluate(el=>document.activeElement===el),true);
    assert.equal(await page.locator("main.layout").evaluate(el=>el.inert),true);
    await page.keyboard.press("Shift+Tab");assert.equal(await footerClose.evaluate(el=>document.activeElement===el),true);
    await page.keyboard.press("Tab");assert.equal(await close.evaluate(el=>document.activeElement===el),true);
    await modal.locator(".updateCheckRow button").click();
    await modal.locator(".updateCandidate button").click();
    const cancel=modal.locator(".updateProgress button");
    await cancel.waitFor();
    assert.equal(await close.isDisabled(),true);assert.equal(await footerClose.isDisabled(),true);
    await page.keyboard.press("Escape");assert.equal(await modal.isVisible(),true);
    await cancel.click();await page.waitForFunction(()=>window.cancelCount===1);
    assert.equal(await cancel.isDisabled(),true);
    await page.evaluate(()=>window.finishCancel({ok:true,code:"CANCEL_REQUESTED",message:"Requested"}));
    assert.equal(await cancel.isDisabled(),true);
    await page.evaluate(()=>window.progressEvent({payload:{phase:"verifying",downloaded:1024,total:1024}}));
    await page.evaluate(()=>window.progressEvent({payload:{phase:"download",downloaded:0,total:1024}}));
    await page.waitForFunction(()=>document.querySelector(".updateProgress progress")?.value===1024);
    assert.equal(await cancel.isDisabled(),true);
    await page.evaluate(()=>window.finishInstall({ok:false,code:"DOWNLOAD_CANCELLED",message:"Cancelled"}));
    await modal.locator("[role=alert]").waitFor();
    await page.keyboard.press("Escape");await modal.waitFor({state:"detached"});
    assert.equal(await page.locator("main.layout").evaluate(el=>el.inert),false);
    assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Update Center localizes release-feed rejection in Persian",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4172","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch("http://127.0.0.1:4172")).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1100,height:800}});
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","fa");
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={
    core:{invoke:async(command)=>{
     if(command==="update_center_status")return {app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:false};
     if(command==="check_for_update")return {ok:false,code:"MANIFEST_IDENTITY",message:"Internal English diagnostic",current_version:"1.0.0",channel:"stable",available:false,update:null};
     throw new Error("Unexpected native command: "+command);
    }},
    event:{listen:async()=>()=>{}}
   };
  });
  await page.goto("http://127.0.0.1:4172");
  await page.getByRole("button",{name:"به‌روزرسانی‌ها"}).click();
  await page.getByRole("dialog",{name:"مرکز به‌روزرسانی"}).waitFor();
  await page.getByRole("button",{name:"بررسی به‌روزرسانی"}).click();
  await page.getByText("اطلاعات انتشار یا فایل نصب با سیاست اعتبارسنجی مطابقت ندارد.").waitFor();
  assert.equal(await page.getByText("Internal English diagnostic").count(),0);
 }finally{if(browser)await browser.close();server.kill();}
});

test("Edited RTL, Assembly and CPU drafts recover even without pagehide",async()=>{
 const url="http://127.0.0.1:4203";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4203","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   // Model a reload where the previous renderer never gets its exit callback.
   window.addEventListener("pagehide",event=>event.stopImmediatePropagation(),true);
  });
  const forward=async()=>{
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("rtl-editor-toggle").click();
  };
  await page.goto(url);
  await forward();
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("mano.classroom.session-draft.v1.rtl")),null);
  const rtl="T4: S ← 0",asm="ORG 100\nCLA\nHLT\nEND",cpu="ORG 120\nINC\nHLT\nEND";
  await page.getByTestId("rtl-source").fill(rtl);
  await page.getByTestId("rtl-mode").selectOption("timed");
  await page.getByTestId("direction-reverse").click();
  await page.getByTestId("reverse-source").fill(asm);
  await page.getByTestId("reverse-mode").selectOption("addressed");
  await page.getByTestId("nav-cpu").click();
  await page.getByTestId("cpu-source").fill(cpu);
  await page.getByTestId("cpu-limit").selectOption("256");
  const expected={rtl:{source:rtl,mode:"timed"},asm:{source:asm,mode:"addressed"},cpu:{source:cpu,mode:256}};
  await page.waitForFunction(drafts=>Object.entries(drafts).every(([kind,{source,mode}])=>{
   const saved=JSON.parse(sessionStorage.getItem("mano.classroom.session-draft.v1."+kind)??"null");
   return saved?.source===source&&saved.mode===mode;
  }),expected,{timeout:2500});
  await page.reload();
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-source").waitFor();
  assert.equal(await page.getByTestId("rtl-monaco").count(),0,"plain choice must survive the renderer exit without pagehide");
  assert.equal(await page.getByTestId("rtl-source").inputValue(),rtl);
  assert.equal(await page.getByTestId("rtl-mode").inputValue(),"timed");
  assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
  await page.getByTestId("direction-reverse").click();
  assert.equal(await page.getByTestId("reverse-source").inputValue(),asm);
  assert.equal(await page.getByTestId("reverse-mode").inputValue(),"addressed");
  assert.equal(await page.getByTestId("reverse-output").inputValue(),"");
  await page.getByTestId("nav-cpu").click();
  assert.equal(await page.getByTestId("cpu-source").inputValue(),cpu);
  assert.equal(await page.getByTestId("cpu-limit").inputValue(),"256");
  assert.equal(await page.getByTestId("cpu-clock").count(),0);
  await page.getByTestId("cpu-source").fill("");
  await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem("mano.classroom.session-draft.v1.cpu")??"null")?.source==="");
  await page.reload();
  await page.getByTestId("nav-cpu").click();
  assert.equal(await page.getByTestId("cpu-source").inputValue(),"","clearing must not revive the older draft");
 }finally{await browser?.close();server.kill();}
});

test("Circuit, flip-flop and register work survive reload without an exit callback",async()=>{
 const url="http://127.0.0.1:4204";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4204","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.addEventListener("pagehide",event=>event.stopImmediatePropagation(),true);
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-lab").click();
  assert.equal(await page.evaluate(()=>sessionStorage.length),0,"unchanged defaults do not need recovery records");
  const project={format:"mano-circuit",version:1,
   nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id:"DRAFT",type:"PROBE",x:230,y:70}],
   wires:[{from:"A",to:"DRAFT",pin:0}]};
  await get("project-file").setInputFiles({name:"draft.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
  const probeValue=value=>page.waitForFunction(value=>document.querySelector('[data-probe="DRAFT"]')?.textContent===value,value);
  await probeValue("1");
  const input=page.locator('[data-node="A"]');
  const starting=await input.getAttribute("transform");
  await input.press("ArrowRight");
  await input.press("Enter");
  await probeValue("0");
  const moved=await input.getAttribute("transform");
  assert.notEqual(moved,starting);

  await get("nav-sequential").click();
  await get("seq-kind").selectOption("JK");
  await get("seq-initial").click();
  await get("seq-b-0").click();
  await get("seq-add").click();
  await get("seq-register-tab").click();
  await get("reg-kind").selectOption("RIGHT");
  await get("reg-width").selectOption("3");
  await page.getByRole("spinbutton",{name:"DATA 1",exact:true}).fill("");
  await page.waitForFunction(()=>{
   const read=kind=>JSON.parse(sessionStorage.getItem("mano.classroom.session-draft.v1."+kind)??"null");
   const circuit=read("circuit"),flip=read("flip"),register=read("register");
   return circuit&&JSON.parse(circuit.doc).payload.nodes[0].value===0&&flip?.kind==="JK"&&register?.samples[0].data===null;
  },null,{timeout:2500});
  await page.reload();
  await get("nav-lab").click();
  await probeValue("0");
  assert.equal(await input.getAttribute("transform"),moved);
  assert.equal(await page.getByRole("button",{name:"Undo",exact:true}).isDisabled(),true);
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await probeValue("1");
  assert.equal(await input.getAttribute("transform"),starting);

  await get("nav-sequential").click();
  assert.equal(await get("seq-kind").inputValue(),"JK");
  assert.equal(await get("seq-initial").getAttribute("aria-pressed"),"true");
  assert.equal(await get("seq-b-0").getAttribute("aria-pressed"),"true");
  assert.equal(await page.locator("[data-seq-row]").count(),6);
  assert.equal(await page.getByText("Calculated timing waveform",{exact:true}).count(),0);
  await get("seq-register-tab").click();
  assert.equal(await get("reg-kind").inputValue(),"RIGHT");
  assert.equal(await get("reg-width").inputValue(),"3");
  assert.equal(await page.getByRole("spinbutton",{name:"DATA 1",exact:true}).inputValue(),"");
  assert.equal(await page.getByText("Bit timing diagram",{exact:true}).count(),0);
 }finally{await browser?.close();server.kill();}
});

test("A full-size Rust RTL result remains exportable and can be reopened",async()=>{
 const url="http://127.0.0.1:4205";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4205","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   // Model the bridge byte boundary without making Chromium lay out 196,000 rows.
   // The independent Rust test uses a real generated listing at the same limit.
   const prefix="# "+"x".repeat(1020)+"\n";
   const instruction="AC ← 0";
   const suffix="# "+"x".repeat(1_048_576-prefix.length*1024-2-1-new TextEncoder().encode(instruction).length)+"\n";
   const rtl=prefix.repeat(1024)+suffix+instruction;
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_assembly"){
     return {rtl:args.source==="CLA"?"# CLA\nAC ← 0":rtl,lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    }
    if(command==="save_export_file"){
     const size=new TextEncoder().encode(args.content).length;
     if(size>1_048_576)throw Error("Export exceeds one MiB");
     window.__savedRtl=args.content;
     return "classroom.rtl";
    }
    throw Error("Unexpected native request: "+command);
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-rtl").click();
  await get("direction-reverse").click();
  const convert=get("reverse-convert"),output=get("reverse-output"),save=get("reverse-export"),status=get("reverse-status");
  await get("reverse-source").fill("CLA\nHLT");
  await convert.click();
  const display=await output.inputValue();
  assert.equal(Buffer.byteLength(display),1_048_576);
  await save.click();
  await page.waitForFunction(()=>/Saved:|Save failed:/.test(document.querySelector('[data-testid="reverse-status"]')?.textContent??""));
  assert.equal(await status.innerText(),"Saved: classroom.rtl");
  const saved=await page.evaluate(()=>window.__savedRtl);
  assert.ok(saved===display,"the optional newline must not change a full-size result");
  await get("direction-forward").click();
  await get("rtl-editor-toggle").click();
  await get("rtl-file-input").setInputFiles({name:"classroom.rtl",mimeType:"text/plain",buffer:Buffer.from(saved)});
  await get("rtl-file-confirm").click();
  assert.ok(await get("rtl-source").inputValue()===saved,"the saved RTL reopens at exactly one MiB");
  await get("direction-reverse").click();
  await get("reverse-source").fill("CLA");
  await convert.click();
  assert.equal(await output.inputValue(),"# CLA\nAC ← 0");
  await save.click();
  await status.filter({hasText:"Saved:"}).waitFor();
  assert.equal(await page.evaluate(()=>window.__savedRtl),"# CLA\nAC ← 0\n");
 }finally{await browser?.close();server.kill();}
});

test("A pointer released before capture becomes active cannot toggle an input",async()=>{
 const url="http://127.0.0.1:4206";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4206","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1360,height:840}});
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  await page.goto(url);
  await page.getByTestId("nav-lab").click();
  const input=page.locator('[data-node="A"]'),value=input.locator(".nodeValue");
  await page.waitForFunction(()=>/^[01]$/.test(document.querySelector('[data-node="A"] .nodeValue')?.textContent??""));
  const before=await value.textContent();
  const point=await input.evaluate(el=>{
   const point=new DOMPoint(50,30).matrixTransform(el.getScreenCTM());
   return {x:point.x,y:point.y};
  });
  const canvas=page.locator(".canvasWrap > svg");
  await canvas.evaluate(el=>{
   window.__captureEvents=[];
   for(const event of ["gotpointercapture","lostpointercapture"]){
    el.addEventListener(event,e=>window.__captureEvents.push(e.type));
   }
   // Register after React's delegated listener on the same root. The
   // pointer is pending until the browser dispatches its next pointer event.
   document.getElementById("root").addEventListener("pointerdown",e=>{
    window.__hadPendingCapture=el.hasPointerCapture(e.pointerId);
    el.releasePointerCapture(e.pointerId);
   },{once:true});
  });
  await page.mouse.move(point.x,point.y);
  await page.mouse.down();
  assert.equal(await page.evaluate(()=>window.__hadPendingCapture),true);
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(()=>window.__captureEvents),[],"no lost event is required for a release while capture is pending");
  assert.equal(await value.textContent(),before,"the ended gesture cannot toggle the input without capture");
  await page.mouse.click(point.x,point.y);
  await page.waitForFunction(old=>document.querySelector('[data-node="A"] .nodeValue')?.textContent!==old,before);
 }finally{await browser?.close();server.kill();}
});

test("Recovered assembly drafts keep native error lines aligned in both editors",async()=>{
 const url="http://127.0.0.1:4141";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4141","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const saved of ["ORG 100\r\nCLA\rNOTANOP\r\nHLT","ORG 100\rCLA\rNOTANOP\rHLT"]){
   const page=await browser.newPage();
   const shown="ORG 100\nCLA\nNOTANOP\nHLT";
   await page.addInitScript(({saved,shown})=>{
    localStorage.setItem("mano.tour","done");
    sessionStorage.setItem("mano.classroom.session-draft.v1.asm",JSON.stringify({version:1,source:saved,mode:"compact"}));
    sessionStorage.setItem("mano.classroom.session-draft.v1.cpu",JSON.stringify({version:1,source:saved,mode:128}));
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_assembly"||command==="trace_cpu"){
      if(args.source!==saved&&args.source!==shown)throw Error("Recovered assembly text changed");
      // Both newline encodings report this physical line in the native assembler.
      throw {line:3,column:1,code:"ASM_OPCODE",message:"Unknown named Basic Computer instruction"};
     }
     throw Error("Unexpected native request: "+command);
    }}};
   },{saved,shown});
   await page.goto(url);
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("direction-reverse").click();
   const reverse=page.getByTestId("reverse-source");
   assert.equal(await reverse.inputValue(),shown);
   await page.getByTestId("reverse-convert").click();
   await page.getByTestId("reverse-error").press("Enter");
   const selected=box=>box.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
   const reverseSelection=await selected(reverse);
   assert.equal(await page.getByTestId("reverse-export").isDisabled(),true);
   assert.equal(await page.getByTestId("reverse-output").inputValue(),"");
   await page.getByTestId("nav-cpu").click();
   const cpu=page.getByTestId("cpu-source");
   assert.equal(await cpu.inputValue(),shown);
   await page.getByTestId("cpu-run").click();
   await page.getByTestId("cpu-error").waitFor();
   const jump=page.getByTestId("cpu-jump-error");
   let cpuSelection=null;
   if(await jump.count()){await jump.press("Enter");cpuSelection=await selected(cpu);}
   assert.deepEqual({reverse:reverseSelection,cpu:cpuSelection},{reverse:"NOTANOP",cpu:"NOTANOP"});
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Loading the already-open Assembly example preserves the translation and file name",async()=>{
 const url="http://127.0.0.1:4217";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4217","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_assembly")return {rtl:"DR ← M[AR]\nAC ← DR",lines:[2],data_words:3,symbolic:true,layout_omitted:true};
    if(command==="save_export_file"){window.__exampleExport=args;return args.fileName;}
    throw Error("Unexpected native request: "+command);
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-rtl").click();
  await get("direction-reverse").click();
  const source=get("reverse-source"), example=get("reverse-example"), load=get("reverse-file"), convert=get("reverse-convert");
  const sample=await source.inputValue();
  assert.match(sample,/^ORG 100\nLDA A\n/);
  const bytes=Buffer.from(sample.replaceAll("\n","\r\n"));
  // The file normalizes to the sample, but supplies its own export name.
  await load.setInputFiles({name:"class-copy.asm",mimeType:"text/plain",buffer:bytes});
  await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-convert"]')?.disabled===false);
  await get("reverse-mode").selectOption("timed");
  await convert.click();
  const result=get("reverse-output"), original=await result.inputValue();
  assert.match(original,/AC ← DR/);
  await example.press("Enter");
  assert.equal(await get("reverse-file-confirm").count(),0);
  assert.equal(await source.inputValue(),sample);
  assert.equal(await get("reverse-mode").inputValue(),"timed");
  assert.equal(await result.inputValue(),original,"an identical example must not discard a valid translation");
  assert.equal(await get("reverse-data-note").isVisible(),true);
  await get("reverse-export").click();
  await page.waitForFunction(()=>Boolean(window.__exampleExport));
  assert.deepEqual(await page.evaluate(()=>window.__exampleExport),{content:original+"\n",fileName:"class-copy.rtl",format:"rtl"});
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Loading the already-open RTL example preserves the translation and file name",async()=>{
 const url="http://127.0.0.1:4218";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4218","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_rtl")return {assembly:"LDA X",lines:[1],guidance:null};
    if(command==="save_export_file"){window.__exampleExport=args;return args.fileName;}
    throw Error("Unexpected native request: "+command);
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  const source=get("rtl-source"),example=get("rtl-example"),mode=get("rtl-mode"),convert=get("rtl-convert");
  await mode.selectOption("untimed");
  await example.click();
  await get("rtl-example-confirm").click();
  const sample=await source.inputValue();
  const bytes=Buffer.from(sample.replaceAll("\n","\r\n"));
  await get("rtl-file-input").setInputFiles({name:"class-copy.rtl",mimeType:"text/plain",buffer:bytes});
  await get("rtl-file-name").filter({hasText:"class-copy.rtl"}).waitFor();
  await convert.click();
  const result=get("rtl-output"),original=await result.inputValue();
  assert.equal(original,"LDA X");
  await example.press("Enter");
  assert.equal(await get("rtl-example-confirm").count(),0);
  assert.equal(await source.inputValue(),sample);
  assert.equal(await mode.inputValue(),"untimed");
  assert.equal(await result.inputValue(),original,"an identical example must not discard a valid translation");
  assert.match(await get("rtl-file-name").textContent(),/class-copy\.rtl/);
  await get("rtl-export").click();
  await page.waitForFunction(()=>Boolean(window.__exampleExport));
  assert.deepEqual(await page.evaluate(()=>window.__exampleExport),{content:original+"\n",fileName:"class-copy.asm",format:"asm"});

  await get("rtl-file-input").setInputFiles({name:"clear-notes.rtl",mimeType:"text/plain",buffer:Buffer.from("AC ← 0")});
  await get("rtl-file-confirm").click();
  await convert.click();
  await get("rtl-library-toggle").click();
  await get("rtl-library-load").click();
  assert.equal(await mode.inputValue(),"auto");
  assert.equal(await source.inputValue(),"AC ← 0");
  assert.equal(await result.inputValue(),"");
  assert.match(await get("rtl-file-name").textContent(),/clear-notes\.rtl/,"the example changed only the mode");
 }finally{await browser?.close();server.kill();}
});

test("Sending identical reverse output back preserves the automatic RTL draft and export",async()=>{
 const url="http://127.0.0.1:4219";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4219","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    const rtl="# HLT\nS ← 0";
    if(command==="translate_assembly")return {rtl:args.source.trim()==="HLT"?rtl:"# CLA\nAC ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    if(command==="translate_rtl")return {assembly:args.source===rtl?"HLT":"CLA",lines:[2],guidance:null};
    if(command==="save_export_file"){window.__returnExport=args;return args.fileName;}
    throw Error("Unexpected native request: "+command);
   }}};
  });
  const get=id=>page.getByTestId(id);
  const rtl="# HLT\nS ← 0";
  await page.goto(url);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  await get("rtl-file-input").setInputFiles({name:"class-copy.rtl",mimeType:"text/plain",buffer:Buffer.from(rtl)});
  await get("rtl-file-confirm").click();
  await get("rtl-convert").click();
  const reverse=async asm=>{
   await get("direction-reverse").click();
   await get("reverse-source").fill(asm);
   await get("reverse-convert").click();
   await get("reverse-transfer").press("Enter");
  };
  await reverse("CLA");
  await get("reverse-transfer-confirm").waitFor();
  await reverse("HLT");
  assert.equal(await get("reverse-transfer-confirm").count(),0,"identical transfer supersedes the older unconfirmed replacement");
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute("data-testid")),"rtl-source");
  assert.equal(await get("rtl-source").inputValue(),rtl);
  assert.equal(await get("rtl-output").inputValue(),"HLT");
  assert.match(await get("rtl-file-name").textContent(),/class-copy\.rtl/);
  await get("rtl-export").click();
  await page.waitForFunction(()=>Boolean(window.__returnExport));
  assert.deepEqual(await page.evaluate(()=>window.__returnExport),{content:"HLT\n",fileName:"class-copy.asm",format:"asm"});

  await get("rtl-mode").selectOption("untimed");
  await reverse("HLT");
  await get("reverse-transfer-confirm").waitFor();
  await get("reverse-transfer-cancel").press("Escape");
  assert.equal(await get("rtl-mode").inputValue(),"untimed","a mode change still needs confirmation");
  assert.equal(await get("rtl-source").inputValue(),rtl);

  await get("rtl-convert").click();
  assert.equal(await get("rtl-output").inputValue(),"HLT");
  await reverse("HLT");
  await get("reverse-transfer-confirm").press("Enter");
  assert.equal(await get("rtl-mode").inputValue(),"auto");
  assert.equal(await get("rtl-output").inputValue(),"","changing mode invalidates its previous translation");
  assert.match(await get("rtl-file-name").textContent(),/class-copy\.rtl/,"the same source still belongs to the imported file");
  await get("rtl-convert").click();
  await reverse("CLA");
  await get("reverse-transfer-confirm").waitFor();
  await get("reverse-transfer-confirm").press("Enter");
  assert.equal(await get("rtl-source").inputValue(),"# CLA\nAC ← 0");
  assert.equal(await get("rtl-output").inputValue(),"","confirmed replacement must not leave the old assembly");
  assert.equal(await get("rtl-export").isDisabled(),true);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Sequential examples replace a draft only after explicit confirmation",async()=>{
 const url="http://127.0.0.1:4213";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4213","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");
   localStorage.setItem("mano.tour","done");
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="trace_flip_flop")return args.samples.map(row=>({...row,q:true,rising:false,forbidden:false}));
    if(command==="trace_register")return args.samples.map(()=>({value:3,rising:false,shifted_out:null}));
    return {};
   }}};
  });
  const get=id=>page.getByTestId(id);
  const kept=page.getByRole("button",{name:"Keep draft",exact:true});
  const useExample=page.getByRole("button",{name:"Replace with example",exact:true});
  await page.goto(url);
  await get("nav-sequential").click();
  await get("seq-kind").selectOption("JK");
  await get("seq-initial").click();
  await get("seq-add").click();
  await get("seq-run").click();
  const waveform=page.getByText("Calculated timing waveform",{exact:true});
  await waveform.waitFor();
  await get("seq-example").click();
  assert.equal(await page.locator("[data-seq-row]").count(),6,"asking must not discard a sixth sample");
  await kept.waitFor();
  assert.equal(await kept.evaluate(e=>document.activeElement===e),true);
  assert.equal(await waveform.isVisible(),true);
  assert.equal(await get("seq-run").isDisabled(),true);
  await kept.press("Escape");
  assert.equal(await kept.count(),0);
  assert.equal(await get("seq-example").evaluate(e=>document.activeElement===e),true);
  assert.equal(await waveform.isVisible(),true);
  await get("seq-example").click();
  await useExample.click();
  assert.equal(await page.locator("[data-seq-row]").count(),5);
  assert.equal(await get("seq-kind").inputValue(),"JK");
  assert.equal(await get("seq-initial").getAttribute("aria-pressed"),"true");
  assert.equal(await waveform.count(),0);
  await get("seq-run").click();
  await waveform.waitFor();
  await get("seq-example").click();
  assert.equal(await kept.count(),0,"the same sample rows are a no-op");
  assert.equal(await waveform.isVisible(),true);

  await get("seq-register-tab").click();
  await get("reg-kind").selectOption("RIGHT");
  await get("reg-width").selectOption("3");
  await get("reg-initial").fill("3");
  await get("reg-add").click();
  await get("reg-run").click();
  const registerWave=page.getByText("Bit timing diagram",{exact:true});
  await registerWave.waitFor();
  await get("reg-example").click();
  assert.equal(await page.locator("[data-reg-row]").count(),7);
  assert.equal(await get("reg-kind").inputValue(),"RIGHT");
  await kept.waitFor();
  assert.equal(await kept.evaluate(e=>document.activeElement===e),true);
  assert.equal(await registerWave.isVisible(),true);
  await kept.click();
  assert.equal(await get("reg-example").evaluate(e=>document.activeElement===e),true);
  assert.equal(await get("reg-initial").inputValue(),"3");
  assert.equal(await registerWave.isVisible(),true);
  await get("reg-example").click();
  await useExample.click();
  assert.equal(await get("reg-kind").inputValue(),"COUNTER");
  assert.equal(await get("reg-width").inputValue(),"4");
  assert.equal(await get("reg-initial").inputValue(),"14");
  assert.equal(await page.locator("[data-reg-row]").count(),6);
  assert.equal(await registerWave.count(),0);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Qt source envelopes can be larger than their bounded recovered text",async()=>{
 const url="http://127.0.0.1:4216";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4216","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");});
  const get=id=>page.getByTestId(id);
  const max=1_048_576;
  const comment="# "+"x".repeat(868)+"\\".repeat(130)+"\r\n";
  const encode=(kind,payload)=>Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind,payload},null,2)+"\n");
  const pick=(picker,name,buffer)=>picker.setInputFiles({name,mimeType:"application/octet-stream",buffer});
  await page.goto(url);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  for(const [kind,tail,prefix,file] of [
   ["rtl","AC ← 0","rtl","rtl-file-input"],["asm","CLA\r\nHLT","reverse","reverse-file"],
  ]){
   if(kind==="asm")await get("direction-reverse").click();
   const source=get(prefix+"-source"),picker=get(file),error=get(prefix+"-error");
   const leading=comment.repeat(1000);
   const payload=leading+tail,expected=payload.replace(/\r\n/g,"\n");
   const project=encode(kind,payload);
   assert.ok(project.length>max&&project.length<=2_000_000);
   assert.ok(Buffer.byteLength(expected)<max);
   const prior=await source.inputValue();
   await pick(picker,"lesson.MANO",project);
   await get(prefix+"-file-confirm").waitFor({timeout:4000});
   assert.ok(await source.inputValue()===prior,"the original draft remains until confirmation");
   await get(prefix+"-file-confirm").click();
   assert.ok(await source.inputValue()===expected,"the normalized Qt payload is recovered without truncation");
   await pick(picker,"oversized-source.mano",encode(kind,leading+"# "+"x".repeat(100_000)+"\n"+tail));
   await error.filter({hasText:kind==="rtl"?"RTL_LIMIT":"ASM_LIMIT"}).waitFor();
   assert.ok(await source.inputValue()===expected);
   await pick(picker,"oversized-envelope.mano",encode(kind,"\\".repeat(1_000_000)));
   await error.filter({hasText:"SOURCE_PROJECT_LIMIT"}).waitFor();
   assert.ok(await source.inputValue()===expected);
   await pick(picker,"oversized."+kind,Buffer.alloc(max+1,0x23));
   await error.filter({hasText:kind==="rtl"?"RTL_LIMIT":"ASM_LIMIT"}).waitFor();
   assert.ok(await source.inputValue()===expected);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Computer opens Assembly files without replacing a draft or trace before consent",async()=>{
 const url="http://127.0.0.1:4217";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4217","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__cpuRequests=[];
   const initial={ar:0,dr:0,ir:0,ac:0,pc:0x100,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0};
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="trace_cpu")return {};
    window.__cpuRequests.push(args);
    return {image:[[0x100,0x7001]],initial,stop:"HALT",frames:[{timing:0,registers:{...initial,running:false},memory_read:null,memory_write:null,rtl:"S ← 0",source_line:2}]};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  await get("nav-cpu").click();
  const authorText="ORG 100\nHLT\nEND",replacement="ORG 101\nCLA\nHLT\nEND";
  const editor=get("cpu-source"),picker=get("cpu-file"),clock=get("cpu-clock");
  const file=page.getByRole("button",{name:"Open assembly file",exact:true});
  await file.waitFor({timeout:3000});
  await editor.fill(authorText);
  await get("cpu-limit").selectOption("32");
  await get("cpu-run").click();
  await clock.waitFor();
  await get("cpu-next").click();
  const firstFrame=await clock.textContent();
  const open=(name,buffer)=>picker.setInputFiles({name,buffer,mimeType:"application/octet-stream"});
  await open("existing.asm",Buffer.from(authorText));
  assert.equal(await get("cpu-file-confirm").count(),0);
  assert.equal(await clock.textContent(),firstFrame);
  const legacy=Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind:"asm",payload:replacement.replace(/\n/g,"\r\n")}));
  await open("legacy.mano",legacy);
  const keep=get("cpu-file-cancel");
  await keep.waitFor();
  assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
  assert.equal(await editor.inputValue(),authorText);
  assert.equal(await clock.textContent(),firstFrame);
  assert.equal(await get("cpu-run").isDisabled(),true);
  await keep.press("Escape");
  assert.equal(await file.evaluate(e=>document.activeElement===e),true);
  await open("not-assembly.mano",Buffer.from(JSON.stringify({format:"mano-studio",version:1,kind:"rtl",payload:"AC ← 0"})));
  await get("cpu-file-error").filter({hasText:"SOURCE_PROJECT_RTL"}).waitFor({timeout:4000});
  assert.equal(await editor.inputValue(),authorText);
  assert.equal(await clock.textContent(),firstFrame);

  // A file read completing after a new edit cannot ask to replace that new draft.
  await page.evaluate(()=>{
   const read=File.prototype.arrayBuffer;
   File.prototype.arrayBuffer=async function(){
    if(this.name!=="delay.asm")return read.call(this);
    await new Promise(resolve=>window.__releaseCpuFile=resolve);
    try{return await read.call(this);}finally{requestAnimationFrame(()=>window.__cpuFileReadCompleted=true);}
   };
  });
  await open("delay.asm",Buffer.from(replacement));
  await page.waitForFunction(()=>typeof window.__releaseCpuFile==="function");
  await editor.fill(authorText+"\n; new edit");
  await page.evaluate(()=>window.__releaseCpuFile());
  await page.waitForFunction(()=>window.__cpuFileReadCompleted===true);
  assert.equal(await get("cpu-file-confirm").count(),0);
  assert.equal(await editor.inputValue(),authorText+"\n; new edit");
  await open("next.mano",legacy);
  await get("cpu-file-confirm").waitFor();
  assert.equal(await editor.inputValue(),authorText+"\n; new edit");
  await get("cpu-file-confirm").click();
  assert.equal(await editor.inputValue(),replacement);
  assert.equal(await get("cpu-limit").inputValue(),"32");
  assert.equal(await clock.count(),0);
  assert.equal(await editor.evaluate(e=>document.activeElement===e),true);
  assert.equal(await page.evaluate(()=>window.__cpuRequests.length),1);
  await get("cpu-run").click();
  await clock.waitFor();
  assert.deepEqual(await page.evaluate(()=>window.__cpuRequests),[{source:authorText,limit:32},{source:replacement,limit:32}]);
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی"}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  await page.getByRole("button",{name:"باز کردن فایل اسمبلی",exact:true}).waitFor();
  await open("oversized.asm",Buffer.alloc(1_048_577,0x20));
  await get("cpu-file-error").filter({hasText:"ASM_LIMIT"}).waitFor();
  assert.match(await get("cpu-file-error").textContent(),/بیش از/);
  await open("broken-utf8.asm",Buffer.from([0xef,0xbb,0xbf,0xc3,0x28]));
  await get("cpu-file-error").filter({hasText:"SOURCE_FILE_UTF8"}).waitFor({timeout:4000});
  assert.match(await get("cpu-file-error").textContent(),/UTF-8 معتبر نیست/);
  await open("unsupported-utf32.asm",Buffer.from([0,0,0xfe,0xff,0,0,0,0x41]));
  await get("cpu-file-error").filter({hasText:"SOURCE_FILE_UTF32"}).waitFor({timeout:4000});
  assert.match(await get("cpu-file-error").textContent(),/UTF-32 پشتیبانی نمی‌شود/);
  assert.equal(await get("cpu-file-confirm").count(),0);
  assert.equal(await editor.inputValue(),replacement);
  assert.equal(await get("cpu-stop").textContent(),"توقف HLT");
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("BOM-marked source files preserve the editor byte limit in both translators and Computer",async()=>{
 const url="http://127.0.0.1:4257";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4257","--strictPort"],{stdio:"ignore"});
 const utf16=(source,big=false)=>{const bytes=Buffer.from("\uFEFF"+source,"utf16le");return big?bytes.swap16():bytes;};
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.__sourceRequests=[];
   const initial={ar:0,dr:0,ir:0,ac:0,pc:0x100,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0};
   window.__TAURI__={core:{invoke:async(command,args)=>{
    const responses={
     translate_rtl:{assembly:"CLA",lines:[1],guidance:null},
     translate_assembly:{rtl:"AC \u2190 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false},
     trace_cpu:{image:[[0x100,0x7001]],initial,stop:"HALT",frames:[{timing:0,registers:{...initial,running:false},
      memory_read:null,memory_write:null,rtl:"S \u2190 0",source_line:2}]},
    };
    if(Object.hasOwn(responses,command))window.__sourceRequests.push([command,args.source]);
    return responses[command]??{};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);
  const title="# \u06A9\u0644\u0627\u0633 \u{1F9EA}";
  const cases=[
   {nav:"nav-rtl",open:"rtl-editor-toggle",source:"rtl-source",old:"S \u2190 0",next:title+"\rAC \u2190 0\r\nS \u2190 0",
    file:"rtl-file-input",error:"rtl-error",kind:"rtl",prompt:"rtl-file",action:"rtl-convert",command:"translate_rtl",big:false},
   {open:"direction-reverse",source:"reverse-source",old:"HLT",next:title+"\r\nORG 100\rCLA\r\nHLT\rEND",
    file:"reverse-file",error:"reverse-error",kind:"asm",prompt:"reverse-file",action:"reverse-convert",command:"translate_assembly",big:true},
   {nav:"nav-cpu",source:"cpu-source",old:"HLT",next:"ORG 100\r\nCLA\rHLT\r\nEND",
    file:"cpu-file",error:"cpu-file-error",kind:"asm",prompt:"cpu-file",action:"cpu-run",command:"trace_cpu",big:false},
  ];
  for(const item of cases){
   if(item.nav)await get(item.nav).click();
   if(item.open)await get(item.open).click();
   const source=get(item.source),picker=get(item.file),prompt=get(item.prompt+"-confirm"),error=get(item.error),action=get(item.action);
   const pick=(name,buffer)=>picker.setInputFiles({name,buffer,mimeType:"application/octet-stream"});
   await source.fill(item.old);
   const name="classroom."+item.kind, valid=utf16(item.next,item.big);
   await pick(name,valid);
   await prompt.or(error).waitFor();
   assert.equal(await prompt.count(),1,"a BOM-marked UTF-16 file should reach the ordinary safe replacement prompt");
   assert.equal(await source.inputValue(),item.old);
   await get(item.prompt+"-cancel").click();
   assert.equal(await source.inputValue(),item.old);
   const unsafe=[
    [name,utf16(item.next+"\u0000",item.big),"SOURCE_FILE_BINARY"],
    [name,utf16("\uFEFF"+item.next,item.big),"SOURCE_FILE_BOM"],
    [name,Buffer.concat([valid,Buffer.from([1])]),"SOURCE_FILE_ENCODING"],
    [name,utf16(item.next+"\uD800",item.big),"SOURCE_FILE_ENCODING"],
    [name,utf16("\u2190".repeat(349_526),item.big),item.kind==="rtl"?"RTL_LIMIT":"ASM_LIMIT"],
    [name,Buffer.from([0xc3,0x28]),"SOURCE_FILE_UTF8","not valid UTF-8"],
    [name,Buffer.from([0xef,0xbb,0xbf,0xc3,0x28]),"SOURCE_FILE_UTF8","not valid UTF-8"],
    [name,Buffer.from([0,0,0xfe,0xff,0,0,0,0x41]),"SOURCE_FILE_UTF32","UTF-32 source is not supported"],
    [name,Buffer.from([0xff,0xfe,0,0,0x41,0,0,0]),"SOURCE_FILE_UTF32","UTF-32 source is not supported"],
    ["broken.mano",Buffer.from([0xc3,0x28]),"SOURCE_PROJECT_FORMAT"],
    ["legacy.mano",utf16(JSON.stringify({format:"mano-studio",version:1,kind:item.kind,payload:item.next}),item.big),"SOURCE_PROJECT_FORMAT"],
   ];
   for(const [fileName,bytes,code,copy] of unsafe){
    await pick(fileName,bytes);
    await error.filter({hasText:code}).waitFor({timeout:4000});
    if(copy)assert.ok((await error.textContent()).includes(copy));
    assert.equal(await prompt.count(),0);
    assert.equal(await source.inputValue(),item.old);
   }
   // A marked Windows file may use more bytes than the recovered editor text.
   const padded=("# "+"a".repeat(1021)+"\r\n").repeat(600)+item.next;
   const expanded=utf16(padded,item.big),decoded=padded.replace(/\r\n?/g,"\n");
   const max=1_048_576;
   assert.ok(expanded.length>max&&Buffer.byteLength(decoded)<max);
   const limitCode=item.kind==="rtl"?"RTL_LIMIT":"ASM_LIMIT";
   for(const bytes of [
    Buffer.alloc(max+1,0x23),
    utf16("#"+"a".repeat(max+1),item.big),
    utf16("#"+"\u2070".repeat(360_000),item.big),
   ]){
    await pick(name,bytes);
    await error.filter({hasText:limitCode}).waitFor();
    assert.equal(await prompt.count(),0);
    assert.ok(await source.inputValue()===item.old);
   }
   // A leading UTF-8 marker is transport, not part of the editor's byte budget.
   const instruction=item.kind==="rtl"?"S \u2190 0":"HLT";
   const comment="# classroom notes ".padEnd(1023,"x")+"\n";
   const remainder=max-Buffer.byteLength("\n"+instruction);
   const atLimit=comment.repeat(Math.floor(remainder/comment.length))+
    "#".padEnd(remainder%comment.length,"x")+"\n"+instruction;
   assert.equal(Buffer.byteLength(atLimit),max);
   const marker=Buffer.from([0xef,0xbb,0xbf]);
   await pick(name,Buffer.concat([marker,Buffer.from(atLimit)]));
   await prompt.or(error).waitFor();
   assert.equal(await prompt.count(),1,"one UTF-8 BOM must not count as editor text");
   assert.equal(await source.inputValue(),item.old);
   await prompt.click();
   assert.ok(await source.inputValue()===atLimit,"accept the exact editor budget without the marker");
   for(const [bytes,code] of [
    [Buffer.concat([marker,Buffer.from(atLimit+"x")]),limitCode],
    [Buffer.concat([marker,marker,Buffer.from(item.next)]),"SOURCE_FILE_BOM"],
   ]){
    await pick(name,bytes);
    await error.filter({hasText:code}).waitFor();
    assert.equal(await prompt.count(),0);
    assert.ok(await source.inputValue()===atLimit);
   }
   await source.fill(item.old);
   await pick(name,expanded);
   await prompt.or(error).waitFor();
   assert.equal(await prompt.count(),1,"the recovered UTF-8 bytes, not the UTF-16 transport, govern the editor limit");
   assert.ok(await source.inputValue()===item.old);
   await prompt.click();
   assert.ok(await source.inputValue()===decoded,"the full program and all comment lines are recovered");
   await action.click();
   await page.waitForFunction(([command,source])=>window.__sourceRequests.some(x=>x[0]===command&&x[1]===source),[item.command,decoded]);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.kill();}
});

test("Opening a different circuit cannot replace an edited draft without confirmation",async()=>{
 const url="http://127.0.0.1:4399";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4399","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const project={format:"mano-circuit",version:1,
   nodes:[{id:"A",type:"INPUT",x:40,y:70,value:1},{id:"REPLACEMENT",type:"PROBE",x:230,y:70}],
   wires:[{from:"A",to:"REPLACEMENT",pin:0}]};
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:844}:{width:1280,height:800}});
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
   },lang);
   const get=id=>page.getByTestId(id);
   const open=()=>get("project-file").setInputFiles({name:"different.mano",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
   await page.goto(url);
   await get("nav-lab").click();
   const input=page.locator('[data-node="A"]');
   const start=await input.getAttribute("transform");
   await input.press("ArrowRight");
   const edited=await input.getAttribute("transform");
   assert.notEqual(edited,start);

   await open();
   const prompt=get("project-replace-prompt"),keep=get("project-replace-keep");
   await prompt.waitFor({timeout:3000});
   assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
   assert.equal(await input.getAttribute("transform"),edited);
   assert.equal(await page.locator('[data-node="REPLACEMENT"]').count(),0);
   await keep.press("Escape");
   assert.equal(await prompt.count(),0);
   assert.equal(await input.getAttribute("transform"),edited);
   assert.equal(await get("project-open").evaluate(el=>document.activeElement===el),true);
   await page.reload();
   await get("nav-lab").click();
   assert.equal(await input.getAttribute("transform"),edited,"the unmodified draft remains the recovered one");

   await open();
   await prompt.waitFor();
   await input.press("ArrowRight");
   const newer=await input.getAttribute("transform");
   assert.notEqual(newer,edited);
   assert.equal(await prompt.count(),0,"a newer circuit edit invalidates the pending replacement");
   assert.equal(await page.locator('[data-node="REPLACEMENT"]').count(),0);

   await open();
   await prompt.waitFor();
   await get("project-replace-confirm").click();
   await page.locator('[data-node="REPLACEMENT"]').waitFor();
   await page.getByRole("button",{name:lang==="fa"?"بازگشت":"Undo",exact:true}).click();
   assert.equal(await page.locator('[data-node="REPLACEMENT"]').count(),0);
   assert.equal(await input.getAttribute("transform"),newer,"Undo restores the exact prior edited snapshot");
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Starting a new circuit from the menu or lab keeps an edited circuit until confirmed",async()=>{
 const url="http://127.0.0.1:4400";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4400","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const labels=[["en","New circuit","Undo"],["fa","مدار جدید","بازگشت"]];
  for(const [lang,newLabel,undoLabel] of labels){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:844}:{width:1280,height:800}});
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
   },lang);
   const get=id=>page.getByTestId(id);
   await page.goto(url);
   await get("nav-lab").click();
   const input=page.locator('[data-node="A"]');
   const start=await input.getAttribute("transform");
   await input.press("ArrowRight");
   const edited=await input.getAttribute("transform");
   assert.notEqual(edited,start);

   const fileMenu=page.locator("header details summary");
   await get("nav-rtl").click();
   await fileMenu.click();
   await page.locator("header").getByRole("button",{name:newLabel,exact:true}).click();
   const prompt=get("project-replace-prompt"),keep=get("project-replace-keep");
   await prompt.waitFor({timeout:3000});
   assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
   assert.equal(await input.getAttribute("transform"),edited);
   await keep.press("Escape");
   assert.equal(await prompt.count(),0);
   assert.equal(await fileMenu.evaluate(el=>document.activeElement===el),true,"the closed menu returns focus to its summary");
   assert.equal(await input.getAttribute("transform"),edited);
   await page.reload();
   await get("nav-lab").click();
   assert.equal(await input.getAttribute("transform"),edited);

   await page.locator(".projectActions").getByRole("button",{name:newLabel,exact:true}).click();
   await prompt.waitFor();
   await get("project-replace-confirm").click();
   await input.waitFor({state:"detached"});
   assert.equal(await page.locator("[data-node]").count(),0);
   await page.getByRole("button",{name:undoLabel,exact:true}).click();
   assert.equal(await input.getAttribute("transform"),edited);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Circuit examples from the academy, menu and lab preserve edited work until confirmed",async()=>{
 const url="http://127.0.0.1:4401";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4401","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const labels=[["en","Learn","Undo"],["fa","آموزش","بازگشت"]];
  for(const [lang,learn,undo] of labels){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:844}:{width:1280,height:800}});
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
   },lang);
   const get=id=>page.getByTestId(id);
   await page.goto(url);
   await get("nav-lab").click();
   const input=page.locator('[data-node="A"]');
   const start=await input.getAttribute("transform");
   await input.press("ArrowRight");
   const edited=await input.getAttribute("transform");
   assert.notEqual(edited,start);
   await page.locator("header").getByRole("button",{name:learn,exact:true}).click();
   await get("learn-mux").click();
   const prompt=get("project-replace-prompt"),keep=get("project-replace-keep");
   await prompt.waitFor({timeout:3000});
   assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
   assert.equal(await input.getAttribute("transform"),edited);
   await keep.press("Escape");
   assert.equal(await get("nav-lab").evaluate(el=>document.activeElement===el),true);

   const fileMenu=page.locator("header details summary");
   await fileMenu.click();
   await page.locator("header").getByRole("button",{name:lang==="fa"?"مالتی‌پلکسر ۲ به ۱":"2-to-1 multiplexer",exact:true}).click();
   await prompt.waitFor();
   await keep.press("Escape");
   assert.equal(await fileMenu.evaluate(el=>document.activeElement===el),true);

   const experiment=get("circuit-experiment");
   await experiment.selectOption("decoder");
   await prompt.waitFor();
   assert.equal(await experiment.inputValue(),"","the current example selector does not change until confirmation");
   assert.equal(await input.getAttribute("transform"),edited);
   await get("project-replace-confirm").click();
   await page.locator('[data-probe="Y0"]').waitFor();
   assert.equal(await experiment.inputValue(),"decoder");
   await page.getByRole("button",{name:undo,exact:true}).click();
   assert.equal(await input.getAttribute("transform"),edited);
   assert.equal(await page.locator('[data-probe="Y0"]').count(),0);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Only actual placeholder operands are marked, and the first can be selected in both languages",async()=>{
 const url="http://127.0.0.1:4228";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4228","--strictPort"],{stdio:"ignore"});
 const unresolved="LDA 00E\nBUN I X\nADD X\nHLT", resolved="LDA 00E\nBUN I 100\nADD 00F\nHLT";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   await page.addInitScript(({lang,unresolved,resolved})=>{
    localStorage.setItem("mano.lang",lang);
    localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="translate_rtl")return {assembly:args.source.includes("M[AR]")?unresolved:resolved,lines:[1,2,3,4],guidance:null};
     if(command==="save_export_file"){window.__operandExport=args;return args.fileName;}
     throw Error("Unexpected native request: "+command);
    }}};
   },{lang,unresolved,resolved});
   const get=id=>page.getByTestId(id);
   await page.goto(url);
   await get("nav-rtl").click();
   await get("rtl-editor-toggle").click();
   const source=get("rtl-source"),output=get("rtl-output"),warning=get("rtl-unresolved-operands");
   await source.fill("AC ← M[00E]\nIF I = 1 THEN AR ← M[AR]\nPC ← AR\nDR ← M[AR]\nAC ← AC + DR, E ← Cout\nS ← 0");
   await get("rtl-convert").click();
   await page.waitForFunction(text=>document.querySelector('[data-testid="rtl-output"]').value===text,unresolved);
   assert.equal(await warning.count(),1,"a native X placeholder needs an explicit notice");
   assert.match(await warning.textContent(),lang==="fa"?/۲.*X/s:/2.*X/s);
   assert.equal(await output.getAttribute("aria-describedby"),"rtl-unresolved-operands");
   assert.equal(await get("rtl-export").getAttribute("aria-describedby"),"rtl-unresolved-operands");
   await get("rtl-unresolved-jump").press("Enter");
   assert.deepEqual(await output.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd]),
     [true,unresolved.indexOf("X"),unresolved.indexOf("X")+1]);
   await get("rtl-export").click();
   await page.waitForFunction(()=>Boolean(window.__operandExport));
   assert.equal((await page.evaluate(()=>window.__operandExport)).content,unresolved+"\n");
   await source.fill("AC ← M[00E]\nPC ← M[100]\nAC ← AC + M[00F]\nS ← 0");
   assert.equal(await warning.count(),0,"changing source clears an obsolete warning");
   await get("rtl-convert").click();
   await page.waitForFunction(text=>document.querySelector('[data-testid="rtl-output"]').value===text,resolved);
   assert.equal(await warning.count(),0,"known hexadecimal operands need no warning");
   assert.equal(await get("rtl-export").getAttribute("aria-describedby"),null);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Incomplete fetch, pointer and execution diagnostics guide both dialects in both languages",async()=>{
 const url="http://127.0.0.1:4144";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4144","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const rows=["R′T0: AR ← PC","R′T1: IR ← M[AR], PC ← PC + 1","R′T2: Decode IR, AR ← IR(0-11), I ← IR(15)"];
  const timedCases=[
   ["RTL_FETCH_MISSING_READ","Add the T1 instruction read after AR ← PC","مرحلهٔ خواندن دستور در T1"],
   ["RTL_FETCH_MISSING_DECODE","Add the T2 decode after the instruction read","مرحلهٔ رمزگشایی در T2"],
   ["RTL_FETCH_NO_EXECUTION","Fetch and decode are complete; add the instruction's execution steps","مرحله‌های اجرای خود دستور"],
  ];
  const untimed=rows.map(row=>row.slice(row.indexOf(": ")+2));
  const cases=[
   ...timedCases.map(([code,en,fa],i)=>[rows.slice(0,i+1).join("\n"),i+1,code,en,fa]),
   [untimed[0],1,"RTL_UNTIMED_FETCH_MISSING_READ","Add the instruction read after AR ← PC","مرحلهٔ خواندن دستور را اضافه کنید"],
   [untimed.slice(0,2).join("\n"),2,"RTL_UNTIMED_FETCH_MISSING_DECODE","Add the decode step after the instruction read","مرحلهٔ رمزگشایی را اضافه کنید"],
   [untimed.join("\n"),3,"RTL_FETCH_NO_EXECUTION",timedCases[2][1],timedCases[2][2]],
   ...["T3: IF I = 1 THEN AR ← M[AR]","IF I = 1 THEN AR ← M[AR]"].map(source=>[source,1,
    "RTL_INDIRECT_NO_EXECUTION","The indirect address is resolved; add the memory instruction's execution steps","مرحله‌های اجرای دستور حافظه را اضافه کنید"]),
   ["D₂T₄: DR ← M[AR]",1,"RTL_TIMED_MISSING_EXECUTION","Add the remaining memory execution steps before resetting SC","مرحله‌های باقی‌ماندهٔ اجرای دستور حافظه را اضافه کنید"],
   ["DR ← M[AR]",1,"RTL_UNTIMED_MISSING_EXECUTION","Add the remaining memory execution steps; untimed RTL does not require an SC reset","در حالت بدون زمان به صفر کردن SC نیازی نیست"],
   ["D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR",2,"RTL_MISSING_CARRY","ADD must also transfer carry-out to E","در ADD انتقال نقلی الزامی است"],
   ["D2T4: DR ← M[AR]\nD2T5: AC ← DR",2,"RTL_INCOMPLETE","Instruction requires final SC reset","صفر شدن SC در حالت زمان‌دار"],
  ];
  for(const lang of ["en","fa"]){
   const context=await browser.newContext();
   const page=await context.newPage();
   await page.addInitScript(({lang,cases})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command!=="translate_rtl")return {};
     const found=cases.find(([source])=>args.source===source);
     if(!found)throw Error("Unexpected source for the incomplete instruction fixture");
     const [,line,code,message]=found;
     throw {line,column:1,code,message};
    }}};
   },{lang,cases});
   await page.goto(url);
   await page.getByTestId("nav-rtl").click();
   for(const [source,,code,en,fa] of cases){
    await page.getByTestId("rtl-file-input").setInputFiles({name:"fetch.rtl",mimeType:"text/plain",buffer:Buffer.from(source)});
    await page.getByTestId("rtl-file-confirm").click();
    await page.getByTestId("rtl-convert").click();
    const error=page.getByTestId("rtl-error").filter({hasText:code});
    await error.waitFor();
    assert.ok((await error.innerText()).includes(lang==="en"?en:fa));
    assert.equal(await page.getByTestId("rtl-output").inputValue(),"");
    assert.equal(await page.getByTestId("rtl-export").isDisabled(),true);
   }
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Keeping source during an import preserves its conversion diagnostic in both directions",async()=>{
 const url="http://127.0.0.1:4331";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4331","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.conversionInvokes=0;
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_rtl"||command==="translate_assembly"){
     window.conversionInvokes++;
     if(args.source==="HLT")return {rtl:"# HLT\nS ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
     if(args.source==="S ← 0")return {assembly:"HLT",lines:[1],guidance:null};
     if(command==="translate_rtl")throw {code:"RTL_TIMED_MISSING_EXECUTION",line:2,column:1,message:"Add the remaining memory execution steps before resetting SC"};
     throw {code:"ASM_UNRESOLVED",line:2,column:1,message:"Supply the effective address before execution"};
    }
    return {};
   }}};
  });
  await page.goto(url);
  await page.getByTestId("nav-rtl").click();
  await page.getByTestId("rtl-editor-toggle").click();
  for(const s of [
   {id:"rtl",ext:"rtl",picker:"rtl-file-input",draft:"T3: AC ← 0, SC ← 0\nD2T4: DR ← M[AR]",next:"S ← 0",code:"RTL_TIMED_MISSING_EXECUTION",output:"HLT"},
   {id:"reverse",ext:"asm",picker:"reverse-file",draft:"CLA\nADD X",next:"HLT",code:"ASM_UNRESOLVED",output:"# HLT\nS ← 0"},
  ]){
   if(s.id==="reverse")await page.getByTestId("direction-reverse").click();
   const get=id=>page.getByTestId(s.id+"-"+id);
   const pick=text=>page.getByTestId(s.picker).setInputFiles({name:"classroom."+s.ext,mimeType:"text/plain",buffer:Buffer.from(text)});
   const count=()=>page.evaluate(()=>window.conversionInvokes);
   await get("source").fill(s.draft);
   await get("convert").click();
   await get("error").filter({hasText:s.code}).waitFor();
   const before=await count();
   await pick(s.draft);
   await page.waitForFunction(id=>!document.querySelector('[data-testid="'+id+'-convert"]').disabled,s.id);
   assert.equal(await get("error").filter({hasText:s.code}).count(),1,"identical file must not erase the existing diagnosis");
   await pick(s.next);
   await get("file-cancel").click();
   assert.match(await get("error").innerText(),new RegExp(s.code),"keeping source must keep its diagnosis");
   await pick("bad\u0000file");
   await get("error").filter({hasText:"SOURCE_FILE_BINARY"}).waitFor();
   await pick(s.draft);
   await get("error").filter({hasText:s.code}).waitFor();
   await get("error").click();
   assert.equal(await get("source").evaluate(node=>node===document.activeElement),true);
   assert.equal(await get("source").inputValue(),s.draft);
   assert.equal(await get("output").inputValue(),"");
   assert.equal(await get("export").isDisabled(),true);
   assert.equal(await count(),before,"file choices must not replay conversion");
   await pick(s.next);
   await get("file-confirm").click();
   assert.equal(await get("error").count(),0,"accepted replacement clears the old diagnostic");
   await get("convert").click();
   await page.waitForFunction(([id,value])=>document.querySelector('[data-testid="'+id+'-output"]')?.value===value,[s.id,s.output]);
  }
 }finally{await browser?.close();server.kill();}
});

test("Converted files get usable Windows suggestions without changing the source or output",async()=>{
 const url="http://127.0.0.1:4333";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4333","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.requests=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="translate_rtl")return args.mode==="guided"
     ?{assembly:"CLA\nINC",lines:[1,1],guidance:"MANO_SEQUENCE_DATA_STATE_ONLY"}
     :{assembly:"HLT",lines:[1],guidance:null};
    if(command==="translate_assembly")return {rtl:"# HLT\nS ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
    if(command==="save_export_file"){
     window.requests.push(args);
     return "recorded."+args.fileName.split(".").pop();
    }
    return {};
   }}};
  });
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  await get("rtl-editor-toggle").click();
  const veryLong="a".repeat(243)+"𐐀𐐀";
  for(const item of [
   {id:"rtl",picker:"rtl-file-input",name:"NUL.lesson.rtl",input:"S ← 0",output:"HLT",suggestion:"_NUL.lesson.asm"},
   {id:"rtl",picker:"rtl-file-input",name:veryLong+".rtl",input:"AC ← 1",output:"CLA\nINC",mode:"guided",suggestion:"a".repeat(243)+".guided.asm"},
   {id:"rtl",picker:"rtl-file-input",name:"CON"+" ".repeat(245)+"A.rtl",input:"AC ← 1 # named draft",output:"CLA\nINC",mode:"guided",suggestion:"_CON.guided.asm"},
   {id:"rtl",picker:"rtl-file-input",name:"LPT¹"+".".repeat(241)+"A.rtl",input:"AC ← 1 # layered name",output:"CLA\nINC",mode:"guided",suggestion:"_LPT¹.guided.asm"},
   {id:"rtl",picker:"rtl-file-input",name:"lesson.GUIDED.rtl",input:"AC ← 1 # re-export draft",output:"CLA\nINC",mode:"guided",suggestion:"lesson.guided.asm"},
   {id:"rtl",picker:"rtl-file-input",name:"界".repeat(82)+".rtl",input:"AC ← 1 ",output:"CLA\nINC",mode:"guided",suggestion:"界".repeat(81)+".guided.asm"},
   {id:"reverse",picker:"reverse-file",name:"COM¹.notes.asm",input:"HLT",output:"# HLT\nS ← 0",suggestion:"_COM¹.notes.rtl"},
   {id:"reverse",picker:"reverse-file",name:"مدار‌یک-آزمون_Class-日本.asm",input:"HLT\n# classroom copy",output:"# HLT\nS ← 0",suggestion:"مدار‌یک-آزمون_Class-日本.rtl"},
  ]){
   if(item.id==="reverse"&&!(await get("reverse-panel").isVisible()))await get("direction-reverse").click();
   await get(item.picker).setInputFiles({name:item.name,mimeType:"text/plain",buffer:Buffer.from(item.input)});
   await get(item.id+"-file-confirm").click();
   if(item.mode)await get("rtl-mode").selectOption(item.mode);
   await get(item.id+"-convert").click();
   await page.waitForFunction(([id,value])=>document.querySelector('[data-testid="'+id+'-output"]')?.value===value,[item.id,item.output]);
   await get(item.mode?"rtl-export-guided":item.id+"-export").click();
   await get(item.id+"-status").filter({hasText:"Saved:"}).waitFor();
   const sent=await page.evaluate(()=>window.requests.at(-1));
   assert.equal(sent.fileName,item.suggestion);
   assert.ok(sent.fileName.length<=255);
   assert.ok(Buffer.byteLength(sent.fileName,"utf8")<=255);
   assert.equal(await get(item.id+"-source").inputValue(),item.input);
   assert.equal(await get(item.id+"-output").inputValue(),item.output);
   if(item.mode)assert.ok(sent.content.endsWith(item.output+"\n"));
   else assert.equal(sent.content,item.output+"\n");
  }
  assert.equal(await page.evaluate(()=>window.requests.length),8);
 }finally{await browser?.close();server.kill();}
});

test("Recovered source backups keep the accepted file name without reviving an old output",async()=>{
 const url="http://127.0.0.1:4339";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4339","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({acceptDownloads:true});
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","fa");localStorage.setItem("mano.tour","done");
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){
    if(this.href.startsWith("blob:"))window.lastRecoveredBackupName=this.download;
    return click.call(this);
   };
  });
  const get=id=>page.getByTestId(id);
  const items=[
   {kind:"rtl",id:"rtl",picker:"rtl-file-input",name:"تمرین‌اول.rtl",input:"AC ← 0"},
   {kind:"asm",id:"reverse",picker:"reverse-file",name:"تمرین‌دوم.asm",input:"CLA"},
   {kind:"cpu",id:"cpu",picker:"cpu-file",name:"تمرین‌سوم.asm",input:"ORG 100\nHLT\nEND"},
  ];
  async function activate(item){
   if(item.kind==="cpu"){await get("nav-cpu").click();return;}
   await get("nav-rtl").click();
   if(item.kind==="asm"){await get("direction-reverse").click();return;}
   if(await get("direction-forward").isVisible())await get("direction-forward").click();
   if(!(await get("rtl-source").isVisible()))await get("rtl-editor-toggle").click();
  }
  await page.goto(url);
  for(const item of items){
   await activate(item);
   await get(item.id+"-source").fill("");
   await get(item.picker).setInputFiles({name:item.name,mimeType:"text/plain",buffer:Buffer.from(item.input)});
   await page.waitForFunction(([id,input])=>document.querySelector('[data-testid="'+id+'-source"]')?.value===input,[item.id,item.input]);
  }
  await activate(items[0]);
  await get("rtl-file-input").setInputFiles({name:"rejected.rtl",mimeType:"text/plain",buffer:Buffer.from([0])});
  await get("rtl-error").filter({hasText:"SOURCE_FILE_BINARY"}).waitFor();
  await page.waitForFunction(items=>items.every(({kind,input})=>
   JSON.parse(sessionStorage.getItem("mano.classroom.session-draft.v1."+kind)??"null")?.source===input),items);
  await page.reload();
  for(const item of items){
   await activate(item);
   assert.equal(await get(item.id+"-source").inputValue(),item.input);
   const event=page.waitForEvent("download");
   await get(item.id+"-save-source").click();
   const download=await event;
   assert.equal(await page.evaluate(()=>window.lastRecoveredBackupName),item.name);
   // Chromium may sanitize a half-space when handing the name to the OS.
   assert.ok([item.name,item.name.replaceAll("\u200c","_")].includes(download.suggestedFilename()));
   assert.equal(await readFile(await download.path(),"utf8"),item.input);
   if(item.kind!=="cpu")assert.equal(await get(item.id+"-output").inputValue(),"");
   else assert.equal(await get("cpu-clock").count(),0);
  }
  await page.evaluate(()=>{
   const key="mano.classroom.session-draft.v1.rtl";
   const saved=JSON.parse(sessionStorage.getItem(key));
   sessionStorage.setItem(key,JSON.stringify({...saved,sourceName:"../not-a-file.rtl"}));
  });
  await page.reload();
  await activate(items[0]);
  assert.equal(await get("rtl-source").inputValue(),items[0].input);
  assert.equal(await get("rtl-file-name").count(),0);
  const event=page.waitForEvent("download");
  await get("rtl-save-source").click();
  assert.equal((await event).suggestedFilename(),"program.rtl");
 }finally{await browser?.close();server.kill();}
});

test("Source workspaces disclose when same-tab draft recovery cannot keep the current text",async()=>{
 const url="http://127.0.0.1:4328";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4328","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const rtl="AC ← 0",asm="ORG 100\nCLA\nHLT\nEND";
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
     if(window.failDraftCheckpoint&&this===sessionStorage&&key.startsWith("mano.classroom.session-draft.v1.")){
      throw new DOMException("Synthetic session storage quota", "QuotaExceededError");
     }
     return save.call(this,key,value);
    };
   },lang);
   await page.goto(url);
   const get=id=>page.getByTestId(id);
   const activate=async kind=>{
    if(kind==="cpu"){await get("nav-cpu").click();return;}
    await get("nav-rtl").click();
    if(kind==="asm"){await get("direction-reverse").click();return;}
    if(await get("direction-forward").isVisible())await get("direction-forward").click();
    if(!(await get("rtl-source").isVisible()))await get("rtl-editor-toggle").click();
   };
   const checkpoint=kind=>"mano.classroom.session-draft.v1."+kind;
   const remember=async(kind,text)=>page.waitForFunction(({key,text})=>{
    const value=sessionStorage.getItem(key);
    return value!==null&&JSON.parse(value).source===text;
   },{key:checkpoint(kind),text},{timeout:3500});
   for(const [kind,id,good] of [["rtl","rtl-source",rtl],["asm","reverse-source",asm],["cpu","cpu-source",asm]]){
    await activate(kind);
    const input=get(id),notice=get("source-recovery-"+kind);
    await input.fill(good);
    await remember(kind,good);
    assert.equal(await notice.count(),0);
    if(kind==="asm"){
     // Dispatch a large textarea input without simulating half a million keystrokes.
     const enterLarge=async extra=>input.evaluate((element,extra)=>{
      const setValue=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set;
      const row="# "+"ش".repeat(126)+"\n\n";
      const text=row.repeat(4096)+extra;
      setValue.call(element,text);
      element.dispatchEvent(new Event("input",{bubbles:true}));
      return {length:text.length,bytes:new TextEncoder().encode(text).length};
     },extra);
     // Multibyte text can exceed the limit while its JS code-unit length still fits.
     const boundary=await enterLarge("");
     assert.equal(boundary.bytes,1024*1024);
     await page.waitForFunction(({key,length})=>{
      const value=sessionStorage.getItem(key);
      return value!==null&&JSON.parse(value).source.length===length;
     },{key:checkpoint(kind),length:boundary.length},{timeout:5000});
     assert.equal(await notice.count(),0);
     await enterLarge("ش");
     await notice.waitFor({timeout:3500});
     assert.equal(await notice.getAttribute("role"),"status");
     assert.match(await notice.textContent(),lang==="en"?/1 MiB/:/۱ مِبی‌بایت/);
     assert.equal(await input.evaluate(e=>e.value.length),boundary.length+1);
     assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),checkpoint(kind)),null,"no stale draft is recovered instead");
    }
    await page.evaluate(()=>{window.failDraftCheckpoint=true;});
    const unsaved=good+"\n# kept in the editor";
    await input.fill(unsaved);
    await page.waitForFunction(({kind,lang})=>{
     const node=document.querySelector('[data-testid="source-recovery-'+kind+'"]');
     return node?.textContent?.includes(lang==="en"?"could not keep":"نتوانست");
    },{kind,lang},{timeout:3500});
    assert.equal(await input.inputValue(),unsaved);
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,"the recovery notice must not steal typing focus");
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),checkpoint(kind)),null);
    await page.evaluate(()=>{window.failDraftCheckpoint=false;});
    const recovered=good+"\n# recovery resumed";
    await input.fill(recovered);
    await remember(kind,recovered);
    await notice.waitFor({state:"hidden"});
   }
   await page.reload();
   for(const [kind,id,good] of [["rtl","rtl-source",rtl],["asm","reverse-source",asm],["cpu","cpu-source",asm]]){
    await activate(kind);
    assert.equal(await get(id).inputValue(),good+"\n# recovery resumed");
   }
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("CPU playback reuses recorded frames, stops at boundaries and pauses when leaving",async()=>{
 const url="http://127.0.0.1:4240";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4240","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.traceInvocations=0;
   const initial={ar:0,dr:0,ir:0,ac:0,pc:0x100,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0};
   window.__TAURI__={core:{invoke:async command=>{
    if(command!=="trace_cpu")return {};
    window.traceInvocations++;
    return {image:[[0x100,0x7400]],initial,stop:"LIMIT",frames:Array.from({length:6},(_,i)=>({timing:i%3,registers:{...initial,ac:i+1,sc:(i+1)%3},memory_read:null,memory_write:null,rtl:"fixture clock",source_line:null}))};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-cpu").click();
  await get("cpu-run").click();await get("cpu-playback").waitFor();
  await get("cpu-speed").selectOption("125");
  await get("cpu-playback").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="cpu-clock"]')?.textContent.startsWith("6 / 6"));
  await page.waitForFunction(()=>document.querySelector('[data-testid="cpu-playback"]')?.textContent.includes("Replay"));
  assert.equal(await page.locator('[data-register="AC"] strong').textContent(),"0006");
  assert.equal(await page.evaluate(()=>window.traceInvocations),1);
  await get("cpu-speed").selectOption("1000");
  await get("cpu-playback").click();
  assert.match(await get("cpu-clock").textContent(),/^0 \/ 6/);
  await get("cpu-next").click();
  assert.match(await get("cpu-playback").textContent(),/Play clocks/);
  const paused=await get("cpu-clock").textContent();
  await page.waitForTimeout(1100);
  assert.equal(await get("cpu-clock").textContent(),paused);
  await get("cpu-playback").click();
  await get("nav-rtl").click();
  await page.waitForTimeout(1100);
  await get("nav-cpu").click();
  assert.equal(await get("cpu-clock").textContent(),paused);
  assert.match(await get("cpu-playback").textContent(),/Play clocks/);
  await get("cpu-first").click();
  assert.match(await get("cpu-clock").textContent(),/^0 \/ 6/);
  await get("cpu-playback").click();
  await get("cpu-source").fill("CLA");
  assert.equal(await get("cpu-clock").count(),0);
  assert.equal(await page.evaluate(()=>window.traceInvocations),1);
 }finally{await browser?.close();server.kill();}
});

test("Addition lesson hides native results until prediction and distinguishes carry from overflow",async()=>{
 const url="http://127.0.0.1:4241";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4241","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.addRequests=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="trace_cpu")return {};
    window.addRequests.push(args);
    const isCarry=args.source.includes("A, HEX FFFF");
    return {stop:"HALT",frames:[{timing:5,source_line:3,registers:{ac:isCarry?0:0x8000,dr:1,e:isCarry}}]};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-learn").click();
  await get("addition-lesson").waitFor();
  assert.equal(await get("addition-result").count(),0);
  assert.equal(await get("addition-reveal").isDisabled(),true);
  assert.equal(await page.evaluate(()=>window.addRequests.length),0);
  await get("addition-ac").fill("8000");await get("addition-e-0").click();await get("addition-v-1").click();
  await get("addition-reveal").click();await get("addition-result").waitFor();
  assert.match(await get("addition-result").innerText(),/AC=8000 · E=0 · V=1/);
  assert.equal(await get("addition-progress").innerText(),"1/4");
  const [request]=await page.evaluate(()=>window.addRequests);
  assert.equal(request.source,"ORG 100\nLDA A\nADD B\nHLT\nORG 300\nA, HEX 7FFF\nB, HEX 0001\nEND");
  assert.equal(request.limit,32);
  await get("addition-case").selectOption("1");
  assert.equal(await get("addition-result").count(),0);
  await get("addition-ac").fill("0000");await get("addition-e-1").click();await get("addition-v-0").click();
  await get("addition-reveal").click();await get("addition-result").waitFor();
  assert.match(await get("addition-result").innerText(),/AC=0000 · E=1 · V=0/);
  assert.equal(await get("addition-progress").innerText(),"2/4");
  await page.reload();await get("nav-learn").click();
  assert.equal(await get("addition-progress").innerText(),"2/4");
  assert.equal(await get("addition-result").count(),0);
 }finally{await browser?.close();server.kill();}
});

test("Composed capture lesson edits bounded samples and plots only returned trace",async()=>{
 const url="http://127.0.0.1:4242";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4242","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.captureRequests=[];
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command!=="capture_circuit")return {};
    window.captureRequests.push(args);
    let q=args.initial,clock=false;
    const frames=args.samples.map(s=>{
     const d=Boolean(args.net==="SUM"?s.inputs.A^s.inputs.B:s.inputs.A&s.inputs.B);
     const rising=!clock&&s.clock;if(rising)q=d;clock=s.clock;
     return {clock,d,q,rising};
    });
    return window.badCapture?frames.slice(0,-1):frames;
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-learn").click();
  const lesson=get("capture-lesson"),wave=get("capture-waveform");
  await lesson.waitFor();
  // The unimplemented circuit_truth_table fixture deliberately returns {}; the Academy must remain usable.
  const truth=get("half-lesson").locator(".lessonTruth");
  await truth.locator("summary").click();
  await truth.getByText("Truth table unavailable.",{exact:true}).waitFor();
  assert.equal(await lesson.locator("tbody tr").count(),5);
  await get("capture-add").click();assert.equal(await lesson.locator("tbody tr").count(),6);
  await get("capture-run").click();await wave.waitFor();
  assert.equal(await page.evaluate(()=>window.captureRequests[0].samples.length),6);
  assert.equal(await lesson.locator('[data-capture-q="2"]').innerText(),"1");
  assert.equal(await lesson.locator('[data-capture-q="4"]').innerText(),"0");
  assert.equal(await wave.locator("svg path").count(),3);
  await get("capture-remove").click();assert.equal(await wave.count(),0);
  assert.equal(await lesson.locator("tbody tr").count(),5);
  for(let i=5;i<16;i++)await get("capture-add").click();
  assert.equal(await get("capture-add").isDisabled(),true);
  assert.equal(await lesson.locator("tbody tr").count(),16);
  for(let i=16;i>1;i--)await get("capture-remove").click();
  assert.equal(await get("capture-remove").isDisabled(),true);
  await get("capture-add").click();
  await page.evaluate(()=>window.badCapture=true);
  await get("capture-run").click();await lesson.getByRole("alert").waitFor();
  assert.equal(await wave.count(),0);
 }finally{await browser?.close();server.kill();}
});

test("CPU draft Save As preserves exact assembly, trace, cancellation and source filename",async()=>{
 const url="http://127.0.0.1:4243";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4243","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   window.cpuSaves=[];
   const initial={ar:0,dr:0,ir:0,ac:0,pc:0x100,sc:0,i:false,e:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0};
   window.__TAURI__={core:{invoke:async(command,args)=>{
    if(command==="save_export_file"){window.cpuSaves.push(args);return await new Promise(resolve=>{window.finishCpuSave=resolve;});}
    if(command==="trace_cpu")return {image:[[0x100,0x7001]],initial,stop:"LIMIT",frames:[{timing:0,registers:{...initial,ar:0x100,sc:1},memory_read:null,memory_write:null,rtl:"AR ← PC",source_line:null}]};
    return {};
   }}};
  });
  const get=id=>page.getByTestId(id);
  await page.goto(url);await get("nav-cpu").click();
  const source=get("cpu-source"),save=get("cpu-save-source"),status=get("cpu-save-status");
  await source.fill("");
  assert.equal(await save.isDisabled(),true);
  const draft="ORG 100\nHLT\n# classroom";
  await get("cpu-file").setInputFiles({name:"lesson.asm",mimeType:"text/plain",buffer:Buffer.from(draft)});
  await page.waitForFunction(()=>document.querySelector('[data-testid="cpu-source"]')?.value==="ORG 100\nHLT\n# classroom");
  assert.match(await get("cpu-source-name").innerText(),/lesson.asm/);
  await get("cpu-run").click();await get("cpu-clock").waitFor();
  await get("cpu-next").click();
  const clock=await get("cpu-clock").innerText();
  await save.click();await page.waitForFunction(()=>window.cpuSaves.length===1);
  assert.deepEqual(await page.evaluate(()=>window.cpuSaves[0]),{content:draft,fileName:"lesson.asm",format:"asm"});
  assert.equal(await save.isDisabled(),true);
  await page.evaluate(()=>window.finishCpuSave(null));
  await page.waitForFunction(()=>document.querySelector('[data-testid="cpu-save-status"]')?.textContent.includes("cancelled"));
  assert.equal(await source.inputValue(),draft);
  assert.equal(await get("cpu-clock").innerText(),clock);
  await source.fill("INVALID\n# still saveable");
  await save.click();await page.waitForFunction(()=>window.cpuSaves.length===2);
  assert.equal(await page.evaluate(()=>window.cpuSaves[1].content),"INVALID\n# still saveable");
  await source.fill("CLA");
  await page.evaluate(()=>window.finishCpuSave("old.asm"));
  await page.waitForFunction(()=>!document.querySelector('[data-testid="cpu-save-source"]').disabled);
  assert.equal(await status.count(),0);
  assert.equal(await source.inputValue(),"CLA");
  await get("cpu-file").setInputFiles({name:"other.asm",mimeType:"text/plain",buffer:Buffer.from("HLT")});
  await get("cpu-file-cancel").waitFor();
  assert.equal(await save.isDisabled(),true);
  await get("cpu-file-cancel").click();
  assert.match(await get("cpu-source-name").innerText(),/lesson.asm/);
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  await page.getByRole("button",{name:"پایان",exact:true}).click();
  assert.match(await save.innerText(),/ذخیره برنامه اسمبلی/);
 }finally{await browser?.close();server.kill();}
});

test("Update Center records only successful matching native checks and rejects inconsistent offers",async()=>{
 const url="http://127.0.0.1:4262";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4262","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","en");localStorage.setItem("mano.tour","done");
   localStorage.setItem("mano.update.lastChecked","2020-01-01T00:00:00Z");
   localStorage.setItem("mano.update.lastSuccess.v1.beta.1.0.0-beta.1","2021-01-01T00:00:00Z");
   window.checkCalls=0;
   const good={ok:true,available:false,code:"UP_TO_DATE",channel:"stable",current_version:"1.0.0",update:null};
   window.reply={...good,ok:false,code:"NETWORK_OR_SIGNATURE"};
   window.__TAURI__={core:{invoke:async(command)=>{
    if(command==="update_center_status")return {app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:false};
    if(command==="check_for_update"){window.checkCalls++;if(window.reply==="offline")throw Error("offline");return window.reply;}
    if(command==="install_update")throw Error("Unexpected install");
    return {};
   }}};
  });
  await page.goto(url);await page.getByRole("button",{name:"Updates"}).click();
  const dialog=page.getByRole("dialog",{name:"Update Center"}),check=dialog.getByRole("button",{name:"Check for updates"});
  const stamp=()=>page.evaluate(()=>localStorage.getItem("mano.update.lastSuccess.v1.stable.1.0.0"));
  await check.click();await dialog.getByRole("alert").waitFor();
  assert.equal(await stamp(),null);
  assert.match(await dialog.locator(".updateCheckRow").innerText(),/Last successful check: Not checked yet/);
  const good={ok:true,available:false,code:"UP_TO_DATE",channel:"stable",current_version:"1.0.0",update:null};
  await page.evaluate(r=>{window.reply=r;},good);
  await check.click();await dialog.getByText("You are already using the latest qualified version for this channel.").waitFor();
  const saved=await stamp();assert.ok(Number.isFinite(Date.parse(saved)));
  const offer={...good,available:true,code:"UPDATE_AVAILABLE",update:{version:"1.0.1",notes:"Notes",published_at:null,size_bytes:1024,sha256:"a".repeat(64)}};
  for(const invalid of ["offline",{...offer,channel:"beta"},{...offer,current_version:"0.9.9"},{...offer,update:{...offer.update,sha256:"invalid"}},{...offer,update:{...offer.update,size_bytes:0}},{...good,available:true}]){
   await page.evaluate(r=>{window.reply=r;},invalid);await check.click();await dialog.getByRole("alert").waitFor();
   assert.equal(await stamp(),saved);
   assert.equal(await dialog.getByRole("button",{name:"Install and restart"}).count(),0);
  }
  await dialog.getByRole("button",{name:"Close Update Center"}).first().click();
  await page.getByRole("button",{name:"Updates"}).click();
  await dialog.waitFor();
  await page.waitForFunction(()=>document.querySelector(".updateCheckRow")?.textContent.includes("Last successful check:")&&!document.querySelector(".updateCheckRow")?.textContent.includes("Not checked yet"));
  assert.equal(await stamp(),saved);
  await page.evaluate(r=>{window.reply=r;},offer);
  await check.click();await dialog.getByRole("button",{name:"Install and restart"}).waitFor();
  assert.equal(await page.evaluate(()=>window.checkCalls),9);
 }finally{await browser?.close();server.kill();}
});

test("Update readiness explains observed registration without opening native update gates in either language",async()=>{
 const url="http://127.0.0.1:4281";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4281","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   for(const evidence of ["nsis-registered","unregistered","unverified",undefined]){
    const lane=evidence==="nsis-registered"||evidence==="unverified"?"stable":"beta";
    const deny=evidence==="unregistered"||evidence==="unverified";
    const page=await browser.newPage();
    const remote=[];page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url+"/"))remote.push(r.url());});
    try{
     await page.addInitScript(({lang,evidence,lane,deny})=>{
      localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.updateCalls=[];window.manualCopies=[];
      Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(deny)throw Error("denied");window.manualCopies.push(text);}}});
      window.__TAURI__={core:{invoke:async(command)=>{
       if(command==="update_center_status")return {app_version:lane==="beta"?"1.1.0-beta.3":"1.0.1",installed_channel:lane,target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:false,automatic_checks_enabled:false,package_evidence:evidence};
       if(["check_for_update","install_update","cancel_update"].includes(command))window.updateCalls.push(command);return {};
      }}};
     },{lang,evidence,lane,deny});
     await page.goto(url);await page.getByRole("button",{name:lang==="fa"?"به‌روزرسانی‌ها":"Updates",exact:true}).click();
     const readiness=page.getByTestId("update-readiness");await readiness.locator("summary").click();
     const registered=page.getByTestId("update-registration");
     assert.match(await registered.innerText(),evidence==="nsis-registered"?(lang==="fa"?/نصب NSIS ثبت شده/:/NSIS registration observed/):evidence==="unregistered"?(lang==="fa"?/بدون ثبت نصب/:/Unregistered executable/):evidence==="unverified"?(lang==="fa"?/ثبت نصب تأیید نشده/:/Registration unverified/):(lang==="fa"?/در دسترس نیست/:/evidence unavailable/));
     assert.equal(await page.getByTestId("update-key-ready").innerText(),lang==="fa"?"تأیید شده":"Confirmed");
     assert.equal(await page.getByTestId("update-package-ready").innerText(),lang==="fa"?"تأیید نشده":"Not confirmed");
     assert.equal(await page.getByTestId("update-auto-ready").innerText(),lang==="fa"?"تأیید نشده":"Not confirmed");
     assert.equal(await page.getByRole("button",{name:lang==="fa"?"بررسی به‌روزرسانی":"Check for updates",exact:true}).isDisabled(),true);
     assert.equal(await page.getByRole("button",{name:lang==="fa"?"نصب و راه‌اندازی مجدد":"Install and restart",exact:true}).count(),0);
     const guide=page.getByTestId("update-manual-guide"),address=page.getByTestId("update-manual-url");
     const official="https://github.com/mohammadrezamie/mano-studio/blob/main/docs/DOWNLOADS.md";
     await guide.waitFor();
     assert.equal(await guide.getAttribute("data-channel"),lane);
     assert.equal(await address.inputValue(),official);
     assert.deepEqual(await page.evaluate(()=>window.manualCopies),[]);
     await address.focus();
     assert.equal(await address.evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length),true);
     await page.getByTestId("update-manual-copy").press("Enter");
     const message=deny?(lang==="fa"?"نشانی را دستی کپی کنید.":"Copy the selected address manually."):(lang==="fa"?"نشانی کپی شد.":"Address copied.");
     await page.getByText(message,{exact:true}).waitFor();
     assert.deepEqual(await page.evaluate(()=>window.manualCopies),deny?[]:[official]);
     if(deny)assert.equal(await address.evaluate(el=>document.activeElement===el&&el.selectionEnd===el.value.length),true);
     assert.deepEqual(await page.evaluate(()=>window.updateCalls),[]);
     assert.deepEqual(remote,[]);
    }finally{await page.close();}
   }
  }
 }finally{await browser?.close();server.kill();}
});

test("Arithmetic academy native transport, boundary controls and progress in both languages",async()=>{
 const url="http://127.0.0.1:4282";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4282","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  // Literal known Booth trace for -8 * -1; IPC fixture only, not a second engine.
  const fixture={algorithm:"booth",width:4,operand_a:-8,operand_b:-1,initial_q:15,product:8,quotient:null,remainder:null,correction:0,overflow:false,steps:[
   {cycle:1,operation:"sub_m",pair:2,before_a:0,before_q:15,before_q_minus_1:0,shifted:null,trial:8,restored:false,a:4,q:7,q_minus_1:1},
   {cycle:2,operation:"noop",pair:3,before_a:4,before_q:7,before_q_minus_1:1,shifted:null,trial:4,restored:false,a:2,q:3,q_minus_1:1},
   {cycle:3,operation:"noop",pair:3,before_a:2,before_q:3,before_q_minus_1:1,shifted:null,trial:2,restored:false,a:1,q:1,q_minus_1:1},
   {cycle:4,operation:"noop",pair:3,before_a:1,before_q:1,before_q_minus_1:1,shifted:null,trial:1,restored:false,a:0,q:8,q_minus_1:1}
  ]};
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.arithmeticCalls=[];window.badArithmetic=false;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_arithmetic"){window.arithmeticCalls.push(args);return window.badArithmetic?{...fixture,product:9}:fixture;}
      return {};
     }}};
    },{lang,fixture});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-learn").click();await get("jump-academy-arithmetic").click();
    await get("arithmetic-left").fill("10");assert.equal(await get("arithmetic-run").isDisabled(),true);
    await get("arithmetic-case-1").click();await get("arithmetic-right").fill("0");assert.equal(await get("arithmetic-run").isDisabled(),true);
    await get("arithmetic-case-0").click();await get("arithmetic-prediction").fill("8");
    await get("arithmetic-run").click();await get("arithmetic-clock").waitFor();
    assert.equal(await get("arithmetic-clock").textContent(),"0 / 4");assert.equal(await get("arithmetic-result").count(),0);
    await get("arithmetic-next").click();assert.equal(await get("arithmetic-a-bits").textContent(),"00100");
    assert.equal(await get("arithmetic-q-bits").textContent(),"0111");
    await get("arithmetic-last").click();assert.match(await get("arithmetic-result").textContent(),/P = 8/);
    assert.equal(await get("arithmetic-progress").textContent(),"1/4");
    assert.deepEqual(await page.evaluate(()=>window.arithmeticCalls),[{algorithm:"booth",width:4,left:8,right:15}]);
    await get("arithmetic-retry").click();await page.evaluate(()=>window.badArithmetic=true);
    await get("arithmetic-run").click();await get("arithmetic-error").waitFor();assert.equal(await get("arithmetic-result").count(),0);
    await page.reload();await get("nav-learn").click();assert.equal(await get("arithmetic-progress").textContent(),"1/4");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Cache academy validates input and replays bounded native results in both languages",async()=>{
 const url="http://127.0.0.1:4283";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4283","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.cacheCalls=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="trace_cache")return {};
      window.cacheCalls.push(args);
      const lines=Array.from({length:8},()=>({tag:null,data:[0,0,0,0],dirty:false,inserted:0,used:0}));
      lines[0]={tag:0,data:[0,0,0,0],dirty:false,inserted:1,used:1};
      return {ways:args.ways,replacement:args.replacement,policy:args.policy,ram:Array(1024).fill(0),frames:[{kind:"read",address:0,tag:0,set:0,offset:0,way:0,hit:false,value:0,evicted_block:null,written_back:false,ram_reads:4,ram_writes:0,lines,totals:{hits:0,misses:1,reads:4,writes:0}}]};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-learn").click();await get("jump-academy-cache").click();
    await get("cache-source").fill("R 400");assert.equal(await get("cache-run").isDisabled(),true);
    await get("cache-source").fill("W 000 10000");assert.equal(await get("cache-run").isDisabled(),true);
    await get("cache-source").fill("R 000");await get("cache-compare").click();await get("cache-comparison").waitFor();
    assert.equal(await get("cache-position").textContent(),"0 / 1");await get("cache-last").click();
    assert.equal(await get("cache-metric-1").textContent(),"1");assert.equal(await get("cache-metric-2").textContent(),"4");
    await get("cache-view-8").click();assert.equal(await get("cache-ways").inputValue(),"8");
    assert.equal(await get("cache-ram-value").textContent(),"0000");assert.equal(await get("cache-lines").locator("tbody tr").count(),8);
    assert.deepEqual(await get("cache-address-fields").locator("strong").allTextContents(),["00000000","—","00"]);
    assert.equal(await get("cache-miss-rate").locator("meter").getAttribute("value"),"1");
    assert.deepEqual(await get("cache-changed-lines").locator("li").allTextContents(),["Set 0 · Way 0"]);
    await get("cache-jump").fill("0");assert.equal(await get("cache-address-fields").count(),0);
    assert.equal(await get("cache-hit-rate").locator("meter").count(),0);
    await get("cache-jump").fill("1");
    await get("cache-prev").click();assert.equal(await get("cache-ram-value").count(),0);
    assert.deepEqual(await page.evaluate(()=>window.cacheCalls.map(x=>x.ways)),[1,2,4,8]);
    await get("cache-policy").selectOption("through");assert.equal(await get("cache-comparison").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("RAM and CAM academy preserves disabled cycles and masked priority in both locales",async()=>{
 const url="http://127.0.0.1:4284";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4284","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.memoryCalls=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_memory"){window.memoryCalls.push(args);return {depth:16,width:16,size:32,frames:[
       {bank:1,local:1,cs_n:[1,0],pieces:[205,171],before:0,after:43981,value:null},
       {bank:1,local:1,cs_n:[1,1],pieces:[0,0],before:43981,after:43981,value:null},
       {bank:1,local:1,cs_n:[1,1],pieces:[205,171],before:43981,after:43981,value:null},
       {bank:1,local:1,cs_n:[1,0],pieces:[205,171],before:43981,after:43981,value:43981}
      ]};}
      if(command==="search_cam"){window.memoryCalls.push(args);return {comparisons:[0,16,null,0,null,null,null,null],matches:[0,3],first:0};}
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-learn").click();await get("jump-academy-cache").click();
    const source=await get("memory-source").inputValue();await get("memory-source").fill("W 020 FFFF");assert.equal(await get("memory-run").isDisabled(),true);
    await get("memory-source").fill(source);await get("memory-run").click();await get("memory-position").waitFor();
    assert.match(await get("memory-selection").textContent(),/Bank 1.*Local 01/);
    await get("memory-next").click();assert.match(await get("memory-value").textContent(),/ABCD → ABCD/);
    await get("memory-next").click();assert.match(await get("memory-value").textContent(),/^—/);
    await get("memory-next").click();assert.match(await get("memory-value").textContent(),/^ABCD/);
    await get("cam-search").click();await get("cam-result").waitFor();assert.equal(await get("cam-result").textContent(),"Matches: 0, 3 · First: 0");
    await get("cam-mask").fill("00");assert.equal(await get("cam-result").count(),0);
    const calls=await page.evaluate(()=>window.memoryCalls);assert.equal(calls[0].requests[1].enabled,false);assert.deepEqual(calls[1].words,[161,177,null,175,null,null,null,null]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Virtual memory laboratory validates addresses and replays native translation",async()=>{
 const url="http://127.0.0.1:4285";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4285","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){
 const page=await browser.newPage();
 try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.vmCalls=[];
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command!=="trace_virtual_memory")return {};
 window.vmCalls.push(args);
 const pages=Array.from({length:16},()=>({frame:null,dirty:false,loaded:0,used:0}));pages[0]={frame:0,dirty:false,loaded:1,used:1};
 const ram=Array.from({length:4},()=>Array(16).fill(0));if(window.vmMalformed)ram[3]=null;
 return {policy:args.policy,tlb_size:args.tlbSize,frames:[{address:0,vpn:0,offset:0,physical:0,frame:0,hit:false,fault:true,value:0,write:false,evicted:null,written_back:false,pages,owners:[0,null,null,null],tlb:[[0,0]],ram,totals:{accesses:1,hits:0,faults:1,page_ins:1,page_outs:0}}]};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-cache").click();
 await get("vm-source").fill("R 100");assert.equal(await get("vm-run").isDisabled(),true);
 await get("vm-source").fill("R 00");await get("vm-compare").click();await get("vm-comparison").waitFor();
 assert.equal(await get("vm-position").textContent(),"1 / 1");assert.match(await get("vm-event").textContent(),/PAGE FAULT/);
 assert.deepEqual(await get("vm-address-fields").locator("strong").allTextContents(),["0000","0000"]);
 assert.deepEqual(await get("vm-physical-fields").locator("strong").allTextContents(),["00","0000"]);
 assert.equal(await get("vm-fault-rate").locator("meter").getAttribute("value"),"1");
 assert.equal(await get("vm-hit-rate").locator("meter").getAttribute("value"),"0");
 assert.equal(await get("vm-jump").isDisabled(),true);
 assert.deepEqual(await get("vm-changed-frames").locator("li").allTextContents(),["Frame 0"]);
 await get("vm-view-lru").click();assert.equal(await get("vm-policy").inputValue(),"lru");
 assert.deepEqual(await page.evaluate(()=>window.vmCalls.map(x=>x.policy)),["fifo","lru"]);
 await get("vm-size").selectOption("2");assert.equal(await get("vm-comparison").count(),0);
 await page.evaluate(()=>{window.vmMalformed=true});await get("vm-run").click();await get("vm-lab").getByRole("alert").waitFor();
 assert.equal(await get("vm-ram").count(),0);assert.equal(await get("vm-changed-frames").count(),0);
 }finally{await page.close();}
 }
 }finally{await browser?.close();server.kill();}
});

test("I/O laboratory validates DMA range and atomic FIFO edges in both locales",async()=>{
 const url="http://127.0.0.1:4286";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4286","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){
 const page=await browser.newPage();
 try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.ioCalls=[];
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="trace_fifo"){window.ioCalls.push(args);return {capacity:4,frames:[
 {read_value:null,error:"underflow",read_pointer:0,write_pointer:0,contents:[],cells:[0,0,0,0]},
 {read_value:null,error:null,read_pointer:0,write_pointer:1,contents:[8],cells:[8,0,0,0]},
 {read_value:8,error:null,read_pointer:1,write_pointer:2,contents:[7],cells:[8,7,0,0]}
 ]};}
 return {};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-io").click();
 await get("dma-start").fill("3F");assert.equal(await get("dma-run").isDisabled(),true);
 await get("fifo-source").fill("RW 10000");assert.equal(await get("fifo-run").isDisabled(),true);
 await get("fifo-source").fill("RW 0009\nW 0008\nRW 0007");await get("fifo-run").click();await get("fifo-position").waitFor();
 assert.match(await get("fifo-event").textContent(),/underflow/);await get("fifo-last").click();assert.equal(await get("fifo-result").textContent(),"0007");
 assert.deepEqual(await page.evaluate(()=>window.ioCalls),[{capacity:4,edges:[{read:true,write:9},{read:false,write:8},{read:true,write:7}]}]);
 }finally{await page.close();}
 }
 }finally{await browser?.close();server.kill();}
});

test("I/O control replays rejected handshakes and priority IRQ in both locales",async()=>{
 const url="http://127.0.0.1:4287";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4287","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.controlCalls=[];
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="trace_handshake"){window.controlCalls.push(args);return {mode:"source",frames:[{valid:true,ready:false,bus:171,captured:null,phase:1,rejected:false},{valid:true,ready:false,bus:171,captured:null,phase:1,rejected:true}]};}
 if(command==="trace_interrupts"){window.controlCalls.push(args);return {frames:[{pending:4,mask:15,enabled:true,service:[],eligible:4,winner:2,vector:264,grants:[[true,false,true],[true,false,true],[true,true,false],[false,false,false]],ack:null,ended:null,rejected:false}]};}
 return {};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-io").click();
 await get("handshake-source").fill("offer 100");assert.equal(await get("handshake-run").isDisabled(),true);
 await get("handshake-source").fill("offer AB\nrelease_ready");await get("handshake-run").click();await get("handshake-position").waitFor();await get("handshake-last").click();assert.match(await get("handshake-event").textContent(),/BUS AB.*REJECTED/);
 await get("irq-source").fill("request 4");assert.equal(await get("irq-run").isDisabled(),true);
 await get("irq-source").fill("request 2");await get("irq-run").click();await get("irq-position").waitFor();assert.equal(await get("irq-winner").textContent(),"Winner 2 · Vector 0108");
 assert.deepEqual(await page.evaluate(()=>window.controlCalls),[{mode:"source",actions:[{kind:"offer",value:171},{kind:"release_ready"}]},{actions:[{kind:"request",device:2}]}]);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Multiprocessor lab replays native fabric and MSI evidence and rejects invalid input in both locales",async()=>{
 const url="http://127.0.0.1:4288";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4288","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.mpCalls=[];window.badMp=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="trace_fabric"){window.mpCalls.push(args);const ram=Array(64).fill(0);ram[0]=7;ram[16]=9;const a={master:0,bank:0,address:0,write:7,old:0,value:7},b={master:1,bank:1,address:16,write:9,old:0,value:9};
 const frames=args.fabric==="bus"?[{pending:[1,1,0,0],waiting:[1],priority:[1,0,0,0],transfers:[a]},{pending:[0,1,0,0],waiting:[],priority:[2,0,0,0],transfers:[b]}]:[{pending:[1,1,0,0],waiting:[],priority:[1,2,0,0],transfers:[a,b]}];
 return {frames,ram,served:[1,1,0,0],waited:args.fabric==="bus"?[0,1,0,0]:[0,0,0,0]};}
 if(command==="trace_synchronization"){window.mpCalls.push(args);const w=(phase,local,remaining=1)=>({phase,local,remaining});const f=(processor,event,shared,owner,a,b)=>({processor,event,shared,owner,workers:[a,b]});const frames=args.locked?[f(0,"Acquire",0,0,w("Read",null),w("Acquire",null)),f(1,"Wait",0,0,w("Read",null),w("Acquire",null))]:[f(0,"Read",0,null,w("Increment",0),w("Read",null)),f(1,"Read",0,null,w("Increment",0),w("Increment",0))];return {frames,final_value:0,expected:2,complete:false};}
 if(command==="trace_coherence"){window.mpCalls.push(args);return {frames:[{bus:"ReadExclusive",value:7,lines:[{state:"Modified",address:0,value:7},{state:"Invalid",address:null,value:0}],ram:Array(16).fill(0),writebacks:[],invalidated:false},{bus:"Read",value:7,lines:[{state:window.badMp?"Modified":"Shared",address:0,value:7},{state:"Shared",address:0,value:7}],ram:[7,...Array(15).fill(0)],writebacks:[0],invalidated:false}]};}
 return {};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-multiprocessor").click();
 await get("mp-source").fill("4 R 00");assert.equal(await get("mp-run").isDisabled(),true);
 await get("mp-source").fill("0 W 00 0007\n1 W 10 0009");await get("mp-fabric").selectOption("crossbar");await get("mp-run").click();await get("mp-position").waitFor();assert.match(await get("mp-event").textContent(),/P0, P1/);
 assert.equal(await get("mp-path-0-0").getAttribute("data-granted"),"true");assert.equal(await get("mp-path-1-1").getAttribute("data-granted"),"true");assert.equal(await get("mp-path-0-1").getAttribute("data-granted"),"false");
 await get("mp-compare").click();await get("mp-comparison").waitFor();assert.equal(await get("mp-cycles-bus").textContent(),"2");assert.equal(await get("mp-cycles-crossbar").textContent(),"1");
 await get("mp-view-bus").click();assert.equal(await get("mp-position").textContent(),"1 / 2");assert.match(await get("mp-event").textContent(),/Wait: P1/);assert.equal(await get("mp-path-1-1").getAttribute("data-granted"),"false");await get("mp-jump").fill("2");assert.equal(await get("mp-position").textContent(),"2 / 2");assert.equal(await get("mp-path-0-0").getAttribute("data-granted"),"false");assert.equal(await get("mp-path-1-1").getAttribute("data-granted"),"true");
 await get("mp-view-crossbar").click();assert.equal(await get("mp-position").textContent(),"1 / 1");assert.deepEqual(await page.evaluate(()=>window.mpCalls.map(x=>x.fabric)),["crossbar","bus","crossbar"]);
 await get("mp-mode-sync").click();await get("mp-source").fill("0 1");await get("mp-compare-lock").click();await get("mp-sync-comparison").waitFor();await get("mp-view-locked").click();await get("mp-next").click();assert.match(await get("mp-event").textContent(),/P1 · Wait/);assert.match(await get("mp-sync-prefix").textContent(),/1/);
 await get("mp-view-unlocked").click();assert.equal(await get("mp-position").textContent(),"1 / 2");assert.equal(await page.evaluate(()=>window.mpCalls.filter(x=>typeof x.locked==="boolean").length),2);
 await get("mp-mode-msi").click();await get("mp-source").fill("0 R 10");assert.equal(await get("mp-run").isDisabled(),true);
 await get("mp-source").fill("0 W 0 0007\n1 R 0");await get("mp-run").click();await get("mp-position").waitFor();assert.equal(await get("mp-stale-ram").textContent(),"0");await get("mp-next").click();assert.match(await get("mp-event").textContent(),/Value 0007.*Writeback 0/);assert.equal(await get("mp-stale-ram").textContent(),"—");
 await page.evaluate(()=>window.badMp=true);await get("mp-run").click();await get("mp-error").waitFor();assert.equal(await get("mp-position").count(),0);
 await get("mp-mode-fabric").click();assert.equal(await get("mp-source").inputValue(),"0 W 00 0007\n1 W 10 0009");await get("mp-mode-sync").click();assert.equal(await get("mp-source").inputValue(),"0 1");await get("mp-mode-msi").click();assert.equal(await get("mp-source").inputValue(),"0 W 0 0007\n1 R 0");
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("CPU DMA shared memory lab validates descriptor and native traces in both locales",async()=>{
 const url="http://127.0.0.1:4289";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4289","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.dmaSharedCalls=[];window.dmaBad=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command!=="trace_cpu_dma")return {};
 window.dmaSharedCalls.push(args);
 const reg={ac:0,pc:256,sc:0,running:true,e:false};
 return {frames:[{action:"D",before:reg,after:{...reg,ac:window.dmaBad?1:0},ticks:[],transfers:[{address:512,before:2,value:7,after:7,write:true},{address:513,before:3,value:9,after:9,write:true}],remaining:0,completion:true,idle:false,watched:[7,9,0]}],output:[],remaining:0,complete:true,registers:reg,watched:[7,9,0]};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-io").click();
 await get("cpu-dma-start").fill("FFF");assert.equal(await get("cpu-dma-run").isDisabled(),true);
 await get("cpu-dma-start").fill("200");await get("cpu-dma-schedule").fill("X");assert.equal(await get("cpu-dma-run").isDisabled(),true);
 await get("cpu-dma-schedule").fill("D");await get("cpu-dma-run").click();await get("cpu-dma-position").waitFor();
 assert.equal(await get("cpu-dma-watch").textContent(),"0007 0009 0000");
 assert.match(await get("cpu-dma-final").textContent(),/DMA COMPLETE/);
 const calls=await page.evaluate(()=>window.dmaSharedCalls);assert.equal(calls[0].start,512);assert.deepEqual(calls[0].direction,{kind:"to_memory",words:[7,9]});
 await page.evaluate(()=>window.dmaBad=true);await get("cpu-dma-run").click();await get("cpu-dma-error").waitFor();assert.equal(await get("cpu-dma-position").textContent(),"1 / 1");
 assert.equal(await get("cpu-dma-watch").textContent(),"0007 0009 0000");
 assert.equal(await get("cpu-dma-capture-evidence").getAttribute("data-state"),"earlier");
 await page.evaluate(()=>window.dmaBad=false);await get("cpu-dma-run").click();
 await get("cpu-dma-capture-evidence").filter({hasText:lang==="fa"?/تأییدشدهٔ فعلی/:/Current verified/}).waitFor();
 assert.equal(await get("cpu-dma-error").count(),0);
 await get("cpu-dma-payload").fill("0006 0009");
 assert.equal(await get("cpu-dma-position").count(),0);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("CPU DMA project round-trip, explicit replacement, malformed rejection and Home routing",async()=>{
 const url="http://127.0.0.1:4290";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4290","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.savedDma=[];window.cancelDmaSave=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="save_export_file"){window.savedDma.push(args);return window.cancelDmaSave?null:"C:/test/cpu-dma.mano";}
 return {};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-io").click();
 await get("cpu-dma-mode").selectOption("interleaved");await get("cpu-dma-save").click();await get("cpu-dma-file-status").waitFor();
 const saved=await page.evaluate(()=>window.savedDma[0]);assert.equal(saved.format,"mano");assert.equal(saved.fileName,"cpu-dma.mano");
 const doc=JSON.parse(saved.content);assert.equal(doc.kind,"cpu-dma");assert.equal(doc.payload.mode,"interleaved");assert.equal(doc.payload.start,512);assert.deepEqual(doc.payload.direction.words,[7,9]);
 await page.evaluate(()=>window.cancelDmaSave=true);await get("cpu-dma-save").click();await page.waitForFunction(()=>window.savedDma.length===2);await page.waitForFunction(()=>!document.querySelector('[data-testid="cpu-dma-save"]').disabled);
 await get("cpu-dma-mode").selectOption("burst");
 const select=content=>get("cpu-dma-file").setInputFiles({name:"experiment.mano",mimeType:"application/json",buffer:Buffer.from(content)});
 await select(saved.content);await get("cpu-dma-replace").waitFor();await get("cpu-dma-keep").press("Escape");assert.equal(await get("cpu-dma-mode").inputValue(),"burst");
 await select(saved.content);await get("cpu-dma-replace").waitFor();await get("cpu-dma-apply").click();assert.equal(await get("cpu-dma-mode").inputValue(),"interleaved");
 for(const bad of [saved.content.replace('"version": 1','"version": 2'),saved.content.replace('"start": 512','"start": 4095'),saved.content.replace('"start": 512','"start": 512, "start": 512'),JSON.stringify({...doc,payload:{...doc.payload,result:99}})]){
  await select(bad);await get("cpu-dma-file-status").waitFor();assert.equal(await get("cpu-dma-replace").count(),0);assert.equal(await get("cpu-dma-mode").inputValue(),"interleaved");
 }
 await get("nav-home").click();await get("home-project-input").setInputFiles({name:"experiment.mano",mimeType:"application/json",buffer:Buffer.from(saved.content)});await get("cpu-dma-lab").waitFor();assert.equal(await get("cpu-dma-mode").inputValue(),"interleaved");assert.equal(await get("cpu-dma-position").count(),0);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Visual system schedule and recorded DMA path with independently validated comparison",async()=>{
 const url="http://127.0.0.1:4291";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4291","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.archCalls=[];window.archBad=false;window.finishDma=null;
 const reg={ac:0,pc:256,sc:0,running:true,e:false};
 const frame=(transfers,remaining,completion,idle,watched)=>({action:"D",before:reg,after:reg,ticks:[],transfers,remaining,completion,idle,watched});
 const a={address:512,before:2,value:7,after:7,write:true},b={address:513,before:3,value:9,after:9,write:true};
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command!=="trace_cpu_dma")return {};
 window.archCalls.push(args);
 if(args.mode==="burst")return {frames:[frame([a,b],0,true,false,[7,9,0]),frame([],0,false,true,[7,9,0])],output:[],remaining:0,complete:true,registers:reg,watched:[7,9,0]};
 const receipt={frames:[frame([a],1,false,false,[7,3,0]),frame([{...b,after:window.archBad?8:9}],0,true,false,[7,9,0])],output:[],remaining:0,complete:true,registers:reg,watched:[7,9,0]};
 if(window.archBad) return new Promise(resolve=>{window.finishDma=()=>resolve(receipt);});
 return receipt;
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-io").click();
 await get("cpu-dma-schedule").fill("D C");
 await get("dma-block-1").click();await get("dma-move-earlier").click();assert.equal(await get("cpu-dma-schedule").inputValue(),"C D");
 await get("dma-remove-step").click();assert.equal(await get("cpu-dma-schedule").inputValue(),"D");
 await get("dma-add-dma").click();assert.equal(await get("cpu-dma-schedule").inputValue(),"D D");
 await get("cpu-dma-compare").click();await get("cpu-dma-comparison").waitFor();await get("dma-bus-event").waitFor();
 assert.equal(await get("dma-bus-event").textContent(),"WRITE · M[200] = 0007");
 await get("dma-detail-1").click();assert.equal(await get("dma-bus-event").textContent(),"WRITE · M[201] = 0009");
 await get("cpu-dma-next").click();assert.equal(await get("dma-bus-event").textContent(),"IDLE");
 await get("cpu-dma-view-interleaved").click();assert.equal(await get("cpu-dma-watch").textContent(),"0007 0003 0000");
 assert.deepEqual(await page.evaluate(()=>window.archCalls.map(x=>x.mode)),["burst","interleaved"]);
 await get("cpu-dma-next").click();assert.equal(await get("cpu-dma-position").textContent(),"2 / 2");
 await page.evaluate(()=>window.archBad=true);
 await get("cpu-dma-compare").press("Enter");
 await page.waitForFunction(()=>typeof window.finishDma==="function");
 assert(await get("cpu-dma-comparison").isVisible(),"Verified pair must remain visible during a replacement");
 assert.equal(await get("cpu-dma-position").textContent(),"2 / 2");
 assert.equal(await get("cpu-dma-capture-evidence").getAttribute("data-state"),"pending");
 assert.equal(await get("cpu-dma-compare").evaluate(el=>document.activeElement===el),true);
 await page.keyboard.press("Enter");
 assert.deepEqual(await page.evaluate(()=>window.archCalls.map(x=>x.mode)),["burst","interleaved","burst","interleaved"]);
 await page.evaluate(()=>window.finishDma());await get("cpu-dma-error").waitFor();
 assert.equal(await get("cpu-dma-position").textContent(),"2 / 2");
 assert.equal(await get("cpu-dma-capture-evidence").getAttribute("data-state"),"earlier");
 assert(await get("cpu-dma-comparison").isVisible());
 assert.equal(await get("dma-bus-event").textContent(),"WRITE · M[201] = 0009");
 await page.evaluate(()=>window.archBad=false);
 await get("cpu-dma-run").press("Enter");
 await get("cpu-dma-comparison").waitFor({state:"detached"});
 assert.equal(await get("cpu-dma-position").textContent(),"1 / 2");
 assert.equal(await get("cpu-dma-capture-evidence").getAttribute("data-state"),"current");
 await get("cpu-dma-schedule").fill("X");assert.equal(await get("dma-add-cpu").isDisabled(),true);
 assert.equal(await get("dma-architecture").count(),0);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Typed word datapath editor connects matching ports, replays edges and rejects malformed native frames",async()=>{
 const url="http://127.0.0.1:4292";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4292","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.architectureCalls=[];window.badArch=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command!=="trace_architecture")return {};
 window.architectureCalls.push(args);
 return {frames:[{edge:0,outputs:{Q:[14],One:[1],En:[1],Sum:[15,0],Display:[14]}},{edge:1,outputs:{Q:[15],One:[1],En:[1],Sum:[0,1],Display:[15]}},{edge:2,outputs:{Q:[window.badArch?16:0],One:[1],En:[1],Sum:[1,0],Display:[0]}}]};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
 await get("arch-steps").fill("2");await get("arch-unlink-0").click();assert.equal(await get("arch-run").isDisabled(),true);
 await get("arch-out-En-0").click();assert.equal(await get("arch-in-Sum-0").isDisabled(),true);
 await get("arch-out-Q-0").click();await get("arch-in-Sum-0").click();assert.equal(await get("arch-run").isEnabled(),true);
 await get("arch-run").click();await get("arch-position").waitFor();assert.equal(await get("arch-value-Q").textContent(),"OUT E");
 await get("arch-next").click();assert.equal(await get("arch-value-Sum").textContent(),"SUM 0 · C 1");await get("arch-last").click();assert.equal(await get("arch-value-Q").textContent(),"OUT 0");
 const calls=await page.evaluate(()=>window.architectureCalls);assert.equal(calls[0].steps,2);assert.equal(calls[0].links.length,5);
 await page.evaluate(()=>window.badArch=true);await get("arch-run").click();await get("arch-error").waitFor();assert.equal(await get("arch-position").count(),0);
 await get("arch-empty").click();assert.equal(await get("arch-run").isDisabled(),true);await get("arch-kind").selectOption("constant");await get("arch-width").selectOption("16");await get("arch-add").click();assert.equal(await get("arch-parts").locator("article").count(),1);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Spatial architecture project preserves layout and validated topology in both languages",async()=>{
 const url="http://127.0.0.1:4293";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4293","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage({viewport:{width:1440,height:1000}});try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.archSaves=[];
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="save_export_file"){window.archSaves.push(args);return "C:/test/architecture.mano";}
 return {};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
 const node=get("arch-node-Q"),move=get("arch-move-Q");
 assert.equal(await node.getAttribute("data-x"),"40");
 await move.focus();await move.press("ArrowRight");assert.equal(await node.getAttribute("data-x"),"60");
 await move.press("Shift+ArrowDown");assert.equal(await node.getAttribute("data-y"),"41");
 await get("arch-zoom").selectOption("75");
 const box=await move.boundingBox();assert.ok(box);await page.mouse.move(box.x+30,box.y+10);await page.mouse.down();await page.mouse.move(box.x+60,box.y+40,{steps:5});await page.mouse.up();
 const x=Number(await node.getAttribute("data-x")),y=Number(await node.getAttribute("data-y"));assert.ok(x>60&&y>41);
 await get("arch-unlink-0").click();assert.equal(await get("arch-run").isDisabled(),true);
 await get("arch-canvas-out-En-0").focus();await get("arch-canvas-out-En-0").press("Enter");assert.equal(await get("arch-canvas-in-Sum-0").getAttribute("aria-disabled"),"true");
 await get("arch-canvas-out-Q-0").focus();await get("arch-canvas-out-Q-0").press("Enter");await get("arch-canvas-in-Sum-0").focus();await get("arch-canvas-in-Sum-0").press("Enter");assert.equal(await get("arch-run").isEnabled(),true);
 assert.equal(await get("arch-canvas").locator(".archCanvasWire").count(),5);
 await get("arch-save").click();await get("arch-file-status").waitFor();
 const saved=await page.evaluate(()=>window.archSaves[0]);const doc=JSON.parse(saved.content);assert.equal(doc.kind,"architecture");assert.deepEqual(doc.payload.layout.Q,{x,y});assert.equal(doc.payload.links.length,5);
 await get("arch-arrange").click();assert.equal(await node.getAttribute("data-x"),"40");
 await get("arch-composition").locator("summary").click();await get("arch-compose").click();await get("arch-replace").waitFor();await get("arch-keep").click();assert.equal(await get("arch-node-Q").count(),1);
 await get("arch-compose").click();await get("arch-apply").click();assert.equal(await get("arch-node-Acc_Q").count(),1);assert.equal(await get("arch-steps").inputValue(),"16");assert.equal(await get("arch-dirty").getAttribute("data-dirty"),"true");
 assert.equal(await get("arch-module-state").getAttribute("data-mode"),"composed");
 assert.equal(await get("arch-module-recipe").locator("li").count(),19);
 await get("arch-steps").fill("8");await get("arch-save").click();await get("arch-file-status").waitFor();
 const composed=await page.evaluate(()=>window.archSaves.at(-1));const composedDoc=JSON.parse(composed.content);
 assert.equal(composedDoc.version,2);assert.equal(composedDoc.payload.recipe.steps,8);assert.equal(composedDoc.payload.recipe.instances.length,9);
 assert.equal(composedDoc.payload.parts.length,11);assert.equal(composedDoc.payload.links.length,13);
 assert.equal(JSON.parse(await page.evaluate(()=>sessionStorage.getItem("mano.classroom.session-draft.v1.architecture"))).payload.recipe.steps,8);
 await get("arch-undo").click();assert.equal(await get("arch-steps").inputValue(),"16");
 await get("arch-unlink-0").click();assert.equal(await get("arch-module-state").getAttribute("data-mode"),"flat");
 await get("arch-undo").click();assert.equal(await get("arch-module-state").getAttribute("data-mode"),"composed");
 await get("arch-undo").click();assert.equal(await get("arch-node-Q").count(),1);
 const select=content=>get("arch-file").setInputFiles({name:"architecture.mano",mimeType:"application/json",buffer:Buffer.from(content)});
 for(const bad of [JSON.stringify({...composedDoc,version:1}),JSON.stringify({...composedDoc,payload:{...composedDoc.payload,recipe:{...composedDoc.payload.recipe,steps:9}}}),JSON.stringify({...composedDoc,payload:{...composedDoc.payload,parts:composedDoc.payload.parts.map((p,i)=>i===0?{...p,initial:0}:p)}})]){
  await select(bad);await get("arch-file-status").waitFor();assert.equal(await get("arch-replace").count(),0);assert.equal(await get("arch-node-Q").count(),1);
 }
 await select(composed.content);await get("arch-replace").waitFor();await get("arch-apply").click();
 assert.equal(await get("arch-module-state").getAttribute("data-mode"),"composed");assert.equal(await get("arch-steps").inputValue(),"8");
 await get("arch-undo").click();assert.equal(await get("arch-node-Q").count(),1);
 await select(saved.content);await get("arch-replace").waitFor();await get("arch-keep").press("Escape");assert.equal(await node.getAttribute("data-x"),"40");
 await select(saved.content);await get("arch-replace").waitFor();await get("arch-apply").click();assert.equal(await node.getAttribute("data-x"),String(x));
 for(const bad of [JSON.stringify({...doc,version:2}),JSON.stringify({...doc,payload:{...doc.payload,layout:{...doc.payload.layout,Q:{x:-1,y:0}}}}),JSON.stringify({...doc,payload:{...doc.payload,links:[...doc.payload.links,doc.payload.links[0]]}}),JSON.stringify({...doc,payload:{...doc.payload,frames:[]}}),saved.content.replace('"steps": 4','"steps": 4, "steps": 4')]){
 await select(bad);await get("arch-file-status").waitFor();assert.equal(await get("arch-replace").count(),0);assert.equal(await node.getAttribute("data-x"),String(x));
 }
 await get("nav-home").click();await get("home-project-input").setInputFiles({name:"architecture.mano",mimeType:"application/json",buffer:Buffer.from(saved.content)});await get("arch-node-Q").waitFor();assert.equal(await get("arch-node-Q").getAttribute("data-x"),String(x));assert.equal(await get("arch-position").count(),0);
 await get("nav-home").click();await get("home-project-input").setInputFiles({name:"composed.mano",mimeType:"application/json",buffer:Buffer.from(composed.content)});await get("home-architecture-confirm").waitFor();await get("home-architecture-confirm").click();await get("arch-node-Acc_Q").waitFor();assert.equal(await get("arch-module-state").getAttribute("data-mode"),"composed");assert.equal(await get("arch-steps").inputValue(),"8");
 await get("module-designer").locator("summary").click();
 await get("module-load-active").click();assert.equal(await get("module-edges").inputValue(),"8");
 await mkdir("visual-evidence",{recursive:true});await get("module-topology").screenshot({path:"visual-evidence/module-topology-"+lang+".png",animations:"disabled"});
 await get("module-clear").click();await get("module-draft-replace").click();assert.equal(await get("module-apply").isDisabled(),true);
 await get("module-add").click();await get("module-kind").selectOption("probe");await get("module-add").click();
 await get("module-param-M1-value").fill("15");assert.equal(await get("module-apply").isDisabled(),true);
 await get("module-target").selectOption("M2:data");await get("module-source").selectOption("M1:value");await get("module-connect").click();
 assert.equal(await get("module-validation").getAttribute("data-valid"),"true");
 await get("module-param-M1-width").selectOption("8");assert.equal(await get("module-apply").isDisabled(),true);
 assert.equal(await get("module-map-wire-0").getAttribute("data-invalid"),"true");
 assert.equal(await get("module-wire-status-0").getAttribute("data-invalid"),"true");
 await get("module-undo").click();assert.equal(await get("module-apply").isEnabled(),true);
 await get("module-redo").click();assert.equal(await get("module-apply").isDisabled(),true);
 await get("module-map-node-M1").focus();await get("module-map-node-M1").press("Enter");assert.equal(await get("module-instance-M1").evaluate(el=>document.activeElement===el),true);
 
 await get("module-param-M2-width").selectOption("8");assert.equal(await get("module-apply").isEnabled(),true);
 await get("module-rename-M1").click();await get("module-new-id").fill("M2");assert.equal(await get("module-confirm-id").isDisabled(),true);
 await get("module-new-id").fill("Source");await get("module-confirm-id").click();assert.equal(await get("module-apply").isEnabled(),true);
 await get("module-duplicate-M2").click();assert.equal(await get("module-apply").isDisabled(),true);
 await get("module-remove-M1").click();assert.equal(await get("module-apply").isEnabled(),true);
 await get("module-apply").click();await get("arch-keep").click();assert.equal(await get("arch-node-Acc_Q").count(),1);
 await get("module-apply").click();await get("arch-apply").click();assert.equal(await get("arch-node-Source_C").count(),1);assert.equal(await get("arch-node-M2_P").count(),1);
 await get("arch-undo").click();assert.equal(await get("arch-node-Acc_Q").count(),1);
 await get("module-param-Source-value").fill("");assert.equal(await get("module-apply").isDisabled(),true);
 await get("module-load-active").click();
 await get("module-draft-keep").press("Escape");
 assert.equal(await get("module-param-Source-value").inputValue(),"");
 assert.equal(await get("module-load-active").evaluate(el=>document.activeElement===el),true);
 await get("module-draft-save").click();await get("module-draft-file-status").waitFor();assert.equal(await get("module-draft-file-status").getAttribute("data-status"),"saved");
 const draftFile=await page.evaluate(()=>window.archSaves.at(-1));assert.equal(draftFile.fileName,"module-draft.mano");assert.equal(draftFile.format,"mano");assert.equal(JSON.parse(draftFile.content).format,"mano-module-draft");
 assert.equal(await get("arch-node-Acc_Q").count(),1);
 const chooser=get("module-draft-open");
 const fileFocused=()=>page.waitForFunction(()=>document.activeElement?.getAttribute("data-testid")==="module-draft-open",null,{timeout:2500});
 await chooser.setInputFiles({name:"bad.mano",mimeType:"application/json",buffer:Buffer.from(composed.content)});await get("module-draft-file-status").waitFor();assert.equal(await get("module-draft-file-status").getAttribute("data-status"),"invalid");
 await fileFocused();
 await get("module-clear").click();await get("module-draft-replace").click();
 const savedDraftKey="mano.classroom.session-draft.v1.module-composer";
 const beforeDraft=await page.evaluate(key=>sessionStorage.getItem(key),savedDraftKey);
 const openDraft=()=>chooser.setInputFiles({name:"lesson.mano",mimeType:"application/json",buffer:Buffer.from(draftFile.content)});
 await chooser.focus();await openDraft();await get("module-draft-confirm").waitFor();
 const keep=get("module-draft-keep"),replace=get("module-draft-replace");
 await get("module-draft-confirm").getByText("lesson.mano",{exact:true}).waitFor();
 assert.equal(await get("module-draft-confirm").getAttribute("role"),"group");
 const labelId=await get("module-draft-confirm").getAttribute("aria-labelledby");
 assert.ok(labelId);
 assert.ok((await get("module-draft-confirm").locator("p").textContent()).includes("lesson.mano"));
 await page.waitForFunction(()=>document.activeElement?.getAttribute("data-testid")==="module-draft-keep",null,{timeout:2500});
 await page.keyboard.press("Escape");await get("module-draft-confirm").waitFor({state:"detached"});
 await fileFocused();
 assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),savedDraftKey),beforeDraft);
 assert.equal(await get("module-instance-Source").count(),0);
 assert.equal(await get("arch-node-Acc_Q").count(),1);
 await openDraft();await keep.waitFor();await keep.press("Enter");
 await get("module-draft-confirm").waitFor({state:"detached"});
 await fileFocused();
 assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),savedDraftKey),beforeDraft);
 await openDraft();await replace.waitFor();
 await page.waitForFunction(()=>document.activeElement?.getAttribute("data-testid")==="module-draft-keep",null,{timeout:2500});
 await page.keyboard.press("Tab");assert.equal(await replace.evaluate(el=>document.activeElement===el),true);
 await page.keyboard.press("Enter");await get("module-draft-confirm").waitFor({state:"detached"});
 await fileFocused();
 assert.equal(await get("module-param-Source-value").inputValue(),"");assert.equal(await get("arch-node-Acc_Q").count(),1);

 assert.equal(await get("module-draft-recovery").getAttribute("data-stored"),"true");
 await page.reload();await get("nav-learn").click();await get("jump-academy-capture").click();await get("arch-node-Acc_Q").waitFor();
 await get("module-designer").locator("summary").click();assert.equal(await get("module-draft-recovery").getAttribute("data-restored"),"true");
 assert.equal(await get("module-param-Source-value").inputValue(),"");assert.equal(await get("module-apply").isDisabled(),true);
 assert.equal(await get("module-undo").isDisabled(),true);assert.equal(await get("arch-node-Acc_Q").count(),1);
 await get("module-param-Source-value").fill("15");assert.equal(await get("module-apply").isEnabled(),true);
 await get("module-clear").click();await get("module-draft-replace").click();assert.equal(await get("module-apply").isDisabled(),true);await get("module-undo").click();assert.equal(await get("module-apply").isEnabled(),true);
 for(const id of ["register_mux","alu_flags","counter_decoder","serial_shift","ram_write","accumulator_memory"]){await get("module-lesson-select").selectOption(id);await get("module-lesson-load").click();await get("module-draft-replace").click();assert.equal(await get("module-apply").isEnabled(),true);assert.equal(await get("module-lesson-answer").count(),0);await get("module-lesson-reveal").click();assert.ok((await get("module-lesson-answer").textContent()).length>10);assert.equal(await get("arch-node-Acc_Q").count(),1);}
 await get("module-undo").click();assert.equal(await get("module-instance-Memory").count(),1);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Expanded word-component catalog, three-output ALU and RAM native replay",async()=>{
 const url="http://127.0.0.1:4294";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4294","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.expandedCalls=[];window.expandedBad=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command!=="trace_architecture")return {};
 window.expandedCalls.push(args);
 if(args.parts.some(p=>p.id==="ALU_N"))return {frames:[{edge:0,outputs:{A_C:[255],B_C:[1],Op_C:[0],ALU_N:[window.expandedBad?1:0,1,1],Value_P:[0],Carry_P:[1],Zero_P:[1]}}]};
 if(args.parts.some(p=>p.kind==="alu"))return {frames:[{edge:0,outputs:{A:[255],B:[1],Op:[0],ALU:[0,1,window.expandedBad?2:1],Flag:[1]}}]};
 return {frames:Array.from({length:17},(_,edge)=>({edge,outputs:{Count:[edge%16],En:[1],Reset:[0],Data:[165],Mem:[edge===16?165:0],Decode:[1<<(edge%16)],Display:[edge===16?165:0]}}))};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
 await get("arch-alu").click();await get("arch-steps").fill("0");await get("arch-run").click();await get("arch-position").waitFor();
 assert.equal(await get("arch-value-ALU").textContent(),"Y 00 · C 1 · Z 1");
 assert.equal(await get("arch-wire-3").getAttribute("data-value"),"1");
 assert.equal(await get("arch-canvas-out-ALU-2").count(),1);
 await page.evaluate(()=>window.expandedBad=true);await get("arch-run").click();await get("arch-error").waitFor();assert.equal(await get("arch-position").count(),0);
 await get("arch-memory").click();await get("arch-steps").fill("16");await get("arch-run").click();await get("arch-position").waitFor();assert.equal(await get("arch-value-Mem").textContent(),"OUT 00");
 await get("arch-last").click();assert.equal(await get("arch-value-Mem").textContent(),"OUT A5");assert.equal(await get("arch-value-Decode").textContent(),"Y 0001");
 await page.evaluate(()=>window.expandedBad=false);await get("module-designer").locator("summary").click();await get("module-lesson-select").selectOption("alu_flags");await get("module-lesson-load").click();await get("module-apply").click();await get("arch-apply").click();await get("arch-run").click();await get("module-lesson-trace").waitFor();assert.equal(await get("module-lesson-trace").getAttribute("data-passed"),"4");await get("module-lesson-edge-0").click();assert.equal(await get("arch-position").textContent(),"0 / 0");
 await page.evaluate(()=>window.expandedBad=true);await get("arch-run").click();await get("module-lesson-trace").waitFor();assert.equal(await get("module-lesson-trace").getAttribute("data-passed"),"3");assert.equal(await get("module-lesson-check-0").getAttribute("data-passed"),"false");
 await get("arch-steps").fill("1");assert.equal(await get("module-lesson-trace").count(),0);
 await get("arch-empty").click();await get("arch-kind").selectOption("decoder");assert.equal(await get("arch-width").inputValue(),"4");assert.equal(await get("arch-width").isDisabled(),true);await get("arch-add").click();assert.match(await get("arch-canvas-out-P1-0").getAttribute("aria-label"),/16 bit output/);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Architecture analyzer follows native cursor, exports selected traces and detects exact graph cycles",async()=>{
 const url="http://127.0.0.1:4295";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4295","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.analyzerExports=[];
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="save_export_file"){window.analyzerExports.push(args);return "C:/test/architecture-trace.csv";}
 if(command!=="trace_architecture")return {};
 return {frames:Array.from({length:3},(_,edge)=>{const q=(14+edge)%16;return {edge,outputs:{Q:[q],One:[1],En:[1],Sum:[(q+1)%16,Number(q===15)],Display:[q]}};})};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
 await get("arch-steps").fill("2");await get("arch-run").click();await get("arch-analyzer").waitFor();
 await get("arch-signal-Sum:1").check();
 await get("arch-change-signal").selectOption("Sum:1");await get("arch-next-change").click();assert.equal(await get("arch-position").textContent(),"1 / 2");
 assert.equal(await get("arch-value-Q").textContent(),"OUT F");assert.equal(await get("arch-stat-Sum:1").locator("td").first().textContent(),"1");
 await get("arch-next-change").click();assert.equal(await get("arch-position").textContent(),"2 / 2");assert.equal(await get("arch-next-change").isDisabled(),true);
 await get("arch-prev-change").click();assert.equal(await get("arch-position").textContent(),"1 / 2");
 await get("arch-trace-radix").selectOption("bin");assert.equal(await get("arch-stat-Q:0").locator("td").first().textContent(),"1111");
 await get("arch-trace-export").click();await get("arch-export-status").waitFor();
 const saved=await page.evaluate(()=>window.analyzerExports[0]);assert.equal(saved.format,"trace_csv");assert.equal(saved.fileName,"architecture-trace.csv");assert.equal(saved.content.split("\r\n").length,5);assert.match(saved.content,/1,0b1111,0b0001,0b1,0b0000,0b1/);
 await get("arch-empty").click();assert.equal(await get("arch-analyzer").count(),0);
 await get("arch-kind").selectOption("not");await get("arch-add").click();await get("arch-add").click();await get("arch-kind").selectOption("probe");await get("arch-add").click();
 await get("arch-out-P1-0").click();await get("arch-in-P2-0").click();
 await get("arch-out-P2-0").click();await get("arch-in-P1-0").click();
 await get("arch-out-P2-0").click();await get("arch-in-P3-0").click();
 assert.equal(await get("arch-run").isDisabled(),true);const issue=get("arch-diagnostics").locator('[data-code="ARCH_CYCLE"]');assert.equal(await issue.count(),1);assert.match(await issue.textContent(),/P1, P2/);assert.doesNotMatch(await issue.textContent(),/P3/);
 await get("arch-unlink-1").click();assert.equal(await get("arch-diagnostics").locator('[data-code="ARCH_CYCLE"]').count(),0);assert.equal(await get("arch-diagnostics").locator('[data-code="ARCH_UNCONNECTED"]').count(),1);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Architecture transactions restore removed wires, layout, save baseline and session draft",async()=>{
 const url="http://127.0.0.1:4296";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4296","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{
 localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.archHistoryCancel=false;
 window.__TAURI__={core:{invoke:async(command,args)=>{
 if(command==="save_export_file")return window.archHistoryCancel?null:"C:/test/architecture.mano";
 if(command!=="trace_architecture")return {};
 return {frames:Array.from({length:args.steps+1},(_,edge)=>{const q=(14+edge)%16;return {edge,outputs:{Q:[q],One:[1],En:[1],Sum:[(q+1)%16,Number(q===15)],Display:[q]}};})};
 }}};
 },lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
 assert.equal(await get("arch-dirty").getAttribute("data-dirty"),"false");
 await get("arch-run").click();await get("arch-position").waitFor();
 await get("arch-move-Q").focus();await get("arch-move-Q").press("ArrowRight");assert.equal(await get("arch-node-Q").getAttribute("data-x"),"60");assert.equal(await get("arch-position").count(),1);
 await get("arch-move-Q").press("Control+z");assert.equal(await get("arch-node-Q").getAttribute("data-x"),"40");assert.equal(await get("arch-position").count(),1);
 await get("arch-redo").click();assert.equal(await get("arch-node-Q").getAttribute("data-x"),"60");
 await get("arch-parts").locator("article").filter({has:get("arch-value-Q")}).getByRole("button",{name:lang==="fa"?"حذف Q":"Remove Q",exact:true}).click();
 assert.equal(await get("arch-node-Q").count(),0);assert.equal(await get("arch-canvas").locator(".archCanvasWire").count(),1);assert.equal(await get("arch-links").locator("code").textContent(),"One.OUT → Sum.B");assert.equal(await get("arch-position").count(),0);
 await get("arch-undo").click();assert.equal(await get("arch-node-Q").getAttribute("data-x"),"60");assert.equal(await get("arch-canvas").locator(".archCanvasWire").count(),5);
 await get("arch-save").click();await get("arch-file-status").waitFor();assert.equal(await get("arch-dirty").getAttribute("data-dirty"),"false");
 await get("arch-move-Q").focus();await get("arch-move-Q").press("ArrowRight");assert.equal(await get("arch-redo").isDisabled(),true);
 await page.evaluate(()=>window.archHistoryCancel=true);await get("arch-save").click();await get("arch-file-status").waitFor();assert.equal(await get("arch-dirty").getAttribute("data-dirty"),"true");
 await get("nav-home").click();await get("nav-learn").click();await get("arch-recovered").waitFor();assert.equal(await get("arch-node-Q").getAttribute("data-x"),"80");assert.equal(await get("arch-position").count(),0);assert.equal(await get("arch-undo").isDisabled(),true);
 await get("arch-steps").fill("");assert.equal(await get("arch-recovery-problem").count(),1);assert.equal(await page.evaluate(()=>sessionStorage.getItem("mano.classroom.session-draft.v1.architecture")),null);
 await get("arch-undo").click();assert.equal(await get("arch-steps").inputValue(),"4");
 await get("nav-home").click();await page.evaluate(()=>sessionStorage.setItem("mano.classroom.session-draft.v1.architecture",'{"format":"mano-project","version":1,"kind":"architecture","payload":{}}'));
 await get("nav-learn").click();await get("arch-recovery-problem").waitFor();assert.equal(await get("arch-node-Q").getAttribute("data-x"),"40");
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Architecture quick access and inspector preserve topology on rename, duplicate and search",async()=>{
 const url="http://127.0.0.1:4297";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4297","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch();
 for(const lang of ["en","fa"]){const page=await browser.newPage();try{
 await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.__TAURI__={core:{invoke:async()=>({})}};},lang);
 const get=id=>page.getByTestId(id);await page.goto(url);await get("home-architecture").click();await get("architecture-lab").waitFor();
 await get("arch-jump-inspector-section").click();assert.equal(await get("arch-inspector-section").evaluate(e=>e===document.activeElement),true);
 await get("arch-component-filter").fill("Q");assert.equal(await get("arch-parts").locator("article").count(),1);assert.equal(await get("arch-canvas").locator(".archCanvasPart").count(),5);
 await get("arch-rename-Q").click();await get("arch-rename-input").fill("Sum");assert.equal(await get("arch-rename-apply").isDisabled(),true);
 await get("arch-rename-input").fill("bad id");assert.equal(await get("arch-rename-apply").isDisabled(),true);
 await get("arch-rename-input").fill("Accumulator");await get("arch-rename-apply").click();
 assert.equal(await get("arch-node-Accumulator").getAttribute("data-x"),"40");assert.equal(await get("arch-node-Q").count(),0);
 assert.equal(await get("arch-links").locator("code").count(),5);assert.match(await get("arch-links").textContent(),/Accumulator.OUT → Sum.A/);
 assert.equal(await get("arch-diagnostics").count(),0);
 await get("arch-duplicate-Accumulator").click();assert.equal(await get("arch-node-P1").count(),1);assert.equal(await get("arch-links").locator("code").count(),5);assert.equal(await get("arch-diagnostics").locator('[data-code="ARCH_UNCONNECTED"]').count(),2);
 await get("arch-undo").click();assert.equal(await get("arch-node-P1").count(),0);
 await get("arch-undo").click();assert.equal(await get("arch-node-Q").count(),1);assert.equal(await get("arch-node-Accumulator").count(),0);
 await get("arch-locate-Q").click();assert.equal(await get("arch-move-Q").evaluate(e=>e===document.activeElement),true);
 }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Browser source backups keep the full extension on long multilingual names",async()=>{
 const url="http://127.0.0.1:4337";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({acceptDownloads:true});
  await page.addInitScript(()=>{
   localStorage.setItem("mano.lang","fa");localStorage.setItem("mano.tour","done");
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){
    if(this.href.startsWith("blob:"))window.lastBackupSuggestion=this.download;
    return click.call(this);
   };
  });
  await page.goto(url);
  const get=id=>page.getByTestId(id);
  await get("nav-rtl").click();
  const stem="ش".repeat(124)+"𐐀"+"مدار";
  // The next scalar would exceed the 251-byte stem budget by one byte.
  const expectedStem="ش".repeat(124);
  for(const item of [
   {id:"rtl",ext:"rtl",picker:"rtl-file-input",input:"AC ← 0"},
   {id:"reverse",ext:"asm",picker:"reverse-file",input:"CLA\nHLT"},
  ]){
   if(item.id==="reverse")await get("direction-reverse").click();
   await get(item.picker).setInputFiles({name:stem+"."+item.ext,mimeType:"text/plain",buffer:Buffer.from(item.input)});
   await get(item.id+"-file-confirm").click();
   const event=page.waitForEvent("download");
   await get(item.id+"-save-source").click();
   const download=await event;
   const suggested=expectedStem+"."+item.ext;
   assert.equal(await page.evaluate(()=>window.lastBackupSuggestion),suggested);
   assert.equal(download.suggestedFilename(),suggested);
   assert.equal(await readFile(await download.path(),"utf8"),item.input);
  }
 }finally{await browser?.close();server.kill();}
});

test("Guided polling routes every explicit native action and isolates the independent challenge in both languages",async()=>{
 const url="http://127.0.0.1:4307";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4307","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const {pollingImage,pollingStages}=await import("../src/polling-lesson.js");
  for(const lang of ["en","fa"]){const page=await browser.newPage();try{
   await page.addInitScript(({lang,image,stages})=>{
    localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.pollCalls=[];window.pollFaults=[];
    let session=0,revision=0,stageIndex=0,trace=null;
    const current=()=>trace.device_events.at(-1)?.clock===trace.frames.length?trace.device_events.at(-1).registers:trace.frames.at(-1)?.registers??trace.initial;
    const need=(condition,message)=>{if(!condition){window.pollFaults.push(message);throw Error(message);}};
    // This stub returns literal reference observations, not a simulator. Native Rust tests execute the real programs independently.
    window.__TAURI__={core:{invoke:async(command,args)=>{
     window.pollCalls.push({command,args});
     if(command==="cpu_debug_start"){
      session++;revision=0;stageIndex=0;
      const c=args.config,initial={pc:256,ar:0,dr:0,ir:0,ac:c.ac,sc:0,i:false,e:c.e,input:c.input,output:0,fgi:c.fgi,fgo:c.fgo,ien:false,r:false,tr:0,running:true};
      trace={image:c.ac===0?image:[],initial,frames:[],device_events:[],stop:"READY"};
      return {session,revision,trace:structuredClone(trace)};
     }
     if(command!=="cpu_debug_advance"&&command!=="cpu_debug_device")return {};
     need(!!trace&&session===1&&args.session===session&&args.expectedRevision===revision&&args.expectedClocks===trace.frames.length,"wrong session, revision or clock");
     const s=stages[stageIndex++];need(!!s,"extra action");
     const before=current();
     const final={...before,pc:s.pc,ir:s.ir,ac:s.ac,sc:0,fgi:s.fgi,fgo:s.fgo,output:s.output,running:s.running,input:s.kind==="input"?s.byte:before.input};
     if(s.kind==="step"){
      need(command==="cpu_debug_advance"&&args.untilBoundary===true&&args.budget===7&&args.breakpoint===null,"wrong instruction advance");
      const clocks=s.clock-trace.frames.length;need(clocks>=4&&clocks<=7,"wrong literal checkpoint distance");
      for(let i=0;i<clocks;i++){
       const last=i===clocks-1;
       trace.frames.push({timing:i,rtl:"—",source_line:null,memory_read:i===1?[before.pc,s.ir]:null,memory_write:last&&s.write!==null?[0x301,s.write]:null,registers:last?final:{...before,sc:i+1,ir:i>=1?s.ir:before.ir,pc:i>=1?(before.pc+1)&0xfff:before.pc}});
      }
      trace.stop=s.running?"INSTRUCTION":"HALT";
     }else{
      need(command==="cpu_debug_device"&&args.action?.kind===(s.kind==="input"?"input":"acknowledge_output")&&(s.kind!=="input"||args.action.byte===s.byte)&&trace.frames.length===s.clock,"wrong explicit device action");
      trace.device_events.push({clock:s.clock,kind:s.kind,byte:s.byte,registers:final});
     }
     revision++;
     return {session,revision,trace:structuredClone(trace)};
    }}};
   },{lang,image:pollingImage,stages:pollingStages});
   const get=id=>page.getByTestId(id),registers=async(...names)=>Promise.all(names.map(name=>get("cpu-polling-register-"+name).locator("bdi").textContent()));await page.goto(url);await get("nav-cpu").click();
   const original=await get("cpu-source").inputValue();await get("nav-learn").click();await get("jump-academy-io").click();await get("learn-io-polling").click();
   assert.equal(await get("cpu-source").inputValue(),original);assert.equal(await get("cpu-polling-lesson").evaluate(el=>el.open),true);assert.equal(await get("cpu-polling-lesson").locator("summary").evaluate(el=>document.activeElement===el),true);
   assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),0);await get("cpu-polling-load").click();await get("cpu-example-cancel").click();assert.equal(await get("cpu-source").inputValue(),original);assert.equal(await get("cpu-polling-load").evaluate(el=>document.activeElement===el),true);
   await get("cpu-polling-load").click();await get("cpu-example-confirm").click();assert.match(await get("cpu-source").inputValue(),/WAITIN, SKI/);assert.equal(await get("cpu-polling-start").isEnabled(),true);
   assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),0);
   await get("cpu-polling-start").click();await get("cpu-polling-next").waitFor();assert.equal(await get("cpu-polling-progress").getAttribute("data-completed"),"0");
   for(let i=0;i<pollingStages.length;i++){
    if(i===1||i===4){
     await get("cpu-polling-answer-1").click();
     assert.equal(await get("cpu-polling-answer-1").getAttribute("aria-pressed"),"true");
     assert.equal(await get("cpu-polling-feedback-"+i).count(),0);
     assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),i+1);
    }
    await get("cpu-polling-next").click();
    await page.waitForFunction(n=>document.querySelector('[data-testid="cpu-polling-progress"]')?.getAttribute("data-completed")===String(n),i+1);
    assert.equal(await get("cpu-polling-progress").getAttribute("data-completed"),String(i+1));
    assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),i+2);
    if(i===1||i===4)assert.equal(await get("cpu-polling-feedback-"+i).getAttribute("data-correct"),String(i===4));
    if(i===3)assert.deepEqual(await registers("PC","AC","INPR","OUTR","FGI","FGO"),["101","A5C3","42","00","1","0"]);
    if(i===5){
     assert.deepEqual(await registers("PC","AC","INPR","OUTR","FGI","FGO"),["104","A542","42","00","0","0"]);
     const callsBeforeReplay=await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length);
     await get("cpu-polling-lesson").locator("tbody tr").nth(3).locator("button").click();
     assert.deepEqual(await registers("PC","AC","INPR","OUTR","FGI","FGO"),["101","A5C3","42","00","1","0"]);
     await get("cpu-polling-return-live").click();
     assert.deepEqual(await registers("PC","AC","INPR","OUTR","FGI","FGO"),["104","A542","42","00","0","0"]);
     assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),callsBeforeReplay);
    }
    if(i===8)assert.deepEqual(await registers("OUTR","FGO"),["00","1"]);
    if(i===10)assert.deepEqual(await registers("OUTR","FGO"),["42","0"]);
    if(i===15)assert.deepEqual(await registers("INPR","FGI","OUTR","FGO"),["A5","1","42","0"]);
    if(i===17)assert.deepEqual(await registers("AC","INPR","FGI"),["A5A5","A5","0"]);
    if(i===22)assert.deepEqual(await registers("OUTR","FGO"),["A5","0"]);
    if(i===23)assert.deepEqual(await registers("OUTR","FGO"),["A5","1"]);
    if(i===2){
     assert.equal(await get("cpu-polling-prediction-score").getAttribute("data-answered"),"1");
     assert.equal(await get("cpu-polling-meter").evaluate(el=>el.value),3);
     assert.equal(await get("cpu-polling-register-PC").locator("bdi").textContent(),"101");
     assert.equal(await get("cpu-polling-register-AC").locator("bdi").textContent(),"A5C3");
     await get("cpu-polling-lesson").locator("tbody tr").first().locator("button").click();await get("cpu-polling-replay").waitFor();assert.equal(await get("cpu-polling-next").isDisabled(),true);
     assert.equal(await get("cpu-polling-register-PC").locator("bdi").textContent(),"101");
     await get("cpu-polling-return-live").click();assert.equal(await get("cpu-polling-replay").count(),0);assert.equal(await get("cpu-polling-next").isEnabled(),true);
     assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),i+2);
     await mkdir("visual-evidence",{recursive:true});await get("cpu-polling-lesson").screenshot({path:"visual-evidence/polling-guide-"+lang+".png",animations:"disabled"});
     await page.setViewportSize({width:1024,height:768});await page.emulateMedia({reducedMotion:"reduce"});
     const assertPollingLayout=async()=>{
      const measurements=await get("cpu-polling-lesson").evaluate(el=>{
       const selectors=["[data-testid=cpu-polling-body]",".pollingSnapshot",".pollingRegisterGrid",".pollingProgressCard",".pollingPractice",".pollingAction",".pollingChallenge"];
       const root=el.getBoundingClientRect();
       return {viewport:document.documentElement.clientWidth,root:{left:root.left,right:root.right,client:el.clientWidth,scroll:el.scrollWidth},children:selectors.map(selector=>{const node=el.querySelector(selector);if(!node)return null;const rect=node.getBoundingClientRect();return {selector,left:rect.left,right:rect.right,client:node.clientWidth,scroll:node.scrollWidth};}).filter(Boolean)};
      });
      const {root,viewport,children}=measurements;
      assert.ok(root.scroll<=root.client+1&&root.left>=-1&&root.right<=viewport+1,`${lang} polling panel overflow: ${JSON.stringify(measurements)}`);
      for(const child of children)assert.ok(child.scroll<=child.client+1&&child.left>=root.left-1&&child.right<=root.right+1,`${lang} ${child.selector} overflow: ${JSON.stringify(measurements)}`);
      const table=await get("cpu-polling-lesson").locator(".cpuTraceTable").evaluate(el=>({overflow:getComputedStyle(el).overflowX,client:el.clientWidth,scroll:el.scrollWidth,tabIndex:el.tabIndex}));
      assert.ok(["auto","scroll"].includes(table.overflow)&&table.client>0&&table.tabIndex===0,"History remains keyboard-scrollable");
     };
     await assertPollingLayout();
     assert.equal(await get("cpu-polling-return-live").count(),0);
     await get("cpu-polling-lesson").screenshot({path:"visual-evidence/polling-compact-"+lang+".png",animations:"disabled"});
     await page.setViewportSize({width:390,height:844});await assertPollingLayout();await get("cpu-polling-lesson").screenshot({path:"visual-evidence/polling-mobile-"+lang+".png",animations:"disabled"});
     await get("nav-learn").click();await get("jump-academy-io").click();await get("learn-io-polling").click();assert.equal(await get("cpu-polling-progress").getAttribute("data-completed"),"3");assert.equal(await get("cpu-polling-next").isEnabled(),true);
    }
   }
   assert.equal(await get("cpu-polling-progress").getAttribute("data-status"),"complete");assert.equal(await get("cpu-polling-next").count(),0);
   assert.equal(await get("cpu-polling-prediction-score").getAttribute("data-answered"),"2");assert.equal(await get("cpu-polling-prediction-score").getAttribute("data-correct"),"1");
   await get("cpu-polling-answer-review").locator("summary").click();assert.equal(await get("cpu-polling-feedback-1").isVisible(),true);
   assert.ok(await get("cpu-polling-lesson").evaluate(el=>el.scrollWidth<=el.clientWidth+1),`${lang} expanded feedback must fit compact lesson`);
   await get("cpu-polling-answer-review").locator("summary").click();
   const calls=await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")));assert.equal(calls.length,27);assert.equal(calls[0].args.config.fgo,false);assert.equal(calls[0].args.config.e,true);assert.equal(calls.filter(x=>x.command==="cpu_debug_device").length,5);
   assert.deepEqual(await page.evaluate(()=>window.pollFaults),[]);
   const guided=await get("cpu-source").inputValue();await get("nav-learn").click();await get("chapter-11").locator("summary").click();await get("chapter-io-challenge").click();assert.equal(await get("cpu-source").inputValue(),guided);assert.equal(await get("cpu-polling-challenge-heading").evaluate(el=>document.activeElement===el),true);
   assert.equal(await page.evaluate(()=>window.pollCalls.filter(x=>x.command.startsWith("cpu_debug_")).length),27);
   await get("cpu-polling-challenge-load").click();await get("cpu-example-cancel").click();assert.equal(await get("cpu-polling-challenge-load").evaluate(el=>document.activeElement===el),true);assert.equal(await get("cpu-source").inputValue(),guided);assert.equal(await get("cpu-polling-progress").getAttribute("data-status"),"complete");
   await get("cpu-polling-challenge-load").click();await get("cpu-example-confirm").click();assert.match(await get("cpu-source").inputValue(),/DRAIN, SKO/);assert.equal(await get("cpu-polling-next").count(),0);assert.equal(await get("cpu-polling-start").isDisabled(),true);
   await get("cpu-polling-challenge-start").click();await page.waitForFunction(()=>window.pollCalls.filter(x=>x.command==="cpu_debug_start").length===2);const challengeCalls=await page.evaluate(()=>window.pollCalls.filter(x=>x.command==="cpu_debug_start"));assert.deepEqual(challengeCalls[1].args.config,{ac:0xa500,e:true,input:0,fgi:false,fgo:true});assert.equal(await get("cpu-polling-progress").getAttribute("data-status"),"waiting");assert.equal(await get("cpu-polling-next").count(),0);
   assert.equal(await get("cpu-polling-predictions").count(),0);
   await get("cpu-source").fill("HLT");assert.equal(await get("cpu-polling-next").count(),0);
  }finally{await page.close();}}
 }finally{await browser?.close();server.kill();}
});

test("Module designer protects lesson, example and clear replacements in English and Persian",async()=>{
 const url="http://127.0.0.1:4393";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4393","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:520,height:900},reducedMotion:"reduce"});
   try{
    await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const get=id=>page.getByTestId(id);
    const key="mano.classroom.session-draft.v1.module-composer";
    const saved=()=>page.evaluate(k=>sessionStorage.getItem(k),key);
    await page.goto(url);await get("nav-learn").click();await get("jump-academy-capture").click();
    await get("module-designer").locator("summary").click();
    await get("module-edges").fill("7");
    await get("module-lesson-load").click();await get("module-draft-keep").press("Escape");
    assert.equal(await get("module-edges").inputValue(),"7");
    await get("module-add").click();await get("module-param-M1-value").fill("3");
    await page.waitForFunction(k=>JSON.parse(sessionStorage.getItem(k)).recipe.instances[0]?.params.value===3,key);
    const original=await saved(),prompt=get("module-draft-confirm");
    for(const action of ["module-lesson-load","module-load-example","module-clear"]){
     const trigger=get(action);
     await trigger.click();
     await prompt.waitFor({timeout:2000});
     assert.equal(await get("module-draft-keep").evaluate(el=>document.activeElement===el),true);
     assert.equal(await get("module-param-M1-value").inputValue(),"3");
     assert.equal(await saved(),original);
     assert.equal(await get("module-edges").isDisabled(),true);
     await page.keyboard.press(action==="module-load-example"?"Enter":"Escape");
     assert.equal(await prompt.count(),0);
     assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
     assert.equal(await saved(),original);
    }
    await get("module-lesson-load").click();
    await get("module-draft-replace").click();
    assert.equal(await get("module-instance-M1").count(),0);
    assert.equal(await get("module-apply").isEnabled(),true);
    assert.equal(await get("arch-node-Q").count(),1);
    await get("module-undo").click();
    assert.equal(await get("module-param-M1-value").inputValue(),"3");
    assert.equal(await get("module-edges").inputValue(),"7");
    await get("module-clear").click();await get("module-draft-replace").click();
    await get("module-lesson-load").click();assert.equal(await prompt.count(),0);
    assert.equal(await get("module-apply").isEnabled(),true);
    await get("module-lesson-load").click();assert.equal(await prompt.count(),0);
    await page.reload();await get("nav-learn").click();await get("jump-academy-capture").click();
    await get("module-designer").locator("summary").click();
    assert.equal(await get("module-draft-recovery").getAttribute("data-restored"),"true");
    assert.equal(await get("module-apply").isEnabled(),true);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Cross-layer memory pipeline chains native paging into four cache mappings in both locales",async()=>{
 const url="http://127.0.0.1:4290";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4290","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang", lang);localStorage.setItem("mano.tour","done");window.hierarchyCalls=[];window.hierarchyCorrupt=false;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      window.hierarchyCalls.push({command,args});
      if(command==="trace_virtual_memory"){
       const pages=Array.from({length:16},()=>({frame:null,dirty:false,loaded:0,used:0}));
       const owners=Array(4).fill(null),ram=Array.from({length:4},()=>Array(16).fill(0)),words=Array(256).fill(0),tlb=[];
       let hits=0,faults=0;const frames=[];
       for(let i=0;i<args.requests.length;i++){
        const q=args.requests[i],vpn=Math.floor(q.address/16),offset=q.address%16,time=i+1;
        const ti=tlb.findIndex(e=>e[0]===vpn),hit=ti>=0;
        if(hit){hits++;const entry=tlb.splice(ti,1)[0];tlb.push(entry);}
        const fault=pages[vpn].frame===null;
        if(fault){faults++;const frame=owners.indexOf(null);if(frame<0)throw Error("unexpected page replacement");owners[frame]=vpn;pages[vpn]={frame,dirty:false,loaded:time,used:time};}
        const frame=pages[vpn].frame;pages[vpn].used=time;
        if(!hit){tlb.push([vpn,frame]);if(tlb.length>args.tlbSize)tlb.shift();}
        if(q.kind==="write"){words[q.address]=q.value;ram[frame][offset]=q.value;pages[vpn].dirty=true;}
        frames.push({address:q.address,vpn,offset,physical:frame*16+offset,frame,hit,fault,value:ram[frame][offset],write:q.kind==="write",evicted:null,written_back:false,pages:pages.map(p=>({...p})),owners:owners.slice(),tlb:tlb.map(e=>e.slice()),ram:ram.map(row=>row.slice()),totals:{accesses:i+1,hits,faults,page_ins:faults,page_outs:0}});
       }
       return {policy:args.policy,tlb_size:args.tlbSize,frames};
      }
      if(command==="trace_cache"){
       const ways=args.ways,sets=8/ways,lines=Array.from({length:8},()=>({tag:null,data:[0,0,0,0],dirty:false,inserted:0,used:0})),ram=Array(1024).fill(0);
       let hits=0,misses=0,reads=0,writes=0;const frames=[];
       for(let i=0;i<args.requests.length;i++){
        const q=args.requests[i],block=Math.floor(q.address/4),tag=Math.floor(block/sets),set=block%sets,offset=q.address%4,start=set*ways,group=lines.slice(start,start+ways);
        const found=group.findIndex(line=>line.tag===tag);const hit=found>=0;let way,ram_reads=0,ram_writes=0,evicted_block=null,written_back=false;
        if(hit){hits++;way=found;}else{
         misses++;way=group.findIndex(line=>line.tag===null);
         if(way<0){way=0;for(let j=1;j<ways;j++){const a=group[j],b=group[way];if(args.replacement==="lru"?a.used<b.used:a.inserted<b.inserted)way=j;}}
         const line=lines[start+way];evicted_block=line.tag===null?null:line.tag*sets+set;
         if(line.dirty){const base=(line.tag*sets+set)*4;for(let j=0;j<4;j++)ram[base+j]=line.data[j];ram_writes+=4;written_back=true;}
         const base=q.address-offset;lines[start+way]={tag,data:ram.slice(base,base+4),dirty:false,inserted:i+1,used:i+1};ram_reads=4;
        }
        const line=lines[start+way];line.used=i+1;
        if(q.kind==="write"){line.data[offset]=q.value;if(args.policy==="back")line.dirty=true;else{ram[q.address]=q.value;ram_writes++;}}
        const value=line.data[offset];reads+=ram_reads;writes+=ram_writes;
        frames.push({kind:q.kind,address:q.address,tag,set,offset,way,hit,value,evicted_block,written_back,ram_reads,ram_writes,lines:lines.map(l=>({...l,data:l.data.slice()})),totals:{hits,misses,reads,writes}});
       }
       if(window.hierarchyCorrupt)frames[0].value^=1;
       return {ways,replacement:args.replacement,policy:args.policy,frames,ram};
      }
      throw Error("Unexpected native command "+command);
     }}};
    },lang);
    const get=id=>page.getByTestId(id);await page.goto(url);await get("nav-learn").click();await get("jump-academy-memory-hierarchy").click();
    await get("mh-source").fill("R 00\nR 20\nR 40\nR 00");await get("mh-run").click();await get("mh-position").waitFor();
    assert.equal(await get("mh-va").textContent(),"00");assert.equal(await get("mh-pa").textContent(),"00");assert.equal(await get("mh-tlb-event").textContent(),lang==="fa"?"عدم اصابت":"MISS");assert.equal(await get("mh-page-event").textContent(),lang==="fa"?"خطای صفحه":"FAULT");assert.equal(await get("mh-cache-event").textContent(),lang==="fa"?"عدم اصابت":"MISS");
    assert.match(await get("mh-physical-fields").textContent(),lang==="fa"?/افست فیزیکی/:/Physical offset/);
    await get("mh-next").click();assert.equal(await get("mh-va").textContent(),"20");assert.equal(await get("mh-pa").textContent(),"10");assert.equal(await get("mh-page-event").textContent(),lang==="fa"?"خطای صفحه":"FAULT");
    await get("mh-last").click();assert.equal(await get("mh-va").textContent(),"00");assert.equal(await get("mh-pa").textContent(),"00");assert.equal(await get("mh-tlb-event").textContent(),lang==="fa"?"اصابت":"HIT");assert.equal(await get("mh-page-event").textContent(),lang==="fa"?"مقیم":"RESIDENT");assert.equal(await get("mh-cache-event").textContent(),lang==="fa"?"عدم اصابت":"MISS");
    await get("mh-compare").click();await get("mh-comparison").waitFor();
    assert.equal(await get("mh-comparison").locator("tbody tr").count(),4);
    assert.equal(await get("mh-position").textContent(),"1 / 4");
    const cells=w=>get("mh-comparison-row-"+w).locator("td").allTextContents();
    for(const w of [1,2,4,8])assert.deepEqual(await cells(w),[String(w),"0","1","4","0"]);
    await get("mh-scope-full").click();
    assert.equal(await get("mh-position").textContent(),"1 / 4");
    assert.match(await get("mh-comparison-scope").textContent(),/4 \/ 4/);
    for(const w of [1,2])assert.deepEqual(await cells(w),[String(w),"0","4","16","0"]);
    for(const w of [4,8])assert.deepEqual(await cells(w),[String(w),"1","3","12","0"]);
    assert.match(await get("mh-comparison").textContent(),lang==="fa"?/خواندن RAM/:/RAM reads/);
    assert.equal(await get("mh-frame-0").getAttribute("data-active"),"true");
    assert.match(await get("mh-frame-1").textContent(),lang==="fa"?/آزاد/:/Free/);
    await get("mh-scope-prefix").click();await get("mh-last").click();
    assert.deepEqual(await cells(4),["4","1","3","12","0"]);
    await get("mh-view-4").click();assert.equal(await get("mh-cache-event").textContent(),lang==="fa"?"اصابت":"HIT");
    await get("mh-view-1").click();assert.equal(await get("mh-cache-event").textContent(),lang==="fa"?"عدم اصابت":"MISS");
    await get("mh-view-8").click();assert.equal(await get("mh-cache-event").textContent(),lang==="fa"?"اصابت":"HIT");
    assert.equal(await get("mh-cache-address").textContent(),"000");
    assert.equal(await get("mh-selected-line").locator(".mhWordGrid [data-active=true]").count(),1);
    assert.match(await get("mh-frame-2").textContent(),/VPN 4/);
    await get("mh-prev").click();assert.equal(await get("mh-position").textContent(),"3 / 4");
    assert.deepEqual(await cells(4),["4","0","3","12","0"]);
    await page.setViewportSize({width:520,height:900});
    await get("mh-comparison").scrollIntoViewIfNeeded();
    assert.equal(await get("memory-hierarchy-lab").evaluate(el=>el.getBoundingClientRect().right<=window.innerWidth+1&&el.getBoundingClientRect().left>=-1),true);
    await page.setViewportSize({width:1280,height:720});
    assert.deepEqual(await page.evaluate(()=>window.hierarchyCalls.filter(c=>c.command==="trace_cache").map(c=>c.args.ways)),[1,1,2,4,8]);
    const before=await page.evaluate(()=>window.hierarchyCalls.length);await get("mh-source").fill("R 00\nR 10\nR 20\nR 30\nR 40");assert.equal(await get("mh-run").isDisabled(),true);await get("mh-input-error").waitFor();assert.equal(await page.evaluate(()=>window.hierarchyCalls.length),before);
    await get("mh-source").fill("R 00");await page.evaluate(()=>window.hierarchyCorrupt=true);await get("mh-run").click();await get("mh-error").waitFor();assert.equal(await get("mh-position").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Desktop build identity rejects channel and version drift before bundling",async()=>{
 const {desktopBuildIdentity,resolveDesktopBuildIdentity}=await import("../desktop-build-identity.mjs");
 const cargo=v=>'[package]\nname = "mano-studio-gen2"\nversion = "'+v+'"\n\n[dependencies]\n';
 const row=v=>'[[package]]\nname = "mano-studio-gen2"\nversion = "'+v+'"\n';
 for(const [suffix,channel,version] of [[".preview","preview","0.2.0"],[".beta","beta","1.1.0-beta.4"],["","stable","1.0.2"]]){
  const config={identifier:"io.manostudio.gen2"+suffix,version};
  assert.deepEqual(resolveDesktopBuildIdentity(config,cargo(version),row(version)),{version,channel});
  assert.deepEqual(resolveDesktopBuildIdentity(config,cargo(version).replaceAll("\n","\r\n"),row(version).replaceAll("\n","\r\n")),{version,channel});
  assert.throws(()=>resolveDesktopBuildIdentity(config,cargo("9.0.0"),row(version)),/must agree/);
  assert.throws(()=>resolveDesktopBuildIdentity(config,cargo(version),row("9.0.0")),/must agree/);
  assert.throws(()=>resolveDesktopBuildIdentity(config,cargo(version),row(version)+row(version)),/must agree/);
 }
 for(const config of [{identifier:"io.manostudio.gen2.beta",version:"1.1.0"},{identifier:"io.manostudio.gen2",version:"1.1.0-beta.4"},{identifier:"io.manostudio.gen2.beta",version:"1.1.0-beta.01"},{identifier:"external.app",version:"1.0.0"}]){
  assert.throws(()=>resolveDesktopBuildIdentity(config,cargo(config.version),row(config.version)),/Invalid/);
 }
 const cfg=JSON.parse(await readFile(new URL("../../desktop/src-tauri/tauri.conf.json",import.meta.url),"utf8"));
 assert.equal(desktopBuildIdentity().version,cfg.version);
});

test("About identifies the exact build and channel in both locales without a network or IPC request",async()=>{
 const {desktopBuildIdentity}=await import("../desktop-build-identity.mjs");
 const built=desktopBuildIdentity(),port=46575,origin="http://127.0.0.1:"+port;
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 const channelLabels={en:{preview:"Engineering preview",beta:"Beta",stable:"Stable"},fa:{preview:"پیش‌نمایش مهندسی",beta:"بتا",stable:"پایدار"}};
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){if(server.exitCode!==null)break;try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);
  browser=await chromium.launch();
  for(const [lang,width,height] of [["en",1000,720],["fa",390,660]]){
   const context=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"}),outgoing=[],pageErrors=[];
   try{
    await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();outgoing.push(route.request().url());return route.abort();});
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();page.on("pageerror",error=>pageErrors.push(error.message));await page.goto(origin);
    await page.getByTestId("nav-about").click();
    const version=page.getByTestId("about-build-version"),channel=page.getByTestId("about-build-channel");
    assert.equal(await version.textContent(),built.version);
    assert.equal(await version.getAttribute("dir"),"ltr");
    assert.equal(await channel.getAttribute("data-channel"),built.channel);
    assert.equal(await channel.textContent(),channelLabels[lang][built.channel]);
    const dialog=page.getByRole("dialog",{name:lang==="fa"?"درباره مانو استودیو":"About Mano Studio",exact:true});
    assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.getByTestId("about-close").press("Escape");
    await dialog.waitFor({state:"detached"});
    assert.deepEqual(outgoing,[]);assert.deepEqual(pageErrors,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("RTL and Assembly direction switches preserve keyboard focus and separate project drafts",async()=>{
 const url="http://127.0.0.1:4339";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4339","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const rtlFile=await readFile(new URL("./fixtures/qt-beta-source-rtl.mano",import.meta.url));
  const asmFile=await readFile(new URL("./fixtures/qt-beta-source-asm.mano",import.meta.url));
  const rtlText=JSON.parse(rtlFile).payload.replace(/\r\n?/g,"\n");
  const asmText=JSON.parse(asmFile).payload.replace(/\r\n?/g,"\n");
  const rtlDraft="S ← 0";
  for(const [lang,asmDraft] of [["en","CLA\nHLT"],["en",""],["fa","INC\nHLT"],["fa",""]]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);
    await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    await get("rtl-source").fill(rtlDraft);
    await get("direction-reverse").press("Enter");
    const reverseTab=get("direction-reverse-active"),forwardTab=get("direction-forward-active");
    const hasFocus=locator=>locator.evaluate(element=>element===document.activeElement);
    assert.equal(await hasFocus(reverseTab),true,lang+": switching direction must not lose keyboard focus");
    assert.equal(await reverseTab.getAttribute("aria-pressed"),"true");
    assert.equal(await get("direction-forward").getAttribute("aria-pressed"),"false");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await hasFocus(get("direction-forward")),true);
    await page.keyboard.press("Space");
    assert.equal(await hasFocus(forwardTab),true);
    await page.keyboard.press("Tab");
    assert.equal(await hasFocus(get("direction-reverse")),true);
    await page.keyboard.press("Enter");
    await get("reverse-source").fill(asmDraft);
    const open=async(name,buffer)=>{
     await get("nav-home").click();
     await get("home-project-input").setInputFiles({name,mimeType:"application/json",buffer});
    };
    await open("class-rtl.mano",rtlFile);
    await get("rtl-file-cancel").click();
    assert.equal(await get("rtl-source").inputValue(),rtlDraft);
    await get("direction-reverse").click();
    assert.equal(await get("reverse-source").inputValue(),asmDraft,lang+": RTL handoff must not write into the Assembly editor");
    assert.equal(await get("reverse-file-confirm").count(),0,lang+": RTL handoff must not queue an Assembly replacement");
    await open("class-rtl.mano",rtlFile);
    await get("rtl-file-confirm").click();
    assert.equal(await get("rtl-source").inputValue(),rtlText);
    assert.equal(await get("reverse-source").inputValue(),asmDraft);
    assert.equal(await get("reverse-file-confirm").count(),0);
    await open("class-asm.mano",asmFile);
    await get("reverse-source").waitFor();
    if(asmDraft){
     await get("reverse-file-confirm").waitFor();
     assert.equal(await get("reverse-source").inputValue(),asmDraft);
     await get("reverse-file-confirm").click();
    }
    await page.waitForFunction(text=>document.querySelector('[data-testid="reverse-source"]')?.value===text,asmText);
    assert.equal(await get("rtl-source").inputValue(),rtlText);
    assert.equal(await get("rtl-file-confirm").count(),0);

    // Re-entering either panel with a pending file must prioritize Keep source.
    await get("reverse-file").setInputFiles({name:"keep-assembly.asm",mimeType:"text/plain",buffer:Buffer.from("HLT")});
    await get("reverse-file-cancel").waitFor();
    await get("direction-forward").press("Enter");
    await get("rtl-file-input").setInputFiles({name:"keep-rtl.rtl",mimeType:"text/plain",buffer:Buffer.from(rtlDraft)});
    await get("rtl-file-cancel").waitFor();
    await get("direction-reverse").press("Enter");
    assert.equal(await hasFocus(get("reverse-file-cancel")),true);
    await page.keyboard.press("Escape");
    assert.equal(await get("reverse-source").inputValue(),asmText);
    await get("direction-forward").press("Enter");
    assert.equal(await hasFocus(get("rtl-file-cancel")),true);
    await page.keyboard.press("Escape");
    assert.equal(await get("rtl-source").inputValue(),rtlText);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Home keyboard file picker focuses the opened translator or its safe replacement action",async()=>{
 const url="http://127.0.0.1:4340";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4340","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const kind of ["rtl","asm"]){
   const buffer=await readFile(new URL("./fixtures/qt-beta-source-"+kind+".mano",import.meta.url));
   const imported=JSON.parse(buffer).payload.replace(/\r\n?/g,"\n");
   for(const fromReverse of [false,true])for(const [lang,shape] of [["en","empty"],["en","same"],["en","different"],["fa","empty"],["fa","same"],["fa","different"]]){
    const draft=shape==="empty"?"":shape==="same"?imported:kind==="rtl"?"S ← 0":"HLT";
    const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
    try{
     await page.addInitScript(({lang,kind,draft})=>{
      localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
      sessionStorage.setItem("mano.classroom.session-draft.v1."+kind,JSON.stringify({version:1,source:draft,mode:kind==="rtl"?"auto":"compact"}));
     },{lang,kind,draft});
     const get=id=>page.getByTestId(id);
     await page.goto(url);
     if(fromReverse){
      await get("nav-rtl").click();
      await get("direction-reverse").press("Enter");
      await get("nav-home").click();
     }
     // A real keyboard-initiated file chooser leaves focus on the opener until the active panel changes.
     const chooser=page.waitForEvent("filechooser");
     await get("home-project-open").press("Enter");
     await (await chooser).setFiles({name:"class-"+kind+".mano",mimeType:"application/json",buffer});
     const isRtl=kind==="rtl",panel=isRtl?"rtl-panel":"reverse-panel",target=shape==="different"
      ?isRtl?"rtl-file-cancel":"reverse-file-cancel":isRtl?"direction-forward-active":"direction-reverse-active";
     await get(panel).waitFor();
     await get(target).waitFor();
     assert.equal(await get(target).evaluate(el=>el===document.activeElement),true,`${lang}/${kind}/${shape}/${fromReverse?"reverse":"forward"}: focus stays with the opened workspace`);
     if(shape==="different")await page.keyboard.press("Escape");
     const wanted=shape==="different"?draft:imported;
     if(isRtl){
      if(!(await get("rtl-source").isVisible()))await get("rtl-editor-toggle").click();
      assert.equal(await get("rtl-source").inputValue(),wanted);
     }else assert.equal(await get("reverse-source").inputValue(),wanted);
    }finally{await page.close();}
   }
  }
 }finally{await browser?.close();server.kill();}
});
