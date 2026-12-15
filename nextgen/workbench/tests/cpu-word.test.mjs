import test from "node:test";
import assert from "node:assert/strict";
import {parseCpuWords,createCpuWordSession,runCpuWords,cpuWordExample} from "../src/cpu-word-model.js";
const run=(...words)=>runCpuWords(words);
test("Literal words drive RAM and GPIO, including read-dependent branch",()=>{
 const parsed=parseCpuWords(cpuWordExample);assert.equal(parsed.error,null);
 const t=runCpuWords(parsed.words);
 assert.equal(t.status,"image-end");assert.equal(t.retired,10);
 assert.equal(t.registers[3],42);assert.equal(t.registers[4],0);assert.equal(t.registers[7],42);
 assert.equal(t.bus.pins,42);assert.equal(t.bus.direction,255);
 assert.deepEqual(t.bus.ram.slice(0,4),[42,0,0,0]);assert.equal(t.bus.timer.cycles,10);
 assert.deepEqual(t.frames.map(f=>f.pc),[0,4,8,12,16,24,28,32,36,40]);
});
test("Arithmetic, sign extension, wrapping, x0, all 12-bit ADDI immediates",()=>{
 for(let imm=-2048;imm<=2047;imm++){
  const t=run(0xfff00093,((imm&4095)<<20|0x00008113)>>>0,0x00208033);
  assert.equal(t.registers[1],0xffffffff);assert.equal(t.registers[2],(imm-1)>>>0);assert.equal(t.registers[0],0);
 }
 const t=run(0xfff00093,0x00500113,0x002081b3,0x40208233,0x0020c2b3,0x0020e333,0x0020f3b3);
 assert.deepEqual(t.registers.slice(1,8),[0xffffffff,5,4,0xfffffffa,0xfffffffa,0xffffffff,5]);
});
test("Branch and jump targets, links, alignment fault and negative target",()=>{
 let t=run(0x008000ef,0x06300113,0x00108193);
 assert.equal(t.registers[1],4);assert.equal(t.registers[2],0);assert.equal(t.registers[3],5);
 t=run(0x00c00093,0x000082e7,0x06300113,0x00100113);
 assert.equal(t.registers[5],8);assert.equal(t.registers[2],1);
 t=run(0x002000ef);assert.equal(t.status,"instruction-alignment");assert.equal(t.registers[1],0);assert.equal(t.retired,0);assert.equal(t.bus.timer.cycles,0);
 t=run(0x00100093,0xfe009ce3);assert.equal(t.status,"instruction-address-range");assert.equal(t.pc,0xfffffffc);
 t=run(0x00100093,0x00009463,0x06300113,0x00100113);assert.equal(t.registers[2],1);assert.equal(t.retired,3);
 t=run(0x00001463,0x00700113);assert.equal(t.retired,2);assert.equal(t.registers[2],7);
});
test("CPU MMIO configures timer and claims pending IRQ",()=>{
 const t=run(0x000040b7,0x00100113,0x0020a223,0x00700193,0x0030a023,0x00005237,0x00222023,0x0100a283,0x00c22303,0x0020a823,0x00622823);
 assert.equal(t.status,"image-end");assert.equal(t.registers[5],1);assert.equal(t.registers[6],1);
 assert.equal(t.bus.controller.active,0);assert.equal(t.bus.timer.cycles,11);
 assert.equal(t.frames[8].access.device,"IRQ");assert.equal(t.frames[8].access.readValue,1);
});
test("Rejected memory accesses, unsupported encoding and resource limits",()=>{
 let t=run(0x00100093,0x0000a103);assert.equal(t.status,"data-access");assert.equal(t.frames[1].access.status,"unaligned");assert.equal(t.retired,1);
 t=run(0x000100b7,0x0000a103);assert.equal(t.status,"data-address-range");assert.equal(t.frames[1].access,null);
 t=run(0x00100113,0x00202023);assert.equal(t.status,"data-access");assert.equal(t.frames[1].access.status,"denied");
 t=run(0x04000033);assert.equal(t.status,"unsupported-instruction");assert.equal(t.retired,0);
 t=run(0x0000006f);assert.equal(t.status,"step-limit");assert.equal(t.retired,128);assert.equal(t.bus.timer.cycles,128);
 t=runCpuWords(Array(128).fill(0x00002003));assert.equal(t.status,"image-end");assert.equal(t.retired,128);assert.equal(t.bus.timer.cycles,128);
 for(const bad of ["","0x12345678","1234567","00000000\n".repeat(129)])assert.notEqual(parseCpuWords(bad).error,null);
 for(const bad of [[],[NaN],[-1],[0x100000000],Array(1)])assert.throws(()=>createCpuWordSession(bad),RangeError);
});
test("Detached snapshots, independent reset and incremental/batch parity",()=>{
 const words=parseCpuWords(cpuWordExample).words,cpu=createCpuWordSession(words);
 const frame=cpu.step();frame.after.registers[1]=0;frame.after.bus.ram[0]=255;words[1]=0;
 assert.equal(cpu.snapshot().registers[1],4096);assert.equal(cpu.snapshot().bus.ram[0],0);
 const frames=[];let f;while((f=cpu.step())!==null)frames.push(f);
 const batch=runCpuWords(parseCpuWords(cpuWordExample).words);
 assert.deepEqual(frames,batch.frames.slice(1));assert.deepEqual(cpu.snapshot().bus,batch.bus);
 assert.equal(createCpuWordSession([0x00000013]).snapshot().retired,0);assert.equal(cpu.step(),null);
});

import {assembleCpuWords,cpuAsmExample,cpuAsmTimerExample} from "../src/cpu-assembler-model.js";
test("Two-pass assembly agrees with fixed machine words and peripheral execution",()=>{
 const a=assembleCpuWords(cpuAsmExample);
 assert.equal(a.error,null);assert.deepEqual(a.words,parseCpuWords(cpuWordExample).words);
 assert.equal(a.listing[6].pc,24);assert.equal(runCpuWords(a.words).bus.pins,42);
 const b=assembleCpuWords(cpuAsmTimerExample);assert.equal(b.error,null);
 assert.deepEqual(b.words,[0x000040b7,0x00100113,0x0020a223,0x00700193,0x0030a023,0x00005237,0x00222023,0x0100a283,0x00c22303,0x0020a823,0x00622823]);
 assert.equal(runCpuWords(b.words).registers[6],1);
 const vectors=[["lui x31, 0xfffff",0xffffffb7],["addi a0, zero, -1",0xfff00513],["add x3,x1,x2",0x002081b3],["sub x4,x1,x2",0x40208233],["xor x5,x1,x2",0x0020c2b3],["or x6,x1,x2",0x0020e333],["and x7,x1,x2",0x0020f3b3],["lw x2,-4(x1)",0xffc0a103],["sw x2,-4(x1)",0xfe20ae23],["jal x1,8",0x008000ef],["jalr x5,0(x1)",0x000082e7],["beq x2,x3,8",0x00310463],["bne x1,x0,-8",0xfe009ce3]];
 for(const [source,word] of vectors)assert.deepEqual(assembleCpuWords(source).words,[word]);
});
test("All signed 12-bit immediates use exact I and S bit fields",()=>{
 for(let i=-2048;i<=2047;i++){
  const a=assembleCpuWords("addi x2,x1,"+i+"\nsw x2,"+i+"(x1)\nlw x3,"+i+"(x1)");
  assert.equal(a.error,null);
  assert.equal(a.words[0],((i&4095)*2**20+0x8113)>>>0);
  assert.equal(a.words[1],(Math.floor((i&4095)/32)*2**25+0x20a023+((i&31)*128))>>>0);
  assert.equal(a.words[2],((i&4095)*2**20+0xa183)>>>0);
 }
});
test("All aligned branch offsets and sampled J offsets decode independently",()=>{
 for(let d=-4096;d<=4092;d+=4){
  const w=assembleCpuWords("beq x1,x2,"+d).words[0];
  const bits=(Math.floor(w/2**31)*4096)+((w>>>7)&1)*2048+((w>>>25)&63)*32+((w>>>8)&15)*2;
  assert.equal(bits>=4096?bits-8192:bits,d);
 }
 for(let d=-1048576;d<=1048572;d+=1024){
  const w=assembleCpuWords("jal x1,"+d).words[0];
  const bits=((w>>>31)*2**20)+((w>>>12)&255)*4096+((w>>>20)&1)*2048+((w>>>21)&1023)*2;
  assert.equal(bits>=2**20?bits-2**21:bits,d);
 }
});
test("Labels, whitespace and explicit fail-closed diagnostics",()=>{
 const a=assembleCpuWords("# comment\r\nstart:\r\n ADDI x1, x0, 3 # value\nloop: addi x1,x1,-1\nbne x1,x0,loop\njal x0,done\naddi x2,x0,99\ndone:");
 assert.equal(a.error,null);const t=runCpuWords(a.words);assert.equal(t.registers[1],0);assert.equal(t.registers[2],0);assert.equal(t.retired,8);
 for(const [s,code] of [["","empty"],["a: addi x1,x0,0\na:","duplicate-label"],["beq x1,x2,absent","undefined-label"],["jal x1,2","alignment"],["bne x1,x2,4096","range"],["addi x1,x0,2048","range"],["lw x32,0(x1)","register"],["lw x2,(x1)","operands"],["addi x1,x0,0x","immediate"],["mulw x1,x2,x3","unsupported"],["addi x1,,0","operands"],["lui x1,-1","range"],["addi x1,x0,9007199254740993","range"],["addi x1,x0,0\n".repeat(129),"image-limit"],[" ".repeat(4097),"source-limit"]]){
  const q=assembleCpuWords(s);assert.equal(q.error.code,code);assert.deepEqual(q.words,[]);assert.deepEqual(q.listing,[]);
 }
 const bad=assembleCpuWords("addi x1,x0,1\n# comment\naddi x2,x0,2048");assert.equal(bad.error.line,3);
});

