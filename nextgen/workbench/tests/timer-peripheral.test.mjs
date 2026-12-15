import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {parseTimerProgram,runTimer,timerExample} from "../src/timer-peripheral-model.js";
const W=(address,value)=>({kind:"W",address,value}),R=address=>({kind:"R",address,value:null}),T=count=>({kind:"T",count});
test("Timer period, divider and one-shot/periodic match against independent arithmetic",()=>{
 for(let period=1;period<=32;period++)for(let divider=1;divider<=16;divider++)for(let ticks=1;ticks<=64;ticks++)for(const ctrl of [1,3,5,7]){
  const t=runTimer([W(0x4004,period),W(0x4008,divider),W(0x4000,ctrl),T(ticks)]),steps=Math.floor(ticks/divider),match=steps>=period,repeat=Boolean(ctrl&2);
  const events=repeat?Math.floor(steps/period):Number(match),stopped=match&&!repeat;
  assert.equal(t.frames[3].events,events);
  assert.equal(t.final.counter,stopped?0:steps%period);
  assert.equal(t.final.phase,stopped?0:ticks%divider);
  assert.equal(t.final.control,stopped?ctrl&~1:ctrl);
  assert.equal(t.final.pending,match);assert.equal(t.final.irq,match&&Boolean(ctrl&4));
  assert.equal(t.final.cycles,ticks);
 }
});
test("Timer configuration, sticky pending, IRQ mask, W1C and invalid access atomicity",()=>{
 const t=runTimer(parseTimerProgram(timerExample).requests);
 assert.equal(t.frames[3].after.counter,2);assert.equal(t.frames[3].after.phase,1);
 assert.equal(t.frames[4].events,1);assert.equal(t.frames[4].after.irq,true);assert.equal(t.frames[5].readValue,1);
 assert.equal(t.frames[6].after.pending,false);assert.equal(t.frames[7].after.irq,true);assert.equal(t.frames[8].readValue,0);
 const q=runTimer([W(0x4004,1),W(0x4000,3),T(1),W(0x4000,7),W(0x4010,0),W(0x4004,2),W(0x4008,2),W(0x400c,1),W(0x4014,1),W(0x4001,1),W(0x5000,1),W(0x4010,2),W(0x4000,8),W(0x4010,1),T(1)]);
 assert.equal(q.frames[2].after.irq,false);assert.equal(q.frames[3].after.irq,true);assert.equal(q.frames[4].after.pending,true);
 assert.deepEqual(q.frames.slice(5,13).map(f=>f.status),["enabled","enabled","readonly","reserved","unaligned","unmapped","value","value"]);
 for(const f of q.frames.slice(5,13))assert.deepEqual(f.before,f.after);
 assert.equal(q.frames[13].after.irq,false);assert.equal(q.final.irq,true);
 const paused=runTimer([W(0x4008,3),W(0x4000,3),T(2),W(0x4000,0),T(10),W(0x4000,3),T(1)]);
 assert.equal(paused.final.counter,1);assert.equal(paused.final.phase,0);assert.equal(paused.final.cycles,13);
 const big=runTimer([W(0x4004,65535),W(0x4008,256),W(0x4000,7),...Array.from({length:16},()=>T(4096))]);
 assert.equal(big.final.counter,256);assert.equal(big.final.pending,false);
 for(const source of ["","T 0","T 4097","T 4096\n".repeat(17),"R 4000 1","W 4000","R XYZ","W 4000 FFFFFFFFF","R 4000\n".repeat(257)])assert.notEqual(parseTimerProgram(source).error,null);
 for(const requests of [[T(0)],[T(1.5)],[T(4097)],Array.from({length:17},()=>T(4096)),[W(0x4000,-1)],[R(65536)]])assert.throws(()=>runTimer(requests),RangeError);
});
test("Timer trace and IRQ acknowledge in both locales",async()=>{
 const origin="http://127.0.0.1:46628",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46628","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("timer peripheral");await get("jump-academy-cache").click();await get("timer-peripheral-lab").waitFor();
    await get("timer-run").click();await get("timer-row-3").click();assert.equal(await get("timer-state-COUNT").textContent(),"2");assert.equal(await get("timer-state-IRQ").textContent(),"0");
    await get("timer-next").click();assert.equal(await get("timer-state-IRQ").textContent(),"1");assert.equal(await get("timer-state-EVENTS").textContent(),"1");
    await get("timer-row-6").click();assert.equal(await get("timer-state-IRQ").textContent(),"0");
    await get("timer-next").click();assert.equal(await get("timer-state-IRQ").textContent(),"1");
    await get("timer-source").fill("T 0");assert.equal(await get("timer-invalid").count(),1);assert.equal(await get("timer-run").isDisabled(),true);assert.equal(await get("timer-status").count(),0);
    assert.equal(await get("timer-peripheral-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
