import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
import "./cancel-source-read-browser.test.mjs";
import "./architecture-open-safety-browser.test.mjs";

const origin="http://127.0.0.1:4299";
const payload=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.from(body)});
const fixture=async name=>payload(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
const legacyVersion=(file,version,key='"version"')=>payload(
 file.name,file.buffer.toString("utf8").replace(/"version"\s*:\s*1(?=\s*,)/,key+":"+version),
);
const open=(page,selected)=>page.getByTestId("home-project-input").setInputFiles(selected);
const waitForText=(page,id,pattern)=>page.getByTestId(id).filter({hasText:pattern}).waitFor();

test("Home opens supported saved projects without replacing other classroom work",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const rtl=await fixture("qt-beta-source-rtl.mano"),asm=await fixture("qt-beta-source-asm.mano"),qt=await fixture("qt-beta-full-adder.mano");
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
   await page.goto(origin);
   const home=()=>page.getByTestId("nav-home").click();
   await page.getByTestId("home-project-open").waitFor({timeout:3000});
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("rtl-editor-toggle").click();
   const rtlDraft=page.getByTestId("rtl-source");
   await rtlDraft.fill("AC ← 0");
   await home();
   await open(page,rtl);
   const keepRtl=page.getByTestId("rtl-file-cancel");
   await keepRtl.waitFor();
   assert.equal(await rtlDraft.inputValue(),"AC ← 0");
   assert.equal(await keepRtl.evaluate(e=>document.activeElement===e),true);
   await keepRtl.press("Escape");
   assert.equal(await rtlDraft.inputValue(),"AC ← 0");
   await home();
   await open(page,rtl);
   await page.getByTestId("rtl-file-confirm").click();
   assert.equal(await rtlDraft.inputValue(),JSON.parse(rtl.buffer).payload.replace(/\r\n?/g,"\n"));
   await waitForText(page,"rtl-file-name",/qt-beta-source-rtl/);

   await home();
   await open(page,asm);
   const reverse=page.getByTestId("reverse-source");
   const keepAsm=page.getByTestId("reverse-file-cancel");
   await keepAsm.waitFor();
   const previous=await reverse.inputValue();
   assert.notEqual(previous,JSON.parse(asm.buffer).payload);
   assert.equal(await keepAsm.evaluate(e=>document.activeElement===e),true);
   await keepAsm.press("Escape");
   assert.equal(await reverse.inputValue(),previous);
   await home();
   await open(page,asm);
   await page.getByTestId("reverse-file-confirm").click();
   assert.equal(await reverse.inputValue(),JSON.parse(asm.buffer).payload.replace(/\r\n?/g,"\n"));

   await page.getByTestId("nav-lab").click();
   await page.getByRole("button",{name:lang==="fa"?"افزودن قطعه XOR":"Add component XOR",exact:true}).click();
   const graph=()=>page.locator("[data-node]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-node")));
   const before=await graph();
   await home();
   await open(page,qt);
   const keepCircuit=page.getByTestId("project-replace-keep");
   await keepCircuit.waitFor();
   assert.equal(await keepCircuit.evaluate(e=>document.activeElement===e),true);
   assert.deepEqual(await graph(),before);
   await keepCircuit.press("Escape");
   assert.deepEqual(await graph(),before);
   await home();
   await open(page,qt);
   await page.getByTestId("project-replace-confirm").click();
   await waitForText(page,"project-status",lang==="fa"?/بارگذاری شد/:/Project loaded/);
   assert.notDeepEqual(await graph(),before);
   const importedGraph=await graph();
   const downloadPromise=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const download=await downloadPromise;
   assert.equal(download.suggestedFilename(),"circuit.mano");
   const exported=await readFile(await download.path());
   const saved=JSON.parse(exported);
   assert.equal(saved.format,"mano-project");
   assert.equal(saved.kind,"circuit");
   assert.deepEqual(saved.payload.nodes.map(node=>node.id),importedGraph);
   const original=JSON.parse(qt.buffer).payload;
   for(const [name,x,y] of original.positions){
    const node=saved.payload.nodes.find(part=>part.id===name.replace(/^@/,""));
    assert.deepEqual([node?.x,node?.y],[x,y],"an exported project retains the original explicit coordinates");
   }
   await home();
   await open(page,payload("circuit.mano",exported));
   await waitForText(page,"project-status",lang==="fa"?/بارگذاری شد/:/Project loaded/);
   assert.deepEqual(await graph(),importedGraph);
   assert.equal(await page.getByTestId("project-replace-prompt").count(),0);

   await home();
   for(const [file,code] of [
    [legacyVersion(rtl,"1.0"),"invalid"],
    [legacyVersion(asm,"1e0",String.raw`"ve\u0072sion"`),"invalid"],
    [legacyVersion(qt,"0.9999999999999999999"),"invalid"],
    [payload("not.mano",'{"format":"mano-studio","version":1,"kind":"fsm","payload":{}}'),"unsupported"],
    [payload("duplicate.mano",'{"format":"mano-studio","version":1,"kind":"rtl","kind":"asm","payload":"HLT"}'),"invalid"],
    [payload("oversize.mano","x".repeat(2_000_001)),"limit"],
    [payload("bad-circuit.mano",JSON.stringify({format:"mano-circuit",version:1,nodes:[{id:"A",type:"INPUT",x:0,y:0,value:1},{id:"Z",type:"PROBE",x:140,y:0}],wires:[{from:"A",to:"Z",pin:1}]})),"invalid"],
   ]){
    await open(page,file);
    await page.locator('[data-testid="home-project-status"][data-state="'+code+'"]').waitFor();
    assert.equal(await page.getByTestId("home-panel").isVisible(),true);
   }
   await page.getByTestId("nav-rtl").click();
   await page.getByTestId("direction-forward").click();
   assert.equal(await rtlDraft.inputValue(),JSON.parse(rtl.buffer).payload.replace(/\r\n?/g,"\n"));

   await page.getByTestId("rtl-file-input").setInputFiles(legacyVersion(rtl,"1e0"));
   await page.getByTestId("rtl-error").filter({hasText:"SOURCE_PROJECT_FORMAT"}).waitFor();
   assert.equal(await rtlDraft.inputValue(),JSON.parse(rtl.buffer).payload.replace(/\r\n?/g,"\n"));
   assert.equal(await page.getByTestId("rtl-file-confirm").count(),0);
   await page.getByTestId("direction-reverse").click();
   await page.getByTestId("reverse-file").setInputFiles(legacyVersion(asm,"1.0"));
   await page.getByTestId("reverse-error").filter({hasText:"SOURCE_PROJECT_FORMAT"}).waitFor();
   assert.equal(await reverse.inputValue(),JSON.parse(asm.buffer).payload.replace(/\r\n?/g,"\n"));
   assert.equal(await page.getByTestId("reverse-file-confirm").count(),0);

   // Deterministically finish a stale local read after the user goes elsewhere.
   await page.evaluate(()=>{
    const read=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function(){
     if(!this.name.startsWith("delayed-"))return read.call(this);
     return new Promise(resolve=>{window.finishProjectRead=async()=>resolve(await read.call(this));});
    };
   });
   await home();
   await open(page,{...asm,name:"delayed-assembly.mano"});
   await page.locator('[data-testid="home-project-status"][data-state="reading"]').waitFor();
   await page.getByTestId("nav-cpu").click();
   await page.evaluate(async()=>{
    await window.finishProjectRead();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   assert.equal(await page.getByTestId("nav-cpu").getAttribute("aria-current"),"page");
   await home();
   await open(page,{...asm,name:"delayed-assembly.mano"});
   await page.locator('[data-testid="home-project-status"][data-state="reading"]').waitFor();
   await open(page,qt);
   await waitForText(page,"project-status",lang==="fa"?/بارگذاری شد/:/Project loaded/);
   await page.evaluate(async()=>{
    await window.finishProjectRead();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   assert.equal(await page.getByTestId("nav-lab").getAttribute("aria-current"),"page");
   assert.deepEqual(await graph(),importedGraph);
   assert.deepEqual(errors,[]);
   assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
});

test("Qt three/four-input circuits keep exact truth functions, pins and native file round-trip in both languages",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const wide=await fixture("qt-beta-wide-gates.mano"),legacy=JSON.parse(wide.buffer).payload;
  const expected=[0,0,0,0,0,0,0x8000,0xfffe,0x6996,0x7fff,0x0001,0x9669];
  // Three-input columns repeat each independent oracle row for both values of D.
  for(const [i,mask] of [0x80,0xfe,0x96,0x7f,0x01,0x69].entries()){
   expected[i]=Array.from({length:16},(_,row)=>((mask>>(row>>1))&1)<<row).reduce((a,b)=>a|b,0);
  }
  for(const [lang,width] of [["en",1280],["fa",430]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
   await page.goto(origin);
   await open(page,wide);
   await waitForText(page,"project-status",lang==="fa"?/بارگذاری شد/:/Project loaded/);
   for(const gate of legacy.gates){
    const pins=page.locator('[data-node="'+gate.output+'"] [data-in]');
    assert.equal(await pins.count(),gate.inputs.length);
    assert.equal(await pins.last().getAttribute("aria-label"),gate.output+" · "+(lang==="fa"?"پایه ورودی":"Input pin")+" "+gate.inputs.length);
   }
   await page.getByTestId("truth-toggle").click();
   await page.getByTestId("truth-generate").click();
   await page.locator('[data-truth-row="15"]').waitFor();
   const table=await page.locator("[data-truth-row]").evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll("td.truthOut")].map(c=>Number(c.textContent))));
   assert.deepEqual(table,Array.from({length:16},(_,i)=>expected.map(mask=>(mask>>i)&1)));
   await page.getByTestId("truth-apply-15").click();
   await page.locator('[data-probe="YXOR3"]').filter({hasText:/^1$/}).waitFor();
   await page.locator('[data-probe="YXOR4"]').filter({hasText:/^0$/}).waitFor();
   const downloaded=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const download=await downloaded;
   const exported=await readFile(await download.path()),file=JSON.parse(exported);
   assert.equal(file.payload.nodes.find(n=>n.id==="XOR4").arity,4);
   assert.equal(file.payload.nodes.find(n=>n.id==="AND3").arity,3);
   assert.equal(file.payload.wires.find(w=>w.to==="XOR4"&&w.pin===3).from,"D");
   for(const [name,x,y] of legacy.positions){
    const node=file.payload.nodes.find(n=>n.id===name.replace(/^@/,""));
    assert.deepEqual([node.x,node.y],[x,y]);
   }
   await page.getByTestId("nav-home").click();
   const malformed=structuredClone(file);
   malformed.payload.nodes.find(n=>n.id==="XOR4").arity=5;
   await open(page,payload("bad-wide.mano",JSON.stringify(malformed)));
   await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
   await page.getByTestId("nav-lab").click();
   await page.locator('[data-probe="YXOR3"]').filter({hasText:/^1$/}).waitFor();
   await page.getByTestId("nav-home").click();
   await open(page,payload("wide.mano",exported));
   await page.locator('[data-probe="YXOR3"]').filter({hasText:/^1$/}).waitFor();
   assert.equal(await page.locator('[data-node="XOR4"] [data-in]').count(),4);
   await page.getByTestId("gate-arity").selectOption("4");
   await page.getByRole("button",{name:lang==="fa"?"افزودن قطعه NAND":"Add component NAND",exact:true}).click();
   assert.equal(await page.locator('[data-node="N1"] [data-in]').count(),4);
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Qt output names may match separate signals without losing labels, wiring or values",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const valid=await fixture("qt-beta-probe-aliases.mano");
  const source=JSON.parse(valid.buffer).payload;
  for(const [lang,width] of [["en",1280],["fa",430]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
   await page.goto(origin);
   await open(page,valid);
   const probe=page.locator('[data-node="QtProbe-A"]');
   await probe.waitFor({timeout:3000});
   assert.equal(await probe.getAttribute("aria-label"),"A · PROBE");
   assert.equal(await probe.locator("text").first().textContent(),"A");
   assert.equal(await page.locator('[data-node="A"]').getAttribute("aria-label"),"A · INPUT");
   await probe.focus();
   assert.equal(await page.locator(".selectedCard strong").textContent(),"A");
   await page.getByTestId("truth-toggle").click();
   await page.getByTestId("truth-generate").click();
   const truth=page.getByTestId("truth-table");
   await truth.waitFor();
   assert.deepEqual((await truth.getByRole("columnheader").allTextContents()).slice(0,5),["A","B","A","X","Y"]);
   const rows=await truth.locator("[data-truth-row]").evaluateAll(items=>items.map(row=>Array.from(row.querySelectorAll("td")).slice(0,5).map(cell=>Number(cell.textContent))));
   assert.deepEqual(rows,[[0,0,0,0,0],[0,1,1,1,0],[1,0,0,1,1],[1,1,1,0,1]]);
   await page.getByTestId("truth-apply-1").click();
   await page.locator('[data-probe="QtProbe-A"]').filter({hasText:/^1$/}).waitFor();
   assert.equal(await page.locator('[data-probe="QtProbe-A"]').locator("..").locator("span").textContent(),"A");
   const downloaded=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const savedBytes=await readFile(await (await downloaded).path());
   const saved=JSON.parse(savedBytes);
   assert.deepEqual(saved.payload.nodes.filter(n=>n.type==="PROBE").map(n=>[n.id,n.label??null,n.x,n.y]),[
    ["QtProbe-A","A",610,40],["QtProbe-X","X",610,140],["Y",null,610,240],
   ]);
   assert.deepEqual(saved.payload.wires.filter(w=>["QtProbe-A","QtProbe-X","Y"].includes(w.to)),
    [{from:"B",to:"QtProbe-A",pin:0},{from:"X",to:"QtProbe-X",pin:0},{from:"A",to:"Y",pin:0}]);
   await page.getByTestId("nav-home").click();
   const duplicate=structuredClone(source);
   duplicate.outputs.push(["A","A"]);
   await open(page,payload("duplicate-output.mano",JSON.stringify({format:"mano-studio",version:1,kind:"circuit",payload:duplicate})));
   await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
   await page.getByTestId("nav-lab").click();
   await page.locator('[data-probe="QtProbe-A"]').filter({hasText:/^1$/}).waitFor();
   await page.getByTestId("nav-home").click();
   const invalid=structuredClone(saved);
   invalid.payload.nodes.find(n=>n.id==="QtProbe-A").label="X";
   await open(page,payload("mismatched-label.mano",JSON.stringify(invalid)));
   await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
   await page.getByTestId("nav-lab").click();
   await page.locator('[data-probe="QtProbe-A"]').filter({hasText:/^1$/}).waitFor();
   await page.getByTestId("nav-home").click();
   await open(page,payload("aliased-probes.mano",savedBytes));
   assert.equal(await probe.getAttribute("aria-label"),"A · PROBE");
   await page.locator('[data-probe="QtProbe-X"]').filter({hasText:/^1$/}).waitFor();
   await page.getByTestId("nav-home").click();
   const historical=structuredClone(saved);
   delete historical.payload.nodes.find(n=>n.id==="QtProbe-A").label;
   await open(page,payload("historical-native-id.mano",JSON.stringify(historical)));
   await page.getByTestId("project-status").filter({hasText:lang==="fa"?/بارگذاری شد/:/Project loaded/}).waitFor();
   assert.equal(await probe.getAttribute("aria-label"),"QtProbe-A · PROBE");
   assert.deepEqual(errors,[]);
   assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
});

test("A translated Qt layout preserves absolute coordinates and stays editable in the shifted canvas",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const valid=await fixture("qt-beta-offset-layout.mano"),source=JSON.parse(valid.buffer).payload;
  for(const [lang,width] of [["en",1280],["fa",430]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
   await page.goto(origin);
   await open(page,valid);
   const canvas=page.locator(".canvasWrap > svg");
   await canvas.waitFor({timeout:3000});
   const originValues=(await canvas.getAttribute("viewBox")).split(" ").map(Number);
   assert.ok(originValues[0]<0&&originValues[1]>0);
   assert.deepEqual(originValues.slice(2),[920,440]);
   const node=id=>page.locator('[data-node="'+id+'"]');
   const coordinates=id=>node(id).evaluate(el=>[el.transform.baseVal.getItem(0).matrix.e,el.transform.baseVal.getItem(0).matrix.f]);
   for(const [id,x,y] of source.positions)assert.deepEqual(await coordinates(id.replace(/^@/,"")),[x,y]);
   const b=await coordinates("B");
   assert.ok(b[0]>=originValues[0]&&b[0]+100<=originValues[0]+920);
   assert.ok(b[1]>=originValues[1]&&b[1]+56<=originValues[1]+440);
   await node("A").focus();
   await page.keyboard.press("ArrowRight");
   assert.deepEqual(await coordinates("A"),[-602.5,1020]);
   const drag=await node("X").evaluate(el=>{
    const p=new DOMPoint(50,22).matrixTransform(el.getScreenCTM());
    const q=new DOMPoint(70,32).matrixTransform(el.getScreenCTM());
    return {start:[p.x,p.y],end:[q.x,q.y]};
   });
   await page.mouse.move(...drag.start);
   await page.mouse.down();
   await page.mouse.move(...drag.end,{steps:4});
   await page.mouse.up();
   assert.deepEqual(await coordinates("X"),[-290,1100]);
   await page.getByTestId("truth-toggle").click();
   await page.getByTestId("truth-generate").click();
   await page.getByTestId("truth-apply-1").click();
   await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   const downloading=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const content=await readFile(await (await downloading).path());
   const saved=JSON.parse(content);
   assert.deepEqual(saved.payload.canvasOrigin,{x:originValues[0],y:originValues[1]});
   assert.deepEqual(saved.payload.nodes.filter(n=>n.id!=="B").map(({id,x,y})=>[id,x,y]),[["A",-602.5,1020],["X",-290,1100],["Y",-40,1110]]);
   await page.getByTestId("nav-home").click();
   const tooWide=structuredClone(source);
   tooWide.positions.find(p=>p[0]==="@Y")[1]=4500;
   await open(page,payload("does-not-fit.mano",JSON.stringify({format:"mano-studio",version:1,kind:"circuit",payload:tooWide})));
   await page.locator('[data-testid="home-project-status"][data-state="unsupported"]').waitFor();
   await page.getByTestId("nav-lab").click();
   assert.deepEqual(await coordinates("A"),[-602.5,1020]);
   await page.getByTestId("nav-home").click();
   const badOrigin=structuredClone(saved);badOrigin.payload.canvasOrigin.x=30000;
   await open(page,payload("invalid-origin.mano",JSON.stringify(badOrigin)));
   await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
   await open(page,payload("offset-native.mano",content));
   await canvas.waitFor();
   assert.equal(await canvas.getAttribute("viewBox"),originValues.join(" "));
   assert.deepEqual(await coordinates("X"),[-290,1100]);
   await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   await node("X").focus();
   await page.getByRole("button",{name:lang==="fa"?"حذف قطعه":"Delete selected",exact:true}).click();
   assert.equal(await node("X").count(),0);
   assert.equal(await canvas.getAttribute("viewBox"),originValues.join(" "));
   await page.getByRole("button",{name:lang==="fa"?"بازگشت":"Undo",exact:true}).click();
   assert.deepEqual(await coordinates("X"),[-290,1100]);
   assert.equal(await canvas.getAttribute("viewBox"),originValues.join(" "));
   assert.deepEqual(errors,[]);
   assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
});

test("Large Qt diagrams stay editable with exact coordinates across overview, detail and saved projects",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const qt=await fixture("qt-beta-multiframe-layout.mano");
  for(const [lang,width] of [["en",1440],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
   await page.goto(origin);
   await open(page,qt);
   const area=page.locator(".circuitViewport"),svg=area.locator("svg");
   await area.waitFor({timeout:4000});
   assert.equal(await area.getAttribute("data-camera"),"overview");
   const bounds=(await svg.getAttribute("viewBox")).split(" ").map(Number);
   assert.deepEqual(bounds.slice(2),[2545,702]);
   const find=page.getByTestId("circuit-view-jump"),node=id=>svg.locator('[data-node="'+id+'"]');
   const xy=id=>node(id).evaluate(el=>[el.transform.baseVal.getItem(0).matrix.e,el.transform.baseVal.getItem(0).matrix.f]);
   assert.deepEqual(await xy("A"),[-580.5,558]);assert.deepEqual(await xy("X"),[980.25,850]);assert.deepEqual(await xy("Y"),[1840.25,1180]);
   await page.getByTestId("circuit-view-detail").click();
   await find.selectOption("Y");
   assert.equal(await page.locator(".canvasLegend").isVisible(),false);
   const scroll=await area.evaluate(el=>[el.scrollLeft,el.scrollTop,el.clientWidth,el.clientHeight,el.scrollWidth]);
   assert.equal(scroll[4],2545);
   assert.ok(scroll[0]>600&&scroll[1]>0);
   const yInView=await node("Y").evaluate(n=>{
    const a=n.closest(".circuitViewport").getBoundingClientRect(),b=n.getBoundingClientRect();
    return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;
   });
   assert.equal(yInView,true);
   await node("Y").focus();
   await page.keyboard.press("ArrowLeft");
   assert.deepEqual(await xy("Y"),[1830.25,1180]);
   await find.selectOption("X");
   await area.scrollIntoViewIfNeeded();
   const drag=await node("X").evaluate(el=>{
    const p=new DOMPoint(50,22).matrixTransform(el.getScreenCTM());
    const q=new DOMPoint(70,32).matrixTransform(el.getScreenCTM());
    return {start:[p.x,p.y],end:[q.x,q.y]};
   });
   // The actual detail view maps screen units to world units without letterboxing.
   await page.mouse.move(...drag.start);await page.mouse.down();await page.mouse.move(...drag.end,{steps:4});await page.mouse.up();
   assert.deepEqual(await xy("X"),[1000.25,860]);
   await find.selectOption("Y");
   await page.getByRole("button",{name:lang==="fa"?"افزودن قطعه NOT":"Add component NOT",exact:true}).click();
   const placed=await node("N1").evaluate(n=>{
    const a=n.closest(".circuitViewport").getBoundingClientRect(),b=n.getBoundingClientRect();
    return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;
   });
   assert.equal(placed,true);
   await page.getByRole("button",{name:lang==="fa"?"بازگشت":"Undo",exact:true}).click();
   assert.equal(await node("N1").count(),0);
   await page.getByTestId("circuit-view-overview").click();
   assert.equal(await area.getAttribute("data-camera"),"overview");
   assert.equal(await svg.getAttribute("viewBox"),bounds.join(" "));
   assert.deepEqual(await xy("Y"),[1830.25,1180]);
   await page.getByTestId("truth-toggle").click();
   await page.getByTestId("truth-generate").click();
   await page.getByTestId("truth-apply-1").click();
   await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   const downloading=page.waitForEvent("download");
   await page.getByTestId("project-export").click();
   const content=await readFile(await (await downloading).path());
   const saved=JSON.parse(content);
   assert.deepEqual(saved.payload.canvasExtent,{width:2545,height:702});
   assert.deepEqual(saved.payload.canvasOrigin,{x:bounds[0],y:bounds[1]});
   assert.deepEqual(saved.payload.nodes.filter(n=>n.id!=="B").map(({id,x,y})=>[id,x,y]),
    [["A",-580.5,558],["X",1000.25,860],["Y",1830.25,1180]]);
   assert.deepEqual(saved.payload.wires.map(({from,to,pin})=>[from,to,pin]),[["A","X",0],["B","X",1],["X","Y",0]]);
   await page.getByTestId("nav-home").click();
   for(const extent of [{width:999999,height:702},{width:2545.5,height:702},{width:920,height:440}]){
    const malformed=structuredClone(saved);malformed.payload.canvasExtent=extent;
    await open(page,payload("invalid-extent.mano",JSON.stringify(malformed)));
    await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
   }
   await page.getByTestId("nav-lab").click();
   assert.deepEqual(await xy("Y"),[1830.25,1180]);
   await page.getByTestId("nav-home").click();
   await open(page,payload("large-native.mano",content));
   await area.waitFor();
   assert.equal(await area.getAttribute("data-camera"),"overview");
   assert.equal(await svg.getAttribute("viewBox"),bounds.join(" "));
   assert.deepEqual(await xy("X"),[1000.25,860]);
   await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   await page.getByTestId("circuit-view-detail").click();
   await page.reload();
   await page.getByTestId("nav-lab").click();
   await area.waitFor();
   assert.equal(await area.getAttribute("data-camera"),"overview");
   assert.equal(await svg.getAttribute("viewBox"),bounds.join(" "));
   assert.deepEqual(await xy("Y"),[1830.25,1180]);
   await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   const bodyFit=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   assert.ok(bodyFit<=1);
   if(lang==="en"){
    // Accepted Qt v2 documents may omit every position, including large netlists.
    const emptyLayout={format:"mano-logic",version:2,inputs:["A"],
      gates:Array.from({length:90},(_,i)=>({output:"N"+(i+1),op:"NOT",inputs:[i?"N"+i:"A"]})),
      outputs:[["Y","N90"]],positions:[]};
    await page.getByTestId("nav-home").click();
    await open(page,payload("dense-layout.mano",JSON.stringify({format:"mano-studio",version:1,kind:"circuit",payload:emptyLayout})));
    await area.waitFor();
    assert.equal(await svg.locator("[data-node]").count(),92);
    const assigned=await svg.locator("[data-node]").evaluateAll(nodes=>nodes.map(el=>el.getAttribute("transform")));
    assert.equal(new Set(assigned).size,92);
    await node("A").focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-probe="Y"]').filter({hasText:/^1$/}).waitFor();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Windows CRLF transport does not spend the normalized source's UTF-8 byte budget",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const max=1024*1024;
  // Match the near-boundary canonical image emitted by the full-program RTL engine.
  const body=["# ISZ I","T0: AR ← PC","T1: IR ← M[AR], PC ← PC + 1",
   "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)","D7' I T3: AR ← M[AR]",
   "D6T4: DR ← M[AR]","D6T5: DR ← DR + 1",
   "D6T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0"].join("\n");
  const program="MANO-PROGRAM 1\nENTRY 000\n"+Array.from({length:4096},(_,i)=>
   "\nWORD "+i.toString(16).toUpperCase().padStart(3,"0")+" EFFF\n"+body+"\n").join("")+"END-PROGRAM";
  assert.equal(Buffer.byteLength(program),1_032_228);
  const win=s=>s.replaceAll("\n","\r\n");
  const row=("# "+ "a".repeat(1021)+"\n");
  const remainder=max-4;
  const assembly=row.repeat(Math.floor(remainder/row.length))+"#".padEnd(remainder%row.length,"a")+"\nHLT";
  assert.equal(Buffer.byteLength(assembly),max);
  const utf16=(source,big=false)=>{const bytes=Buffer.from("\uFEFF"+source,"utf16le");return big?bytes.swap16():bytes;};
  for(const [lang,width] of [["en",1280],["fa",430]]){
   const page=await browser.newPage({viewport:{width,height:900}});
   const errors=[],egress=[];
   await page.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
   const get=id=>page.getByTestId(id);
   await page.goto(origin);
   await get("nav-rtl").click();
   await get("rtl-editor-toggle").click();
   const cases=[
    {file:"rtl-file-input",source:"rtl-source",prompt:"rtl-file",error:"rtl-error",code:"RTL_LIMIT",ext:"rtl",draft:"AC ← 0",canonical:program,wire:Buffer.from(win(program))},
    {nav:"direction-reverse",file:"reverse-file",source:"reverse-source",prompt:"reverse-file",error:"reverse-error",code:"ASM_LIMIT",ext:"asm",draft:"CLA",canonical:assembly,big:true},
    {nav:"nav-cpu",file:"cpu-file",source:"cpu-source",prompt:"cpu-file",error:"cpu-file-error",code:"ASM_LIMIT",ext:"asm",draft:"CLA",canonical:assembly,big:false},
   ];
   for(const c of cases){
    if(c.nav)await get(c.nav).click();
    const source=get(c.source),picker=get(c.file),error=get(c.error),confirm=get(c.prompt+"-confirm"),keep=get(c.prompt+"-cancel");
    const pick=(buffer,name="classroom."+c.ext)=>picker.setInputFiles({name,buffer,mimeType:"application/octet-stream"});
    await source.fill(c.draft);
    const wire=c.wire??utf16(win(c.canonical),c.big);
    assert.ok(wire.length>(c.wire?max:2*max+2)&&Buffer.byteLength(c.canonical)<=max);
    await pick(wire);
    await confirm.or(error).waitFor({timeout:8000});
    assert.equal(await confirm.count(),1,"a transport-only CR must not exhaust the source allowance");
    await keep.click();
    assert.equal(await source.inputValue(),c.draft);
    await pick(wire);
    await confirm.click();
    assert.ok(await source.inputValue()===c.canonical,"the entire normalized draft is recovered");
    const oversized="#".repeat(max+1);
    for(const bad of [Buffer.from(oversized),utf16(oversized,true),Buffer.alloc(4*max+3,0x20)]){
     await pick(bad);
     await error.filter({hasText:c.code}).waitFor();
     assert.equal(await confirm.count(),0);
     assert.ok(await source.inputValue()===c.canonical,"a rejected file must not replace the recovered draft");
    }
   }
   assert.deepEqual(errors,[]);
   assert.deepEqual(egress,[]);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Home keeps the last verified preview while another local file is read or rejected",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const cpu=await fixture("qt-cpu-edited-memory.mano"),halted=await fixture("qt-cpu-halted.mano");
  const map=await fixture("qt-karnaugh-two-sop.mano");
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   try{
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;
     File.prototype.arrayBuffer=function(){
      if(!this.name.startsWith("waiting-"))return read.call(this);
      return new Promise(resolve=>{window.finishPreviewRead=async()=>resolve(await read.call(this));});
     };
    },lang);
    const get=id=>page.getByTestId(id);
    const status=state=>page.locator(`[data-testid="home-project-status"][data-state="${state}"]`).waitFor();
    await page.goto(origin);await open(page,cpu);
    const preview=get("cpu-checkpoint-preview"),source=get("cpu-checkpoint-source"),address=get("cpu-checkpoint-memory-address");
    await preview.waitFor();
    await get("cpu-checkpoint-source-toggle").click();
    await address.fill("3A5");await address.press("Enter");
    const oldSource=await source.textContent();
    await open(page,payload("broken.mano","{broken"));await status("invalid");
    assert.equal(await preview.isVisible(),true,"an invalid replacement must not dismiss a verified preview");
    assert.equal(await address.inputValue(),"3A5");
    assert.equal(await source.textContent(),oldSource);

    await open(page,{...halted,name:cpu.name});
    await page.locator('[data-testid="cpu-checkpoint-status"][data-halted="true"]').waitFor();
    assert.equal(await source.count(),0,"new content with the same filename starts fresh");
    assert.notEqual(await address.inputValue(),"3A5");

    await open(page,{...map,name:"waiting-map.mano"});await status("reading");
    assert.equal(await preview.isVisible(),true,"keep the old project until a new file is verified");
    await preview.getByRole("heading",{level:2}).press("Escape");
    await preview.waitFor({state:"detached"});
    await page.evaluate(async()=>{
     await window.finishPreviewRead();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.equal(await get("karnaugh-preview").count(),0,"closing the preview cancels a stale open");
    assert.equal(await get("home-project-status").count(),0);
    assert.equal(await get("home-project-open").evaluate(e=>e===document.activeElement),true);
    await open(page,map);await get("karnaugh-preview").waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Microprogram project opens lossless drafts and rejects invalid envelopes in both languages",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const recipe={symbolic:"unfinished ?",control:"00:60000",memory:"",registers:{car:"00",sbr:"00",ac:"0007",dr:"0000",ar:"000",pc:"000"},steps:"3",watch:""};
  const pack=p=>JSON.stringify({format:"mano-project",version:1,kind:"microprogram",payload:p});
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1280,height:900}});
   try{
    const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(l=>{localStorage.setItem("mano.lang",l);localStorage.setItem("mano.tour","done");},lang);
    await page.goto(origin);await open(page,payload("micro.mano",pack(recipe)));
    const get=id=>page.getByTestId(id);await get("micro-control").waitFor();
    assert.equal(await get("micro-control").inputValue(),recipe.control);
    await get("micro-symbolic").evaluate(el=>el.closest("details").open=true);
    assert.equal(await get("micro-symbolic").inputValue(),recipe.symbolic);
    const changed={...recipe,control:"00:40000"};
    await get("micro-file").setInputFiles(payload("replacement.mano",pack(changed)));
    await get("micro-keep").waitFor();await get("micro-keep").press("Escape");
    assert.equal(await get("micro-control").inputValue(),recipe.control);
    await get("micro-file").setInputFiles(payload("replacement.mano",pack(changed)));
    await get("micro-replace").click();
    assert.equal(await get("micro-control").inputValue(),changed.control);
    for(const bad of [pack({...recipe,registers:{...recipe.registers,extra:"1"}}),pack(recipe).replace('"version":1','"version":1,"version":1'),pack({...recipe,symbolic:"x".repeat(65537)}),pack({...recipe,steps:3}),pack(recipe).replace('"version":1','"version":2')]){
     await get("micro-file").setInputFiles(payload("invalid.mano",bad));await page.locator('[data-testid="micro-file-status"][data-state="invalid"]').waitFor();assert.equal(await get("micro-control").inputValue(),changed.control);
    }
    const download=page.waitForEvent("download");await get("micro-save").click();const saved=await download;
    assert.equal(saved.suggestedFilename(),"microprogram.mano");assert.deepEqual(JSON.parse(await readFile(await saved.path(),"utf8")).payload,changed);
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Home asks before replacing a different recoverable architecture draft",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 const key="mano.classroom.session-draft.v1.architecture";
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const [lang,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   try{
    await context.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await context.newPage(),errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(language=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);},lang);
    await page.goto(origin);
    const get=id=>page.getByTestId(id);
    const current=()=>page.evaluate(k=>sessionStorage.getItem(k),key);
    const file=content=>payload("classroom-architecture.mano",content);
    await get("home-architecture").click();
    await get("arch-steps").fill("3");
    const replacement=await current();
    await get("arch-steps").fill("7");
    const draft=await current();
    assert.equal(JSON.parse(draft).payload.steps,7);
    await get("nav-home").click();
    await open(page,file(replacement));
    const keep=get("home-architecture-keep");
    await keep.waitFor({timeout:3000});
    assert.equal(await get("home-panel").isVisible(),true);
    assert.equal(await current(),draft);
    assert.equal(await keep.evaluate(e=>document.activeElement===e),true);
    await keep.press("Escape");
    assert.equal(await get("home-architecture-replacement").count(),0);
    assert.equal(await get("home-project-open").evaluate(e=>e===document.activeElement),true);
    assert.equal(await current(),draft);

    await open(page,file(replacement));
    await keep.waitFor();
    await open(page,file('{"invalid":true}'));
    await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();
    assert.equal(await get("home-architecture-replacement").count(),0);
    assert.equal(await current(),draft);

    await open(page,file(replacement));
    await keep.waitFor();
    await get("nav-cpu").click();
    await get("nav-home").click();
    assert.equal(await get("home-architecture-replacement").count(),0);
    assert.equal(await current(),draft);

    await open(page,file(replacement));
    await get("home-architecture-confirm").click();
    assert.equal(await get("arch-steps").inputValue(),"3");
    assert.equal(JSON.parse(await current()).payload.steps,3);

    await get("nav-home").click();
    await open(page,file(replacement));
    await get("arch-steps").waitFor();
    assert.equal(await get("home-architecture-replacement").count(),0,"same snapshot opens directly");
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Fractional Qt circuits exactly spanning the frame export and reopen without shifting coordinates",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4299","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let listening=false;
  for(let i=0;i<80;i++){try{listening=(await fetch(origin)).ok;if(listening)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  assert.ok(listening);
  browser=await chromium.launch();
  const cases=[
   {lang:"en",width:1280,points:[[-99.9,-1.25],[720.1,42.5]],w:920},
   {lang:"fa",width:390,points:[[100.03,-99.9],[3680.03,1604.1]],w:3680},
  ];
  for(const {lang,width,points,w} of cases){
   const context=await browser.newContext({viewport:{width,height:820}});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();
    await page.goto(origin);
    const file=payload("fractional-frame.mano",JSON.stringify({
     format:"mano-logic",version:2,inputs:["A"],gates:[],outputs:[["A","A"]],
     positions:[["A",...points[0]],["@A",...points[1]]],
    }));
    const loaded=lang==="fa"?/بارگذاری شد/:/Project loaded/;
    const projectStatus=page.getByTestId("project-status");
    await page.getByTestId("nav-lab").click();
    await page.getByRole("button",{name:lang==="fa"?"افزودن قطعه XOR":"Add component XOR",exact:true}).click();
    await page.getByTestId("nav-home").click();
    await open(page,file);
    await page.getByTestId("project-replace-confirm").click();
    await projectStatus.filter({hasText:loaded}).waitFor();
    const downloaded=page.waitForEvent("download",{timeout:4500}).catch(()=>null);
    await page.getByTestId("project-export").click();
    const d=await downloaded;
    const result=page.getByTestId("project-export-status");
    assert.ok(d,"Imported coordinates must be exportable: "+(await result.count()?await result.innerText():"no result"));
    const bytes=await readFile(await d.path());
    const saved=JSON.parse(bytes);
    assert.deepEqual(saved.payload.nodes.map(n=>[n.x,n.y]),points);
    assert.equal(saved.payload.canvasExtent?.width??920,w);
    assert.deepEqual(saved.payload.wires,[{from:"A",to:"QtProbe-A",pin:0}]);
    await page.getByTestId("nav-home").click();
    await open(page,payload("fractional-reopened.mano",bytes));
    await projectStatus.filter({hasText:loaded}).waitFor();
    assert.equal(await page.getByTestId("project-replace-prompt").count(),0);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});


test("Nonempty blank-looking classroom drafts require replacement consent",async()=>{
 const url="http://127.0.0.1:4397";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4397","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const draft=" \t\n\u00a0 ";
  for(const [lang,width] of [["en",1100],["fa",430]]){
   const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
   const errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.route("**/*",route=>new URL(route.request().url()).origin===url?route.continue():route.abort());
   await page.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
   const get=id=>page.getByTestId(id);
   const sourceFile=(name,text)=>({name,mimeType:"text/plain",buffer:Buffer.from(text)});
   await page.goto(url);
   await get("nav-rtl").click();
   await get("rtl-editor-toggle").click();
   for(const [id,picker,ext,input,loadExample] of [
    ["rtl","rtl-file-input","rtl","AC ← 0",()=>get("rtl-example").click()],
    ["reverse","reverse-file","asm","HLT",()=>get("reverse-example").click()],
    ["cpu","cpu-file","asm","ORG 100\nHLT\nEND",()=>get("cpu-panel").getByRole("button",{name:lang==="fa"?"مثال":"Example",exact:true}).click()],
   ]){
    if(id==="reverse")await get("direction-reverse").click();
    if(id==="cpu")await get("nav-cpu").click();
    const editor=get(id+"-source");
    await editor.fill(draft);
    await loadExample();
    const keepExample=get(id+(id==="reverse"?"-file":"-example")+"-cancel");
    await keepExample.waitFor({timeout:2200});
    assert.equal(await editor.inputValue(),draft);
    assert.equal(await keepExample.evaluate(element=>element===document.activeElement),true);
    await keepExample.press("Escape");
    assert.equal(await editor.inputValue(),draft);
    const file=sourceFile("classroom."+ext,input);
    await get(picker).setInputFiles(file);
    const keepFile=get(id+"-file-cancel");
    await keepFile.waitFor({timeout:2200});
    assert.equal(await editor.inputValue(),draft);
    await keepFile.press("Escape");
    const downloaded=page.waitForEvent("download");
    await get(id+"-save-source").click();
    assert.equal(await readFile(await (await downloaded).path(),"utf8"),draft);
    await get(picker).setInputFiles(file);
    await get(id+"-file-confirm").click();
    assert.equal(await editor.inputValue(),input);
    await editor.fill("");
    await get(picker).setInputFiles(file);
    await page.waitForFunction(([id,input])=>document.querySelector('[data-testid="'+id+'-source"]')?.value===input,[id,input]);
    assert.equal(await keepFile.count(),0);
   }
   for(const [kind,id,content] of [["rtl","rtl","AC ← 0"],["asm","reverse","CLA"]]){
    await get("nav-rtl").click();
    if(id==="rtl"&&await get("direction-forward").isVisible())await get("direction-forward").click();
    if(id==="reverse"&&await get("direction-reverse").isVisible())await get("direction-reverse").click();
    const editor=get(id+"-source");
    await editor.fill(draft);
    await get("nav-home").click();
    await get("home-project-input").setInputFiles(sourceFile("legacy-"+kind+".mano",JSON.stringify({
     format:"mano-studio",version:1,kind,payload:content,
    })));
    const keep=get(id+"-file-cancel");
    await keep.waitFor({timeout:2200});
    assert.equal(await editor.inputValue(),draft);
    await keep.press("Escape");
    assert.equal(await editor.inputValue(),draft);
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Explicitly cancelling a pending Circuit Lab import preserves the circuit and permits reopening",async()=>{
 const cancelOrigin="http://127.0.0.1:4418";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4418","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let listening=false;
  for(let i=0;i<80;i++){
   if(server.exitCode!==null)break;
   try{if((await fetch(cancelOrigin)).ok){listening=true;break;}}catch{}
   await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(listening,"Circuit Lab preview server did not start");
  browser=await chromium.launch();
  const valid=await fixture("qt-beta-full-adder.mano");
  for(const [lang,width,useIpc] of [["en",1280,false],["fa",390,true]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===cancelOrigin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(({language,useIpc})=>{
    localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);
    const read=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function(){
     if(!this.name.startsWith("delayed-"))return read.call(this);
     return new Promise(resolve=>{window.finishAbandonedCircuitRead=async()=>{
      window.finishAbandonedCircuitRead=null;resolve(await read.call(this));
     };});
    };
    if(useIpc)window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="simulate_circuit"&&window.pauseImportedCircuit&&args.nodes.some(node=>node.id==="Cin")){
      window.pauseImportedCircuit=false;
      return new Promise(resolve=>{window.finishCircuitEvaluation=()=>resolve({});});
     }
     return {};
    }}};
   },{language:lang,useIpc});
   await page.goto(cancelOrigin);
   const get=id=>page.getByTestId(id);
   const graph=()=>page.locator("[data-node]").evaluateAll(nodes=>nodes.map(n=>[n.getAttribute("data-node"),n.getAttribute("transform")]));
   await get("nav-lab").click();
   const original=await graph();
   assert.ok(original.length>1);
   const cancel=async()=>{
    const button=get("project-cancel-import");
    assert.equal(await button.innerText(),lang==="fa"?"لغو باز کردن پروژه":"Cancel import");
    await button.press("Enter");
    await waitForText(page,"project-status",lang==="fa"?/لغو شد/:/Import cancelled/);
    assert.equal(await get("project-status").getAttribute("role"),"status");
    assert.equal(await get("project-open").evaluate(el=>document.activeElement===el),true);
    assert.equal(await button.count(),0);
   };
   const settle=()=>page.evaluate(async()=>{
    await window.finishAbandonedCircuitRead();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   for(const selected of [{...valid,name:"delayed-replacement.mano"},payload("delayed-invalid.mano","{not a project")]){
    await get("project-file").setInputFiles(selected);
    await get("project-status").waitFor();
    await page.waitForFunction(()=>typeof window.finishAbandonedCircuitRead==="function");
    await get("nav-cpu").click();
    assert.equal(await get("nav-cpu").getAttribute("aria-current"),"page");
    await get("nav-lab").click();
    await cancel();
    await settle();
    assert.deepEqual(await graph(),original,"a cancelled file must not replace the current circuit");
    await waitForText(page,"project-status",lang==="fa"?/لغو شد/:/Import cancelled/);
    assert.equal(await get("project-replace-prompt").count(),0);
    assert.equal(await get("project-export").isEnabled(),true);
   }
   if(useIpc){
    await page.evaluate(()=>{window.pauseImportedCircuit=true;});
    await get("project-file").setInputFiles(valid);
    await page.waitForFunction(()=>typeof window.finishCircuitEvaluation==="function");
    await cancel();
    await page.evaluate(async()=>{
     window.finishCircuitEvaluation();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.deepEqual(await graph(),original,"an in-flight desktop evaluation must not commit after cancellation");
    await waitForText(page,"project-status",/لغو شد/);
   }
   await get("project-file").setInputFiles(valid);
   await waitForText(page,"project-status",lang==="fa"?/بارگذاری شد/:/Project loaded/);
   assert.notDeepEqual(await graph(),original,"an explicitly selected new import still loads");
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Home returns focus after an unsuccessful project read only if Cancel owned it",async()=>{
 const url="http://127.0.0.1:4341";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4341","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;
     File.prototype.arrayBuffer=function(){
      if(this.name!=="deferred.mano")return read.call(this);
      return new Promise((ok,no)=>{window.finishBrokenRead=async reject=>{
       delete window.finishBrokenRead;
       if(reject)no(new Error("synthetic read failure"));
       else ok(await read.call(this));
      };});
     };
    },lang);
    const get=id=>page.getByTestId(id);
    const hasFocus=locator=>locator.evaluate(element=>element===document.activeElement);
    await page.goto(url);
    const editor=get("home-search"),opener=get("home-project-open"),cancel=get("home-project-cancel"),status=get("home-project-status");
    await open(page,await fixture("qt-karnaugh-two-sop.mano"));
    const preview=get("karnaugh-preview");
    await preview.waitFor();
    const previous=await preview.innerText();
    for(const [reject,moveFocus] of [[false,false],[true,false],[false,true]]){
     const chooser=page.waitForEvent("filechooser");
     await opener.press("Enter");
     await (await chooser).setFiles(payload("deferred.mano","{not valid JSON"));
     await page.waitForFunction(()=>typeof window.finishBrokenRead==="function");
     await page.keyboard.press("Tab");
     assert.equal(await hasFocus(cancel),true,lang+": pending action is reachable by Tab");
     if(moveFocus){await editor.fill("Mano");await editor.focus();}
     await page.evaluate(reject=>window.finishBrokenRead(reject),reject);
     await status.waitFor();await cancel.waitFor({state:"detached"});
     assert.equal(await status.getAttribute("role"),"alert");
     assert.equal(await status.getAttribute("data-state"),"invalid");
     assert.equal(await hasFocus(moveFocus?editor:opener),true,lang+": recover only focus that would have vanished");
     if(moveFocus)assert.equal(await editor.inputValue(),"Mano");
     assert.equal(await get("home-panel").isVisible(),true);
     assert.equal(await preview.innerText(),previous,lang+": verified preview survives a failed read");
    }
    const chooser=page.waitForEvent("filechooser");
    await opener.press("Enter");
    await (await chooser).setFiles({...await fixture("qt-databus-checkpoint.mano"),name:"deferred.mano"});
    await page.waitForFunction(()=>typeof window.finishBrokenRead==="function");
    await page.keyboard.press("Tab");
    assert.equal(await hasFocus(cancel),true);
    await page.keyboard.press("Escape");
    assert.equal(await status.getAttribute("data-state"),"cancelled");
    assert.equal(await hasFocus(opener),true);
    await page.evaluate(async()=>{
     await window.finishBrokenRead(false);
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    assert.equal(await get("databus-preview").count(),0);
    assert.equal(await preview.innerText(),previous);
    assert.equal(await hasFocus(opener),true,lang+": late completion cannot take focus");

    const nextChooser=page.waitForEvent("filechooser");
    await opener.press("Enter");
    await (await nextChooser).setFiles({...await fixture("qt-beta-source-rtl.mano"),name:"deferred.mano"});
    await page.waitForFunction(()=>typeof window.finishBrokenRead==="function");
    await page.keyboard.press("Tab");
    assert.equal(await hasFocus(cancel),true);
    await page.evaluate(()=>{
     window.successFocus=[];
     document.addEventListener("focusin",event=>window.successFocus.push(event.target.getAttribute("data-testid")));
     return window.finishBrokenRead(false);
    });
    const keep=get("rtl-file-cancel");
    await keep.waitFor();
    assert.equal(await hasFocus(keep),true,lang+": successful navigation leaves focus with the safe replacement action");
    assert.equal(await page.evaluate(()=>window.successFocus.includes("home-project-open")),false,lang+": do not restore focus into a disappearing Home panel");
    await page.keyboard.press("Escape");
    assert.equal(await get("rtl-file-confirm").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});

test("Successful Home previews preserve focus moved during an asynchronous read",async()=>{
 const url="http://127.0.0.1:4349";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4349","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  const cases=[
   ["qt-karnaugh-two-sop.mano","karnaugh-preview"],
   ["qt-databus-checkpoint.mano","databus-preview"],
   ["qt-state-design-moore.mano","state-file-preview"],
   ["qt-cpu-edited-memory.mano","cpu-checkpoint-preview"],
  ];
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;
     File.prototype.arrayBuffer=function(){
      if(!this.name.startsWith("waiting-"))return read.call(this);
      return new Promise(resolve=>{window.finishHomePreview=async()=>{
       delete window.finishHomePreview;
       resolve(await read.call(this));
      };});
     };
    },lang);
    const get=id=>page.getByTestId(id);
    const hasFocus=locator=>locator.evaluate(element=>element===document.activeElement);
    const opener=get("home-project-open"),editor=get("home-search"),cancel=get("home-project-cancel");
    const release=()=>page.evaluate(async()=>{
     await window.finishHomePreview();
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    async function begin(name){
     const chooser=page.waitForEvent("filechooser");
     await opener.press("Enter");
     await (await chooser).setFiles({...await fixture(name),name:"waiting-"+name});
     await page.waitForFunction(()=>typeof window.finishHomePreview==="function");
     await page.keyboard.press("Tab");
     assert.equal(await hasFocus(cancel),true,lang+": pending action is keyboard reachable");
    }
    await page.goto(url);
    for(const [name,id] of cases){
     const preview=get(id),heading=preview.locator("h2");
     await begin(name);
     await editor.fill("Man");
     await editor.focus();
     await release();
     await preview.waitFor();
     assert.equal(await hasFocus(editor),true,lang+" "+id+": completion must not steal the user's newer focus");
     await page.keyboard.type("o");
     assert.equal(await editor.inputValue(),"Mano",lang+" "+id+": typing continues in the original input");
     await editor.fill("");

     // A second open still transfers ready-to-review focus when Cancel owned it.
     await begin(name);
     await release();
     assert.equal(await hasFocus(heading),true,lang+" "+id+": owned focus follows the ready preview");
     await heading.press("Escape");
     await preview.waitFor({state:"detached"});
     assert.equal(await hasFocus(opener),true,lang+" "+id+": closing returns to Open saved project");
    }
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