test("Expanded integer instructions: literal words, signedness and wrapping",()=>{
 const vectors=[
 ["auipc x3,1",0x00001197,0x1008],["slti x3,x1,0",0x0000a193,1],["sltiu x3,x1,0",0x0000b193,0],
 ["xori x3,x1,1",0x0010c193,0xfffffffe],["ori x3,x1,0",0x0000e193,0xffffffff],["andi x3,x1,127",0x07f0f193,127],
 ["slli x3,x1,31",0x01f09193,0x80000000],["srli x3,x1,31",0x01f0d193,1],["srai x3,x1,31",0x41f0d193,0xffffffff],
 ["sll x3,x1,x2",0x002091b3,0xffffffe0],["slt x3,x1,x2",0x0020a1b3,1],["sltu x3,x1,x2",0x0020b1b3,0],
 ["srl x3,x1,x2",0x0020d1b3,0x07ffffff],["sra x3,x1,x2",0x4020d1b3,0xffffffff]];
 for(const [source,word,expected] of vectors){
  assert.deepEqual(assembleCpuWords(source).words,[word]);const t=run(0xfff00093,0x00500113,word);
  assert.equal(t.status,"image-end");assert.equal(t.registers[3],expected);
 }
 for(const word of [0x02009193,0x0200d193,0x40009193,0x4020a1b3,0x00002063,0x00003063,0x00003083,0x00006083,0x00003023]){
  const t=run(word);assert.equal(t.status,"unsupported-instruction");assert.equal(t.retired,0);assert.equal(t.bus.timer.cycles,0);
 }
});
test("All shift counts and signed/unsigned comparison boundary combinations",()=>{
 for(const a of [0,1,0x7fffffff,0x80000000,0xffffffff,0x12345678,0x87654321]){
  const upper=((a+0x800)>>>12)&0xfffff,low=(a<<20)>>20;
  const init=[((upper<<12)|0xb7)>>>0,((low<<20)|0x8093)>>>0];
  for(let n=0;n<32;n++){
   const k=n+32;
   const source=["addi x2,x0,"+k,"sll x3,x1,x2","srl x4,x1,x2","sra x5,x1,x2","slli x6,x1,"+n,"srli x7,x1,"+n,"srai x8,x1,"+n].join("\n");
   const t=runCpuWords(init.concat(assembleCpuWords(source).words));
   const left=Number((BigInt(a)*2n**BigInt(n))&0xffffffffn),right=Math.floor(a/2**n);
   const signed=a>=2**31?a-2**32:a,arithmetic=Math.floor(signed/2**n)>>>0;
   assert.deepEqual(t.registers.slice(3,9),[left,right,arithmetic,left,right,arithmetic]);
  }
 }
 for(const a of [-2048,-1,0,1,2047])for(const b of [-2048,-1,0,1,2047]){
  const t=runCpuWords(assembleCpuWords("addi x1,x0,"+a+"\naddi x2,x0,"+b+"\nslt x3,x1,x2\nsltu x4,x1,x2\nslti x5,x1,"+b+"\nsltiu x6,x1,"+b).words);
  const signed=Number(a<b),unsigned=Number((a>>>0)<(b>>>0));assert.deepEqual(t.registers.slice(3,7),[signed,unsigned,signed,unsigned]);
  for(const [op,taken] of [["blt",a<b],["bge",a>=b],["bltu",(a>>>0)<(b>>>0)],["bgeu",(a>>>0)>=(b>>>0)]]){
   const z=runCpuWords(assembleCpuWords("addi x1,x0,"+a+"\naddi x2,x0,"+b+"\n"+op+" x1,x2,done\naddi x3,x0,1\ndone:").words);
   assert.equal(z.registers[3],taken?0:1);assert.equal(z.retired,taken?3:4);
  }
 }
 const branchVectors=[["blt x1,x2,8",0x0020c463],["bge x1,x2,8",0x0020d463],["bltu x1,x2,8",0x0020e463],["bgeu x1,x2,8",0x0020f463]];
 for(const [s,w] of branchVectors)assert.deepEqual(assembleCpuWords(s).words,[w]);
});
test("Byte and halfword memory transfers use little endian, sign extension and atomic rejections",()=>{
 const v=[["lb x3,0(x1)",0x00008183],["lh x3,0(x1)",0x00009183],["lbu x3,0(x1)",0x0000c183],["lhu x3,0(x1)",0x0000d183],["sb x2,1(x1)",0x002080a3],["sh x2,2(x1)",0x00209123]];
 for(const [s,w] of v)assert.deepEqual(assembleCpuWords(s).words,[w]);
 for(let i=0;i<256;i++){
  const t=runCpuWords(assembleCpuWords("lui x1,1\naddi x2,x0,"+(i-256)+"\nsb x2,1(x1)\nlb x3,1(x1)\nlbu x4,1(x1)\nlw x5,0(x1)").words);
  assert.equal(t.registers[3],(i<128?i:i-256)>>>0);assert.equal(t.registers[4],i);assert.equal(t.registers[5],i*256);assert.deepEqual(t.bus.ram.slice(0,4),[0,i,0,0]);
 }
 for(const i of [0,1,0x7fff,0x8000,0xffff,0x1234,0xabcd]){
  const hi=(i+2048)>>>12,lo=(i<<20)>>20;
  const t=runCpuWords(assembleCpuWords("lui x1,1\nlui x2,"+hi+"\naddi x2,x2,"+lo+"\nsh x2,2(x1)\nlh x3,2(x1)\nlhu x4,2(x1)\nlw x5,0(x1)").words);
  assert.equal(t.registers[3],(i<32768?i:i-65536)>>>0);assert.equal(t.registers[4],i);assert.equal(t.registers[5],(i*65536)>>>0);
 }
 for(const [s,status] of [["sh x2,1(x1)","unaligned"],["lh x3,255(x1)","unaligned"],["sb x2,256(x1)","unmapped"]]){
  const t=runCpuWords(assembleCpuWords("lui x1,1\naddi x2,x0,-1\n"+s).words);
  assert.equal(t.status,"data-access");assert.equal(t.frames[2].access.status,status);assert.equal(t.retired,2);assert.equal(t.bus.ram.every(x=>x===0),true);
 }
 const mmio=runCpuWords(assembleCpuWords("lui x1,2\nsb x0,4(x1)").words);assert.equal(mmio.frames[1].access.status,"device-width");assert.equal(mmio.bus.output,0);
 for(const s of ["slli x1,x2,32","srai x1,x2,-1","srli x1,x2,0x20"])assert.equal(assembleCpuWords(s).error.code,"range");
});

