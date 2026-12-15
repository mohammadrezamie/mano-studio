import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

test("Long recorded CPU histories keep bounded pages and reach exact rows in both locales",async()=>{
 const url="http://127.0.0.1:4279";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4279","--strictPort"],{stdio:"ignore"});
 const fixture=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8")).halt;
 // Keep 161 synthetic instruction rows and 322 bus rows inside the actual
 // 512-clock capture contract. This fixture exercises paging, not emulation.
 const count=483,frames=Array.from({length:count},(_,i)=>{
  const phase=i%3,marker=i===97||i===385;
  return {...fixture.frames[phase],registers:{...fixture.frames[phase].registers,sc:(i+1)%3},source_line:phase===1?2:null,
   memory_read:phase===1?[marker?0xfff:0x100,i]:null,memory_write:phase===1?[marker?0xfff:0x300,i+1]:null};
 });
 const trace={...fixture,stop:"LIMIT",frames,device_events:[]};
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:850}:{width:1100,height:850}});
   try{
    await page.addInitScript(({lang,trace})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.cpuHistoryCalls=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{if(command==="trace_cpu"){window.cpuHistoryCalls.push(args);return trace;}return {};}}};
    },{lang,trace});
    const get=id=>page.getByTestId(id);
    const clock=n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n+" / "),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("BUN 100");await get("cpu-limit").selectOption("512");
    await get("cpu-run").click();await clock(0);
    const instructions=get("cpu-instruction-row"), oldEvents=get("cpu-debugger").locator("details").nth(1).locator("tbody tr");
    assert.equal(await instructions.count(),64,"The initially visible instruction history must render one bounded page");
    assert.equal(await oldEvents.count(),0,"A closed event disclosure must not render hidden rows");
    const pageButton=get("cpu-instruction-history-next"), display=get("cpu-instruction-history-page");
    assert.match(await display.innerText(),/1–64 \/ 161/);
    await pageButton.press("Enter");assert.match(await display.innerText(),/65–128 \/ 161/);
    assert(await pageButton.evaluate(el=>el===document.activeElement));
    await instructions.first().getByRole("button").press("Enter");await clock(195);
    assert.equal(await instructions.locator("xpath=self::tr[@data-current='true']").count(),1);
    await get("cpu-last").click();await clock(count);
    await get("cpu-instruction-history-locate").press("Enter");
    assert.match(await display.innerText(),/129–161 \/ 161/);
    assert.equal(await instructions.count(),33);
    const instructionWindow=get("cpu-instruction-history").getByRole("region");
    assert(await instructionWindow.evaluate(el=>{
     const row=el.querySelector('tr[data-current="true"]');
     const frame=el.getBoundingClientRect(), selected=row?.getBoundingClientRect();
     return selected&&selected.bottom<=frame.bottom+2&&selected.top>=frame.top;
    }),"The selected row must actually appear in the scroll viewport");
    assert(await instructionWindow.evaluate(el=>el.getBoundingClientRect().width<=window.innerWidth));

    assert(await get("cpu-instruction-history-locate").evaluate(el=>el===document.activeElement));

    await get("cpu-memory-history").locator("summary").press("Enter");
    const rows=get("cpu-memory-event-row"),memoryDisplay=get("cpu-memory-history-page");
    await rows.first().waitFor();
    assert.equal(await rows.count(),64);
    assert.equal(await get("cpu-memory-history-locate").getAttribute("aria-disabled"),"true");
    await get("cpu-break-address").fill("FFF");await get("cpu-watch-address").fill("FFF");await get("cpu-first").click();await clock(0);
    await get("cpu-next-match").click();await clock(98);await get("cpu-match-status").waitFor();
    await get("cpu-memory-history-locate").press("Enter");
    assert.match(await memoryDisplay.innerText(),/65–128 \/ 322/);
    assert.equal(await rows.locator("xpath=self::tr[@data-current='true']").count(),2,"Both bus records share the selected clock");
    assert.equal(await rows.first().getByRole("button").textContent(),"98");
    await get("cpu-next-match").click();await clock(386);
    await get("cpu-memory-history-locate").press("Enter");
    assert.match(await memoryDisplay.innerText(),/257–320 \/ 322/);
    await get("cpu-memory-history-next").press("Enter");
    assert.match(await memoryDisplay.innerText(),/321–322 \/ 322/);assert.equal(await rows.count(),2);
    assert.equal(await get("cpu-memory-history-next").getAttribute("aria-disabled"),"true");
    await get("cpu-memory-history").locator("summary").press("Enter");
    await rows.first().waitFor({state:"detached"});
    assert.equal(await rows.count(),0);
    assert.deepEqual(await page.evaluate(()=>window.cpuHistoryCalls),[{source:"BUN 100",limit:512}],"History navigation must not execute the CPU again");
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Keyboard replay keeps the initiating control at a clock, instruction or marker boundary",async()=>{
 const url="http://127.0.0.1:4286";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4286","--strictPort"],{stdio:"ignore"});
 const fixture=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8")).limit;
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:lang==="fa"?{width:390,height:850}:{width:1100,height:850}});
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.replayRequests=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{if(command==="trace_cpu"){window.replayRequests.push(args);return fixture;}return {};}}};
    },{lang,fixture});
    const get=id=>page.getByTestId(id),clock=n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n+" / "),n);
    const held=async(id,label)=>assert(await get(id).evaluate(el=>el===document.activeElement),label);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("BUN 000");await get("cpu-limit").selectOption("32");
    await get("cpu-run").click();await clock(0);
    await get("cpu-next").press("Enter");await clock(1);
    await get("cpu-first").press("Enter");await clock(0);
    await held("cpu-first","Going to the first recorded clock must not lose keyboard focus");
    assert.equal(await get("cpu-first").getAttribute("aria-disabled"),"true");
    const slider=page.getByRole("slider",{name:lang==="fa"?"انتخاب چرخه":"Choose clock",exact:true});
    await slider.press("End");await clock(32);
    assert.equal(await slider.getAttribute("aria-valuetext"),lang==="fa"?"چرخهٔ ۳۲ از ۳۲، T1":"Clock 32 of 32, T1");
    assert.equal(await get("cpu-instruction-row").locator("button[aria-current=step]").count(),1);
    await get("cpu-prev").press("Enter");await clock(31);
    await get("cpu-next").press("Enter");await clock(32);
    await held("cpu-next","The next clock control retains its place at the final clock");
    assert.equal(await get("cpu-next").getAttribute("aria-disabled"),"true");
    await page.keyboard.press("Space");await clock(32);
    await get("cpu-prev-instruction").press("Enter");await clock(30);
    await get("cpu-next-instruction").press("Enter");await clock(32);
    await held("cpu-next-instruction","The last instruction boundary must not strand the keyboard");
    assert.equal(await get("cpu-next-instruction").getAttribute("aria-disabled"),"true");
    await get("cpu-break-address").fill("000");await get("cpu-first").press("Enter");await clock(0);
    await get("cpu-next-match").press("Enter");await clock(2);
    await get("cpu-prev-match").press("Enter");await clock(2);
    await held("cpu-prev-match","Unavailable previous match remains an inert keyboard target");
    assert.equal(await get("cpu-prev-match").getAttribute("aria-disabled"),"true");
    await get("cpu-prev").press("Enter");await clock(1);
    await get("cpu-prev").press("Space");await clock(0);
    await held("cpu-prev","The preceding clock control stays focused at clock zero");
    assert.deepEqual(await page.evaluate(()=>window.replayRequests),[{source:"BUN 000",limit:32}]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
