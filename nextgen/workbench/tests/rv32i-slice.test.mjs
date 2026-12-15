import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {parseRvWords,decodeRv,runRv,rvExample} from "../src/rv32i-slice.js";
const U=(imm,rd,op=0x37)=>((imm<<12)|(rd<<7)|op)>>>0;
const I=(imm,rs1,f,rd,op=0x13)=>(((imm&4095)<<20)|(rs1<<15)|(f<<12)|(rd<<7)|op)>>>0;
const R=(f7,rs2,rs1,f,rd)=>((f7<<25)|(rs2<<20)|(rs1<<15)|(f<<12)|(rd<<7)|0x33)>>>0;
const S=(imm,rs2,rs1,f)=>((((imm>>>5)&127)<<25)|(rs2<<20)|(rs1<<15)|(f<<12)|((imm&31)<<7)|0x23)>>>0;
const B=(imm,rs2,rs1,f)=>((((imm>>>12)&1)<<31)|(((imm>>>5)&63)<<25)|(rs2<<20)|(rs1<<15)|(f<<12)|(((imm>>>1)&15)<<8)|(((imm>>>11)&1)<<7)|0x63)>>>0;
const J=(imm,rd)=>((((imm>>>20)&1)<<31)|(((imm>>>1)&1023)<<21)|(((imm>>>11)&1)<<20)|(((imm>>>12)&255)<<12)|(rd<<7)|0x6f)>>>0;
const li=(v,rd)=>[U(((v+0x800)>>>12),rd),I(v&4095,rd,0,rd)];
test("Literal machine words execute on actual RAM and GPIO bus",()=>{
 const t=runRv(parseRvWords(rvExample).words);
 assert.equal(t.status,"image-end");assert.equal(t.registers[0],0);assert.equal(t.registers[3],42);assert.equal(t.registers[4],43);assert.equal(t.registers[7],43);
 assert.deepEqual(t.bus.ram.slice(0,4),[42,0,0,0]);assert.equal(t.bus.pins,43);assert.equal(t.bus.timer.cycles,10);
 assert.equal(t.frames[2].transfer.device,"RAM");assert.equal(t.frames[9].transfer.device,"GPIO");
});
test("Integer operations, signedness and immediate decoding against independent arithmetic",()=>{
 const mask=0xffffffffn,asSigned=n=>BigInt.asIntN(32,n);
 const values=[0,1,2,31,32,127,255,0x7fffffff,0x80000000,0xffffffff,0x12345678,0xdeadbeef];
 const ops=[[0,0,(a,b)=>a+b],[32,0,(a,b)=>a-b],[0,1,(a,b)=>a<<(b&31n)],[0,2,(a,b)=>BigInt(asSigned(a)<asSigned(b))],[0,3,(a,b)=>BigInt(a<b)],[0,4,(a,b)=>a^b],[0,5,(a,b)=>a>>(b&31n)],[32,5,(a,b)=>asSigned(a)>>(b&31n)],[0,6,(a,b)=>a|b],[0,7,(a,b)=>a&b]];
 for(const a of values)for(const b of values)for(const [f7,f,fn] of ops){
  const t=runRv([...li(a,1),...li(b,2),R(f7,2,1,f,3),R(f7,2,1,f,0)]);
  assert.equal(t.status,"image-end");assert.equal(t.registers[1],a);assert.equal(t.registers[2],b);assert.equal(t.registers[3],Number(fn(BigInt(a),BigInt(b))&mask));assert.equal(t.registers[0],0);
 }
 for(let imm=-2048;imm<=2047;imm++){const w=I(imm,0,0,5);assert.equal(decodeRv(w).imm,imm);assert.equal(runRv([w]).registers[5],imm>>>0);}
 for(let n=-4096;n<=4094;n+=2)assert.equal(decodeRv(B(n,2,1,0)).imm,n);
 for(const n of [-1048576,-4096,-4,-2,0,2,4,4094,1048574])assert.equal(decodeRv(J(n,1)).imm,n);
 for(const w of [0,0xffffffff,0x02001013,0x02005013,0x02000033,0x00001067,0x00007003,0x00003023])assert.equal(decodeRv(w),null);
});
test("Branches, link, sign extension, faults, timer and IRQ bus",()=>{
 const t=runRv([I(3,0,0,1),I(-1,1,0,1),B(-4,0,1,1),J(8,2),I(99,0,0,3),I(7,0,0,3)]);
 assert.equal(t.registers[1],0);assert.equal(t.registers[2],16);assert.equal(t.registers[3],7);
 const q=runRv([U(1,1),I(-1,0,0,2),S(0,2,1,0),I(0,1,0,3,3),I(0,1,4,4,3),S(2,2,1,1),I(2,1,1,5,3),I(2,1,5,6,3)]);
 assert.equal(q.registers[3],0xffffffff);assert.equal(q.registers[4],255);assert.equal(q.registers[5],0xffffffff);assert.equal(q.registers[6],65535);
 for(const [words,status] of [[[0],"unsupported"],[[J(2,1)],"instruction-alignment"],[[J(16,1)],"fetch-fault"],[[U(16,1),I(0,1,2,2,3)],"data-range"],[[I(1,0,2,2,3)],"data-alignment"],[[S(0,0,0,2)],"data-access"],[[J(0,0)],"step-limit"]]){
  const t=runRv(words,0,0,8);assert.equal(t.status,status);assert.equal(t.registers[0],0);
 }
 const bad=runRv([J(2,1)]);assert.equal(bad.registers[1],0);assert.equal(bad.pc,0);assert.equal(bad.bus.timer.cycles,0);
 const irq=runRv([U(5,1),I(1,0,0,2),S(0,2,1,2),U(4,3),S(4,2,3,2),I(7,0,0,4),S(0,4,3,2),I(12,1,2,5,3),S(16,2,3,2),S(16,5,1,2)]);
 assert.equal(irq.registers[5],1);assert.equal(irq.bus.controller.active,0);assert.equal(irq.bus.controller.irq,true); // period one reasserts on next teaching tick
 for(const s of ["","1234","00000000 00000000","ZZZZZZZZ","00000013\n".repeat(129)])assert.notEqual(parseRvWords(s).error,null);
});
test("All immediate ALU families, six branch conditions and indirect jump",()=>{
 const values=[0,1,31,32,0x7fffffff,0x80000000,0xffffffff,0xdeadbeef];
 const imms=[-2048,-129,-1,0,1,31,127,2047];
 for(const a of values)for(const i of imms){
  const v=BigInt(a),k=BigInt(i),signed=BigInt.asIntN(32,v);
  for(const [f,expected] of [[0,v+k],[2,BigInt(signed<k)],[3,BigInt(v<BigInt.asUintN(32,k))],[4,v^k],[6,v|k],[7,v&k]]){
   const t=runRv([...li(a,1),I(i,1,f,2)]);
   assert.equal(t.registers[2],Number(BigInt.asUintN(32,expected)));
  }
 }
 for(const a of values)for(let sh=0;sh<32;sh++){
  const v=BigInt(a),n=BigInt(sh);
  for(const [imm,f,expected] of [[sh,1,v<<n],[sh,5,v>>n],[1024+sh,5,BigInt.asIntN(32,v)>>n]]){
   assert.equal(runRv([...li(a,1),I(imm,1,f,2)]).registers[2],Number(BigInt.asUintN(32,expected)));
  }
 }
 for(const a of values)for(const b of values)for(const [f,take] of [[0,a===b],[1,a!==b],[4,(a|0)<(b|0)],[5,(a|0)>=(b|0)],[6,a<b],[7,a>=b]]){
  const t=runRv([...li(a,1),...li(b,2),B(8,2,1,f),I(1,0,0,3),I(1,0,0,4)]);
  assert.equal(t.registers[3],Number(!take));assert.equal(t.registers[4],1);
 }
 const jalr=runRv([I(13,0,0,1),I(0,1,0,1,0x67),I(99,0,0,2),I(7,0,0,2)]);
 assert.equal(jalr.registers[1],8);assert.equal(jalr.registers[2],7);
 const auipc=runRv([I(0,0,0,0),U(0xfffff,3,0x17)]);
 assert.equal(auipc.registers[3],0xfffff004);
 const noBranch=runRv([I(1,0,0,1),B(2,0,1,0)]);
 assert.equal(noBranch.status,"image-end");
 assert.equal(runRv([I(3,0,0,1),I(0,1,0,2,0x67)]).status,"instruction-alignment");
 const full=runRv(Array.from({length:128},()=>I(0,0,2,0,3)));
 assert.equal(full.frames.length,128);assert.equal(full.bus.timer.cycles,128);assert.equal(full.status,"image-end");
});
test("Bilingual RV32 machine words and shared bus browser journey",async()=>{
 const origin="http://127.0.0.1:46629",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46629","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("RV32I");await get("jump-academy-cache").click();await get("rv32-slice-lab").waitFor();
    await get("rv32-run").click();assert.equal(await get("rv32-status").getAttribute("data-status"),"image-end");await get("rv32-row-9").click();assert.equal(await get("rv32-x7").textContent(),"0000002B");assert.equal(await get("rv32-state-GPIO").textContent(),"43");
    await get("rv32-source").fill("00000000");await get("rv32-run").click();assert.equal(await get("rv32-status").getAttribute("data-status"),"unsupported");
    await get("rv32-source").fill("BAD");assert.equal(await get("rv32-run").isDisabled(),true);assert.equal(await get("rv32-status").count(),0);
    assert.equal(await get("rv32-slice-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