test("FENCE conservatively orders synchronous transfers and all standard masks encode exactly",()=>{
 assert.deepEqual(assembleCpuWords("fence").words,[0x0ff0000f]);
 for(let p=1;p<16;p++)for(let s=1;s<16;s++){
  const mask=n=>["i","o","r","w"].filter((_,i)=>n&(8>>i)).join("");
  assert.deepEqual(assembleCpuWords("fence "+mask(p)+","+mask(s)).words,[p*2**24+s*2**20+15]);
 }
 for(const word of [0x0000000f,0x0ff0000f,0x8330000f,0xffff8f8f]){
  const t=run(0x000010b7,0x02a00113,0x0020a023,word,0x0000a183);
  assert.equal(t.status,"image-end");assert.equal(t.frames[3].mnemonic,"FENCE");
  assert.equal(t.frames[3].access,null);assert.equal(t.registers[3],42);
  assert.equal(t.retired,5);assert.equal(t.bus.timer.cycles,5);
  assert.deepEqual(t.frames[3].after.registers,t.frames[2].after.registers);
  assert.deepEqual(t.frames[3].after.bus.ram,t.frames[2].after.bus.ram);
 }
 for(const s of ["fence r","fence rr,w","fence x,w","fence 0,0","fence r,w,x"])assert.equal(assembleCpuWords(s).error.code,"operands");
 assert.equal(run(0x0000100f).status,"unsupported-instruction");
});
test("ECALL and EBREAK expose synchronous teaching stops without retiring or ticking",()=>{
 for(const [name,word,status] of [["ecall",0x73,"environment-call"],["ebreak",0x00100073,"breakpoint"]]){
  assert.deepEqual(assembleCpuWords(name).words,[word]);
  const cpu=createCpuWordSession([0x00100093,word,0x00200113]);
  const first=cpu.step(),stop=cpu.step();
  assert.equal(stop.mnemonic,name.toUpperCase());assert.equal(stop.pc,4);
  assert.equal(stop.after.pc,4);assert.equal(stop.after.status,status);assert.equal(stop.after.retired,1);
  assert.equal(stop.tick,null);assert.equal(stop.access,null);assert.equal(stop.write,null);
  assert.deepEqual(stop.after.registers,first.after.registers);assert.deepEqual(stop.after.bus,first.after.bus);
  assert.equal(cpu.step(),null);assert.equal(assembleCpuWords(name+" x0").error.code,"operands");
  assert.equal(run(word|0x80).status,"unsupported-instruction");
  assert.equal(run(word|0x8000).status,"unsupported-instruction");
 }
 assert.equal(run(0x30200073).status,"unsupported-instruction");
});

test("M-only CSR encodings, field masks and atomic read/modify/write",()=>{
 const a=assembleCpuWords("csrrwi x1,mstatus,8\ncsrrsi x2,0x300,0\ncsrrci x3,mstatus,8\ncsrrw x4,mscratch,x2\ncsrrs x5,mscratch,x0\ncsrrc x6,mscratch,x2");
 assert.deepEqual(a.words,[0x300450f3,0x30006173,0x300471f3,0x34011273,0x340022f3,0x34013373]);
 const t=runCpuWords(a.words,0,0,true);
 assert.equal(t.status,"image-end");assert.deepEqual(t.registers.slice(1,7),[0x1800,0x1808,0x1808,0,0x1808,0x1808]);assert.equal(t.machine.mstatus,0x1800);assert.equal(t.machine.mscratch,0);
 assert.equal(runCpuWords(a.words).status,"unsupported-instruction");
 assert.equal(assembleCpuWords("csrrwi x1,mstatus,32").error.code,"range");assert.equal(assembleCpuWords("csrrw x1,0x999,x0").error.code,"csr");
});
test("Synchronous ECALL trap saves PC, reports cause, returns to following instruction",()=>{
 const a=assembleCpuWords("addi x1,x0,24\ncsrrw x0,mtvec,x1\necall\naddi x2,x0,42\njal x0,done\nebreak\ncsrrs x3,mcause,x0\ncsrrs x4,mepc,x0\naddi x4,x4,4\ncsrrw x0,mepc,x4\nmret\ndone:");
 const t=runCpuWords(a.words,0,0,true);
 assert.equal(t.status,"image-end");assert.equal(t.registers[2],42);assert.equal(t.registers[3],11);assert.equal(t.registers[4],12);assert.equal(t.machine.mepc,12);
 const f=t.frames.find(f=>f.trap);assert.equal(f.pc,8);assert.equal(f.after.pc,24);assert.equal(f.trap.cause,11);assert.equal(f.tick,null);assert.equal(f.after.retired,2);
 assert.equal(t.bus.timer.cycles,t.retired);assert.equal(t.events,t.retired+1);
});
test("External IRQ is delivered only when both enables are set and returns after claim/complete",()=>{
 const a=assembleCpuWords("addi x1,x0,44\ncsrrw x0,mtvec,x1\nlui x2,5\naddi x3,x0,2\nsw x3,0(x2)\nlui x4,1\nsrli x4,x4,1\ncsrrw x0,mie,x4\ncsrrsi x0,mstatus,8\naddi x5,x0,42\njal x0,done\nlw x6,12(x2)\nsw x0,0(x2)\nsw x6,16(x2)\ncsrrs x7,mcause,x0\nmret\ndone:");
 const t=runCpuWords(a.words,0,1,true),f=t.frames.find(f=>f.trap);
 assert.equal(t.status,"image-end");assert.equal(f.pc,36);assert.equal(f.word,null);assert.equal(f.after.pc,44);assert.equal(f.trap.cause,0x8000000b);assert.equal(f.after.machine.mstatus,0x1880);
 assert.equal(t.registers[5],42);assert.equal(t.registers[6],2);assert.equal(t.registers[7],0x8000000b);assert.equal(t.bus.controller.active,0);assert.equal(t.machine.mip,0);assert.equal(t.machine.mstatus,0x1888);assert.equal(t.bus.timer.cycles,t.retired);
 const off=runCpuWords(a.words,0,0,true);assert.equal(off.frames.some(f=>f.trap),false);
});
test("Trap causes, bounded recurring traps and snapshot isolation",()=>{
 for(const [w,cause,mtval] of [[0xffffffff,2,0xffffffff],[0x002000ef,0,2],[0x00102083,4,1],[0x001020a3,6,1],[0x00100073,3,0]]){
  const t=runCpuWords([w],0,0,true);assert.equal(t.status,"step-limit");assert.equal(t.events,128);assert.equal(t.retired,0);assert.equal(t.bus.timer.cycles,0);assert.equal(t.frames[0].trap.cause,cause);assert.equal(t.frames[0].trap.mtval,mtval);
 }
 const t=runCpuWords(assembleCpuWords("addi x1,x0,100\ncsrrw x0,mtvec,x1\necall").words,0,0,true);assert.equal(t.status,"trap-vector-range");
 const cpu=createCpuWordSession([0x73],0,0,true);const s=cpu.step();s.after.machine.mcause=0;assert.equal(cpu.snapshot().machine.mcause,11);
 assert.throws(()=>createCpuWordSession([0x73],0,0,1),RangeError);
});

import {createMachineState} from "../src/machine-csr-model.js";

test("One-shot timer IRQ reaches the actual CPU and source clear plus completion allows MRET",()=>{
 const a=assembleCpuWords("addi x1,x0,60\ncsrrw x0,mtvec,x1\nlui x2,5\naddi x3,x0,1\nsw x3,0(x2)\nlui x4,1\nsrli x4,x4,1\ncsrrw x0,mie,x4\ncsrrsi x0,mstatus,8\nlui x5,4\nsw x3,4(x5)\naddi x6,x0,5\nsw x6,0(x5)\naddi x7,x0,42\njal x0,done\nlw x8,12(x2)\nsw x3,16(x5)\nsw x8,16(x2)\ncsrrs x9,mcause,x0\nmret\ndone:");assert.equal(a.error,null);
 const t=runCpuWords(a.words,0,0,true),f=t.frames.find(f=>f.trap);
 assert.equal(t.status,"image-end");assert.equal(t.frames.filter(f=>f.trap).length,1);
 assert.equal(f.pc,52);assert.equal(f.after.pc,60);assert.equal(f.after.machine.mepc,52);assert.equal(f.after.machine.mcause,0x8000000b);
 assert.equal(f.after.bus.timer.pending,true);assert.equal(f.after.machine.mip,0x800);assert.equal(f.after.machine.mstatus,0x1880);
 assert.equal(t.registers[7],42);assert.equal(t.registers[8],1);assert.equal(t.registers[9],0x8000000b);assert.equal(t.machine.mstatus,0x1888);
 assert.equal(t.bus.timer.pending,false);assert.equal(t.bus.controller.active,0);assert.equal(t.bus.controller.irq,false);
 assert.equal(t.retired,20);assert.equal(t.events,21);assert.equal(t.bus.timer.cycles,20);
});
test("Machine-state CSR masks and interrupt entry/return across all enable combinations",()=>{
 for(let global=0;global<=1;global++)for(let local=0;local<=1;local++)for(let irq=0;irq<=1;irq++){
  const m=createMachineState();
  assert.equal(m.access(0x300,1,global?8:0,1,irq),0x1800);
  assert.equal(m.access(0x304,1,local?0x800:0,1,irq),0);
  assert.equal(m.pending(irq),Boolean(global&&local&&irq));
  assert.equal(m.access(0x344,1,0xffffffff,1,irq),irq?0x800:0);
  assert.equal(m.snapshot(irq).mip,irq?0x800:0);
  assert.equal(m.access(0x305,1,0x43,1,irq),0);assert.equal(m.enter(0x28,0x8000000b,0),0x40);
  assert.equal(m.snapshot(irq).mstatus,global?0x1880:0x1800);assert.equal(m.pending(irq),false);
  assert.equal(m.leave(),0x28);assert.equal(m.snapshot(irq).mstatus,global?0x1888:0x1880);
 }
 for(let s=0;s<32;s++){
  const m=createMachineState();
  assert.equal(m.access(0x340,5,s,s,false),0);
  assert.equal(m.access(0x340,6,31,s,false),s);
  assert.equal(m.snapshot(false).mscratch,s===0?0:31);
  assert.equal(m.access(0x340,7,31,s,false),s===0?0:31);
  assert.equal(m.snapshot(false).mscratch,0);
 }
});

