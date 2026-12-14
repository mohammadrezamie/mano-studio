import test from "node:test";
import assert from "node:assert/strict";
import {shiftComparison,shiftExperiment,shiftPrediction,verifyShiftExecution,shiftReplayProgram} from "../src/shift-experiment.js";
import {shiftLessonTrace} from "../src/shift-lesson.js";

test("All count/direction comparison formulas match step model across sampled words",()=>{
 for(let ac=0;ac<=65535;ac+=257)for(const e of [0,1])for(let n=0;n<=17;n++){
  for(const result of shiftComparison(ac,e,n)){
   const f=shiftLessonTrace(ac,e,result.direction,n).at(-1);
   assert.equal(result.ac,f.ac);assert.equal(result.e,f.e);
  }
 }
 assert.equal(shiftComparison(-1,0,1),null);
 assert.deepEqual(shiftComparison(0x8001,0,1).map(x=>[x.ac,x.e]),[[2,1],[0x4000,1],[0xc000,1],[2,1],[0x4000,1]]);
});
test("Prediction independently grades word and carry, including localized digits and zero count",()=>{
 assert.deepEqual(shiftPrediction(0x8001,0,"arithmetic",1,"C۰۰۰",1),{acCorrect:true,eCorrect:true,expectedAc:0xc000,expectedE:1});
 assert.deepEqual(shiftPrediction(1,1,"right",0,"0000",1),{acCorrect:false,eCorrect:true,expectedAc:1,expectedE:1});
 assert.equal(shiftPrediction(1,1,"right",0,"-1",1),null);
 assert.equal(shiftPrediction(1,1,"right",0,"1",2),null);
});
test("Exact fixture includes data at 200, known instruction words, and skipped local CME",()=>{
 const ex=shiftExperiment(1,1,"arithmetic",1);
 assert.equal(ex.rtl,"AC ← AC ASR 1");
 assert.equal(ex.program,"ORG 100\nLDA 200\nCLE\nCME\nCLE\nSPA\nCME\nCIR\nHLT\nORG 200\nHEX 0001\nEND");
 assert.deepEqual(ex.image,[[256,0x2200],[257,0x7400],[258,0x7100],[259,0x7400],[260,0x7010],[261,0x7100],[262,0x7080],[263,0x7001],[512,1]]);
 assert.deepEqual(ex.boundaries.map(x=>[x.line,x.pc,x.clock,x.ac,x.e]),[[2,257,6,1,0],[3,258,10,1,0],[4,259,14,1,1],[5,260,18,1,0],[6,262,22,1,0],[8,263,26,0,1],[9,264,30,0,1]]);
 assert.equal(shiftExperiment(0xffff,1,"arithmetic",16).boundaries.at(-1).clock,274);
 assert.equal(shiftExperiment(1,0,"right",17),null);
});
// Synthetic response tests exercise the validation boundary, not actual IPC.
function reply(ex){
 const frames=[];
 for(const b of ex.boundaries){
  const first=frames.length===0;
  while(frames.length+1<b.clock)frames.push({registers:{sc:1,running:true},memory_write:null});
  frames.push({timing:first?5:3,source_line:b.line,memory_write:null,registers:{ac:b.ac,e:b.e===1,pc:b.pc,sc:0,running:b.running}});
 }
 return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image.map(x=>[...x]),frames};
}
test("Verifier rejects malformed native replies, changed word, skip, boundary and incomplete halt",()=>{
 for(const dir of ["left","right","arithmetic","rotate-left","rotate-right"])for(const n of (dir.startsWith("rotate")?[0,1,16,17]:[0,1,16]))for(const ac of [0,1,0x8000,0xffff])for(const e of [0,1]){
  const ex=shiftExperiment(ac,e,dir,n),translation={assembly:ex.assembly,guidance:ex.guidance},trace=reply(ex);
  assert.deepEqual(verifyShiftExecution(ex,translation,trace),{clocks:trace.frames.length,executed:ex.steps,...ex.final});
  assert.equal(verifyShiftExecution(ex,{assembly:"HLT",guidance:ex.guidance},trace),null);
  assert.equal(verifyShiftExecution(ex,{assembly:ex.assembly,guidance:null},trace),null);
  for(const mutate of [t=>t.image[0][1]^=1,t=>t.image.push(t.image[0]),t=>t.frames.pop(),t=>t.stop="LIMIT",t=>t.initial.pc=0,t=>t.frames.at(-1).registers.e=2,t=>t.frames.at(-1).registers.pc=0,t=>t.frames.at(-1).registers.ac^=1,t=>t.frames.at(-1).source_line++,t=>t.frames[0].memory_write=[512,1],t=>t.frames[0].interrupt=true,t=>t.frames[0].registers.sc=0,t=>t.device_events=[{}]]){
   const bad=reply(ex);mutate(bad);assert.equal(verifyShiftExecution(ex,translation,bad),null);
  }
 }
});


test("Annotated replay preserves exact generated instruction and data body in both languages",()=>{
 for(const dir of ["left","right","arithmetic","rotate-left","rotate-right"])for(let n=0;n<=(dir.startsWith("rotate")?17:16);n++)for(const e of [0,1]){
  const ex=shiftExperiment(0x8001,e,dir,n);
  for(const lang of ["en","fa"]){
   const replay=shiftReplayProgram(ex,lang);
   assert.equal(replay.split("\n")[0],"# Mano Studio");
   assert.equal(replay.split("\n")[2],"# "+ex.guidance);
   assert.equal(replay.split("\n").filter(l=>!l.startsWith("#")).join("\n"),ex.program+"\n");
   assert.equal(replay.includes("# RTL: "+ex.rtl+"\n"),true);
  }
 }
 assert.equal(shiftReplayProgram(null,"en"),null);
});


test("Full carry revolution and zero-fill distinction across every ring value",()=>{
 for(let ring=0;ring<131072;ring++){
  const ac=ring%65536,e=Math.floor(ring/65536);
  const rows=shiftComparison(ac,e,17);assert.equal(rows.length,2);
  for(const row of rows){assert.equal(row.ac,ac);assert.equal(row.e,e);}
  const one=shiftComparison(ac,e,1);
  assert.equal(one[3].ac,(ac*2+e)%65536);assert.equal(one[3].e,Math.floor(ac/32768));
  assert.equal(one[4].ac,Math.floor(ac/2)+e*32768);assert.equal(one[4].e,ac%2);
 }
 assert.equal(shiftComparison(1,1,18),null);
 assert.equal(shiftPrediction(0x8001,1,"left",17,"8001",1),null);
 const ex=shiftExperiment(0x8001,1,"rotate-right",17);
 assert.equal(ex.assembly,Array(17).fill("CIR").join("\n"));assert.equal(ex.boundaries.at(-1).clock,86);
 assert.equal(ex.final.ac,0x8001);assert.equal(ex.final.e,1);
});
