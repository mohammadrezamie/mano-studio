import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";

const fixture=JSON.parse(readFileSync(new URL("./fixtures/reverse-output-recovery.json",import.meta.url),"utf8"));
const serverPort=4342;

test("Reverse conversion reports new fidelity losses and explicitly retries without sacrificing the previous result", async()=>{
 const url="http://127.0.0.1:"+serverPort;
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(serverPort),"--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){
   if(server.exitCode!==null)throw Error("Preview server stopped");
   try{if((await fetch(url)).ok)break;}catch{}
   await new Promise(resolve=>setTimeout(resolve,150));
  }
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:900,height:750}});
   page.setDefaultTimeout(5000);
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.reverseRequests=[];window.savedOutputs=[];window.clipboardOutputs=[];
     Object.defineProperty(navigator,"clipboard",{value:{writeText:async content=>{window.clipboardOutputs.push(content);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="save_export_file"){
       window.savedOutputs.push(args.content);
       if(window.deferExport)return await new Promise(resolve=>{window.finishReviewExport=()=>resolve("older-snapshot.rtl");});
       return "review.rtl";
      }
      if(command!=="translate_assembly")return {};
      window.reverseRequests.push({source:args.source,mode:args.mode});
      const result=Object.values(fixture).find(item=>item.source===args.source)?.results[args.mode];
      if(!result)throw Error("Unexpected Assembly or mode");
      if(window.deferRecovery&&args.mode==="addressed"){
       return await new Promise((ok,no)=>{
        window.resolveRecovery=()=>ok(result);
        window.rejectRecovery=()=>no({line:1,column:1,code:"ASM_RTL_LIMIT",message:"Generated RTL exceeds one MiB; split the listing"});
       });
      }
      return result;
     }}};
    },{lang,fixture});
    const get=id=>page.getByTestId(id);
    const source=get("reverse-source"),output=get("reverse-output"),format=get("reverse-mode");
    const execute=async kind=>{
     await source.fill(fixture[kind].source);
     await format.selectOption("execution");
     await get("reverse-convert").click();
     await page.waitForFunction(text=>document.querySelector('[data-testid="reverse-output"]')?.value===text,fixture[kind].results.execution.rtl);
    };
    const exact=get("reverse-restore-operands"),full=get("reverse-restore-program"),warning=get("reverse-operands-note"),copy=get("reverse-copy-output");
    await page.goto(url);await get("nav-rtl").click();await get("direction-reverse").click();

    await execute("numeric");
    await warning.waitFor();
    assert.match(await warning.innerText(),/\bX\b/);
    assert.equal(await output.getAttribute("aria-describedby"),"mano-reverse-operands-note");
    assert.equal(await get("reverse-inherited-notice").count(),0);
    assert.equal(await full.count(),0);
    assert.equal(await copy.innerText(),lang==="en"?"Copy output with notes":"کپی خروجی همراه توضیحات");
    const before=await output.inputValue();
    await copy.click();await get("reverse-export").click();
    assert.equal(await page.evaluate(()=>window.clipboardOutputs.at(-1)),before+"\n");
    assert.equal(await page.evaluate(()=>window.savedOutputs.at(-1)),before+"\n");

    await page.evaluate(()=>{window.deferRecovery=true;});
    await exact.press("Enter");
    await page.waitForFunction(()=>typeof window.rejectRecovery==="function");
    assert.equal(await format.inputValue(),"execution","pending retry does not relabel old bytes");
    assert.equal(await output.inputValue(),before);
    assert.equal(await copy.isDisabled(),true);
    assert.equal(await get("reverse-transfer").isDisabled(),true);
    assert.equal(await format.evaluate(el=>document.activeElement===el),true);
    await page.evaluate(()=>window.rejectRecovery());
    await get("reverse-error").waitFor();
    assert.equal(await output.inputValue(),before);
    assert.equal(await format.inputValue(),"execution");
    assert.equal(await get("reverse-export").isEnabled(),true);
    await page.evaluate(()=>{window.deferRecovery=false;});
    await exact.press("Space");
    await warning.waitFor({state:"detached"});
    assert.equal(await format.inputValue(),"addressed");
    assert.equal(await output.inputValue(),fixture.numeric.results.addressed.rtl);
    assert.match(await output.inputValue(),/#@mano-word 2123/);
    assert.equal(await source.inputValue(),fixture.numeric.source);
    assert.equal(await copy.innerText(),lang==="en"?"Copy output":"کپی خروجی");

    await execute("numeric");
    await page.evaluate(()=>{window.deferRecovery=true;window.resolveRecovery=null;});
    await exact.press("Enter");
    await page.waitForFunction(()=>typeof window.resolveRecovery==="function");
    await source.fill(fixture.fixed.source);
    await page.evaluate(()=>{window.resolveRecovery();window.deferRecovery=false;});
    assert.equal(await output.inputValue(),"");
    assert.equal(await format.inputValue(),"execution","superseded retry cannot relabel a newer draft");

    await execute("full");
    await warning.waitFor();await get("reverse-data-note").waitFor();
    assert.equal(await output.getAttribute("aria-describedby"),"mano-reverse-operands-note mano-reverse-data-note");
    await full.press("Enter");
    await get("reverse-program-info").waitFor();
    assert.equal(await format.inputValue(),"program");
    assert.equal(await output.inputValue(),fixture.full.results.program.rtl);
    assert.equal(await source.inputValue(),fixture.full.source);
    assert.equal(await warning.count(),0);assert.equal(await get("reverse-data-note").count(),0);
    assert.equal(await page.evaluate(()=>window.reverseRequests.at(-1).source),fixture.full.source);

    await execute("fixed");
    assert.equal(await warning.count(),0);
    assert.equal(await exact.count(),0);
    assert.equal(await full.count(),0);
    await execute("inherited");
    await get("reverse-inherited-notice").waitFor();
    assert.equal(await output.getAttribute("aria-describedby"),"mano-reverse-inherited-note");
    assert.equal(await warning.count(),0,"inherited loss is not reported as a new omission");
    assert.equal(await exact.count(),0,"an already-lost operand cannot be restored by changing render mode");
    assert.equal(await copy.innerText(),lang==="en"?"Copy output with notes":"کپی خروجی همراه توضیحات");

    await execute("numeric");
    await page.evaluate(()=>{window.deferExport=true;});
    await get("reverse-export").press("Enter");
    await page.waitForFunction(()=>typeof window.finishReviewExport==="function");
    assert.equal(await exact.isDisabled(),true,"Recovery shortcut is tied to the old output while its save is pending");
    assert.equal(await get("reverse-convert").isEnabled(),true,"An older snapshot must not block an ordinary conversion");
    await source.fill(fixture.fixed.source);
    await get("reverse-convert").press("Enter");
    await page.waitForFunction(text=>document.querySelector('[data-testid="reverse-output"]')?.value===text,fixture.fixed.results.execution.rtl);
    await page.evaluate(()=>window.finishReviewExport());
    await page.waitForFunction(()=>!document.querySelector('[data-testid="reverse-export"]')?.disabled);
    assert.doesNotMatch(await get("reverse-status").innerText(),/older-snapshot\.rtl/);
    assert.equal(await output.inputValue(),fixture.fixed.results.execution.rtl);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
