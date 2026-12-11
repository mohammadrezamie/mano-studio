import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const origin="http://127.0.0.1:4337";
const file=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.from(body)});
const fixture=async name=>file(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
const values=(row)=>row.locator("th, td").allTextContents();

test("Home reads Qt-written state designs and replays bounded checkpoints without changing an open draft",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const moore=await fixture("qt-state-design-moore.mano"), mooreRun=await fixture("qt-state-run-moore.mano");
  const mealy=await fixture("qt-state-design-mealy.mano"), mealyRun=await fixture("qt-state-run-mealy.mano"), empty=await fixture("qt-state-run-empty.mano");
 const oracle=JSON.parse((await fixture("qt-state-checkpoint-oracle.json")).buffer);
 const observedTrace=(trace)=>trace.locator("tbody tr").evaluateAll(rows=>rows.map(r=>Array.from(r.cells,x=>x.textContent)));
 const evidence=(kind,bits)=>oracle[kind].trace.map(([present,input,next,output],i)=>
  [String(i+1),present.toString(2).padStart(bits,"0"),String(input),next.toString(2).padStart(bits,"0"),String(output)]);
 const expectedSummary=(kind,bits)=>[oracle[kind].base.toString(2).padStart(bits,"0"),String(oracle[kind].selected),oracle[kind].state.toString(2).padStart(bits,"0")];
  for(const [language,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}}),errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin&&route.request().method()==="GET")return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();page.setDefaultTimeout(4500);page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",lang);},language);
   const get=id=>page.getByTestId(id);
   await page.goto(origin);
   await get("nav-cpu").click();await get("cpu-source").fill("INC\nHLT");
   await get("nav-lab").click();
   await page.getByRole("button",{name:language==="fa"?"افزودن قطعه XOR":"Add component XOR",exact:true}).click();
   const graph=()=>page.locator("[data-node]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-node")));
   const original=await graph();
   await get("nav-home").click();
   const open=selected=>get("home-project-input").setInputFiles(selected);
   const preview=get("state-file-preview"),table=get("state-transitions"),trace=get("state-checkpoint-trace");
   const title=preview.getByRole("heading",{level:2});
   await open(moore);await table.waitFor();
   assert.equal(await title.evaluate(e=>document.activeElement===e),true);
   assert.equal(await table.getAttribute("dir"),"ltr");
   assert.equal(await table.locator("tbody tr").count(),4);
   assert.deepEqual(await values(table.locator("tbody tr").nth(2)),["1","0","1","1"]);
   assert.equal(await trace.count(),0);
   assert.match(await get("state-file-type").innerText(),/Moore.*T/);
   await title.press("Escape");await preview.waitFor({state:"detached"});
   assert.equal(await get("home-project-open").evaluate(e=>document.activeElement===e),true);
   await open(mealy);await table.waitFor();assert.equal(await table.locator("tbody tr").count(),16);
   assert.deepEqual(await values(table.locator("tbody tr").last()),["111","1","111","0"]);
   assert.match(await get("state-file-type").innerText(),/Mealy.*JK/);
   await open({...mooreRun,name:"پروژهٔ مورو.mano",buffer:Buffer.concat([Buffer.from([239,187,191]),mooreRun.buffer])});
   await trace.waitFor();
   assert.deepEqual(await observedTrace(trace),evidence("moore",1));
   assert.deepEqual(await get("state-checkpoint-summary").locator("code").allTextContents(),expectedSummary("moore",1));
   await open(mealyRun);await preview.getByText(mealyRun.name,{exact:true}).waitFor();await trace.waitFor();
   assert.equal(await trace.locator("tbody tr").count(),64);
   assert.deepEqual(await observedTrace(trace),evidence("mealy",3));
   assert.deepEqual(await get("state-checkpoint-summary").locator("code").allTextContents(),expectedSummary("mealy",3));
   await trace.locator("..").focus();await trace.locator("..").press("End");
   await page.waitForFunction(()=>document.querySelector('[data-testid="state-checkpoint-trace"]')?.parentElement.scrollTop>0);
   await open(empty);
   await get("state-no-steps").waitFor();
   assert.equal(await trace.count(),0);
   assert.deepEqual(await get("state-checkpoint-summary").locator("code").allTextContents(),expectedSummary("empty",3));
   assert.equal(await preview.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
   const invalids=[
    [file("wrong-extension.json",moore.buffer),"unsupported"],
    [file("mixed.moore.mano",moore.buffer.toString().replace(/\[\s*1,\s*0\s*\]/,"[1, 1]")),"invalid"],
    [file("duplicate.mano",moore.buffer.toString().replace('"bits": 1','"bits": 1, "bits": 1')),"invalid"],
    [file("missing.mano",JSON.stringify({...JSON.parse(mealy.buffer),payload:{...JSON.parse(mealy.buffer).payload,table:[[0,0]]}})),"invalid"],
    ...[["base",8],["selected",true],["inputs",Array(65).fill(0)],["inputs",[2]],["trace",[[0,0,1,1]]]].map(([key,v])=>{
     const x=JSON.parse(mealyRun.buffer);x.payload[key]=v;return [file("malformed-"+key+".mano",JSON.stringify(x)),"invalid"];
    })
   ];
   for(const [bad,state] of invalids){
    await open(bad);
    await page.locator('[data-testid="home-project-status"][data-state="'+state+'"]').waitFor();
    assert.equal(await preview.getByText(empty.name,{exact:true}).isVisible(),true);
    assert.deepEqual(await get("state-checkpoint-summary").locator("code").allTextContents(),expectedSummary("empty",3));
   }
   await page.evaluate(()=>{
    const read=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){
     if(!this.name.startsWith("delayed-"))return read.call(this);
     return new Promise(resolve=>{window.finishStateRead=async()=>resolve(await read.call(this));});};
   });
   await open({...mealyRun,name:"delayed-state.mano"});
   await page.locator('[data-testid="home-project-status"][data-state="reading"]').waitFor();
   await get("nav-cpu").click();
   await page.evaluate(async()=>{await window.finishStateRead();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
   assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");assert.equal(await preview.count(),0);
   await get("nav-lab").click();assert.deepEqual(await graph(),original);
   await get("project-file").setInputFiles(moore);await get("project-status").filter({hasText:language==="fa"?/نسخهٔ Qt/:/Qt edition/}).waitFor();
   assert.deepEqual(await graph(),original);assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});
