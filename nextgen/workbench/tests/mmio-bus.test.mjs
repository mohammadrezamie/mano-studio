import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {runBus,parseBusProgram,busExample,sharedBusExample} from "../src/mmio-bus-model.js";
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
test("Shared bus routes timer transactions without mutating unrelated state",()=>{
 const t=runBus(parseBusProgram(sharedBusExample).requests,0x5a);
 assert.equal(t.frames[6].timer.counter,2);assert.equal(t.frames[7].readValue,2);
 assert.equal(t.frames[8].timer.irq,true);assert.equal(t.frames[8].timerEvents,1);
 assert.equal(t.frames[9].readValue,1);assert.equal(t.frames[10].timer.irq,false);
 assert.equal(t.frames[11].readValue,0x12345678);assert.equal(t.frames[12].readValue,0xa5);
 assert.equal(t.timer.cycles,6);assert.deepEqual(t.ram.slice(0,4),[0x78,0x56,0x34,0x12]);
 const q=runBus(parseBusProgram("W32 4004 1\nW32 4000 7\nT 1\nW8 4010 1\nW32 4011 1\nW32 4004 2\nW32 400C 1\nW32 4014 0\nW32 4000 8\nR32 4010\nW32 4010 1").requests,0);
 assert.deepEqual(q.frames.map(f=>f.status),["ok","ok","ok","device-width","unaligned","timer-enabled","device-readonly","reserved","timer-value","ok","ok"]);
 for(let i=3;i<=8;i++)assert.deepEqual(q.frames[i].timer,q.frames[2].timer);
 assert.equal(q.frames[9].readValue,1);assert.equal(q.timer.irq,false);
 for(let period=1;period<=16;period++)for(let divider=1;divider<=8;divider++)for(let ticks=1;ticks<=32;ticks++){
  const t=runBus([W(4,0x4004,period),W(4,0x4008,divider),W(4,0x4000,7),W(4,0x1000,123),{operation:"T",size:0,address:null,value:null,count:ticks},R(4,0x1000),R(4,0x400c)],0);
  const steps=Math.floor(ticks/divider);
  assert.equal(t.frames[4].timerEvents,Math.floor(steps/period));
  assert.equal(t.frames[5].readValue,123);assert.equal(t.frames[6].readValue,steps%period);
  assert.equal(t.timer.cycles,ticks);assert.equal(t.timer.irq,steps>=period);
 }
 for(const source of ["T 0","T 4097","T 4096\n".repeat(17),"T A","T 1 2"])assert.notEqual(parseBusProgram(source).error,null);
 assert.throws(()=>runBus([{operation:"T",size:0,address:null,value:null,count:0}],0),RangeError);
 assert.throws(()=>runBus([{operation:"T",size:0,address:null,value:null,count:4097}],0),RangeError);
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
    await get("mmio-shared-example").click();await get("mmio-run").click();await get("mmio-row-8").click();assert.equal(await get("mmio-timer-IRQ").textContent(),"1");assert.equal(await get("mmio-timer-EVENTS").textContent(),"1");
    await get("mmio-row-10").click();assert.equal(await get("mmio-timer-IRQ").textContent(),"0");await get("mmio-row-11").click();assert.equal(await get("mmio-read").textContent(),"12345678");
    await get("mmio-source").fill("W8 1000 100");assert.equal(await get("mmio-invalid").count(),1);assert.equal(await get("mmio-run").isDisabled(),true);
    assert.equal(await get("mmio-bus-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
