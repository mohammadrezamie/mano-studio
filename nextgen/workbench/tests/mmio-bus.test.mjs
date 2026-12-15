import {irqSnapshot,irqAccess} from "../src/level-irq-model.js";
import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {runBus,createBusSession,parseBusProgram,busExample,sharedBusExample,irqBusExample} from "../src/mmio-bus-model.js";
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
test("Every level mask and active ID: fixed priority and non-nested claim/completion",()=>{
 for(let levels=0;levels<16;levels++)for(let mask=0;mask<16;mask++)for(let active=0;active<=4;active++){
  const state={mask,active},q=irqSnapshot(state,levels);
  const candidates=[1,2,3,4].filter(id=>!active&&(levels&2**(id-1))&&(mask&2**(id-1)));
  const winner=candidates[0]??0;
  assert.equal(q.winner,winner);assert.equal(q.irq,Boolean(winner));assert.equal(q.eligible,candidates.reduce((n,id)=>n+2**(id-1),0));
  const claim=irqAccess(state,levels,"R",12,null);
  assert.equal(claim.readValue,winner);assert.equal(claim.after.active,winner||active);
  assert.equal(claim.after.levels,levels);assert.equal(claim.after.mask,mask);
  for(let id=0;id<=5;id++){
   const done=irqAccess(state,levels,"W",16,id);
   assert.equal(done.status,active!==0&&id===active?"ok":"irq-completion");
   assert.equal(done.after.active,active!==0&&id===active?0:active);
   assert.equal(done.after.levels,levels);
  }
  for(const [operation,offset,value,status] of [["W",0,16,"irq-value"],["W",4,0,"device-readonly"],["W",12,0,"device-readonly"],["R",16,null,"irq-writeonly"],["R",24,null,"reserved"]]){
   const bad=irqAccess(state,levels,operation,offset,value);assert.equal(bad.status,status);assert.deepEqual(bad.after,q);
  }
 }
});
test("Timer level reasserts after premature completion, and source clear is independent",()=>{
 const t=runBus(parseBusProgram(irqBusExample).requests,0);
 assert.equal(t.frames[3].controller.irq,true);assert.equal(t.frames[4].readValue,1);assert.equal(t.frames[4].controller.active,1);
 assert.equal(t.frames[4].timer.pending,true);assert.equal(t.frames[4].controller.irq,false);
 assert.equal(t.frames[5].controller.irq,true);assert.equal(t.frames[6].readValue,1);
 assert.equal(t.frames[7].timer.pending,false);assert.equal(t.frames[7].controller.active,1);
 assert.equal(t.frames[8].controller.active,0);assert.equal(t.frames[9].readValue,0);assert.equal(t.controller.irq,false);
 for(let ext=0;ext<8;ext++){
  const q=runBus(parseBusProgram("W32 5000 F\nR32 500C\nW32 5010 4\nR32 5004").requests,0,ext);
  const expected=[2,3,4].find(id=>ext&(1<<(id-2)))??0;
  assert.equal(q.frames[1].readValue,expected);assert.equal(q.frames[1].controller.active,expected);
  assert.equal(q.frames[2].status,expected===4?"ok":"irq-completion");
  assert.equal(q.frames[3].readValue,ext*2);
 }
 const rejected=runBus(parseBusProgram("W32 5000 F\nR32 500C\nW8 5010 2\nW32 5011 2\nW32 5000 10\nR32 5010").requests,0,1);
 assert.deepEqual(rejected.frames.map(f=>f.status),["ok","ok","device-width","unaligned","irq-value","irq-writeonly"]);
 for(const frame of rejected.frames.slice(2))assert.deepEqual(frame.controller,rejected.frames[1].controller);
 for(const ext of [-1,8,1.5,NaN])assert.throws(()=>runBus([],0,ext),RangeError);
});
test("Incremental bus permits read-dependent requests and isolates session snapshots",()=>{
 const a=createBusSession(0x5a),b=createBusSession(0xa5);
 assert.equal(a.step(R(1,0x0007)).readValue,7);
 const address=a.step(R(1,0x0004)).readValue+0x1000;
 assert.equal(a.step(W(4,address,0x12345678)).status,"ok");
 assert.equal(a.step(R(4,address)).readValue,0x12345678);
 assert.equal(b.step(R(4,address)).readValue,0);
 const frame=a.step(W(4,0x4004,1));frame.timer.period=99;frame.controller.mask=15;
 const snap=a.snapshot();snap.ram[4]=0;snap.timer.period=77;snap.controller.mask=15;
 assert.equal(a.snapshot().ram[4],0x78);assert.equal(a.snapshot().timer.period,1);assert.equal(a.snapshot().controller.mask,0);
 a.step(W(4,0x5000,1));a.step(W(4,0x4000,7));
 a.step({operation:"T",size:0,address:null,value:null,count:1});
 const claim=a.step(R(4,0x500c)).readValue;
 assert.equal(claim,1);assert.equal(a.snapshot().controller.active,1);
 a.step(W(4,0x4010,1));a.step(W(4,0x5010,claim));
 assert.equal(a.snapshot().controller.irq,false);assert.equal(b.snapshot().timer.cycles,0);
 const before=a.snapshot();assert.throws(()=>a.step(W(1,0,256)),RangeError);assert.deepEqual(a.snapshot(),before);
 const cap=createBusSession(0);
 for(let i=0;i<256;i++)cap.step(R(1,0));
 assert.throws(()=>cap.step(R(1,0)),RangeError);
 const ticks=createBusSession(0);
 for(let i=0;i<16;i++)ticks.step({operation:"T",size:0,address:null,value:null,count:4096});
 assert.throws(()=>ticks.step({operation:"T",size:0,address:null,value:null,count:1}),RangeError);
 assert.equal(ticks.snapshot().timer.cycles,65536);
 for(const source of [busExample,sharedBusExample,irqBusExample]){
  const requests=parseBusProgram(source).requests;
  for(let ext=0;ext<8;ext++){
   const session=createBusSession(0x5a,ext),frames=requests.map(r=>session.step(r));
   assert.deepEqual({frames,...session.snapshot()},runBus(requests,0x5a,ext));
  }
 }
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
    await get("mmio-irq-example").click();await get("mmio-run").click();await get("mmio-row-3").click();assert.equal(await get("mmio-irq-IRQ").textContent(),"1");
    await get("mmio-row-4").click();assert.equal(await get("mmio-irq-ACTIVE").textContent(),"1");assert.equal(await get("mmio-irq-IRQ").textContent(),"0");
    await get("mmio-row-5").click();assert.equal(await get("mmio-irq-IRQ").textContent(),"1");await get("mmio-row-8").click();assert.equal(await get("mmio-irq-IRQ").textContent(),"0");
    await get("mmio-source").fill("W8 1000 100");assert.equal(await get("mmio-invalid").count(),1);assert.equal(await get("mmio-run").isDisabled(),true);
    await get("cpu-word-lab").locator("summary").first().click();
    await get("cpu-word-run").click();assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    await get("cpu-word-last").click();assert.equal(await get("cpu-word-GPIO").textContent(),"2A");assert.equal(await get("cpu-word-TICKS").textContent(),"10");
    await get("cpu-word-timer").click();await get("cpu-word-run").click();await get("cpu-word-last").click();assert.equal(await get("cpu-word-ACTIVE").textContent(),"0");assert.equal(await get("cpu-word-TICKS").textContent(),"11");
    await get("cpu-word-source").fill("FFFFFFFF");await get("cpu-word-run").click();assert.equal(await get("cpu-word-status").getAttribute("data-status"),"unsupported-instruction");
    await get("cpu-word-source").fill("XYZ");assert.equal(await get("cpu-word-run").isDisabled(),true);
    assert.equal(await get("cpu-word-status").count(),0);
    await get("cpu-word-mode-asm").click();await get("cpu-asm-listing").locator("summary").click();
    assert.equal(await get("cpu-asm-listing").locator("tbody tr").count(),11);
    await get("cpu-word-run").click();await get("cpu-word-last").click();assert.equal(await get("cpu-word-GPIO").textContent(),"2A");
    await get("cpu-word-source").fill("addi x1,x0,2048");assert.equal(await get("cpu-asm-error").count(),1);assert.equal(await get("cpu-word-run").isDisabled(),true);
    await get("cpu-word-source").fill("addi x1,x0,3");await get("cpu-word-run").click();
    await get("mmio-input-0").click();await get("cpu-word-status").waitFor({state:"detached"});
    assert.equal(await get("cpu-word-status").count(),0);assert.equal(await get("cpu-word-source").inputValue(),"addi x1,x0,3");
    await get("cpu-debug-step").click();assert.equal(await get("cpu-debug-RETIRED").textContent(),"1");
    await get("mmio-irq-input-0").click();await get("cpu-word-status").waitFor({state:"detached"});
    assert.equal(await get("cpu-word-source").inputValue(),"addi x1,x0,3");
    await get("mmio-irq-input-0").click();assert.equal(await get("cpu-word-status").count(),0);
    await get("cpu-debug-step").click();assert.equal(await get("cpu-debug-RETIRED").textContent(),"1");
    await get("cpu-word-mode-words").click();assert.equal(await get("cpu-word-source").inputValue(),"XYZ");assert.equal(await get("cpu-word-run").isDisabled(),true);
    await get("cpu-word-mode-asm").click();assert.equal(await get("cpu-word-source").inputValue(),"addi x1,x0,3");
    await get("cpu-word-width").click();await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    await get("cpu-word-lab").locator("details").last().locator("summary").click();
    for(const [r,v] of [[3,"FFFFFF80"],[4,"00000080"],[5,"00000001"],[6,"00000000"],[7,"00000000"],[8,"000000FF"],[9,"FFFFFFFF"]])assert.equal(await get("cpu-word-x"+r).textContent(),v);
    await get("cpu-word-mode-words").click();await get("cpu-word-width").click();await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    assert.equal(await get("cpu-word-TICKS").textContent(),"10");
    await get("cpu-word-mode-asm").click();await get("cpu-word-stop").click();await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"breakpoint");assert.equal(await get("cpu-word-TICKS").textContent(),"5");
    await get("cpu-word-source").fill("ecall");await get("cpu-word-run").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"environment-call");assert.equal(await get("cpu-word-TICKS").textContent(),"0");
    await get("cpu-word-source").fill("fence rw,rw\nebreak");await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"breakpoint");assert.equal(await get("cpu-word-TICKS").textContent(),"1");
    await get("cpu-machine-example").click();assert.equal(await get("cpu-machine-mode").isChecked(),true);
    await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    assert.equal(await get("cpu-machine-mcause").textContent(),"8000000B");assert.equal(await get("cpu-machine-mepc").textContent(),"00000034");
    assert.equal(await get("cpu-machine-mip").textContent(),"00000000");assert.equal(await get("cpu-word-TICKS").textContent(),"20");
    await get("cpu-word-lab").locator("button").filter({hasText:/^14$/}).click();
    assert.equal(await get("cpu-machine-trap").count(),1);assert.equal(await get("cpu-machine-mstatus").textContent(),"00001880");
    await get("cpu-machine-mode").uncheck();assert.equal(await get("cpu-word-status").count(),0);
    await get("cpu-word-mode-asm").click();
    await get("cpu-word-source").fill("lui x1,1\naddi x2,x0,42\nsw x2,0(x1)\nlw x3,0(x1)");
    await get("cpu-debug-breaks").fill("0000,0008");await get("cpu-debug-watches").fill("1002");
    await get("cpu-word-run").click();assert.equal(await get("cpu-debug-reason").getAttribute("data-reason"),"breakpoint");assert.equal(await get("cpu-debug-EVENTS").textContent(),"0");
    await get("cpu-debug-resume").click();assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"00000008");assert.equal(await get("cpu-debug-RETIRED").textContent(),"2");
    await get("cpu-debug-resume").click();assert.equal(await get("cpu-debug-reason").getAttribute("data-reason"),"watchpoint");assert.equal(await get("cpu-debug-WATCH").textContent(),"1002");
    await get("cpu-word-lab").locator("button").filter({hasText:/^1$/}).click();assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"0000000C");
    await get("cpu-debug-step").click();assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");assert.equal(await get("cpu-debug-RETIRED").textContent(),"4");
    await get("cpu-debug-back").click();assert.equal(await get("cpu-debug-reason").getAttribute("data-reason"),"rewound");assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"0000000C");
    await get("cpu-debug-delta").locator("summary").click();assert.equal(await get("cpu-debug-delta-ram-1000").textContent(),"RAM 1000002A");
    await get("cpu-debug-back").click();assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"00000008");assert.equal(await get("cpu-debug-RETIRED").textContent(),"2");
    await get("cpu-debug-step").click();assert.equal(await get("cpu-debug-reason").getAttribute("data-reason"),"watchpoint");
    await get("cpu-word-lab").locator("button").filter({hasText:/^1$/}).click();await get("cpu-debug-restore-selected").click();assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"00000004");
    await get("cpu-debug-restore-initial").click();assert.equal(await get("cpu-debug-EVENTS").textContent(),"0");
    await get("cpu-debug-step").click();assert.equal(await get("cpu-debug-RETIRED").textContent(),"1");
    await get("cpu-debug-breaks").fill("0002");assert.equal(await get("cpu-debug-invalid").count(),1);assert.equal(await get("cpu-word-run").isDisabled(),true);
    await get("cpu-debug-breaks").fill("");await get("cpu-debug-reset").click();assert.equal(await get("cpu-word-status").count(),0);
    await get("cpu-debug-watches").fill("");
    await get("cpu-word-mode-words").click();await get("cpu-word-source").fill("FFF00093\n002081B3");
    await get("cpu-disassembly").locator("summary").click();
    assert.equal(await get("cpu-disassembly-row-0").textContent(),"00000000FFF00093Iaddi x1, x0, -1");
    await get("cpu-word-run").click();await get("cpu-decoded-fields").locator("summary").click();
    assert.equal(await get("cpu-field-imm").textContent(),"-1");assert.equal(await get("cpu-field-rd").textContent(),"x1");
    assert.equal(await get("cpu-bitfield-value").textContent(),"-1");assert.equal(await get("cpu-bitfield-extended").textContent(),"FFFFFFFF");
    assert.equal(await get("cpu-bits-imm[11:0]").textContent(),"111111111111");assert.equal(await get("cpu-bit-source-11").textContent(),"31");
    await get("cpu-disassembly-transfer").click();assert.equal(await get("cpu-word-source").inputValue(),"addi x1, x0, -1\nadd x3, x1, x2");
    await get("cpu-word-mode-words").click();await get("cpu-word-source").fill("FFFFFFFF");
    await get("cpu-disassembly").locator("summary").click();assert.equal(await get("cpu-disassembly-transfer").isDisabled(),true);
    await get("cpu-word-multiply").click();await get("cpu-word-run").click();await get("cpu-word-last").click();
    assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");assert.equal(await get("cpu-word-TICKS").textContent(),"12");
    const regs=get("cpu-word-lab").locator("details").last();await regs.evaluate(e=>{e.open=true;});
    for(const [r,v] of [[3,"FFFFFFEB"],[4,"FFFFFFFF"],[5,"FFFFFFFF"],[6,"00000002"],[7,"FFFFFFFE"],[8,"55555553"],[9,"FFFFFFFF"],[10,"00000000"],[11,"FFFFFFFF"],[12,"FFFFFFF9"]])assert.equal(await get("cpu-word-x"+r).textContent(),v);
    await get("cpu-word-mode-asm").click();await get("cpu-word-multiply").click();await get("cpu-word-run").click();await get("cpu-word-last").click();assert.equal(await get("cpu-word-TICKS").textContent(),"12");
    await get("cpu-word-source").fill("lui x1,1\naddi x2,x0,42\nsw x2,0(x1)\nbeq x0,x0,8\naddi x3,x0,99\nlw x3,0(x1)");
    await get("cpu-word-run").click();await get("cpu-word-last").click();
    await get("cpu-profile").locator("summary").click();assert.equal(await get("cpu-profile-COVERED").textContent(),"5/6");
    assert.equal(await get("cpu-profile-WRITE-BYTES").textContent(),"4");assert.equal(await get("cpu-profile-READ-BYTES").textContent(),"4");
    await get("cpu-word-lab").locator("button").filter({hasText:/^3$/}).click();
    await get("cpu-ram-inspector").locator("summary").click();assert.equal(await get("cpu-ram-1000").textContent(),"2A");assert.equal(await get("cpu-ram-1000").getAttribute("data-current"),"true");
    await get("cpu-debug-back").click();assert.equal(await get("cpu-profile-COVERED").textContent(),"4/6");assert.equal(await get("cpu-profile-READ-BYTES").textContent(),"0");
    await get("cpu-debug-resume").click();assert.equal(await get("cpu-profile-COVERED").textContent(),"5/6");

    const [download]=await Promise.all([page.waitForEvent("download"),get("cpu-project-save").click()]);
    assert.equal(download.suggestedFilename(),"rv32-lab.mano-rv32.json");
    const stream=await download.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
    const saved=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    assert.equal(saved.format,"mano-rv32-lab");assert.equal(saved.events,5);assert.equal(saved.mode,"asm");
    await get("cpu-word-source").fill("addi x1,x0,0");
    const restored={...saved,input:saved.input^1,externalLevels:saved.externalLevels^1,events:3,selected:2};
    const upload=payload=>get("cpu-project-open").setInputFiles({name:"lab.mano-rv32.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))});
    await upload(restored);await page.locator('[data-testid="cpu-project-message"][data-state="opened"]').waitFor();
    assert.equal(await get("cpu-project-message").getAttribute("data-state"),"opened");
    assert.equal(await get("cpu-word-source").inputValue(),saved.assembly);
    assert.equal(await get("cpu-debug-RETIRED").textContent(),"3");
    assert.equal(await get("cpu-debug-LIVE-PC").textContent(),"0000000C");
    assert.equal(await get("mmio-input-0").getAttribute("aria-pressed"),String(Boolean(restored.input&1)));
    assert.equal(await get("mmio-irq-input-0").getAttribute("aria-pressed"),String(Boolean(restored.externalLevels&1)));
    await upload({...restored,version:99});await page.locator('[data-testid="cpu-project-message"][data-state="invalid"]').waitFor();
    assert.equal(await get("cpu-word-source").inputValue(),saved.assembly);assert.equal(await get("cpu-debug-RETIRED").textContent(),"3");
    await get("cpu-debug-resume").click();assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    await upload({...saved,events:null,selected:0,assembly:"unfinished draft"});await page.locator('[data-testid="cpu-project-message"][data-state="opened"]').waitFor();
    assert.equal(await get("cpu-word-source").inputValue(),"unfinished draft");assert.equal(await get("cpu-word-status").count(),0);

    await get("cpu-recovery-enable").click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("mano.rv32.recovery.v1")??"null")?.assembly==="unfinished draft");
    await page.reload();await get("nav-learn").click();await get("academy-search").fill("MMIO");await get("jump-academy-cache").click();await get("mmio-bus-lab").waitFor();
    await get("cpu-word-lab").locator("summary").first().click();
    assert.equal(await get("cpu-recovery").getAttribute("data-state"),"available");
    assert.notEqual(await get("cpu-word-source").inputValue(),"unfinished draft");
    await get("cpu-recovery-restore").click();await page.locator('[data-testid="cpu-recovery"][data-state="active"]').waitFor();
    assert.equal(await get("cpu-word-source").inputValue(),"unfinished draft");
    await get("cpu-word-source").fill("addi x1,x0,7");await get("cpu-word-run").click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("mano.rv32.recovery.v1")??"null")?.events===1);
    const competing=await page.evaluate(()=>{const key="mano.rv32.recovery.v1",p=JSON.parse(localStorage.getItem(key));p.assembly="another window draft";p.events=null;p.selected=0;const raw=JSON.stringify(p);localStorage.setItem(key,raw);return raw;});
    await get("cpu-word-source").fill("addi x1,x0,8");await page.locator('[data-testid="cpu-recovery"][data-state="conflict"]').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem("mano.rv32.recovery.v1")),competing);
    assert.equal(await get("cpu-word-source").inputValue(),"addi x1,x0,8");
    await get("cpu-recovery-discard").click();assert.equal(await page.evaluate(()=>localStorage.getItem("mano.rv32.recovery.v1")),null);
    assert.equal(await get("cpu-word-source").inputValue(),"addi x1,x0,8");

    await get("cpu-challenges").locator("summary").click();
    await get("cpu-challenge-select").selectOption("gpio");await get("cpu-challenge-load").click();
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"false");
    await get("cpu-word-source").fill("addi x3,x0,255");
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-case-0").getAttribute("data-passed"),"true");assert.equal(await get("cpu-challenge-case-1").getAttribute("data-passed"),"false");
    await get("cpu-word-source").fill("lui x1,2\nlw x2,0(x1)\nxori x3,x2,255");
    assert.equal(await get("cpu-challenge-result").count(),0);
    await get("cpu-word-run").click();const livePc=await get("cpu-debug-LIVE-PC").textContent();
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"true");
    assert.equal(await get("cpu-debug-LIVE-PC").textContent(),livePc);
    for(let i=0;i<4;i++)assert.equal(await get("cpu-challenge-case-"+i).getAttribute("data-passed"),"true");
    await get("cpu-challenge-select").selectOption("trap");await get("cpu-challenge-load").click();assert.equal(await get("cpu-machine-mode").isChecked(),true);
    await get("cpu-word-source").fill("bad");await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"false");

    assert.equal(await get("cpu-challenge-select").locator("option").count(),10);
    await get("cpu-challenge-select").selectOption("irq-claim");await get("cpu-challenge-load").click();
    await get("cpu-word-source").fill("lui x1,5\naddi x2,x0,14\nsw x2,0(x1)\nlw x3,12(x1)");
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"false");
    await get("cpu-word-source").fill("lui x1,5\naddi x2,x0,14\nsw x2,0(x1)\nlw x3,12(x1)\nsw x3,16(x1)");
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"true");
    for(let i=0;i<4;i++)assert.equal(await get("cpu-challenge-case-"+i).getAttribute("data-passed"),"true");
    await get("cpu-challenge-select").selectOption("subroutine");await get("cpu-challenge-load").click();
    await get("cpu-word-source").fill("addi a0,x0,42\naddi ra,x0,12");
    await get("cpu-challenge-check").click();assert.equal(await get("cpu-challenge-result").getAttribute("data-passed"),"false");

    const priorDraft=await get("cpu-word-source").inputValue();
    await get("cpu-encoding-editor").locator("summary").click();
    assert.equal(await get("cpu-encoding-raw").inputValue(),"002081B3");
    await get("cpu-encoding-field-rd").fill("31");assert.equal(await get("cpu-encoding-decoded").textContent(),"add x31, x1, x2");
    await get("cpu-encoding-bit-7").click();assert.equal(await get("cpu-encoding-decoded").textContent(),"add x30, x1, x2");
    assert.equal(await get("cpu-word-source").inputValue(),priorDraft);
    await get("cpu-encoding-raw").fill("FFFFFFFF");assert.equal(await get("cpu-encoding-transfer").isDisabled(),true);
    await get("cpu-encoding-asm").fill("addi x1,x0,-1");await get("cpu-encoding-assemble").click();
    assert.equal(await get("cpu-encoding-raw").inputValue(),"FFF00093");
    assert.equal(await get("cpu-encoding-immediate").textContent(),"imm = -1 · 0xFFFFFFFF");
    await get("cpu-encoding-transfer").click();assert.equal(await get("cpu-word-source").inputValue(),"FFF00093");
    await get("cpu-word-run").click();assert.equal(await get("cpu-word-status").getAttribute("data-status"),"image-end");
    assert.equal(await get("mmio-bus-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
