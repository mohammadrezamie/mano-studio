import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const origin="http://127.0.0.1:4299";
const payload=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.from(body)});
const fixture=async name=>payload(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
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