import {createCpuDebugger,parseDebugPoints} from "../src/cpu-debugger-model.js";
test("Live debugger stops before PC, resumes without replay, and detects overlapping data watchpoint",()=>{
 const d=createCpuDebugger(parseCpuWords(cpuWordExample).words);
 d.configure([8],[0x1002]);
 let s=d.snapshot();assert.equal(s.frames.length,0);assert.equal(s.retired,0);assert.equal(s.bus.timer.cycles,0);
 s=d.resume();assert.equal(s.reason,"breakpoint");assert.equal(s.pc,8);assert.equal(s.retired,2);assert.equal(s.frames.length,2);assert.equal(s.bus.ram[0],0);
 s=d.resume();assert.equal(s.reason,"watchpoint");assert.equal(s.watchHit,0x1002);assert.equal(s.pc,12);assert.equal(s.retired,3);assert.equal(s.bus.ram[0],42);
 s=d.step();assert.equal(s.reason,"watchpoint");assert.equal(s.registers[3],42);assert.equal(s.retired,4);
 d.configure([],[]);s=d.resume();assert.equal(s.reason,"terminal");assert.equal(s.status,"image-end");assert.deepEqual(s.frames,runCpuWords(parseCpuWords(cpuWordExample).words).frames);
 assert.equal(s.bus.timer.cycles,10);
});
test("Repeated breakpoint, explicit step, bounded loops, denied transfers and isolation",()=>{
 const d=createCpuDebugger([0x0000006f]);d.configure([0],[]);
 let s=d.resume();assert.equal(s.reason,"breakpoint");assert.equal(s.frames.length,0);
 s=d.resume();assert.equal(s.reason,"breakpoint");assert.equal(s.frames.length,1);assert.equal(s.retired,1);
 s=d.step();assert.equal(s.reason,"step");assert.equal(s.frames.length,2);
 d.configure([],[]);s=d.resume();assert.equal(s.status,"step-limit");assert.equal(s.frames.length,128);assert.equal(s.bus.timer.cycles,128);
 s.frames[0].after.registers[0]=99;s.bus.ram[0]=255;assert.equal(d.snapshot().frames[0].after.registers[0],0);assert.equal(d.snapshot().bus.ram[0],0);
 const denied=createCpuDebugger([0x00102083]);denied.configure([],[1]);s=denied.resume();assert.equal(s.status,"data-access");assert.equal(s.watchHit,null);
 const zero=createCpuDebugger([0x00002083,0x00000013]);zero.configure([],[0]);s=zero.resume();assert.equal(s.reason,"watchpoint");assert.equal(s.watchHit,0);
});
test("Point parsing and invalid configuration are fail-closed",()=>{
 assert.deepEqual(parseDebugPoints("0x0, 0004 8, 8",8,4),[0,4,8]);assert.deepEqual(parseDebugPoints("",65535),[]);
 for(const p of ["-1","xyz","10000","2","0x","0x0008,wrong"])assert.equal(parseDebugPoints(p,8,4),null);
 assert.deepEqual(parseDebugPoints("FFFF, 0x1001",65535),[65535,4097]);
 const d=createCpuDebugger([0x00000013,0x00000013]);d.configure([4],[]);
 for(const b of [[2],[8],[-1],Array(1),[NaN]])assert.throws(()=>d.configure(b,[]),RangeError);
 assert.throws(()=>d.configure([],[65536]),RangeError);assert.equal(d.resume().pc,4);
});
test("Debugger step sequence matches machine-mode trap batch without executing future events",()=>{
 const a=assembleCpuWords("addi x1,x0,16\ncsrrw x0,mtvec,x1\necall\njal x0,done\ncsrrs x2,mepc,x0\naddi x2,x2,4\ncsrrw x0,mepc,x2\nmret\ndone:");
 const d=createCpuDebugger(a.words,0,0,true);d.configure([8,16],[]);
 let s=d.resume();assert.equal(s.pc,8);assert.equal(s.frames.length,2);
 s=d.step();assert.equal(s.pc,16);assert.equal(s.frames.length,3);assert.equal(s.frames[2].trap.cause,11);assert.equal(s.retired,2);
 s=d.resume();assert.equal(s.reason,"breakpoint");assert.equal(s.pc,16);assert.equal(s.frames.length,3);
 s=d.resume();assert.equal(s.status,"image-end");assert.deepEqual(s.frames,runCpuWords(a.words,0,0,true).frames);
});

test("Debugger retains original image bounds when caller mutates source array",()=>{const words=[0x00000013,0x00000013],d=createCpuDebugger(words);words.push(0x00000013);assert.throws(()=>d.configure([8],[]),RangeError);words.length=0;d.configure([4],[]);assert.equal(d.resume().pc,4);assert.equal(d.resume().status,"image-end");});

import {diffCpuStates} from "../src/cpu-debugger-model.js";
test("Rewind restores RAM, register state, retired count and timer then resumes exact execution",()=>{
 const words=parseCpuWords(cpuWordExample).words,d=createCpuDebugger(words);
 const full=d.resume(),initial=full.initial;
 const s=d.rewind(2);assert.equal(s.reason,"rewound");assert.equal(s.retired,2);assert.equal(s.pc,8);assert.equal(s.bus.ram[0],0);assert.equal(s.bus.timer.cycles,2);
 d.configure([],[0x1002]);const hit=d.resume();assert.equal(hit.reason,"watchpoint");assert.equal(hit.bus.ram[0],42);
 const diff=diffCpuStates(s,hit);assert.deepEqual(diff.ram,[{address:0x1000,before:0,after:42}]);assert.deepEqual(diff.registers,[]);assert.ok(diff.peripheral.some(x=>x.key==="timer.cycles"));
 d.configure([],[]);assert.deepEqual(d.resume().frames,full.frames);
 const reset=d.rewind(0);assert.equal(reset.frames.length,0);assert.deepEqual(reset.bus,initial.bus);assert.deepEqual(reset.registers,initial.registers);
 assert.deepEqual(d.resume().frames,full.frames);
});
test("Rewind every trap prefix including pending IRQ, claim/complete, MRET and bus limits",()=>{
 const a=assembleCpuWords("addi x1,x0,16\ncsrrw x0,mtvec,x1\necall\njal x0,done\ncsrrs x2,mepc,x0\naddi x2,x2,4\ncsrrw x0,mepc,x2\nmret\ndone:");
 const d=createCpuDebugger(a.words,0,0,true),full=d.resume();
 for(let i=full.frames.length-1;i>=0;i--){
  const s=d.rewind(i),expected=i===0?full.initial:full.frames[i-1].after;
  assert.equal(s.pc,expected.pc);assert.equal(s.retired,expected.retired);assert.deepEqual(s.machine,expected.machine);assert.deepEqual(s.bus,expected.bus);assert.deepEqual(s.registers,expected.registers);assert.deepEqual(d.resume().frames,full.frames);
 }
 const loop=createCpuDebugger([0x0000006f]);loop.resume();assert.equal(loop.rewind(127).status,"ready");assert.equal(loop.step().status,"step-limit");
 const diff=diffCpuStates(full.frames[1].after,full.frames[2].after);assert.ok(diff.csr.some(x=>x.key==="mcause"&&x.after===11));assert.equal(diff.ram.length,0);
});
test("Rewind validation and detached baseline preserve state on invalid requests",()=>{
 const d=createCpuDebugger([0x00100093,0x00200113]);const s=d.resume();s.initial.registers[0]=1;s.initial.bus.ram[0]=99;
 assert.equal(d.snapshot().initial.registers[0],0);assert.equal(d.snapshot().initial.bus.ram[0],0);
 const old=d.snapshot();for(const n of [-1,3,1.5,NaN,"1"])assert.throws(()=>d.rewind(n),RangeError);
 assert.deepEqual(d.snapshot(),old);assert.deepEqual(d.rewind(2),old);
 const q=d.rewind(1);const delta=diffCpuStates(q.initial,q);assert.deepEqual(delta.registers,[{index:1,before:0,after:1}]);assert.deepEqual(delta.ram,[]);
 d.configure([4],[]);assert.equal(d.resume().reason,"breakpoint");assert.equal(d.resume().status,"image-end");
});

