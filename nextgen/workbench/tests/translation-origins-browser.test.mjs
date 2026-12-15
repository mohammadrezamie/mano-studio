import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Native instruction origins: bilingual navigation, guided repetition, reverse ranges and invalid map",async()=>{
 const url="http://127.0.0.1:4398";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4398","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.badOrigin=false;
     const readFileBytes=File.prototype.arrayBuffer;
     File.prototype.arrayBuffer=function(){
      if(this.name!=="classroom-rejected.mano")return readFileBytes.call(this);
      return new Promise((ok,reject)=>{window.rejectClassroomRead=()=>reject(new Error("synthetic read failure"));});
     };
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl"&&args.source.endsWith("// page fixture")){
       const lines=Array.from({length:21},(_,i)=>i+1);
       return {assembly:lines.map(i=>i===21?"HLT":"CLA").join("\n"),lines,guidance:null,origins:lines.map(i=>[i,i,i])};
      }
      if(command==="translate_rtl"&&args.mode==="auto")return {assembly:"ORG 100\nCLA\nORG 200\nHEX 0005\nEND",lines:[4],guidance:null,program:{entry:256,words:2,data_words:1},origins:[[4,2,2]]};
      if(command==="translate_rtl")return {assembly:"CLA\nINC\nSTA 200",lines:[2,2,2],guidance:"MANO_SEQUENCE_STORE_CLOBBERS_AC",origins:window.badOrigin?[[2,1,1],[2,2,2],[2,3,99]]:[[2,1,1],[2,2,2],[2,3,3]]};
      if(command==="translate_assembly"&&args.mode==="program")return {rtl:"MANO-PROGRAM 1\nENTRY 100\n\nWORD 100 7800\n# CLA\nT0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\nT2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\nD7 I' T3: AC ← 0, SC ← 0\n\nDATA 200 0005\nEND-PROGRAM",lines:[2],data_words:0,symbolic:true,layout_omitted:false,program:{entry:256,words:2,data_words:1},origins:[[2,4,9]]};
      if(command==="translate_assembly")return {rtl:"# CLA\nAC ← 0\n\n# HLT\nS ← 0\n\n# notice",lines:[2,3],data_words:0,symbolic:false,layout_omitted:false,origins:[[2,1,2],[3,4,5]]};
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    const select=async id=>get(id).evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd));
    await page.goto(url);await get("nav-rtl").click();
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    const anchored="M[200] ← 1 // "+" ".repeat(210)+"FaR-class-origin";
    const source="# فارسی\n"+anchored;
    await get("rtl-source").fill(source);await get("rtl-mode").selectOption("guided");await get("rtl-convert").click();
    await get("rtl-origins").locator("summary").click();
    await get("rtl-origin-row-3").waitFor();
    assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),3);
    await get("rtl-origin-source-2").click();assert.equal(await select("rtl-source"),anchored);
    await get("rtl-origin-output-3").click();assert.equal(await select("rtl-output"),"STA 200");
    const previousOrigin=get("rtl-origin-previous-instruction"),nextOrigin=get("rtl-origin-next-instruction");
    await previousOrigin.press("Enter");assert.equal(await get("rtl-origin-row-2").getAttribute("data-selected"),"true");
    await nextOrigin.press("Enter");assert.equal(await get("rtl-origin-row-3").getAttribute("data-selected"),"true");
    assert.equal(await nextOrigin.evaluate(el=>document.activeElement===el),true,"reaching the final origin must retain the keyboard");
    assert.equal(await nextOrigin.getAttribute("aria-disabled"),"true");
    await page.keyboard.press("Enter");
    assert.equal(await get("rtl-origin-row-3").getAttribute("data-selected"),"true","the disabled boundary must not act");
    await previousOrigin.press("Enter");await previousOrigin.press("Enter");
    assert.equal(await previousOrigin.evaluate(el=>document.activeElement===el),true);
    assert.equal(await previousOrigin.getAttribute("aria-disabled"),"true");
    assert.equal(await get("rtl-origin-selected").getByRole("status").innerText(),"#1 / 3");
    assert.match(await get("rtl-origin-metrics").innerText(),/3 \/ 3/);
    await get("rtl-origin-search").fill("far-class-origin");
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-origin-source-3"] code')?.textContent?.includes("FaR-class-origin"));
    assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),3);
    await get("rtl-origin-search").press("Escape");
    assert.equal(await get("rtl-origin-search").inputValue(),"");
    await get("rtl-editor-toggle").click();
    await page.locator('[data-testid="rtl-monaco"][data-ready="true"]').waitFor();
    await get("rtl-origin-source-1").click();
    await get("rtl-editor-toggle").click();
    assert.equal(await select("rtl-source"),anchored);
    await get("rtl-origin-search").fill("o:2");await page.waitForFunction(()=>document.querySelectorAll('[data-testid^="rtl-origin-row-"]').length===1);assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),1);
    await get("rtl-origin-search").fill(lang==="fa"?"s:۲":"s:2");await get("rtl-origin-row-3").waitFor();assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),3);
    await get("rtl-origin-search").fill(lang==="fa"?"o:٢–٣":"o:2–3");
    await get("rtl-origin-row-1").waitFor({state:"detached"});
    assert.equal(await get("rtl-origin-row-2").count(),1);
    assert.match(await get("rtl-origin-search-status").textContent(),lang==="fa"?/۲/:/2 instructions/);
    await get("rtl-origin-search").press("Escape");await get("rtl-origin-row-1").waitFor();
    assert.equal(await get("rtl-origin-search").inputValue(),"");
    assert.equal(await get("rtl-origin-search").evaluate(el=>document.activeElement===el),true);

    await page.setViewportSize({width:520,height:768});
    assert.equal(await get("rtl-origins").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await get("rtl-source").fill(source+"\n");assert.equal(await get("rtl-origins").count(),0);
    await page.evaluate(()=>window.badOrigin=true);await get("rtl-convert").click();await get("rtl-error").waitFor();
    assert.equal(await get("rtl-origins").count(),0);assert.equal(await get("rtl-output").inputValue(),"");
    await get("direction-reverse").click();await get("reverse-source").fill("# comment\nCLA\nHLT");await get("reverse-convert").click();
    await get("reverse-origins").locator("summary").click();await get("reverse-origin-output-2").click();
    assert.equal(await select("reverse-output"),"# HLT\nS ← 0");
    await get("reverse-origin-source-1").click();assert.equal(await select("reverse-source"),"CLA");
    const reverseNext=get("reverse-origin-next-instruction");
    await reverseNext.press("Enter");
    assert.equal(await reverseNext.evaluate(el=>document.activeElement===el),true,"reverse explorer also retains keyboard focus");
    assert.equal(await reverseNext.getAttribute("aria-disabled"),"true");
    await page.keyboard.press("Enter");
    assert.equal(await get("reverse-origin-row-2").getAttribute("data-selected"),"true");
    await get("reverse-origin-search").fill("S ← 0");
    await get("reverse-origin-row-1").waitFor({state:"detached"});
    assert.equal(await get("reverse-origin-row-2").count(),1);
    assert.match(await get("reverse-origin-output-2").innerText(),/S ← 0/);
    assert.equal(await get("reverse-origin-output-match-2").getAttribute("data-line"),"5");
    await get("reverse-origin-output-2").press("Enter");
    assert.equal(await select("reverse-output"),"# HLT\nS ← 0","search still selects the complete native block");
    const previousOutput=await get("reverse-output").inputValue();
    const previousSource=await get("reverse-source").inputValue();
    await get("nav-home").press("Enter");
    const open=get("home-project-open"),cancel=get("home-project-cancel");
    const chooser=page.waitForEvent("filechooser");
    await open.press("Enter");
    await (await chooser).setFiles({name:"classroom-rejected.mano",mimeType:"application/json",buffer:Buffer.from("{}")});
    await page.waitForFunction(()=>typeof window.rejectClassroomRead==="function");
    await page.keyboard.press("Tab");
    assert.equal(await cancel.evaluate(el=>document.activeElement===el),true);
    await page.evaluate(()=>window.rejectClassroomRead());
    await page.waitForFunction(()=>document.querySelector('[data-testid="home-project-status"]')?.getAttribute("data-state")==="invalid");
    assert.equal(await open.evaluate(el=>document.activeElement===el),true);
    await get("nav-rtl").press("Enter");
    assert.equal(await get("reverse-source").inputValue(),previousSource);
    assert.equal(await get("reverse-output").inputValue(),previousOutput);
    assert.equal(await get("reverse-origin-search").inputValue(),"S ← 0");
    await get("reverse-origin-output-2").press("Enter");
    assert.equal(await select("reverse-output"),"# HLT\nS ← 0","failed Home read did not replace the searchable verified block");
    await get("reverse-origin-search").fill(lang==="fa"?"o:۳–٤":"o:3–4");
    await get("reverse-origin-row-1").waitFor({state:"detached"});
    assert.equal(await get("reverse-origin-row-2").count(),1);
    await get("reverse-origin-clear").click();await get("reverse-origin-row-1").waitFor();
    assert.equal(await get("reverse-origin-search").evaluate(el=>document.activeElement===el),true);
    await get("reverse-origin-search").fill("notice");
    await get("reverse-origin-row-1").waitFor({state:"detached"});
    assert.equal(await get("reverse-origin-list").locator("[data-testid^=reverse-origin-row-]").count(),0);
    await get("reverse-origin-search").fill("o:7");await get("reverse-origin-row-1").waitFor({state:"detached"});assert.equal(await get("reverse-origin-list").locator("[data-testid^=reverse-origin-row-]").count(),0);
    await get("reverse-source").fill("ORG 100\nCLA\nORG 200\nHEX 0005\nEND");assert.equal(await get("reverse-origins").count(),0);
    await get("reverse-mode").selectOption("program");await get("reverse-convert").click();
    await get("reverse-origins").locator("summary").click();
    await get("reverse-origin-output-1").click();
    const block=await select("reverse-output");
    assert.ok(block.startsWith("WORD 100 7800\n# CLA"));assert.ok(block.endsWith("AC ← 0, SC ← 0"));assert.ok(!block.includes("DATA 200"));
    const program=await get("reverse-output").inputValue();
    await get("direction-forward").click();await get("rtl-source").fill(program);
    await get("rtl-mode").selectOption("auto");await get("rtl-convert").click();
    // Program source anchor in this fixture is its WORD declaration (row 4).
    await get("rtl-origins").locator("summary").click();await get("rtl-origin-output-1").click();
    assert.equal(await select("rtl-output"),"CLA");
    await get("rtl-origin-gaps").locator("summary").click();
    await get("rtl-origin-gap-3").click();assert.equal(await select("rtl-output"),"ORG 200\nHEX 0005\nEND");
    await get("rtl-origin-search").fill("o:4");await get("rtl-origin-row-1").waitFor({state:"detached"});assert.equal(await get("rtl-origin-list").locator("[data-testid^=rtl-origin-row-]").count(),0);
    await get("rtl-source").fill(Array(20).fill("AC ← 0").concat("S ← 0 // page fixture").join("\n"));
    await get("rtl-convert").press("Enter");
    await get("rtl-origins").locator("summary").click();
    const nextPage=get("rtl-origin-next"),previousPage=get("rtl-origin-prev"),pageStatus=get("rtl-origin-page");
    await nextPage.press("Enter");
    await get("rtl-origin-row-21").waitFor();
    assert.equal(await nextPage.evaluate(el=>document.activeElement===el),true);
    assert.equal(await nextPage.getAttribute("aria-disabled"),"true");
    assert.match(await pageStatus.innerText(),/2 \/ 2/);
    await page.keyboard.press("Enter");
    assert.equal(await get("rtl-origin-row-21").isVisible(),true);
    await previousPage.press("Enter");
    assert.equal(await previousPage.evaluate(el=>document.activeElement===el),true);
    assert.equal(await previousPage.getAttribute("aria-disabled"),"true");
    assert.match(await pageStatus.innerText(),/1 \/ 2/);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Far-away origin and diagnostic jumps reveal the selected text through soft wrapping",async()=>{
 const url="http://127.0.0.1:4398";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4398","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  const rtl=["AC ← 0"+" // "+"padding with tabs\t and فارسی ".repeat(480),...Array(36).fill(""),"S ← 0 // far-end"].join("\n");
  const asm=["CLA",...Array(36).fill("# fixture"),"HLT"].join("\n");
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:520,height:790}});
   try{
    await page.addInitScript(({lang,asm,rtl})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.rejectRtl=false;window.unresolvedRtl=false;
     window.__TAURI__={core:{invoke:async(command)=>{
      if(command==="translate_assembly")return {rtl,lines:[1,38],data_words:0,symbolic:false,layout_omitted:false,origins:[[1,1,1],[38,38,38]]};
      if(command!=="translate_rtl")return {};
      if(window.rejectRtl)throw {line:38,column:1,code:"RTL_UNSUPPORTED",message:"Unsupported input"};
      return {assembly:window.unresolvedRtl?asm.replace("HLT","LDA X"):asm,lines:[1,38],guidance:null,origins:[[1,1,1],[38,38,38]]};
     }}};
    },{lang,asm,rtl});
    const get=id=>page.getByTestId(id);
    const source=get("rtl-source"),output=get("rtl-output");
    const selection=el=>el.evaluate(n=>({top:n.scrollTop,first:n.selectionStart,text:n.value.slice(n.selectionStart,n.selectionEnd),value:n.value}));
    const scrollFirst=el=>el.evaluate(n=>{n.setSelectionRange(0,0);n.scrollTop=0;});
    await page.goto(url);await get("nav-rtl").click();
    if(!await source.isVisible())await get("rtl-editor-toggle").click();
    await source.fill(rtl);await get("rtl-convert").click();
    await get("rtl-origins").locator("summary").click();
    await scrollFirst(source);await get("rtl-origin-source-2").press("Enter");
    let value=await selection(source);
    assert.equal(value.text,"S ← 0 // far-end");
    assert.equal(value.value,rtl);
    assert.ok(value.top>1500,"wrapped source lines must actually scroll into view");
    await get("rtl-origin-source-1").press("Enter");
    value=await selection(source);
    assert.ok(value.top<60,"jumping back to the first wrapped line reveals its start");
    assert.equal(value.first,0);
    await scrollFirst(output);await get("rtl-origin-output-2").press("Enter");
    value=await selection(output);
    assert.equal(value.text,"HLT");assert.equal(value.value,asm);
    assert.ok(value.top>300,"the read-only output must reveal the selected instruction");
    await page.evaluate(()=>window.rejectRtl=true);
    await get("rtl-convert").click();await scrollFirst(source);await get("rtl-error").press("Enter");
    value=await selection(source);
    assert.ok(value.top>1500,"late diagnostic must reveal its exact character");
    assert.equal(value.text,"S");assert.equal(value.value,rtl);
    await page.evaluate(()=>{window.rejectRtl=false;window.unresolvedRtl=true;});
    await get("rtl-convert").click();await scrollFirst(output);await get("rtl-unresolved-jump").press("Enter");
    value=await selection(output);
    assert.ok(value.top>300,"the first unresolved operand must be visible");
    assert.equal(value.text,"X");
    await get("direction-reverse").click();
    const reverseSource=get("reverse-source"), reverseOutput=get("reverse-output");
    await reverseSource.fill(asm);await get("reverse-convert").click();
    await get("reverse-origins").locator("summary").click();
    await scrollFirst(reverseOutput);await get("reverse-origin-output-2").press("Enter");
    value=await selection(reverseOutput);
    assert.ok(value.top>1500,"the wrapped reverse output must reveal its exact block");
    assert.equal(value.text,"S ← 0 // far-end");assert.equal(value.value,rtl);
    await scrollFirst(reverseSource);await get("reverse-origin-source-2").press("Enter");
    value=await selection(reverseSource);
    assert.ok(value.top>300);
    assert.equal(value.text,"HLT");assert.equal(value.value,asm);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("All translator gaps are reachable with bounded pages and localized row search",async()=>{
 const url="http://127.0.0.1:4398";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4398","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  const lines=Array.from({length:45},(_,i)=>i+1);
  const origins=lines.map(n=>[n,2*n,2*n]);
  const assembly=lines.flatMap(n=>["# unmapped "+n,"CLA"]).join("\n")+"\n# last gap";
  const rtl=lines.flatMap(n=>["# unmapped "+n,"AC ← 0"]).join("\n")+"\n# last gap";
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:520,height:790}});
   try{
    await page.addInitScript(({lang,lines,origins,assembly,rtl})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command)=>{
      if(command==="translate_rtl")return {assembly,lines,guidance:null,origins};
      if(command==="translate_assembly")return {rtl,lines,data_words:0,symbolic:false,layout_omitted:false,origins};
      return {};
     }}};
    },{lang,lines,origins,assembly,rtl});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    for(const id of ["rtl","reverse"]){
     if(id==="reverse")await get("direction-reverse").click();
     await get(id+"-source").fill(Array(45).fill(id==="rtl"?"AC ← 0":"CLA").join("\n"));
     await get(id+"-convert").click();
     await get(id+"-origins").locator("summary").first().click();
     await get(id+"-origin-gaps").locator("summary").click();
     const search=get(id+"-gap-search"),next=get(id+"-gap-next"),prev=get(id+"-gap-prev");
     assert.match(await get(id+"-gap-page").textContent(),/1 \/ 3 · 46 \/ 46/);
     assert.equal(await get(id+"-gap-results").getByRole("button").count(),20);
     await next.press("Enter");await next.press("Enter");
     assert.match(await get(id+"-gap-page").textContent(),/3 \/ 3/);
     assert.equal(await next.getAttribute("aria-disabled"),"true");
     assert.equal(await next.evaluate(el=>document.activeElement===el),true);
     assert.equal(await get(id+"-gap-results").getByRole("button").count(),6);
     await get(id+"-origin-gap-91").click();
     assert.equal(await get(id+"-output").evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"# last gap");
     await search.fill(lang==="fa"?"۸۷–٩١":"87–91");
     assert.equal(await get(id+"-gap-results").getByRole("button").count(),3);
     await search.fill("90");assert.equal(await get(id+"-gap-results").getByRole("button").count(),0);
     await search.press("Escape");assert.equal(await search.inputValue(),"");
     assert.equal(await search.evaluate(el=>document.activeElement===el),true);
     assert.match(await get(id+"-gap-page").textContent(),/1 \/ 3/);
     assert.equal(await prev.getAttribute("aria-disabled"),"true");
     assert.equal(await get(id+"-origins").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    }
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
