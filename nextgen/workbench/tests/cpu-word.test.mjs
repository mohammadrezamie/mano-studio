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