test("Rewind every actual timer interrupt prefix restores device state and deterministic continuation",()=>{
 const a=assembleCpuWords("addi x1,x0,60\ncsrrw x0,mtvec,x1\nlui x2,5\naddi x3,x0,1\nsw x3,0(x2)\nlui x4,1\nsrli x4,x4,1\ncsrrw x0,mie,x4\ncsrrsi x0,mstatus,8\nlui x5,4\nsw x3,4(x5)\naddi x6,x0,5\nsw x6,0(x5)\naddi x7,x0,42\njal x0,done\nlw x8,12(x2)\nsw x3,16(x5)\nsw x8,16(x2)\ncsrrs x9,mcause,x0\nmret\ndone:"),d=createCpuDebugger(a.words,0,0,true),full=d.resume();
 assert.equal(full.frames.length,21);assert.equal(full.frames.filter(f=>f.trap).length,1);
 for(let i=full.frames.length-1;i>=0;i--){
  const s=d.rewind(i),expected=i===0?full.initial:full.frames[i-1].after;
  assert.equal(s.pc,expected.pc);assert.equal(s.retired,expected.retired);assert.deepEqual(s.machine,expected.machine);assert.deepEqual(s.bus,expected.bus);assert.deepEqual(s.registers,expected.registers);assert.deepEqual(d.resume().frames,full.frames);
 }
 const before=full.frames[12].after,after=full.frames[13].after,delta=diffCpuStates(before,after);
 assert.ok(delta.csr.some(x=>x.key==="mcause"&&x.after===0x8000000b));
 assert.deepEqual(delta.registers,[]);assert.deepEqual(delta.peripheral,[]);
});

import {decodeCpuWord,disassembleCpuWords} from "../src/cpu-disassembler-model.js";
test("Disassembly fixed encodings and operand fields",()=>{
 const v=[[0x000010b7,"lui x1, 0x00001","U"],[0xfff00093,"addi x1, x0, -1","I"],[0x40208233,"sub x4, x1, x2","R"],[0xfe20ae23,"sw x2, -4(x1)","S"],[0xfe009ce3,"bne x1, x0, -8","B"],[0x008000ef,"jal x1, 8","J"],[0x000082e7,"jalr x5, 0(x1)","I"],[0x300450f3,"csrrwi x1, mstatus, 8","CSR"],[0x30200073,"mret","SYSTEM"],[0x0330000f,"fence rw, rw","FENCE"]];
 for(const [w,s,f] of v){const d=decodeCpuWord(w,8);assert.equal(d.assembly,s);assert.equal(d.format,f);assert.equal(disassembleCpuWords([w]).roundtrip,true);}
 const b=decodeCpuWord(0xfe009ce3,8);assert.equal(b.target,0);assert.equal(b.rs1,1);assert.equal(b.rs2,0);assert.equal(b.rd,null);assert.equal(b.immediate,-8);
 const c=decodeCpuWord(0x300450f3);assert.equal(c.machineOnly,true);assert.equal(c.rs1,null);assert.equal(c.immediate,8);
});
test("All 47 supported mnemonics roundtrip and preserve actual execution",()=>{
 const source=["lui x1,1","auipc x1,1","addi x1,x2,-2048","slti x1,x2,2047","sltiu x1,x2,-1","xori x1,x2,2","ori x1,x2,2","andi x1,x2,2","slli x1,x2,31","srli x1,x2,31","srai x1,x2,31",
 ...["add","sub","sll","slt","sltu","xor","srl","sra","or","and"].map(n=>n+" x3,x1,x2"),
 ...["beq","bne","blt","bge","bltu","bgeu"].map(n=>n+" x1,x2,-4"),"jal x1,4","jalr x1,-4(x2)",
 ...["lb","lh","lw","lbu","lhu","sb","sh","sw"].map(n=>n+" x3,-16(x2)"),"fence iorw,rw","ecall","ebreak","mret",
 ...["csrrw","csrrs","csrrc"].map(n=>n+" x1,mscratch,x2"),...["csrrwi","csrrsi","csrrci"].map(n=>n+" x1,mstatus,31")].join("\n");
 const a=assembleCpuWords(source);assert.equal(a.error,null);assert.equal(a.words.length,47);
 const d=disassembleCpuWords(a.words);assert.equal(d.roundtrip,true);assert.deepEqual(assembleCpuWords(d.source).words,a.words);
 for(const s of [cpuAsmExample,cpuAsmTimerExample]){const words=assembleCpuWords(s).words,d=disassembleCpuWords(words);assert.equal(d.roundtrip,true);assert.deepEqual(runCpuWords(assembleCpuWords(d.source).words),runCpuWords(words));}
});
test("Immediate bit extraction roundtrips across every signed I/S and aligned B offset",()=>{
 for(let i=-2048;i<=2047;i++){
  const a=assembleCpuWords("addi x31,x30,"+i+"\nsw x29,"+i+"(x28)");
  const d=disassembleCpuWords(a.words);assert.equal(d.roundtrip,true);assert.equal(d.rows[0].immediate,i);assert.equal(d.rows[1].immediate,i);
 }
 for(let i=-4096;i<=4092;i+=4){const w=assembleCpuWords("bgeu x1,x2,"+i).words[0],d=decodeCpuWord(w,64);assert.equal(d.immediate,i);assert.equal(d.target,(64+i)>>>0);assert.equal(disassembleCpuWords([w]).roundtrip,true);}
 for(let i=-1048576;i<=1048572;i+=4096){const w=assembleCpuWords("jal x31,"+i).words[0];assert.equal(decodeCpuWord(w).immediate,i);assert.equal(disassembleCpuWords([w]).roundtrip,true);}
});
test("Unsupported and noncanonical words remain visible but cannot silently transfer",()=>{
 for(const [w,reason] of [[0xffffffff,"unsupported-encoding"],[0x04000033,"unsupported-encoding"],[0x99901073,"unsupported-encoding"],[0x002000ef,"unaligned-direct-target"],[0x00000163,"unaligned-direct-target"],[0x0000000f,"noncanonical-fence"],[0x8330000f,"noncanonical-fence"]]){
  const d=disassembleCpuWords([0x00000013,w]);assert.equal(d.roundtrip,false);assert.equal(d.source,null);assert.equal(d.rows[1].word,w);assert.equal(d.rows[1].reason,reason);
 }
 for(const w of [-1,0x100000000,NaN,1.5])assert.throws(()=>decodeCpuWord(w),RangeError);
 for(const a of [[],Array(1),[NaN],Array(129).fill(0)])assert.throws(()=>disassembleCpuWords(a),RangeError);
});

