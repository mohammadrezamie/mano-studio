import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";


test("CPU run flag describes the selected clock, not the trace endpoint",async()=>{
 const url="http://127.0.0.1:4255";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4255","--strictPort"],{stdio:"ignore"});
 // Responses generated from the real Rust trace function for HLT and
 // BUN 000, both with a 32-clock limit. IPC transport is simulated here.
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,traces})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.traceRequests=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="trace_cpu")return {};
      window.traceRequests.push(args);
      return traces[args.source==="HLT"?"halt":"limit"];
     }}};
    },{lang,traces});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-cpu").click();
    await get("cpu-limit").selectOption("32");
    const run=async(source,frames)=>{
     await get("cpu-source").fill(source);await get("cpu-run").click();
     await page.waitForFunction(count=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith("0 / "+count),frames);
    };
    await run("HLT",4);
    const flag=get("cpu-run-flag"),endpoint=get("cpu-trace-endpoint");
    assert.equal(await flag.count(),1,"the current run flag must be present");
    assert.equal(await flag.textContent(),"S = 1");
    assert.equal(await endpoint.textContent(),lang==="fa"?"نتیجهٔ رد اجرا: توقف HLT":"Trace outcome: Halted");
    const inspector=get("cpu-register-detail"),bits=get("cpu-register-bits");
    await inspector.locator("summary").click();
    await get("cpu-register-select").selectOption("ir");
    assert.equal(await get("cpu-register-hex").innerText(),"IR = 0000");
    assert.equal(await bits.locator("[data-bit]").count(),16);
    assert.equal(await bits.locator('[data-changed="true"]').count(),0);
    await get("cpu-next").click();
    await get("cpu-next").click();
    assert.equal(await get("cpu-register-hex").innerText(),"IR = 7001");
    assert.deepEqual(await bits.locator('[data-changed="true"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.bit)),["14","13","12","0"]);
    await get("cpu-register-select").selectOption("pc");
    assert.equal(await bits.locator("[data-bit]").count(),12);
    assert.equal(await get("cpu-register-hex").innerText(),"PC = 001");
    assert.equal(await bits.locator('[data-changed="true"]').count(),1);
    await get("cpu-register-select").selectOption("running");
    await get("cpu-last").click();
    assert.equal(await flag.textContent(),"S = 0");
    assert.equal(await bits.locator("[data-bit]").count(),1);
    assert.equal(await bits.locator('[data-changed="true"]').count(),1);
    await get("cpu-prev").click();
    assert.equal(await flag.textContent(),"S = 1");
    assert.equal(await bits.locator('[data-changed="true"]').count(),0);
    await get("cpu-first").click();
    assert.equal(await bits.locator('[data-changed="true"]').count(),0);
    assert.equal(await get("cpu-stop").textContent(),lang==="fa"?"توقف HLT":"Halted");
    await run("BUN 000",32);
    await get("cpu-last").click();
    assert.equal(await flag.textContent(),"S = 1","an incomplete trace does not halt the CPU");
    assert.equal(await endpoint.textContent(),lang==="fa"?"نتیجهٔ رد اجرا: سقف چرخه؛ اجرا کامل نشده":"Trace outcome: Clock limit reached; execution incomplete");
    assert.deepEqual(await page.evaluate(()=>window.traceRequests),[{source:"HLT",limit:32},{source:"BUN 000",limit:32}]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Assembly translator and Computer point to the exact pasted marker",async()=>{
 const url="http://127.0.0.1:4263";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4263","--strictPort"],{stdio:"ignore"});
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,traces})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     // Native boundary behavior is tested separately; use its scalar position here.
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(!["trace_cpu","translate_assembly"].includes(command))return {};
      if(args.source.includes("\uFEFF"))throw {line:2,column:5,code:"ASM_BOM",message:"Remove this byte-order marker (BOM)."};
      if(command==="trace_cpu")return traces.halt;
      return {rtl:"S ← 0",lines:[2],data_words:0,symbolic:false,layout_omitted:false};
     }}};
    },{lang,traces});
    const get=id=>page.getByTestId(id);
    const invalid="# transport note\n   H\uFEFFLT";
    const position=lang==="fa"?"خط 2, ستون 5":"Line 2, column 5";
    const selected=async source=>assert.deepEqual(
     await source.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd,el.value.slice(el.selectionStart,el.selectionEnd)]),
     [true,invalid.indexOf("\uFEFF"),invalid.indexOf("\uFEFF")+1,"\uFEFF"],
    );
    await page.goto(url);await get("nav-rtl").click();await get("direction-reverse").click();
    const reverse=get("reverse-source");
    await reverse.fill(invalid);await get("reverse-convert").click();
    assert.ok((await get("reverse-error").innerText()).includes(position));
    assert.equal(await reverse.getAttribute("aria-invalid"),"true");
    assert.equal(await get("reverse-export").isDisabled(),true);
    assert.equal(await get("reverse-transfer").isDisabled(),true);
    await get("reverse-error").press("Enter");await selected(reverse);
    await page.keyboard.press("Backspace");
    assert.equal(await reverse.inputValue(),invalid.replace("\uFEFF",""));
    await get("reverse-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="S ← 0");
    assert.equal(await get("reverse-output").inputValue(),"S ← 0");
    assert.equal(await get("reverse-export").isEnabled(),true);

    await get("nav-cpu").click();
    const cpu=get("cpu-source");
    await cpu.fill(invalid);await get("cpu-run").click();
    assert.ok((await get("cpu-error").innerText()).includes(position));
    assert.equal(await get("cpu-clock").count(),0);
    await get("cpu-jump-error").press("Enter");await selected(cpu);
    await page.keyboard.press("Backspace");
    assert.equal(await cpu.inputValue(),invalid.replace("\uFEFF",""));
    await get("cpu-run").click();await get("cpu-clock").waitFor();
    assert.match(await get("cpu-clock").textContent(),/^0 \/ 4/);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

for(const [row,label,replacement,code,prefix="# transport note\nORG 100\n",suffix="\nHLT\nVALUE, DEC 5\nEND"] of [
 ["\tNEXT,\u2003LDA I  MISSING ; comment","MISSING","VALUE","ASM_UNDEFINED_LABEL"],
 ["\tNEXT,\u2003LDA I  100،200 ; comment","100،200","0x300","ASM_ADDRESS"],
 ["\tNEXT:\u2003BUN  12?3 ; comment","12?3","0x300","ASM_ADDRESS"],
 ["\tNEXT,\u2003LDA I  0x1000 ; comment","0x1000","0x300","ASM_RANGE"],
 ["\tNEXT:\u2003LDA  0xG ; comment","0xG","0x300","ASM_ADDRESS"],
 ["\tDATA,\u2003DEC  65536 ; comment","65536","65535","ASM_DATA"],
 ["2bad, INC ; comment","2bad","ENTRY","ASM_LABEL",""],
 [": INC ; comment","","ENTRY","ASM_LABEL",""],
 ["\tbad name\u0085 : INC ; comment","bad name","ENTRY","ASM_LABEL"],
 ["\tENTRY , INC ; comment","ENTRY","NEXT","ASM_DUPLICATE_LABEL","ENTRY: CLA\nORG 100\n"],
 ["HŁT ; comment","HŁT","CLA","ASM_OPCODE",""],
 ["\tNEXT, WATT ; comment","WATT","INC","ASM_OPCODE"],
 ["\tNEXT: CLA 42\u0085 ; comment","42","","ASM_OPERAND"],
 ["ORG ; missing","ORG","ORG 100","ASM_DIRECTIVE",""],
 ["HLT ; address already allocated","HLT","ORG 101\nHLT","ASM_OVERLAP","ORG 100\nCLA\nORG 100\n","\nEND"],
 ["\tNEXT, CLA ; address already allocated","CLA","","ASM_OVERLAP","ORG 100\nCLA\nORG 100\n","\nEND"],
 ["\tDATA,\u2003DEC -1  EXTRA ; comment","EXTRA","","ASM_DIRECTIVE"],
 ["\tAFTER, CLA ; follows end","AFTER","# AFTER","ASM_AFTER_END","HLT\nEND\n",""],

]){
test(`Assembly translator and Computer select only the diagnosed token (${code})`,async()=>{
 const url="http://127.0.0.1:4269";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4269","--strictPort"],{stdio:"ignore"});
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 const line=prefix.split("\n").length,column=Array.from(row.slice(0,row.indexOf(label))).length+1;
 const invalid=prefix+row+suffix;
 const at=prefix.length+row.indexOf(label);
 const fixed=invalid.slice(0,at)+replacement+invalid.slice(at+label.length);
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1280,height:840}});
   try{
    await page.addInitScript(({lang,traces,fixed,line,column,code})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(!["trace_cpu","translate_assembly"].includes(command))return {};
      if(args.source!==fixed)throw {line,column,code,message:"Invalid assembly token"};
      if(command==="trace_cpu")return traces.halt;
      // In the repaired END fixture only the initial HLT is executable.
      // Other cases stand in for the instruction on the diagnosed row.
      return {rtl:"S ← 0",lines:[code==="ASM_AFTER_END"?1:line],data_words:1,symbolic:true,layout_omitted:true};
     }}};
    },{lang,traces,fixed,line,column,code});
    const get=id=>page.getByTestId(id);
    const position=lang==="fa"?`خط ${line}, ستون ${column}`:`Line ${line}, column ${column}`;
    const repair=async (editor,link)=>{
     await link.press("Enter");
     assert.deepEqual(await editor.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd]),[true,at,at+label.length]);
     if(replacement)await page.keyboard.insertText(replacement);else await page.keyboard.press("Delete");
     assert.equal(await editor.inputValue(),fixed);
    };
    await page.goto(url);await get("nav-rtl").click();await get("direction-reverse").click();
    const reverse=get("reverse-source");
    await reverse.fill(invalid);await get("reverse-convert").click();
    assert.ok((await get("reverse-error").innerText()).includes(position));
    assert.equal(await get("reverse-output").inputValue(),"");
    assert.equal(await get("reverse-export").isDisabled(),true);
    await repair(reverse,get("reverse-error"));
    await get("reverse-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="S ← 0");
    await get("nav-cpu").click();
    const cpu=get("cpu-source");
    await cpu.fill(invalid);await get("cpu-run").click();
    assert.ok((await get("cpu-error").innerText()).includes(position));
    assert.equal(await get("cpu-clock").count(),0);
    await repair(cpu,get("cpu-jump-error"));
    await get("cpu-run").click();await get("cpu-clock").waitFor();
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
}

