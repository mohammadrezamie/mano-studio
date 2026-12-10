import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const origin="http://127.0.0.1:4337";
const file=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.from(body)});
const fixture=async name=>file(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
test("saved Qt data bus is read-only and renders only a current verified native replay",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const saved=await fixture("qt-databus-checkpoint.mano");
  const expected=JSON.parse((await fixture("qt-databus-expected.json")).buffer);
  for(const [language,width,desktop] of [["en",1280,false],["fa",390,false],["fa",390,true]]){
   const context=await browser.newContext({viewport:{width,height:900}}),errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin&&route.request().method()==="GET")return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();page.setDefaultTimeout(5000);page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(({language,desktop})=>{
    localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",language);
    window.testBusRequests=[];
    if(desktop)window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="replay_databus"){
      window.testBusRequests.push(args);
      return new Promise((resolve,reject)=>{window.testBusReply=resolve;window.testBusFail=reject;});
     }
     if(command==="smoke_enabled")return false;
     return command==="simulate_circuit"?{}:null;
    }}};
   },{language,desktop});
   await page.goto(origin);
   const get=id=>page.getByTestId(id);
   await get("nav-cpu").click();await get("cpu-source").fill("INC\nHLT");await get("nav-home").click();
   const open=entry=>get("home-project-input").setInputFiles(entry),preview=get("databus-preview"),result=get("databus-result");
   const compare=preview.getByRole("button",{name:"بازپخش با موتور Rust",exact:true});
   await open(saved);await preview.waitFor();
   assert.equal(await preview.getByRole("heading",{level:2}).evaluate(x=>document.activeElement===x),true);
   assert.equal(await preview.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
   assert.deepEqual(await get("databus-events").locator("tbody tr").nth(1).locator("th,td").allTextContents(),["2","ALU","R0, R1","0000","ADC","1"]);
   assert.deepEqual(await get("databus-staged").locator("tbody td").allTextContents(),["RAM, R0","R1","0000","ADD","0"]);
   assert.equal(await result.count(),0);
   if(desktop){
    await compare.click();
    assert.equal(await get("databus-run").isDisabled(),true);
    assert.deepEqual(await page.evaluate(()=>window.testBusRequests[0].checkpoint.controls),
      {sources:["RAM","R0"],destinations:["R1"],external:0,operation:"ADD",carry:0});
    const invalid=structuredClone(expected);invalid.cycles[0].write.address=6;
    await page.evaluate(value=>window.testBusReply(value),invalid);
    await preview.getByRole("alert").waitFor();
    assert.equal(await result.count(),0);
    await compare.click();await page.evaluate(()=>window.testBusFail("mock failure"));
    await preview.getByRole("alert").waitFor();
    await compare.click();await page.evaluate(value=>window.testBusReply(value),expected);await result.waitFor();
    assert.deepEqual(await get("databus-trace").locator("tbody tr").evaluateAll(rows=>rows.map(r=>r.cells[2].textContent)),
      ["0110","1000","10XX","ZZZZ"]);
    assert.equal(await get("databus-trace").locator("tbody tr").first().locator("td").nth(4).textContent(),"0011: 1001 → 0110");
    assert.equal(await get("databus-staged-bits").textContent(),"X000");
    await result.getByRole("status").waitFor();
    await compare.click();await get("nav-cpu").click();
    await page.evaluate(async value=>{window.testBusReply(value);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},expected);
    assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");
    assert.equal(await preview.count(),0);
    await get("nav-home").click();assert.equal(await result.count(),0);
   }else{
    assert.equal(await compare.count(),0);
    assert.deepEqual(await page.evaluate(()=>window.testBusRequests),[]);
    await preview.getByRole("heading",{level:2}).press("Escape");await preview.waitFor({state:"detached"});
    assert.equal(await get("home-project-open").evaluate(x=>document.activeElement===x),true);
   }
   for(const [name,mutate] of [
    ["clocked-contention",x=>{x.payload.events[0].sources=["AR","R0"];}],
    ["duplicate-pin",x=>{x.payload.controls.destinations=["R1","R1"];}],
    ["invalid-word",x=>{x.payload.ram[0]=16;}],
    ["too-many-events",x=>{x.payload.events=Array(65).fill(x.payload.events[0]);}],
    ["half-ALU",x=>{delete x.payload.events[1].carry;}],
    ["extra-data",x=>{x.payload.result={};}],
   ]){
    const edited=JSON.parse(saved.buffer.toString());mutate(edited);
    await open(file(name+".mano",JSON.stringify(edited)));
    await page.locator('[data-testid="home-project-status"][data-state="invalid"]').waitFor();assert.equal(await preview.count(),0);
   }
   await get("nav-cpu").click();assert.equal(await get("cpu-source").inputValue(),"INC\nHLT");
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);await context.close();
  }
 }finally{await browser?.close();server.kill();}
});
