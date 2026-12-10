import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const origin="http://127.0.0.1:4337";
const file=(name,body)=>({name,mimeType:"application/json",buffer:Buffer.from(body)});
const fixture=async name=>file(name,await readFile(new URL("./fixtures/"+name,import.meta.url)));
const options=[
 ["qt-karnaugh-two-sop.mano",["0","1"],["0","1"],[0,1,2,3],["0","1","X","1"],"SOP"],
 ["qt-karnaugh-three-pos.mano",["0","1"],["00","01","11","10"],[0,1,3,2,4,5,7,6],["X","0","1","1","0","X","0","1"],"POS"],
 ["qt-karnaugh-four-pos.mano",["00","01","11","10"],["00","01","11","10"],[0,1,3,2,4,5,7,6,12,13,15,14,8,9,11,10],
  ["0","1","X","0","0","1","1","X","0","1","1","0","1","0","X","1"],"POS"]
];

test("Home previews exact legacy Karnaugh values without replacing active drafts",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const [language,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();
   page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",lang);},language);
   await page.goto(origin);
   await page.getByTestId("nav-cpu").click();
   await page.getByTestId("cpu-source").fill("INC\nHLT");
   await page.getByTestId("nav-lab").click();
   await page.getByRole("button",{name:language==="fa"?"افزودن قطعه XOR":"Add component XOR",exact:true}).click();
   const graph=()=>page.locator("[data-node]").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-node")));
   const original=await graph();
   await page.getByTestId("nav-home").click();
   const open=selected=>page.getByTestId("home-project-input").setInputFiles(selected);
   const preview=page.getByTestId("karnaugh-preview"),map=page.getByTestId("karnaugh-map");
   const probe=page.getByTestId("home-project-open");
   for(const [name,rows,cols,minterms,values,form] of options){
    await open(await fixture(name));
    await map.waitFor();
    assert.equal(await page.getByTestId("karnaugh-minimize").count(),0);
    assert.equal(await map.getAttribute("dir"),"ltr");
    assert.deepEqual(await map.locator("thead th").allTextContents().then(x=>x.slice(1)),cols);
    assert.deepEqual(await map.locator("tbody th").allTextContents(),rows);
    assert.deepEqual(await map.locator("td").evaluateAll(cells=>cells.map(c=>Number(c.dataset.minterm))),minterms);
    assert.deepEqual(await map.locator("td strong").allTextContents(),values);
    assert.match(await page.getByTestId("karnaugh-file").innerText(),new RegExp(form));
    const title=preview.getByRole("heading");
    assert.equal(await title.evaluate(e=>document.activeElement===e),true);
    assert.equal(await preview.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
    await title.press("Escape");
    await preview.waitFor({state:"detached"});
    assert.equal(await probe.evaluate(e=>document.activeElement===e),true);
   }
   const invalids=[
    [file("duplicate.mano",'{"format":"mano-studio","version":1,"kind":"karnaugh","payload":{"values":[0,1,null,1],"form":"SOP","form":"POS"}}'),"invalid"],
    [file("bool.mano",JSON.stringify({format:"mano-studio",version:1,kind:"karnaugh",payload:{values:[0,true,null,1],form:"SOP"}})),"invalid"],
    [file("bad-cardinality.mano",JSON.stringify({format:"mano-studio",version:1,kind:"karnaugh",payload:{values:[0,1,null],form:"SOP"}})),"invalid"],
    [file("bad-form.mano",JSON.stringify({format:"mano-studio",version:1,kind:"karnaugh",payload:{values:[0,1,null,1],form:"OTHER"}})),"invalid"],
    [file("extra.mano",JSON.stringify({format:"mano-studio",version:1,kind:"karnaugh",payload:{values:[0,1,null,1],form:"SOP",expression:"A"}})),"invalid"],
    [file("future.mano",JSON.stringify({format:"mano-studio",version:2,kind:"karnaugh",payload:{values:[0,1,null,1],form:"SOP"}})),"unsupported"],
    [file("not-native.json",(await fixture(options[0][0])).buffer),"unsupported"],
   ];
   for(const [bad,state] of invalids){
    await open(bad);
    await page.locator('[data-testid="home-project-status"][data-state="'+state+'"]').waitFor();
    assert.equal(await preview.count(),0);
   }
   await page.evaluate(()=>{
    const read=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=function(){
     if(!this.name.startsWith("delayed-"))return read.call(this);
     return new Promise(resolve=>{window.finishKarnaughRead=async()=>resolve(await read.call(this));});
    };
   });
   await open({...await fixture(options[0][0]),name:"delayed-karnaugh.mano"});
   await page.locator('[data-testid="home-project-status"][data-state="reading"]').waitFor();
   await page.getByTestId("nav-cpu").click();
   await page.evaluate(async()=>{
    await window.finishKarnaughRead();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   assert.equal(await page.getByTestId("cpu-source").inputValue(),"INC\nHLT");
   assert.equal(await page.getByTestId("cpu-clock").count(),0);
   assert.equal(await preview.count(),0);
   await page.getByTestId("nav-home").click();
   assert.equal(await preview.count(),0);
   await page.getByTestId("nav-lab").click();
   assert.deepEqual(await graph(),original);
   await page.getByTestId("project-file").setInputFiles(await fixture(options[0][0]));
   await page.getByTestId("project-status").filter({hasText:language==="fa"?/نسخهٔ Qt/:/Qt edition/}).waitFor();
   assert.deepEqual(await graph(),original);
   assert.deepEqual(errors,[]);
   assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});

test("Karnaugh proof displays only a current valid native reply and highlights exact Gray cells",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4337","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const sop=await fixture(options[0][0]),pos=await fixture(options[2][0]);
  for(const [language,width] of [["en",1280],["fa",390]]){
   const context=await browser.newContext({viewport:{width,height:900}});
   const errors=[],egress=[];
   await context.route("**/*",route=>{if(new URL(route.request().url()).origin===origin)return route.continue();egress.push(route.request().url());return route.abort();});
   const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
   await page.addInitScript(lang=>{
    localStorage.setItem("mano.tour","done");localStorage.setItem("mano.lang",lang);
    window.testKmapRequests=[];
    window.__TAURI__={core:{invoke:async(command,args)=>{
     if(command==="minimize_karnaugh"){
      window.testKmapRequests.push(args);
      return new Promise((resolve,reject)=>{window.testKmapReply=resolve;window.testKmapFail=reject;});
     }
     if(command==="simulate_circuit")return {};
     if(command==="smoke_enabled")return false;
     return null;
    }}};
   },language);
   await page.goto(origin);
   const get=id=>page.getByTestId(id);
   const open=selected=>get("home-project-input").setInputFiles(selected);
   const minimum=get("karnaugh-minimize"),result=get("karnaugh-expression"),error=get("karnaugh-proof-error");
   const members=()=>get("karnaugh-map").locator('td[data-group-member="true"]').evaluateAll(list=>list.map(x=>+x.dataset.minterm));
   await open(sop);await minimum.click();
   assert.equal(await minimum.isDisabled(),true);
   assert.equal(await result.count(),0);
   await page.evaluate(()=>window.testKmapReply({variables:2,form:"SOP",expression:"A",groups:[{pattern:"-1",cells:[1,3]}]}));
   await error.waitFor();
   assert.equal(await result.count(),0);
   assert.deepEqual(await members(),[]);
   await minimum.click();
   await page.evaluate(()=>window.testKmapFail("fixture error"));
   await error.waitFor();
   await minimum.click();
   await page.evaluate(()=>window.testKmapReply({variables:2,form:"SOP",expression:"B",groups:[{pattern:"-1",cells:[1,3]}]}));
   await result.waitFor();assert.equal(await result.innerText(),"B");
   await get("karnaugh-group-0").press("Enter");
   assert.deepEqual(await members(),[1,3]);
   await get("karnaugh-group-0").press("Enter");
   assert.deepEqual(await members(),[]);
   await minimum.click();
   await page.evaluate(()=>window.oldKmapReply=window.testKmapReply);
   await open(pos);
   await get("karnaugh-file").filter({hasText:pos.name}).waitFor();
   await page.evaluate(async()=>{
    window.oldKmapReply({variables:2,form:"SOP",expression:"B",groups:[{pattern:"-1",cells:[1,3]}]});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   assert.equal(await result.count(),0);
   await minimum.click();
   await page.evaluate(()=>window.testKmapReply({variables:4,form:"POS",expression:"(B' + D) · (A + D) · (A' + B + D')",
    groups:[{pattern:"-1-0",cells:[4,6,12,14]},{pattern:"0--0",cells:[0,2,4,6]},{pattern:"10-1",cells:[9,11]}]}));
   await result.waitFor();assert.equal(await result.getAttribute("dir"),"ltr");
   assert.equal(await result.innerText(),"(B' + D) · (A + D) · (A' + B + D')");
   await get("karnaugh-group-0").click();assert.deepEqual(await members(),[4,6,12,14]);
   await get("karnaugh-group-1").click();assert.deepEqual(await members(),[0,2,4,6]);
   assert.equal(await get("karnaugh-map").locator('td[data-minterm="6"] strong').innerText(),"X");
   assert.equal(await get("karnaugh-preview").evaluate(e=>e.scrollWidth<=e.clientWidth),true);
   const sent=await page.evaluate(()=>window.testKmapRequests);
   assert.deepEqual(sent.at(-1),JSON.parse(pos.buffer).payload);
   await get("karnaugh-group-1").press("Escape");
   await get("karnaugh-preview").waitFor({state:"detached"});
   assert.equal(await get("home-project-open").evaluate(e=>document.activeElement===e),true);
   assert.deepEqual(errors,[]);assert.deepEqual(egress,[]);
   await context.close();
  }
 }finally{await browser?.close();server.kill();}
});
