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
 t=run(0x02000033);assert.equal(t.status,"unsupported-instruction");assert.equal(t.retired,0);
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
 for(const [s,code] of [["","empty"],["a: addi x1,x0,0\na:","duplicate-label"],["beq x1,x2,absent","undefined-label"],["jal x1,2","alignment"],["bne x1,x2,4096","range"],["addi x1,x0,2048","range"],["lw x32,0(x1)","register"],["lw x2,(x1)","operands"],["addi x1,x0,0x","immediate"],["mul x1,x2,x3","unsupported"],["addi x1,,0","operands"],["lui x1,-1","range"],["addi x1,x0,9007199254740993","range"],["addi x1,x0,0\n".repeat(129),"image-limit"],[" ".repeat(4097),"source-limit"]]){
  const q=assembleCpuWords(s);assert.equal(q.error.code,code);assert.deepEqual(q.words,[]);assert.deepEqual(q.listing,[]);
 }
 const bad=assembleCpuWords("addi x1,x0,1\n# comment\naddi x2,x0,2048");assert.equal(bad.error.line,3);
});