import {executeRv32m,rv32mNames} from "../src/rv32m-model.js";
test("RV32M fixed encodings and full assembly/disassembly/execution parity",()=>{
 const a=assembleCpuWords("addi x1,x0,-7\naddi x2,x0,3\n"+rv32mNames.map((n,i)=>n+" x"+(i+3)+",x1,x2").join("\n"));
 assert.equal(a.error,null);
 for(let f=0;f<8;f++){
  const w=(0x02208033|(f<<12)|((f+3)<<7))>>>0;
  assert.equal(a.words[f+2],w);assert.equal(decodeCpuWord(w).assembly,rv32mNames[f].toLowerCase()+" x"+(f+3)+", x1, x2");
 }
 const d=disassembleCpuWords(a.words);assert.equal(d.roundtrip,true);
 const t=runCpuWords(a.words);
 assert.deepEqual(t.registers.slice(3,11),[0xffffffeb,0xffffffff,0xffffffff,2,0xfffffffe,1431655763,0xffffffff,0]);
 assert.equal(t.retired,10);assert.equal(t.bus.timer.cycles,10);assert.deepEqual(runCpuWords(assembleCpuWords(d.source).words),t);
 const z=runCpuWords(assembleCpuWords("addi x1,x0,-7\n"+rv32mNames.map((n,i)=>n+" x"+(i+3)+",x1,x0").join("\n")).words);
 assert.deepEqual(z.registers.slice(3,11),[0,0,0,0,0xffffffff,0xffffffff,0xfffffff9,0xfffffff9]);
 const overflow=runCpuWords(assembleCpuWords("lui x1,0x80000\naddi x2,x0,-1\ndiv x3,x1,x2\nrem x4,x1,x2\nmul x0,x1,x2").words);
 assert.equal(overflow.registers[3],0x80000000);assert.equal(overflow.registers[4],0);assert.equal(overflow.registers[0],0);
});
test("RV32M independent limb-product and numeric quotient oracles across boundaries and deterministic samples",()=>{
 function highUnsigned(a,b){
  const al=a&65535,ah=a>>>16,bl=b&65535,bh=b>>>16;
  const mid=ah*bl+al*bh+Math.floor(al*bl/65536);
  return (ah*bh+Math.floor(mid/65536))>>>0;
 }
 function check(a,b){
  const h=highUnsigned(a,b),sa=a|0,sb=b|0;
  const expected=[Math.imul(a,b)>>>0,(h-(sa<0?b:0)-(sb<0?a:0))>>>0,(h-(sa<0?b:0))>>>0,h,
   b===0?0xffffffff:Math.trunc(sa/sb)>>>0,b===0?0xffffffff:Math.trunc(a/b)>>>0,b===0?a:(sa%sb)>>>0,b===0?a:(a%b)>>>0];
  for(let f=0;f<8;f++)assert.equal(executeRv32m(f,a,b),expected[f]);
 }
 const edges=[0,1,2,3,0x7fff,0x8000,0xffff,0x10000,0x7fffffff,0x80000000,0xfffffffe,0xffffffff];
 for(const a of edges)for(const b of edges)check(a,b);
 let seed=0x13579bdf;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(let i=0;i<2048;i++)check(next(),next());
 for(const args of [[-1,0,0],[8,0,0],[1,-1,0],[1,0,2**32],[0,NaN,0]])assert.throws(()=>executeRv32m(...args),RangeError);
});
test("RV32M debugger rewind restores arithmetic state and no divide-by-zero trap in machine mode",()=>{
 const a=assembleCpuWords("addi x1,x0,-1\naddi x2,x0,2\nmul x3,x1,x2\ndivu x4,x1,x0\nrem x5,x1,x0");
 const d=createCpuDebugger(a.words,0,0,true),full=d.resume();
 assert.equal(full.frames.length,5);assert.equal(full.frames.some(f=>f.trap),false);assert.equal(full.registers[4],0xffffffff);
 for(let i=4;i>=0;i--){const s=d.rewind(i);assert.equal(s.retired,i);assert.deepEqual(d.resume().frames,full.frames);}
});

import {profileCpuTrace,inspectCpuRam} from "../src/cpu-profiler-model.js";
test("Dynamic profile distinguishes retirement, skipped code, actual memory accesses and edges",()=>{
 const words=parseCpuWords(cpuWordExample).words,d=createCpuDebugger(words),full=d.resume(),p=profileCpuTrace(words,full);
 assert.equal(p.covered,10);assert.equal(p.total,11);assert.equal(p.retired,10);assert.equal(p.events,10);
 assert.equal(p.rows[4].taken,1);assert.equal(p.rows[4].notTaken,0);assert.equal(p.rows[5].retired,0);assert.equal(p.rows[5].attempts,0);
 assert.equal(p.reads,2);assert.equal(p.writes,3);assert.equal(p.readBytes,8);assert.equal(p.writeBytes,12);assert.equal(p.rejected,0);
 assert.deepEqual(p.devices,[{device:"RAM",reads:1,writes:1,readBytes:4,writeBytes:4,rejected:0},{device:"GPIO",reads:1,writes:2,readBytes:4,writeBytes:8,rejected:0}]);
 assert.ok(p.edges.some(e=>e.from===16&&e.to===24&&e.count===1));
 const q=profileCpuTrace(words,d.rewind(3));assert.equal(q.covered,3);assert.equal(q.retired,3);assert.equal(q.reads,0);assert.equal(q.writes,1);
 assert.deepEqual(profileCpuTrace(words,d.resume()),p);
 const ram=inspectCpuRam(full.frames[2].after.bus.ram,full.frames[1].after.bus.ram);
 assert.equal(ram.length,16);assert.equal(ram[0].cells[0].value,42);assert.equal(ram[0].cells[0].changed,true);assert.equal(ram[0].cells[1].changed,false);assert.equal(ram[15].cells[15].address,0x10ff);
});
test("Branch +4 taken and not-taken, loops and actual jump counts",()=>{
 const a=assembleCpuWords("addi x1,x0,3\nloop: addi x1,x1,-1\nbne x1,x0,loop\nbeq x0,x0,4\nbne x0,x0,4\njal x0,4");
 const d=createCpuDebugger(a.words),p=profileCpuTrace(a.words,d.resume());
 assert.equal(p.retired,10);assert.equal(p.covered,6);assert.equal(p.rows[2].taken,2);assert.equal(p.rows[2].notTaken,1);assert.equal(p.rows[3].taken,1);assert.equal(p.rows[4].notTaken,1);assert.equal(p.rows[5].jumps,1);
 assert.ok(p.edges.some(e=>e.from===8&&e.to===4&&e.count===2));
});
test("Fault attempts and machine traps do not inflate retired coverage",()=>{
 let words=[0x00102083],d=createCpuDebugger(words),p=profileCpuTrace(words,d.resume());
 assert.equal(p.covered,0);assert.equal(p.retired,0);assert.equal(p.stops,1);assert.equal(p.rows[0].faults,1);assert.equal(p.rejected,1);assert.equal(p.reads,0);
 const a=assembleCpuWords("addi x1,x0,16\ncsrrw x0,mtvec,x1\necall\njal x0,done\ncsrrs x2,mepc,x0\naddi x2,x2,4\ncsrrw x0,mepc,x2\nmret\ndone:");
 d=createCpuDebugger(a.words,0,0,true);p=profileCpuTrace(a.words,d.resume());assert.equal(p.exceptions,1);assert.equal(p.rows[2].attempts,1);assert.equal(p.rows[2].retired,0);assert.equal(p.rows[2].faults,1);assert.equal(p.rows[7].jumps,1);assert.equal(p.covered,7);
 const q=profileCpuTrace(a.words,d.rewind(0));assert.equal(q.events,0);assert.equal(q.covered,0);assert.deepEqual(q.devices,[]);
 assert.throws(()=>profileCpuTrace([0],createCpuDebugger([0x13]).resume()),Error);
 assert.throws(()=>inspectCpuRam([],[]),RangeError);assert.throws(()=>inspectCpuRam(Array(256),Array(256).fill(0)),RangeError);
});

test("Profiler handles the actual timer IRQ without counting its preempted PC as an attempt",()=>{
 const a=assembleCpuWords("addi x1,x0,60\ncsrrw x0,mtvec,x1\nlui x2,5\naddi x3,x0,1\nsw x3,0(x2)\nlui x4,1\nsrli x4,x4,1\ncsrrw x0,mie,x4\ncsrrsi x0,mstatus,8\nlui x5,4\nsw x3,4(x5)\naddi x6,x0,5\nsw x6,0(x5)\naddi x7,x0,42\njal x0,done\nlw x8,12(x2)\nsw x3,16(x5)\nsw x8,16(x2)\ncsrrs x9,mcause,x0\nmret\ndone:"),d=createCpuDebugger(a.words,0,0,true),full=d.resume(),p=profileCpuTrace(a.words,full);
 assert.equal(p.events,21);assert.equal(p.retired,20);assert.equal(p.interrupts,1);assert.equal(p.exceptions,0);assert.equal(p.rows[13].attempts,1);assert.equal(p.rows[13].retired,1);
 assert.equal(p.rows[19].jumps,1);assert.equal(p.covered,20);assert.equal(p.devices.find(d=>d.device==="IRQ").reads,1);assert.equal(p.devices.find(d=>d.device==="IRQ").writes,2);
 const q=profileCpuTrace(a.words,d.rewind(14));assert.equal(q.interrupts,1);assert.equal(q.rows[13].attempts,0);assert.equal(q.retired,13);
 assert.deepEqual(profileCpuTrace(a.words,d.resume()),p);
});

