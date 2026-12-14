import test from "node:test";
import assert from "node:assert/strict";
import {maskComparison,maskExperiment,maskPrediction,maskReplay,maskTrace,maskInstructionBlock,maskOperations} from "../src/mask-experiment.js";
import {verifyShiftExecution} from "../src/shift-experiment.js";

test("Every 16-bit mask and operation retains all ring positions and preserves original E",()=>{
 for(let mask=0;mask<=65535;mask++)for(const op of maskOperations){
  const ac=(mask*257+0x1234)&65535,e=(mask>>7)&1;
  const frames=maskTrace(ac,e,mask,op),last=frames.at(-1);
  const expected=op==="and"?ac&mask:op==="or"?ac|mask:ac^mask;
  assert.equal(last.ac,expected);assert.equal(last.e,e);assert.equal(last.originE,-1);
  let rotations=0;
  for(const frame of frames.slice(1)){
   if(frame.op==="CIR")rotations++;
   assert.equal(frame.originE,rotations===17?-1:rotations-1);
  }
  assert.equal(rotations,17);assert.ok(frames.length<=50);
 }
});
test("Sampled AC and both E states across edge masks agree with independent Boolean formulas",()=>{
 for(const mask of [0,1,0x8000,0x00ff,0xff00,0xaaaa,0x5555,0xffff])for(let ac=0;ac<=65535;ac+=257)for(const e of [0,1]){
  const expected=[ac&mask,ac|mask,ac^mask];
  for(const [index,row] of maskComparison(ac,e,mask).entries()){
   const last=maskTrace(ac,e,mask,row.op).at(-1);
   assert.equal(last.ac,expected[index]);assert.equal(row.ac,expected[index]);assert.equal(last.e,e);
  }
 }
});
test("Literal sequence, original bit tracking, validation and independent grading",()=>{
 const f=maskTrace(0x8001,1,0xfffe,"and");
 assert.deepEqual(f.slice(0,3),[{op:null,bit:null,ac:0x8001,e:1,originE:-1},{op:"CIR",bit:0,ac:0xc000,e:1,originE:0},{op:"CLE",bit:0,ac:0xc000,e:0,originE:0}]);
 assert.equal(f.at(-1).ac,0x8000);
 assert.deepEqual(maskInstructionBlock(1,"or").slice(0,4),[{op:"CIR",bit:0},{op:"CLE",bit:0},{op:"CME",bit:0},{op:"CIR",bit:1}]);
 assert.deepEqual(maskPrediction(0xa55a,1,0xaaaa,"xor","۰FF۰",1),{acCorrect:true,eCorrect:true});
 assert.deepEqual(maskPrediction(0xa55a,1,0xaaaa,"xor","0FF0",0),{acCorrect:true,eCorrect:false});
 assert.equal(maskPrediction(0,0,0,"and","Z",0),null);
 for(const args of [[-1,0,0,"and"],[0,2,0,"or"],[0,0,65536,"xor"],[0,0,0,"nand"]]){
  assert.equal(maskTrace(...args),null);assert.equal(maskExperiment(...args),null);
 }
});
function reply(ex){
 const frames=[];
 for(const b of ex.boundaries){
  const first=frames.length===0;
  while(frames.length+1<b.clock)frames.push({registers:{sc:1,running:true},memory_write:null});
  frames.push({timing:first?5:3,source_line:b.line,memory_write:null,registers:{ac:b.ac,e:b.e===1,pc:b.pc,sc:0,running:b.running}});
 }
 return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image.map(x=>[...x]),frames};
}
test("Exact native verifier and replay annotation reject modified mask execution",()=>{
 for(const op of maskOperations)for(const mask of [0,1,0x8000,0xaaaa,0xffff])for(const e of [0,1]){
  const ex=maskExperiment(0xa55a,e,mask,op),translation={assembly:ex.assembly,guidance:ex.guidance};
  assert.equal(ex.image.at(-1)[0],512);assert.equal(ex.image.at(-1)[1],0xa55a);
  assert.equal(ex.boundaries.at(-1).clock,14+(e?4:0)+4*ex.steps);
  assert.equal(ex.guidance,"MANO_SEQUENCE_BITWISE_PRESERVES_E");
  assert.deepEqual(verifyShiftExecution(ex,translation,reply(ex)),{clocks:ex.boundaries.at(-1).clock,executed:ex.steps,...ex.final});
  for(const mutate of [t=>t.image[3][1]^=1,t=>t.frames.pop(),t=>t.frames.at(-1).registers.e=!t.frames.at(-1).registers.e,t=>t.frames[0].memory_write=[512,0],t=>t.stop="LIMIT"]){
   const bad=reply(ex);mutate(bad);assert.equal(verifyShiftExecution(ex,translation,bad),null);
  }
  assert.equal(verifyShiftExecution(ex,{assembly:"HLT",guidance:ex.guidance},reply(ex)),null);
  for(const lang of ["en","fa"]){
   const annotated=maskReplay(ex,lang);
   assert.equal(annotated.split("\n")[2],"# "+ex.guidance);
   assert.equal(annotated.split("\n").filter(line=>!line.startsWith("#")).join("\n"),ex.program+"\n");
  }
 }
 assert.equal(maskReplay(null,"en"),null);
});
