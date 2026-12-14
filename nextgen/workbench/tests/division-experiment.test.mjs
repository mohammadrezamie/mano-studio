import test from "node:test";
import assert from "node:assert/strict";
import {divisionComparison,divisionBlock,divisionTrace,divisionExperiment,divisionPrediction,divisionReplay,divisionOperations} from "../src/division-experiment.js";
import {verifyShiftExecution} from "../src/shift-experiment.js";

test("Every unsigned word, power of two and initial E satisfies the quotient and remainder identity",()=>{
 for(let ac=0;ac<=65535;ac++)for(let power=0;power<=15;power++)for(const e of [0,1]){
  const result=divisionComparison(ac,e,power);
  assert.equal(result.divisor*result.quotient+result.remainder,ac);
  assert.ok(result.remainder>=0&&result.remainder<result.divisor);
  assert.equal(result.quotient,ac>>>power);
  assert.equal(result.remainder,ac&(result.divisor-1));
  assert.equal(result.quotientE,power===0?e:(ac>>(power-1))&1);
  assert.equal(result.remainderE,power===0?e:0);
 }
});
test("Instruction model agrees with independent arithmetic at boundaries and sampled inputs",()=>{
 for(let power=0;power<=15;power++)for(const e of [0,1])for(const op of divisionOperations){
  for(const ac of [...new Set([0,1,65535,32768,32767,2**power-1,2**power,...Array.from({length:256},(_,i)=>i*257)])]){
   const f=divisionTrace(ac,e,power,op),last=f.at(-1),d=2**power;
   assert.equal(last.ac,op==="quotient"?ac>>>power:ac&(d-1));
   assert.equal(last.e,power===0?e:op==="quotient"?(ac>>(power-1))&1:0);
   assert.equal(f.length-1,power===0?(op==="quotient"?2:1):op==="quotient"?2*power:4*(16-power));
  }
 }
});
test("Literal identity, remainder extremes, intermediate carry and localized predictions",()=>{
 assert.deepEqual(divisionBlock(0,"quotient"),["CMA","CMA"]);
 assert.deepEqual(divisionBlock(0,"remainder"),["CLA"]);
 assert.deepEqual(divisionBlock(15,"remainder"),["CLE","CIL","CLE","CIR"]);
 assert.deepEqual(divisionTrace(0xffff,1,15,"remainder"),[{op:null,ac:65535,e:1},{op:"CLE",ac:65535,e:0},{op:"CIL",ac:65534,e:1},{op:"CLE",ac:65534,e:0},{op:"CIR",ac:32767,e:0}]);
 assert.deepEqual(divisionPrediction(0xa55b,1,3,"remainder","۰۰۰۳",0),{acCorrect:true,eCorrect:true});
 assert.deepEqual(divisionPrediction(0xa55b,1,3,"remainder","0003",1),{acCorrect:true,eCorrect:false});
 assert.equal(divisionPrediction(0,0,0,"quotient","G",0),null);
 for(const args of [[-1,0,0,"quotient"],[0,2,0,"remainder"],[0,0,16,"quotient"],[0,0,-1,"quotient"],[0,0,0,"signed"]]){
  assert.equal(divisionTrace(...args),null);assert.equal(divisionExperiment(...args),null);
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
test("Bounded native fixture, annotation and reply mutations for all divisors",()=>{
 for(let power=0;power<=15;power++)for(const op of divisionOperations)for(const e of [0,1]){
  const ex=divisionExperiment(0xa55b,e,power,op),translation={assembly:ex.assembly,guidance:ex.guidance};
  assert.equal(ex.image.at(-1)[0],512);assert.equal(ex.image.at(-1)[1],0xa55b);
  assert.equal(ex.boundaries.at(-1).clock,14+(e?4:0)+4*ex.steps);
  assert.ok(ex.boundaries.at(-1).clock<=512);
  assert.deepEqual(verifyShiftExecution(ex,translation,reply(ex)),{clocks:ex.boundaries.at(-1).clock,executed:ex.steps,...ex.final});
  assert.equal(verifyShiftExecution(ex,{assembly:"HLT",guidance:ex.guidance},reply(ex)),null);
  for(const mutate of [t=>t.image[3][1]^=1,t=>t.frames.pop(),t=>t.frames.at(-1).registers.e=!t.frames.at(-1).registers.e,t=>t.frames[0].memory_write=[512,0],t=>t.stop="LIMIT"]){
   const bad=reply(ex);mutate(bad);assert.equal(verifyShiftExecution(ex,translation,bad),null);
  }
  for(const lang of ["en","fa"]){
   const annotated=divisionReplay(ex,lang);
   assert.equal(annotated.split("\n")[2],"# "+ex.guidance);
   assert.equal(annotated.split("\n").filter(line=>!line.startsWith("#")).join("\n"),ex.program+"\n");
  }
 }
 assert.equal(divisionReplay(null,"en"),null);
});