import {serializeCpuProject,parseCpuProject} from "../src/cpu-project-model.js";
const projectFixture=(overrides={})=>({format:"mano-rv32-lab",version:1,source:cpuWordExample,assembly:"addi x1,x0,3",mode:"words",machineMode:false,breakText:"0008",watchText:"1000",input:90,externalLevels:0,events:3,selected:1,...overrides});
test("Portable RV32 project preserves both drafts and rebuilds an exact bounded prefix",()=>{
 const p=projectFixture(),restored=parseCpuProject(serializeCpuProject(p)),d=createCpuDebugger(parseCpuWords(p.source).words,p.input,p.externalLevels,p.machineMode);
 for(let i=0;i<3;i++)d.step();
 assert.deepEqual(restored.project,p);assert.deepEqual(restored.result.frames,d.snapshot().frames);assert.deepEqual(restored.result.bus,d.snapshot().bus);assert.equal(restored.result.pc,12);assert.equal(restored.result.bus.ram[0],42);
 assert.equal(restored.debugger.resume().reason,"watchpoint");assert.deepEqual(restored.debugger.snapshot().frames.slice(0,3),restored.result.frames);
 const draft=projectFixture({source:"unfinished",assembly:"invalid too",breakText:"bad address",events:null,selected:0});
 assert.deepEqual(parseCpuProject(serializeCpuProject(draft)).project,draft);assert.equal(parseCpuProject(serializeCpuProject(draft)).result,null);
});
test("Session restoration validates all limits and refuses fabricated or impossible state",()=>{
 const p=projectFixture();
 for(const q of [{...p,version:2},{...p,format:"other"},{...p,events:129},{...p,events:1.5},{...p,selected:3},{...p,input:256},{...p,externalLevels:8},{...p,mode:"bad"},{...p,source:"x".repeat(4097)},{...p,breakText:"x".repeat(1025)},{...p,registers:[]},{...p,source:"bad"},{...p,source:"00000013",events:2},{...p,events:null,selected:1}]){
  assert.throws(()=>serializeCpuProject(q),RangeError);
 }
 for(const s of ["", "[]","null","{", "x".repeat(65537)])assert.throws(()=>parseCpuProject(s),RangeError);
 const empty=projectFixture({events:0,selected:0});assert.equal(parseCpuProject(serializeCpuProject(empty)).result.retired,0);
 const terminal=projectFixture({source:"00000013",events:1,selected:0});assert.equal(parseCpuProject(serializeCpuProject(terminal)).result.status,"image-end");
});
test("Machine trap restoration preserves CSR and IRQ history without trusting imported registers",()=>{
 const assembly="addi x1,x0,16\ncsrrw x0,mtvec,x1\necall\njal x0,done\ncsrrs x2,mepc,x0\naddi x2,x2,4\ncsrrw x0,mepc,x2\nmret\ndone:";
 const p=projectFixture({assembly,mode:"asm",machineMode:true,events:3,selected:2,breakText:"",watchText:""});
 const restored=parseCpuProject(serializeCpuProject(p));assert.equal(restored.result.machine.mcause,11);assert.equal(restored.result.pc,16);assert.equal(restored.result.retired,2);
 assert.deepEqual(restored.debugger.resume().frames,runCpuWords(assembleCpuWords(assembly).words,p.input,p.externalLevels,true).frames);
});

test("Portable session enforces UTF-8 bytes, not UTF-16 code units",()=>{
 const p=projectFixture({events:null,selected:0,source:"آ".repeat(4096),assembly:"😀".repeat(2048)});
 const s=serializeCpuProject(p);
 assert.deepEqual(parseCpuProject(s).project,p);
 const size=new TextEncoder().encode(s).length;
 assert.ok(size>s.length);
 const exact=s+" ".repeat(65536-size);
 assert.deepEqual(parseCpuProject(exact).project,p);
 assert.throws(()=>parseCpuProject(exact+" "),RangeError);
 assert.ok((exact+" ").length<65536);
});

import {cpuRecoveryKey,readCpuRecovery,writeCpuRecovery,clearCpuRecovery} from "../src/cpu-recovery-model.js";
test("Local recovery retains both drafts and exact execution prefix without applying it automatically",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 assert.equal(readCpuRecovery(storage).state,"empty");
 const p=projectFixture({events:3,selected:1});
 assert.equal(writeCpuRecovery(storage,p),true);
 const read=readCpuRecovery(storage);
 assert.equal(read.state,"available");assert.deepEqual(read.restored.project,p);assert.equal(read.restored.result.bus.ram[0],42);
 read.restored.project.source="changed";assert.equal(readCpuRecovery(storage).restored.project.source,p.source);
 assert.equal(writeCpuRecovery(storage,{...p,events:129}),false);assert.equal(readCpuRecovery(storage).restored.project.events,3);
 assert.equal(clearCpuRecovery(storage),true);assert.equal(readCpuRecovery(storage).state,"empty");
});
test("Local recovery preserves corrupt data and reports denied storage",()=>{
 let raw="{broken",storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;},removeItem:()=>{raw=null;}};
 assert.equal(readCpuRecovery(storage).state,"invalid");assert.equal(raw,"{broken");
 const blocked={getItem(){throw Error("denied");},setItem(){throw Error("quota");},removeItem(){throw Error("denied");}};
 assert.equal(readCpuRecovery(blocked).state,"unavailable");assert.equal(writeCpuRecovery(blocked,projectFixture()),false);assert.equal(clearCpuRecovery(blocked),false);
 const p=projectFixture({events:null,selected:0,source:"unfinished",assembly:"پیش‌نویس"});
 assert.equal(writeCpuRecovery(storage,p),true);assert.deepEqual(readCpuRecovery(storage).restored.project,p);
 assert.equal(cpuRecoveryKey,"mano.rv32.recovery.v1");
});

import {updateCpuRecovery} from "../src/cpu-recovery-model.js";
test("Single-pass restore matches every live event, including bounded loops and terminal faults",()=>{
 for(const words of [[0x0000006f],[0xffffffff],parseCpuWords(cpuWordExample).words]){
  const live=createCpuDebugger(words),full=live.resume();
  for(let n=0;n<=full.frames.length;n++){
   const d=createCpuDebugger(words),s=d.restorePrefix(n);
   assert.deepEqual(s.frames,full.frames.slice(0,n));assert.equal(s.retired,n?full.frames[n-1].after.retired:0);
   assert.deepEqual(d.resume().frames,full.frames);
  }
  if(full.frames.length<128){
   const d=createCpuDebugger(words),before=d.snapshot();
   assert.throws(()=>d.restorePrefix(full.frames.length+1),RangeError);assert.deepEqual(d.snapshot(),before);
  }
 }
 const d=createCpuDebugger([0x13]);d.step();assert.throws(()=>d.restorePrefix(0),RangeError);
});
test("Recovery detects competing saves and does not overwrite the observed newer copy",()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;}};
 const p=projectFixture();
 const a=updateCpuRecovery(storage,null,p);assert.equal(a.state,"saved");assert.equal(a.raw,raw);
 const b=updateCpuRecovery(storage,a.raw,{...p,assembly:"new draft"});assert.equal(b.state,"saved");
 assert.equal(updateCpuRecovery(storage,a.raw,p).state,"conflict");assert.equal(raw,b.raw);
 assert.equal(updateCpuRecovery(storage,null,p).state,"conflict");assert.equal(raw,b.raw);
 assert.equal(updateCpuRecovery(storage,b.raw,{...p,events:129}).state,"unavailable");assert.equal(raw,b.raw);
 const racing={getItem:()=>{const old=raw;raw="changed";return old;},setItem(){throw Error("must not write");}};
 assert.equal(updateCpuRecovery(racing,b.raw,p).state,"conflict");assert.equal(raw,"changed");
});

