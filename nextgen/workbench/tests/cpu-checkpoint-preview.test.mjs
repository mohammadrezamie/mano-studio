import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const port=4358,origin="http://127.0.0.1:"+port;
const file=(name,text)=>({name,mimeType:"application/json",buffer:Buffer.from(text)});
const fixture=async name=>file(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));

test("Qt CPU checkpoint inspection preserves actual saved memory, source and the current draft",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const live=await fixture("qt-cpu-edited-memory.mano"), halt=await fixture("qt-cpu-halted.mano");
  const original=JSON.parse(live.buffer);
  for(const [language,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}}),errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin&&route.request().method()==="GET")return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();page.setDefaultTimeout(4000);page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",lang);},language);
   const get=id=>page.getByTestId(id);
   await page.goto(origin);await get("nav-cpu").click();await get("cpu-source").fill("INC\nHLT");await get("nav-home").click();
   const open=input=>get("home-project-input").setInputFiles(input), preview=get("cpu-checkpoint-preview");
   const stored=(addr)=>preview.locator('tr[data-address="'+addr+'"]');
   await open(live);await preview.waitFor();
   const heading=preview.getByRole("heading",{level:2});
   assert.equal(await heading.evaluate(el=>document.activeElement===el),true);
   assert.equal(await get("cpu-checkpoint-pc").textContent(),"101");
   assert.equal(await get("cpu-checkpoint-ac").textContent(),"0005");
   assert.equal(await get("cpu-checkpoint-inpr").textContent(),"9E");
   assert.equal(await get("cpu-checkpoint-steps").textContent(),"1");
   assert.equal(await stored("103").getAttribute("data-breakpoint"),"true");
   assert.equal(await preview.locator("tbody tr").count(),16);
   const picked=get("cpu-checkpoint-selected-word"), toPc=get("cpu-checkpoint-jump-pc");
   const nextStop=get("cpu-checkpoint-next-breakpoint"),prevStop=get("cpu-checkpoint-prev-breakpoint");
   const assertSelected=async(address,word)=>{
    assert.equal(await picked.getAttribute("data-address"),address);
    assert.equal(await picked.getAttribute("data-word"),word);
    assert.equal(await stored(address).getAttribute("data-inspected"),"true");
    assert.equal(await preview.locator('tr[data-inspected="true"]').count(),1);
   };
   await assertSelected("101","1201");
   assert.equal(await prevStop.getAttribute("aria-disabled"),"true");
   await nextStop.press("Enter");
   await assertSelected("103","7001");
   assert.equal(await nextStop.evaluate(button=>document.activeElement===button),true);
   await nextStop.press("Enter");
   await assertSelected("FFF","7001");
   assert.equal(await nextStop.getAttribute("aria-disabled"),"true");
   await nextStop.press("Enter"); // No wraparound or lost keyboard focus at the top.
   await assertSelected("FFF","7001");
   assert.equal(await nextStop.evaluate(button=>document.activeElement===button),true);
   await prevStop.press("Enter");
   await assertSelected("103","7001");
   await toPc.press("Enter");
   await assertSelected("101","1201");
   await get("cpu-checkpoint-memory-next").click();
   await assertSelected("110","0000");
   await get("cpu-checkpoint-memory-prev").click();
   await assertSelected("100","2200");
   await get("cpu-checkpoint-memory-address").fill(language==="fa"?"۲۰۲":"202");
   await get("cpu-checkpoint-memory-address").press("Enter");
   await assertSelected("202","0000");
   await get("cpu-checkpoint-memory-address").fill(language==="fa"?"۲۰۱":"201");
   await get("cpu-checkpoint-memory-address").press("Enter");
   await assertSelected("201","0007");
   const wordCell=stored("201").locator("td").first();
   assert.equal(await wordCell.textContent(),"0007");
   for(const digits of [stored("201").locator("th code"),wordCell.locator("code")]){
    assert.equal(await digits.evaluate(code=>{
     const range=document.createRange();range.selectNodeContents(code);
     return new Set([...range.getClientRects()].filter(rect=>rect.width>0).map(rect=>rect.top)).size;
    }),1,"a hexadecimal address or word must not wrap between digits");
   }
   assert.equal(await stored("202").locator("td").first().textContent(),"0000");
   await get("cpu-checkpoint-memory-address").fill("FFF");await get("cpu-checkpoint-memory-address").press("Enter");
   assert.equal(await stored("FFF").locator("td").first().textContent(),"7001");
   assert.equal(await stored("FFF").getAttribute("data-breakpoint"),"true");
   assert.equal(await get("cpu-checkpoint-memory-next").isDisabled(),true);
   await get("cpu-checkpoint-memory-address").fill("1000");
   await assertSelected("FFF","7001");
   await get("cpu-checkpoint-memory-address").press("Enter");
   await get("cpu-checkpoint-memory-error").waitFor();await assertSelected("FFF","7001");
   await get("cpu-checkpoint-source-toggle").click();
   assert.equal(await get("cpu-checkpoint-source").textContent(),original.payload.source);
   assert.equal(await get("cpu-checkpoint-source").getAttribute("dir"),"ltr");
   assert.equal(await preview.getByRole("button",{name:/^Run$|^Resume$|^اجرا$/}).count(),0);
   assert.equal(await preview.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
   await get("cpu-checkpoint-source").press("Escape");
   assert.equal(await preview.count(),0);assert.equal(await get("home-project-open").evaluate(e=>document.activeElement===e),true);
   await open(halt);await preview.waitFor();assert.equal(await get("cpu-checkpoint-status").getAttribute("data-halted"),"true");
   const noStops=structuredClone(original);noStops.payload.breakpoints=[];
   await open(file("no-stops.mano",JSON.stringify(noStops)));await preview.getByText("no-stops.mano",{exact:true}).waitFor();
   await assertSelected("101","1201");
   assert.equal(await prevStop.getAttribute("aria-disabled"),"true");
   assert.equal(await nextStop.getAttribute("aria-disabled"),"true");
   await prevStop.press("Enter");await assertSelected("101","1201");
   const unordered=structuredClone(original);unordered.payload.breakpoints=[0xFFF,0x103,0,0x101,0x202];
   await open(file("unsorted-stops.mano",JSON.stringify(unordered)));await preview.getByText("unsorted-stops.mano",{exact:true}).waitFor();
   await nextStop.press("Enter");await assertSelected("103","7001");
   await nextStop.press("Enter");await assertSelected("202","0000");
   await prevStop.press("Enter");await assertSelected("103","7001");
   await prevStop.press("Enter");await assertSelected("101","1201");
   await prevStop.press("Enter");await assertSelected("000","0000");
   assert.equal(await prevStop.getAttribute("aria-disabled"),"true");
   for(const name of ["qt-label-i.mano","qt-label-x.mano","qt-data-only.mano","qt-long-label.mano"]){
    await open(await fixture(name));await preview.getByText(name,{exact:true}).waitFor();
    await get("cpu-checkpoint-source-toggle").click();assert.match(await get("cpu-checkpoint-source").textContent(),/ORG 100/);
   }
   const escaped=structuredClone(original);
   escaped.payload.source="HLT\n;"+String.fromCharCode(1).repeat(180_000);
   const large=file("escaped-source.mano",JSON.stringify(escaped));
   assert(large.buffer.length>1024*1024&&large.buffer.length<2_000_000);
   await open(large);await preview.getByText("escaped-source.mano",{exact:true}).waitFor();
   assert.equal(await preview.locator("bdi").textContent(),"escaped-source.mano");
   assert.equal(await get("cpu-checkpoint-pc").textContent(),"101");
   const invalids=[
    [file("wrong.json",live.buffer),"unsupported"],
    ...[
     o=>o.payload.memory.push(o.payload.memory[0]), o=>o.payload.memory.push([0,0]),
     o=>o.payload.memory.push([4096,1]),o=>o.payload.memory.push([0,65536]),
     o=>o.payload.registers.SC=1,o=>o.payload.registers.AC=true,o=>o.payload.registers.HALTED=0,
     o=>o.payload.registers.PC=0x1000,o=>o.payload.registers.INPR=0x100,
     o=>o.payload.breakpoints.push(o.payload.breakpoints[0]),o=>o.payload.steps=10001,
     o=>o.payload.source="\ud800",o=>o.payload.source="A".repeat(500001),
    ].map((mutate,i)=>{const u=structuredClone(original);mutate(u);return [file("bad-"+i+".mano",JSON.stringify(u)),"invalid"];}),
    [file("numeric-class.mano",live.buffer.toString().replace('"steps": 1','"steps": 1.0')),"invalid"],
    [file("duplicate-key.mano",live.buffer.toString().replace('"PC": 257','"PC": 256, "PC": 257')),"invalid"],
   ];
   for(const [bad,state] of invalids){
    await open(bad);
    await page.locator('[data-testid="home-project-status"][data-state="'+state+'"]').waitFor();
    assert.equal(await preview.locator("bdi").textContent(),"escaped-source.mano","rejected content must not replace the prior valid preview");
    assert.equal(await get("cpu-checkpoint-pc").textContent(),"101");
   }
   await get("nav-cpu").click();assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Saved Qt Assembly can be recovered exactly without running or replacing the draft",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const original=JSON.parse((await fixture("qt-cpu-edited-memory.mano")).buffer);
  const source="; یادداشت\r\n"+original.payload.source;
  const input=file("نمونه‌برنامه.mano",JSON.stringify({...original,payload:{...original.payload,source}}));
  for(const [language,width] of [["en",1280],["fa",390]]){
   for(const desktop of [false,true]){
    const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
    const page=await context.newPage();page.setDefaultTimeout(2200);
    const get=id=>page.getByTestId(id);
    const errors=[],egress=[];
    page.on("pageerror",error=>errors.push(error.message));
    await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
    await page.addInitScript(({language,desktop})=>{
     localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);
     if(!desktop)return;
     window.checkpointSaves=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="save_export_file")return {};
      window.checkpointSaves.push(args);
      if(window.checkpointSaves.length===1)return new Promise(resolve=>{window.finishCheckpointSave=()=>resolve(null);});
      if(window.checkpointSaves.length===4)return new Promise(resolve=>{window.finishOldCheckpointSave=()=>resolve("old.asm");});
      if(window.checkpointSaves.length===2)throw Error("DISPOSABLE_SAVE_FAILURE");
      return args.fileName;
     }}};
    },{language,desktop});
    await page.goto(origin);await get("nav-cpu").click();await get("cpu-source").fill("INC\nHLT");await get("nav-home").click();
    await get("home-project-input").setInputFiles(input);
    await get("cpu-checkpoint-preview").waitFor();
    assert.equal(await get("cpu-checkpoint-save-source").count(),0);
    await get("cpu-checkpoint-source-toggle").click();
    const button=get("cpu-checkpoint-save-source"),status=get("cpu-checkpoint-save-status");
    await button.waitFor();
    if(desktop){
     await button.focus();
     await page.keyboard.press("Enter");
     assert.equal(await button.isDisabled(),true);
     assert.deepEqual(await page.evaluate(()=>window.checkpointSaves),[{content:source,fileName:"نمونه‌برنامه-recovered.asm",format:"asm"}]);
     await page.evaluate(()=>window.finishCheckpointSave());
     await status.filter({hasText:language==="fa"?/لغو/:/cancelled/}).waitFor();
     assert.equal(await button.evaluate(el=>document.activeElement===el),true,"Cancelled native checkpoint download lost keyboard focus");
     await page.keyboard.press("Enter");
     await status.filter({hasText:language==="fa"?/خطا/:/could not be saved/}).waitFor();
     assert.equal(await button.evaluate(el=>document.activeElement===el),true);
     await page.keyboard.press("Enter");
     await status.filter({hasText:/نمونه‌برنامه-recovered\.asm/}).waitFor();
     assert.equal((await page.evaluate(()=>window.checkpointSaves)).length,3);
     assert.equal(await button.evaluate(el=>document.activeElement===el),true);
     await page.keyboard.press("Enter");
     await page.waitForFunction(()=>typeof window.finishOldCheckpointSave==="function");
     await get("cpu-checkpoint-source-toggle").focus();
     await page.keyboard.press("Escape");
     assert.equal(await get("cpu-checkpoint-preview").count(),0);
     await get("home-project-input").setInputFiles(file("second.mano",JSON.stringify(original)));
     await get("cpu-checkpoint-preview").getByText("second.mano",{exact:true}).waitFor();
     await get("cpu-checkpoint-source-toggle").click();
     await get("cpu-checkpoint-memory-address").focus();
     await page.evaluate(()=>window.finishOldCheckpointSave());
     assert.equal(await status.textContent(),"");
     assert.equal(await get("cpu-checkpoint-memory-address").evaluate(el=>document.activeElement===el),true);
     await get("home-project-input").setInputFiles(input);
     await get("cpu-checkpoint-preview").getByText("نمونه‌برنامه.mano",{exact:true}).waitFor();
     await get("cpu-checkpoint-source-toggle").click();
    }else{
     const pending=page.waitForEvent("download");
     await button.click();
     const saved=await pending;
     assert.match(saved.suggestedFilename(),/^نمونه[‌_]برنامه-recovered\.asm$/u);
     assert.deepEqual(await readFile(await saved.path()),Buffer.from(source,"utf8"));
    }
    assert.equal(await get("cpu-checkpoint-source").textContent(),source);
    assert.deepEqual(input.buffer,Buffer.from(JSON.stringify({...original,payload:{...original.payload,source}})));
    const binary=structuredClone(original);binary.payload.source="HLT\u0000";
    await get("home-project-input").setInputFiles(file("binary-legacy.mano",JSON.stringify(binary)));
    await get("cpu-checkpoint-preview").getByText("binary-legacy.mano",{exact:true}).waitFor();
    await get("cpu-checkpoint-source-toggle").click();
    assert.equal(await button.isDisabled(),true);
    await get("cpu-checkpoint-source-blocked").waitFor();
    await get("nav-cpu").click();assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
    await context.close();
   }
  }
 }finally{await browser?.close();server.kill();}
});