test("Only a supported circuit receives a Circuit Lab hint in the three source editors",async()=>{
 const url="http://127.0.0.1:4271";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4271","--strictPort"],{stdio:"ignore"});
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 const nodes=[
  {id:"IN",type:"INPUT",x:40,y:70,value:1},
  {id:"G",type:"NOT",x:240,y:70},
  {id:"Q",type:"PROBE",x:440,y:70},
 ];
 const valid=[{from:"IN",to:"G",pin:0},{from:"G",to:"Q",pin:0}];
 const envelope=(wires,format="mano-project")=>({format,version:1,kind:"circuit",payload:{nodes,wires}});
 const cases=[
  [envelope(valid),"SOURCE_PROJECT_CIRCUIT"],
  [envelope([{from:"G",to:"Q",pin:0}],"datmano"),"SOURCE_PROJECT_CIRCUIT"],
  [envelope([{from:"IN",to:"G",pin:1}]),"SOURCE_PROJECT_CIRCUIT_GRAPH"],
  [envelope([{from:"G",to:"IN",pin:0}]),"SOURCE_PROJECT_CIRCUIT_GRAPH"],
  [envelope([{from:"Q",to:"G",pin:0}]),"SOURCE_PROJECT_CIRCUIT_GRAPH"],
  [envelope([...valid,{from:"IN",to:"Q",pin:0}]),"SOURCE_PROJECT_CIRCUIT_GRAPH"],
  [envelope([{from:"G",to:"G",pin:0}]),"SOURCE_PROJECT_CIRCUIT_GRAPH"],
  [{format:"mano-studio",version:1,kind:"circuit",payload:{format:"mano-logic",version:1,inputs:["A"],gates:[{output:"G",op:"NOT",inputs:["G"]}],outputs:[["Q","G"]]}},"SOURCE_PROJECT_CIRCUIT_GRAPH"],
 ];
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1280,height:840}});
   try{
    await page.addInitScript(({lang,traces})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command)=>{
      if(command==="trace_cpu")return traces.halt;
      if(command==="translate_assembly")return {rtl:"S ← 0",lines:[1],data_words:0,symbolic:false,layout_omitted:false};
      return {};
     }}};
    },{lang,traces});
    const get=id=>page.getByTestId(id);
    const checkFiles=async ({picker,alert,source,draft,confirmation,assertResult})=>{
     for(const [index,[project,expected]] of cases.entries()){
      await get(picker).setInputFiles({name:`circuit-${index}.mano`,mimeType:"application/json",buffer:Buffer.from(JSON.stringify(project))});
      try{await get(alert).filter({hasText:expected}).waitFor({timeout:4000});}
      catch(error){assert.match(await get(alert).innerText(),new RegExp(expected),`case ${index}`);throw error;}
      assert.equal(await get(alert).getAttribute("role"),"alert");
      assert.equal(await get(source).inputValue(),draft);
      assert.equal(await get(confirmation).count(),0);
      if(assertResult)await assertResult();
     }
    };
    await page.goto(url);await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 0");
    await checkFiles({picker:"rtl-file-input",alert:"rtl-error",source:"rtl-source",draft:"AC ← 0",confirmation:"rtl-file-confirm"});
    await get("direction-reverse").click();
    await get("reverse-source").fill("HLT");
    await get("reverse-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-output"]')?.value==="S ← 0");
    await checkFiles({picker:"reverse-file",alert:"reverse-error",source:"reverse-source",draft:"HLT",confirmation:"reverse-file-confirm",
     assertResult:async()=>{assert.equal(await get("reverse-output").inputValue(),"S ← 0");assert.equal(await get("reverse-export").isEnabled(),true);}});
    await get("nav-cpu").click();
    await get("cpu-source").fill("HLT");
    await get("cpu-run").click();await get("cpu-clock").waitFor();
    await checkFiles({picker:"cpu-file",alert:"cpu-file-error",source:"cpu-source",draft:"HLT",confirmation:"cpu-file-confirm",
     assertResult:async()=>assert.match(await get("cpu-clock").textContent(),/^0 \/ 4/)});
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("CPU source provenance is specific to the selected fetched instruction in both languages",async()=>{
 const url="http://127.0.0.1:4274";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4274","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 // UI contract fixture only: emulate a missing source mapping on the second
 // instruction. The actual self-modifying machine program is tested by
 // desktop-ready.mjs through native IPC, not this simulated transport.
 const trace=structuredClone(fixtures.limit);
 for(const frame of trace.frames.slice(5,10))frame.source_line=null;
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,trace})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command)=>command==="trace_cpu"?trace:{}}};
    },{lang,trace});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-cpu").click();
    await get("cpu-source").fill("BUN 000");
    await get("cpu-limit").selectOption("32");
    await get("cpu-run").click();await get("cpu-clock").waitFor();
    const notice=get("cpu-unmapped-source"),jump=get("cpu-jump-source");
    const seek=async n=>{
     await get("cpu-panel").locator('input[type="range"]').evaluate((el,n)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,String(n));
      el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));
     },n);
     await page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n+" / "),n);
    };
    for(const n of [0,1,6,11]){
     await seek(n);assert.equal(await notice.count(),0);assert.equal(await jump.count(),0);
    }
    await seek(2);await jump.waitFor();assert.equal(await notice.count(),0);
    await seek(7);await notice.waitFor();assert.equal(await jump.count(),0);
    assert.equal(await notice.textContent(),lang==="fa"
      ?"این دستورِ خوانده‌شده با هیچ خطی از تصویر اولیه حافظه مطابقت ندارد؛ ممکن است حافظه هنگام اجرا تغییر کرده باشد."
      :"The fetched instruction has no matching line in the original memory image; memory may have changed during execution.");
    await seek(10);assert.equal(await notice.count(),1);assert.equal(await jump.count(),0);
    await seek(12);await jump.waitFor();assert.equal(await notice.count(),0);
    await jump.click();
    assert.deepEqual(await get("cpu-source").evaluate(el=>[document.activeElement===el,el.value.slice(el.selectionStart,el.selectionEnd)]),[true,"BUN 000"]);
    assert.match(await get("cpu-clock").textContent(),/^12 \/ 32/);
    await seek(7);await notice.waitFor();assert.equal(await jump.count(),0);
    await get("cpu-source").fill("HLT");
    assert.equal(await notice.count(),0);assert.equal(await jump.count(),0);
    assert.equal(await get("cpu-clock").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("CPU debugger moves by recorded instruction boundaries and pauses replay at fetch stops",async()=>{
 const url="http://127.0.0.1:4275";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4275","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,trace})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command)=>command==="trace_cpu"?trace:{}}};
    },{lang,trace:fixtures.limit});
    const get=id=>page.getByTestId(id);
    const clock=async n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n+" / "),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("BUN 000");await get("cpu-limit").selectOption("32");await get("cpu-run").click();await clock(0);
    assert.equal(await get("cpu-instruction-row").count(),7);
    assert.match(await get("cpu-instruction-count").textContent(),/6$/);
    await get("cpu-next-instruction").click();await clock(5);
    await get("cpu-next-instruction").click();await clock(10);
    await get("cpu-prev-instruction").click();await clock(5);
    await get("cpu-last").click();await clock(32);assert.equal(await get("cpu-next-instruction").isDisabled(),true);
    await get("cpu-prev-instruction").click();await clock(30);
    await get("cpu-break-address").fill("1000");assert.equal(await get("cpu-break-address").getAttribute("aria-invalid"),"true");
    await get("cpu-break-address").fill("0");await get("cpu-first").click();await clock(0);
    await get("cpu-next-match").click();await clock(2);await get("cpu-match-status").waitFor();
    await get("cpu-next-match").click();await clock(7);
    await get("cpu-prev-match").click();await clock(2);
    await get("cpu-speed").selectOption("125");await get("cpu-playback").click();await clock(7);
    assert.match(await get("cpu-playback").innerText(),lang==="fa"?/پخش چرخه‌ها/:/Play clocks/);
    await get("cpu-clear-markers").click();assert.equal(await get("cpu-next-match").isDisabled(),true);
    await get("cpu-source").fill("HLT");assert.equal(await get("cpu-debugger").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Live session controls distinguish execution from history and send exact session cursors",async()=>{
 const url="http://127.0.0.1:4276";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4276","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.liveCalls=[];
     let rev=0;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="cpu_debug_start"){window.liveCalls.push({command,args});rev=0;return {session:7,revision:0,trace:{...fixture,frames:[],stop:"READY"}};}
      if(command==="cpu_debug_advance"){
       window.liveCalls.push({command,args});rev++;
       const count=rev===1?0:rev===2?1:4;
       return {session:7,revision:rev,trace:{...fixture,frames:fixture.frames.slice(0,count),stop:rev===1?"BREAKPOINT":rev===2?"PAUSED":"HALT"}};
      }
      return {};
     }}};
    },{lang,fixture:fixtures.halt});
    const get=id=>page.getByTestId(id);
    const clock=async n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");await get("cpu-limit").selectOption("32");
    await get("cpu-live-controls").locator("summary").click();
    await get("cpu-live-ac").fill("10000");assert.equal(await get("cpu-live-start").isDisabled(),true);
    await get("cpu-live-ac").fill("AB00");await get("cpu-live-input").fill("42");await get("cpu-live-e").check();await get("cpu-live-fgi").check();
    await get("cpu-live-start").click();await clock("0 / 0");
    await get("cpu-live-break").fill("1000");assert.equal(await get("cpu-live-continue").isDisabled(),true);
    await get("cpu-live-break").fill("0");await get("cpu-live-continue").click();
    await page.waitForFunction(()=>/Stopped before fetch|توقف پیش از واکشی/.test(document.querySelector('[data-testid="cpu-stop"]')?.textContent??""));
    await get("cpu-live-clock").click();await clock("1 / 1");
    await get("cpu-first").click();await clock("0 / 1");assert.equal(await get("cpu-live-instruction").isDisabled(),true);
    await get("cpu-live-latest").click();await clock("1 / 1");
    await get("cpu-live-instruction").click();await clock("4 / 4");assert.equal(await get("cpu-live-continue").isDisabled(),true);
    assert.deepEqual(await page.evaluate(()=>window.liveCalls),[
     {command:"cpu_debug_start",args:{source:"HLT",config:{ac:0xab00,e:true,input:0x42,fgi:true,fgo:true}}},
     {command:"cpu_debug_advance",args:{session:7,expectedRevision:0,expectedClocks:0,budget:32,breakpoint:0,untilBoundary:false}},
     {command:"cpu_debug_advance",args:{session:7,expectedRevision:1,expectedClocks:0,budget:1,breakpoint:null,untilBoundary:false}},
     {command:"cpu_debug_advance",args:{session:7,expectedRevision:2,expectedClocks:1,budget:7,breakpoint:null,untilBoundary:true}}
    ]);
    await get("cpu-live-end").click();assert.equal(await get("cpu-live-continue").count(),0);await clock("4 / 4");
    await get("cpu-source").fill("INC");assert.equal(await get("cpu-clock").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Live device events and watch stops preserve clock counts and original history in both languages",async()=>{
 const url="http://127.0.0.1:4277";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4277","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.deviceCalls=[];
     let rev=0,events=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="cpu_debug_start"){rev=0;events=[];return {session:11,revision:0,trace:{...fixture,frames:[],stop:"READY"}};}
      if(command==="cpu_debug_device"){
       window.deviceCalls.push({command,args});rev++;
       events.push({clock:0,kind:"input",byte:args.action.byte,registers:{...fixture.initial,input:args.action.byte,fgi:true}});
       return {session:11,revision:rev,trace:{...fixture,frames:[],stop:"READY",device_events:events}};
      }
      if(command==="cpu_debug_watch"){
       window.deviceCalls.push({command,args});rev++;
       // Transport fixture only: real data-access semantics are tested in Rust and installed smoke.
       const frames=fixture.frames.slice(0,4).map(f=>({...f,registers:{...f.registers,input:0x42,fgi:true}}));
       return {session:11,revision:rev,trace:{...fixture,frames,stop:"WATCHPOINT",device_events:events}};
      }
      return {};
     }}};
    },{lang,fixture:fixtures.halt});
    const get=id=>page.getByTestId(id);
    const clock=async n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");await get("cpu-limit").selectOption("32");
    await get("cpu-live-controls").locator("summary").click();await get("cpu-live-start").click();await clock("0 / 0");
    await get("cpu-device-byte").fill("100");assert.equal(await get("cpu-device-input").isDisabled(),true);
    await get("cpu-device-byte").fill("42");await get("cpu-device-input").click();await get("cpu-device-snapshot").waitFor();
    await clock("0 / 0");assert.equal(await get("cpu-device-input").isDisabled(),true);
    assert.match(await get("cpu-panel").innerText(),/FGI = 1/);
    await get("cpu-live-watch").fill("1000");assert.equal(await get("cpu-live-continue").isDisabled(),true);
    await get("cpu-live-watch").fill("300");await get("cpu-live-watch-mode").selectOption("write");
    await get("cpu-live-continue").click();await clock("4 / 4");await get("cpu-live-watch-stop").waitFor();
    assert.equal(await get("cpu-device-snapshot").count(),0);
    await get("cpu-first").click();await clock("0 / 4");await get("cpu-device-snapshot").waitFor();
    assert.equal(await get("cpu-live-continue").isDisabled(),true);
    await get("cpu-live-latest").click();await clock("4 / 4");
    assert.deepEqual(await page.evaluate(()=>window.deviceCalls),[
     {command:"cpu_debug_device",args:{session:11,expectedRevision:0,expectedClocks:0,action:{kind:"input",byte:0x42}}},
     {command:"cpu_debug_watch",args:{session:11,expectedRevision:1,expectedClocks:0,budget:32,breakpoint:null,watch:{address:0x300,mode:"write"}}}
    ]);
    await get("cpu-source").fill("INC");assert.equal(await get("cpu-device-history").count(),0);assert.equal(await get("cpu-clock").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Guided interrupt lab protects drafts and displays actual hardware-cycle checkpoints in both languages",async()=>{
 const url="http://127.0.0.1:4278";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4278","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.interruptCalls=[];
     const initial={...fixture.initial,pc:0x100,ien:false,r:false,tr:0,fgi:true,fgo:false,input:0x42};
     // UI transport fixture, not an emulator. Actual timing is checked in native Rust and installed smoke.
     const frames=Array.from({length:11},(_,i)=>({...fixture.frames[0],timing:i<8?i%4:i-8,interrupt:i>=8,source_line:i<8?i<4?2:3:null,memory_read:null,memory_write:null,registers:{...initial,pc:i<4?0x101:i<9?0x102:i===9?0:1,sc:i===3||i===7||i===10?0:i<8?(i%4)+1:i-7,ien:i>=3&&i<10,r:i>=7&&i<10,tr:i>=8?0x102:0}}));
     frames[8].rtl="AR ← 0, TR ← PC";
     frames[9].rtl="M[AR] ← TR, PC ← 0";frames[9].memory_write=[0,0x102];
     frames[10].rtl="PC ← PC + 1, IEN ← 0, R ← 0";
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="cpu_debug_start"){window.interruptCalls.push({command,args});return {session:21,revision:0,trace:{initial,image:[],frames:[],stop:"READY"}};}
      if(command==="cpu_debug_advance"){window.interruptCalls.push({command,args});return {session:21,revision:1,trace:{initial,image:[],frames,stop:"INTERRUPT_COMPLETE"}};}
      return {};
     }}};
    },{lang,fixture:fixtures.halt});
    const get=id=>page.getByTestId(id);
    const clock=async n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");await get("cpu-limit").selectOption("32");
    await get("cpu-interrupt-lesson").locator("summary").click();
    assert.equal(await get("cpu-start-interrupt-lesson").isDisabled(),true);
    await get("cpu-load-interrupt-example").click();await get("cpu-example-cancel").click();
    assert.equal(await get("cpu-source").inputValue(),"HLT");
    await get("cpu-load-interrupt-example").click();await get("cpu-example-confirm").click();
    const source=await get("cpu-source").inputValue();
    assert.equal(source,"ORG 100\nION\nCLA\nHLT\nORG 001\nINP\nION\nBUN I 000\nEND");
    await get("cpu-start-interrupt-lesson").click();await clock("0 / 0");
    assert.equal(await get("cpu-interrupt-lesson").locator('[data-result="pending"]').count(),8);
    await get("cpu-live-controls").locator("summary").click();await get("cpu-live-continue").click();await clock("11 / 11");
    assert.equal(await get("cpu-interrupt-lesson").locator('[data-result="pass"]').count(),5);
    assert.equal(await get("cpu-interrupt-lesson").locator('[data-result="pending"]').count(),3);
    assert.match(await get("cpu-interrupt-count").textContent(),/1$/);
    assert.match(await get("cpu-instruction-count").textContent(),/2$/);
    await get("cpu-interrupt-lesson").locator("tr").filter({has:page.getByRole("button",{name:"10",exact:true})}).getByRole("button").click();
    await clock("10 / 11");assert.match(await get("cpu-clock").textContent(),/RT1/);
    await get("cpu-interrupt-cycle").waitFor();assert.equal(await get("cpu-jump-source").count(),0);
    assert.match(await get("cpu-transfer").textContent(),/TR/);
    assert.match(await get("cpu-interrupt-registers").textContent(),/TR = 0102/);
    assert.deepEqual(await page.evaluate(()=>window.interruptCalls),[
     {command:"cpu_debug_start",args:{source,config:{ac:0,e:false,input:0x42,fgi:true,fgo:false,interrupt_service:true}}},
     {command:"cpu_debug_advance",args:{session:21,expectedRevision:0,expectedClocks:0,budget:32,breakpoint:null,untilBoundary:false}}
    ]);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Trace report saves selected historical or full native-recorded snapshots in both languages",async()=>{
 const url="http://127.0.0.1:4279";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4279","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(({lang,fixture})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.reportCalls=[];window.reportDefer=false;
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_cpu")return fixture;
      if(command==="save_export_file"){window.reportCalls.push(args);if(window.reportDefer)return new Promise((ok,no)=>{window.finishReport=ok;window.failReport=no;});return args.fileName;}
      return {};
     }}};
    },{lang,fixture:fixtures.halt});
    const get=id=>page.getByTestId(id);
    const clock=async n=>page.waitForFunction(n=>document.querySelector('[data-testid="cpu-clock"]')?.textContent?.startsWith(n),n);
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");await get("cpu-limit").selectOption("32");await get("cpu-run").click();await clock("0 / 4");
    await get("cpu-trace-report").locator("summary").click();
    assert.equal(await get("cpu-report-metric-0").textContent(),"0");
    assert.equal(await get("cpu-report-metric-1").textContent(),"0");
    await get("cpu-next").click();await clock("1 / 4");
    assert.equal(await get("cpu-report-range").textContent(),"1 / 4");
    await get("cpu-report-json").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="cpu-report-status"]')?.textContent?.includes("mano-trace.json"));
    const first=await page.evaluate(()=>window.reportCalls[0]);
    const partial=JSON.parse(first.content);
    assert.equal(first.format,"trace_json");assert.equal(partial.source,null);assert.equal(partial.selection,"historical_prefix");assert.equal(partial.frames.length,1);assert.equal(partial.stats.partial,true);
    await get("cpu-report-scope").selectOption("all");
    assert.equal(await get("cpu-report-metric-0").textContent(),"4");
    assert.equal(await get("cpu-report-metric-1").textContent(),"1");
    await get("cpu-report-include-source").check();
    await get("cpu-report-json").click();
    await page.waitForFunction(()=>window.reportCalls.length===2&&!document.querySelector('[data-testid="cpu-report-csv"]').disabled);
    const full=JSON.parse(await page.evaluate(()=>window.reportCalls[1].content));
    assert.equal(full.source,"HLT");assert.equal(full.selection,"recorded_endpoint");assert.equal(full.recordedStop,"HALT");
    await get("cpu-report-csv").click();
    await page.waitForFunction(()=>window.reportCalls.length===3);
    const csv=await page.evaluate(()=>window.reportCalls[2]);
    assert.equal(csv.format,"trace_csv");assert.equal(csv.content.trimEnd().split("\r\n").length,6);
    const json=get("cpu-report-json"),csvButton=get("cpu-report-csv"),status=get("cpu-report-status");
    await page.waitForFunction(()=>!document.querySelector('[data-testid="cpu-report-json"]').disabled);
    await page.evaluate(()=>window.reportDefer=true);
    await json.focus();await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.reportCalls.length===4);
    assert.equal(await json.isDisabled(),true);
    assert.equal(await csvButton.isDisabled(),true);
    await page.evaluate(()=>window.finishReport(null));
    await status.filter({hasText:lang==="fa"?/لغو/:/cancelled/}).waitFor();
    assert.equal(await json.evaluate(el=>document.activeElement===el),true,"Cancelled native trace report lost keyboard focus");
    await csvButton.focus();await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.reportCalls.length===5);
    await get("cpu-report-scope").selectOption("selected");
    await get("cpu-report-scope").focus();
    assert.equal(await get("cpu-report-range").textContent(),"1 / 4");
    await page.evaluate(()=>window.finishReport("stale-full-trace.csv"));
    await page.waitForFunction(()=>!document.querySelector('[data-testid="cpu-report-csv"]').disabled);
    assert.equal(await status.textContent(),"");
    assert.equal(await get("cpu-report-scope").evaluate(el=>document.activeElement===el),true);
    await json.focus();await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.reportCalls.length===6);
    await page.evaluate(()=>window.failReport(Error("fixture report failure")));
    await status.filter({hasText:lang==="fa"?/خطای ذخیره/:/save failed/}).waitFor();
    assert.equal(await json.evaluate(el=>document.activeElement===el),true);
    const latest=JSON.parse(await page.evaluate(()=>window.reportCalls[5].content));
    assert.equal(latest.selection,"historical_prefix");assert.equal(latest.frames.length,1);assert.equal(latest.source,"HLT");
    await clock("1 / 4");
    await get("cpu-source").fill("INC");assert.equal(await get("cpu-trace-report").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("CPU report bounds memory rows without truncating CSV or losing selected-clock scope",async()=>{
 const url="http://127.0.0.1:4279";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4279","--strictPort"],{stdio:"ignore"});
 const fixtures=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const base=fixtures.halt;
  const trace={...base,stop:"LIMIT",image:Array.from({length:130},(_,i)=>[i,i]),
   frames:Array.from({length:130},(_,i)=>({...base.frames[i%4],memory_read:null,memory_write:[i,i%2?i:0xffff]}))};
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(({lang,trace})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.pageExports=[];
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_cpu")return trace;
      if(command==="save_export_file"){window.pageExports.push(args);return args.fileName;}
      return {};
     }}};
    },{lang,trace});
    const get=id=>page.getByTestId(id),rows=get("cpu-report-memory-row"),range=get("cpu-report-memory-page");
    await page.goto(url);await get("nav-cpu").click();await get("cpu-source").fill("HLT");
    await get("cpu-limit").selectOption("256");await get("cpu-run").click();await get("cpu-trace-report").waitFor();
    assert.equal(await get("cpu-report-range").count(),0,"A closed report does not allocate its preview");
    await get("cpu-trace-report").locator("summary").click();
    await get("cpu-report-memory-empty").waitFor();
    await get("cpu-report-scope").selectOption("all");
    assert.equal(await rows.count(),64);assert.equal(await range.textContent(),"1–64 / 130");
    const next=get("cpu-report-memory-next");
    await next.focus();await page.keyboard.press("Enter");
    assert.equal(await rows.count(),64);assert.match(await rows.first().innerText(),/040/);
    await page.keyboard.press("Enter");
    assert.equal(await range.textContent(),"129–130 / 130");assert.equal(await rows.count(),2);
    assert.equal(await next.getAttribute("aria-disabled"),"true");
    assert.equal(await next.evaluate(el=>document.activeElement===el),true);
    await get("cpu-report-changed-only").check();
    assert.equal(await range.textContent(),"1–64 / 65");assert.equal(await rows.count(),64);
    await next.click();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/080/);
    await get("cpu-report-csv").click();await page.waitForFunction(()=>window.pageExports.length===1);
    const csv=await page.evaluate(()=>window.pageExports[0].content);
    assert.equal(csv.trimEnd().split("\r\n").length,132,"view paging and filtering do not truncate the CSV");
    await get("cpu-report-scope").selectOption("selected");await get("cpu-report-memory-empty").waitFor();
    assert.equal(await rows.count(),0);assert.equal(await range.count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
