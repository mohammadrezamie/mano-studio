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
    await get("cpu-last").click();
    assert.equal(await flag.textContent(),"S = 0");
    await get("cpu-prev").click();
    assert.equal(await flag.textContent(),"S = 1");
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

for(const [row,label,replacement,code,prefix="# transport note\nORG 100\n"] of [
 ["\tNEXT,\u2003LDA I  MISSING ; comment","MISSING","VALUE","ASM_UNDEFINED_LABEL"],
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
]){
test(`Assembly translator and Computer select only the diagnosed token (${code})`,async()=>{
 const url="http://127.0.0.1:4269";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4269","--strictPort"],{stdio:"ignore"});
 const traces=JSON.parse(await readFile(new URL("./fixtures/cpu-trace-termination.json",import.meta.url),"utf8"));
 const line=prefix.split("\n").length,column=Array.from(row.slice(0,row.indexOf(label))).length+1;
 const invalid=prefix+row+"\nHLT\nVALUE, DEC 5\nEND";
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
      return {rtl:"S ← 0",lines:[4],data_words:1,symbolic:true,layout_omitted:true};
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