import {cpuChallenges,evaluateCpuChallenge} from "../src/cpu-challenge-model.js";
test("Guided challenges evaluate actual assembled programs across independent cases",()=>{
 const solutions={
"signed-load":"lui x1,1\naddi x2,x0,128\nsb x2,1(x1)\nlb x3,1(x1)\nlbu x4,1(x1)",
"subroutine":"addi a0,x0,6\naddi a1,x0,7\njal ra,product\njal x0,done\nproduct: mul a0,a0,a1\njalr x0,0(ra)\ndone:",
"popcount":"lui x1,2\nlw x2,0(x1)\naddi x4,x0,8\nloop: andi x5,x2,1\nadd x3,x3,x5\nsrli x2,x2,1\naddi x4,x4,-1\nbne x4,x0,loop",
"timer":"lui x1,4\naddi x2,x0,3\nsw x2,4(x1)\naddi x2,x0,1\nsw x2,0(x1)\npoll: lw x3,16(x1)\nbeq x3,x0,poll\nsw x2,16(x1)",
"irq-claim":"lui x1,5\naddi x2,x0,14\nsw x2,0(x1)\nlw x3,12(x1)\nsw x3,16(x1)",
 arithmetic:"addi x1,x0,-7\naddi x2,x0,3\nmul x3,x1,x2\ndiv x4,x1,x2\nrem x5,x1,x2",
 loop:"addi x1,x0,5\naddi x3,x0,0\nloop: add x3,x3,x1\naddi x1,x1,-1\nbne x1,x0,loop",
 memory:"lui x1,1\nlui x2,0x12345\naddi x2,x2,0x678\nsw x2,0(x1)\nlbu x3,1(x1)",
 gpio:"lui x1,2\nlw x2,0(x1)\nxori x3,x2,255",
 trap:"addi x1,x0,20\ncsrrw x0,mtvec,x1\necall\naddi x5,x0,42\njal x0,done\ncsrrs x2,mepc,x0\naddi x2,x2,4\ncsrrw x0,mepc,x2\nmret\ndone:"
 };
 for(const c of cpuChallenges){
  const r=evaluateCpuChallenge(c.id,solutions[c.id]);assert.equal(r.passed,true);assert.equal(r.error,null);
  assert.equal(evaluateCpuChallenge(c.id,c.starter).passed,false);
  assert.ok(r.cases.every(t=>t.status==="image-end"&&t.checks.every(v=>v.passed)));
 }
 const hardcoded=evaluateCpuChallenge("gpio","addi x3,x0,255");assert.equal(hardcoded.cases.length,4);assert.equal(hardcoded.cases.filter(c=>c.passed).length,1);assert.equal(hardcoded.passed,false);
 assert.equal(evaluateCpuChallenge("arithmetic","bad").passed,false);
 assert.equal(evaluateCpuChallenge("loop","jal x0,0").cases[0].status,"step-limit");
 assert.throws(()=>evaluateCpuChallenge("unknown","addi x1,x0,1"),RangeError);
});

test("Advanced exercises check actual executed operations and device side effects",()=>{
 assert.equal(cpuChallenges.length,10);
 const fakeCall="addi a0,x0,42\naddi ra,x0,12";
 assert.equal(evaluateCpuChallenge("subroutine",fakeCall).passed,false);
 const fakeLoad="lui x1,1\naddi x2,x0,128\nsb x2,1(x1)\naddi x3,x0,-128\naddi x4,x0,128";
 assert.equal(evaluateCpuChallenge("signed-load",fakeLoad).passed,false);
 const fakeTimer="lui x1,4\naddi x2,x0,3\nsw x2,4(x1)\naddi x3,x0,1";
 assert.equal(evaluateCpuChallenge("timer",fakeTimer).passed,false);
 const badComplete="lui x1,5\naddi x2,x0,14\nsw x2,0(x1)\nlw x3,12(x1)";
 const irq=evaluateCpuChallenge("irq-claim",badComplete);
 assert.equal(irq.passed,false);assert.equal(irq.cases.length,4);assert.ok(irq.cases.every(c=>!c.passed));
 const hardcoded=evaluateCpuChallenge("popcount","addi x3,x0,4");assert.equal(hardcoded.passed,false);assert.equal(hardcoded.cases.length,5);
});

import {inspectCpuEncoding} from "../src/cpu-encoding-model.js";
test("Physical encoding groups cover every bit exactly and reconstruct logical immediates",()=>{
 const a=assembleCpuWords("add x3,x1,x2\naddi x3,x1,-17\nsw x3,-20(x1)\nbeq x1,x2,-8\nlui x3,0xabcde\njal x1,-16\nsrai x3,x1,31\ncsrrsi x3,mstatus,8\nfence rw,rw\nmret\nmul x3,x1,x2");
 assert.equal(a.error,null);
 const expected=[null,-17,-20,-8,0xabcde000,-16,31,8,null,null,null];
 for(let i=0;i<a.words.length;i++){
  const w=a.words[i],v=inspectCpuEncoding(w,i*4);
  assert.equal(v.groups.map(g=>g.bits).join(""),w.toString(2).padStart(32,"0"));
  assert.equal(v.groups.reduce((n,g)=>n+g.width,0),32);
  assert.equal(v.immediate.value,expected[i]);
  for(const b of v.immediate.mapping)assert.equal(b.bit,b.source===null?0:(w>>>b.source)&1);
 }
 const b=inspectCpuEncoding(a.words[3]);assert.equal(b.immediate.mapping.find(x=>x.destination===11).source,7);assert.equal(b.immediate.mapping.find(x=>x.destination===0).source,null);
 const j=inspectCpuEncoding(a.words[5]);assert.equal(j.immediate.mapping.find(x=>x.destination===11).source,20);
 const unknown=inspectCpuEncoding(0xffffffff);assert.equal(unknown.format,"?");assert.equal(unknown.immediate.value,null);assert.equal(unknown.groups.map(g=>g.bits).join(""),"1".repeat(32));
});
test("Encoding visualization matches every signed I/S immediate and every aligned B displacement",()=>{
 for(let n=-2048;n<=2047;n++){
  const a=assembleCpuWords("addi x3,x1,"+n+"\nsw x3,"+n+"(x1)");
  for(const w of a.words){const v=inspectCpuEncoding(w);assert.equal(v.immediate.value,n);assert.equal(v.immediate.extended,n>>>0);}
 }
 for(let n=-4096;n<=4092;n+=4){const w=assembleCpuWords("beq x1,x2,"+n).words[0],v=inspectCpuEncoding(w);assert.equal(v.immediate.value,n);assert.equal(v.immediate.mapping.at(-1).bit,0);}
});

import {parseEncodingWord,toggleEncodingBit,replaceEncodingField,encodeSingleInstruction} from "../src/cpu-encoding-editor-model.js";
test("Standalone instruction editor edits only selected raw bits and fields",()=>{
 for(const word of [0,0xffffffff,0x002081b3,0xfff00093,0x00208863,0xabcde137,0x30200073]){
  for(let bit=0;bit<32;bit++){
   const w=toggleEncodingBit(word,bit);assert.equal((word^w)>>>0,2**bit);assert.equal(toggleEncodingBit(w,bit),word);
  }
  for(const g of inspectCpuEncoding(word).groups){
   for(const v of [0,2**g.width-1,g.value]){
    const w=replaceEncodingField(word,g.name,v),mask=((2**g.width-1)*2**g.lo)>>>0;
    assert.equal((w&~mask)>>>0,(word&~mask)>>>0);
    assert.equal((w>>>g.lo)&(2**g.width-1),v);
   }
  }
 }
 assert.equal(replaceEncodingField(0x002081b3,"rd",31),0x00208fb3);
 assert.equal(inspectCpuEncoding(replaceEncodingField(0x002081b3,"rd",31)).assembly,"add x31, x1, x2");
 for(const bad of [-1,32,1.5,NaN])assert.throws(()=>toggleEncodingBit(0,bad),RangeError);
 for(const bad of [-1,32,1.5,NaN])assert.throws(()=>replaceEncodingField(0x002081b3,"rd",bad),RangeError);
 assert.throws(()=>replaceEncodingField(0x002081b3,"missing",0),RangeError);
});
test("Single-instruction editor validates source and retains unsupported raw encodings",()=>{
 assert.equal(parseEncodingWord(" 0xFFFFFFFF "),0xffffffff);assert.equal(parseEncodingWord("002081b3"),0x002081b3);
 for(const s of ["","0x1","123456789","-0000001","GGGGGGGG","00000000\n00000000"])assert.equal(parseEncodingWord(s),null);
 assert.deepEqual(encodeSingleInstruction("add x3,x1,x2"),{word:0x002081b3,error:null});
 assert.deepEqual(encodeSingleInstruction("addi x1,x0,-1"),{word:0xfff00093,error:null});
 assert.equal(encodeSingleInstruction("addi x1,x0,1\naddi x2,x0,2").error,"single-instruction");
 assert.equal(encodeSingleInstruction("unknown").word,null);
 assert.equal(inspectCpuEncoding(parseEncodingWord("FFFFFFFF")).assembly,null);
});
