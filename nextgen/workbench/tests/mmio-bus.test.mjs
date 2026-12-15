import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {runBus,parseBusProgram,busExample} from "../src/mmio-bus-model.js";
const R=(size,address)=>({operation:"R",size,address,value:null});
const W=(size,address,value)=>({operation:"W",size,address,value});
test("All GPIO input patterns and all direction masks, both complementary output patterns",()=>{
 for(let input=0;input<256;input++)for(let direction=0;direction<256;direction++)for(const output of [0x55,0xaa]){
  const t=runBus([W(4,0x2008,direction),W(4,0x2004,output),R(4,0x2000)],input);
  let expected=0;for(let bit=0;bit<8;bit++)expected+=((Math.floor((Math.floor(direction/2**bit)%2?output:input)/2**bit)%2)*2**bit);
  assert.equal(t.pins,expected);assert.equal(t.frames[2].readValue,expected);
  assert.equal(t.output,output);assert.equal(t.direction,direction);
 }
});
test("Little endian aligned transfers and ROM read-only, memory isolation and rejection",()=>{
 for(const size of [1,2,4])for(let offset=0;offset<256;offset+=size){
  const value=size===4?0xfedcba98:size===2?0xabcd:0x9a;
  const t=runBus([W(size,0x1000+offset,value),R(size,0x1000+offset),R(size,offset),W(size,offset,value),R(size,offset)],0);
  assert.equal(t.frames[1].readValue,value);
  const bytes=Array.from({length:size},(_,i)=>Math.floor(value/256**i)%256);
  assert.deepEqual(t.ram.slice(offset,offset+size),bytes);
  assert.equal(t.ram.filter((v,i)=>i<offset||i>=offset+size).every(v=>v===0),true);
  const expected=Array.from({length:size},(_,i)=>(offset+i)*256**i).reduce((a,b)=>a+b,0);
  assert.equal(t.frames[2].readValue,expected);assert.equal(t.frames[3].status,"denied");assert.equal(t.frames[4].readValue,expected);
 }
 const t=runBus([W(4,0x1000,0x12345678),W(4,0x1001,0),W(1,0x2004,1),W(4,0x2000,1),W(4,0x200c,1),W(4,0x2004,256),W(4,0x3000,1),R(4,0x1000)],0x5a);
 assert.deepEqual(t.frames.map(f=>f.status),["ok","unaligned","device-width","device-readonly","reserved","device-value","unmapped","ok"]);
 assert.equal(t.frames[7].readValue,0x12345678);assert.equal(t.output,0);assert.equal(t.direction,0);assert.equal(t.pins,0x5a);
 assert.deepEqual(t.frames[0].bytes,[0x78,0x56,0x34,0x12]);
 const example=runBus(parseBusProgram(busExample).requests,0x5a);
 assert.equal(example.frames[0].readValue,0x03020100);assert.equal(example.frames[2].readValue,0x56);assert.equal(example.frames[3].readValue,0x1234);assert.equal(example.frames[6].readValue,0x55);
 for(const s of ["","R8 0000 1","W8 0000 100","W32 0000","R64 0","W8 10000 0","R8 XYZ","R8 0\n".repeat(257)])assert.notEqual(parseBusProgram(s).error,null);
 for(const bad of [-1,256,1.2,NaN])assert.throws(()=>runBus([],bad),RangeError);
 for(const bad of [W(1,0,256),W(4,0,-1),R(3,0),R(1,65536),{operation:"R",size:1,address:0,value:1}])assert.throws(()=>runBus([bad],0),RangeError);
});
test("Bilingual MMIO browser lab, byte order, GPIO and rejection",async()=>{
 const origin="http://127.0.0.1:46627",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46627","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("MMIO");await get("jump-academy-cache").click();await get("mmio-bus-lab").waitFor();
    await get("mmio-run").click();assert.equal(await get("mmio-read").textContent(),"03020100");
    await get("mmio-row-1").click();assert.equal(await get("mmio-bytes").textContent(),"78 56 34 12");
    await get("mmio-row-6").click();assert.equal(await get("mmio-read").textContent(),"00000055");assert.equal(await get("mmio-state-PINS").textContent(),"55");
    await get("mmio-next").click();assert.equal(await get("mmio-status").getAttribute("data-status"),"denied");
    await get("mmio-next").click();assert.equal(await get("mmio-status").getAttribute("data-status"),"unmapped");
    await get("mmio-input-7").click();assert.equal(await get("mmio-status").count(),0);
    await get("mmio-run").click();await get("mmio-row-6").click();assert.equal(await get("mmio-state-PINS").textContent(),"D5");
    await get("mmio-source").fill("W8 1000 100");assert.equal(await get("mmio-invalid").count(),1);assert.equal(await get("mmio-run").isDisabled(),true);
    assert.equal(await get("mmio-bus-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
