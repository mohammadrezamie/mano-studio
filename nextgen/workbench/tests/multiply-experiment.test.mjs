import test from "node:test";
import assert from "node:assert/strict";
import {multiplyBlock,multiplyTrace,multiplyResult,multiplyPrediction,multiplyExperiment,verifyMultiplyExecution,multiplyReplay,scratchBlock,scratchTrace,scratchResult,scratchPrediction,scratchExperiment} from "../src/multiply-experiment.js";

test("Every factor, multiple input boundaries and initial E values preserve the input in scratch and produce the independent low word",()=>{
 for(let factor=0;factor<=65535;factor++)for(const ac of [0,1,0x8000,0xffff,(factor*257+123)&65535])for(const e of [0,1]){
  const frames=multiplyTrace(ac,e,factor),last=frames.at(-1),wide=ac*factor;
  assert.equal(last.ac,wide%65536);assert.equal(last.scratch,ac);
  assert.equal(frames[1].op,"STA 300");assert.equal(frames[1].ac,ac);assert.equal(frames[1].e,e);
  assert.equal(last.processed,factor);assert.ok(frames.length<=47);
  for(const frame of frames.slice(1))assert.equal(frame.ac,(ac*frame.processed)%65536);
  const prior=frames.at(-2);
  assert.equal(last.e,last.op==="ADD 300"?Number(prior.ac+ac>65535):last.op==="CIL"?prior.ac>>>15:prior.e);
 }
});
test("Identity and zero preserve E; full product and final E are different concepts",()=>{
 assert.deepEqual(multiplyBlock(1),["STA 300"]);
 assert.deepEqual(multiplyBlock(0),["STA 300","CLA"]);
 assert.deepEqual(multiplyBlock(5),["STA 300","CLE","CIL","CLE","CIL","ADD 300"]);
 assert.deepEqual(multiplyResult(0xffff,1,0xffff),{wide:4294836225,low:1,high:65534,overflow:true});
 assert.deepEqual(multiplyTrace(0xffff,1,0).at(-1),{op:"CLA",ac:0,e:1,scratch:65535,processed:0});
 assert.deepEqual(multiplyPrediction(2,1,5,"۰۰۰A",0),{acCorrect:true,eCorrect:true});
 assert.deepEqual(multiplyPrediction(2,1,5,"000A",1),{acCorrect:true,eCorrect:false});
 for(const args of [[-1,0,1],[0,2,1],[0,0,65536],[0,0,-1]]){assert.equal(multiplyTrace(...args),null);assert.equal(multiplyExperiment(...args),null);}
});
function reply(ex){
 return {stop:"HALT",initial:{pc:256,ac:0,e:false,running:true,sc:0},image:ex.image.map(x=>[...x]),frames:ex.clocks.map(c=>({timing:c.timing,source_line:c.sourceLine,memory_read:c.read&&[...c.read],memory_write:c.write&&[...c.write],registers:{ac:c.ac,e:c.e===1,pc:c.pc,sc:c.sc,running:c.running}}))};
}
test("Exact scratch fixture verifies every clock and rejects changed fetches, operands and writes",()=>{
 for(const factor of [0,1,2,3,5,0x8000,0xffff])for(const ac of [0,0x8000,0xffff])for(const e of [0,1]){
  const ex=multiplyExperiment(ac,e,factor),translation={assembly:ex.assembly,guidance:ex.guidance};
  assert.ok(ex.clocks.length<=512);
  assert.deepEqual(ex.clocks.filter(c=>c.write).map(c=>c.write),[[768,ac]]);
  assert.ok(ex.clocks.filter(c=>c.read?.[0]===768).every(c=>c.read[1]===ac));
  assert.deepEqual(ex.image.slice(-2),[[512,ac],[768,0xa55a]]);
  assert.deepEqual(verifyMultiplyExecution(ex,translation,reply(ex)),{clocks:ex.clocks.length,...ex.final});
  for(const mutate of [t=>t.image[0][1]^=1,t=>t.frames.pop(),t=>t.frames[1].memory_read[1]^=1,t=>t.frames.find(x=>x.memory_write).memory_write[0]=512,t=>t.frames.find(x=>x.memory_write).memory_write[1]^=1,t=>t.frames[0].memory_write=[512,0],t=>t.frames.at(-1).registers.e=!t.frames.at(-1).registers.e,t=>t.frames[0].source_line=99,t=>t.stop="LIMIT"]){
   const bad=reply(ex);mutate(bad);assert.equal(verifyMultiplyExecution(ex,translation,bad),null);
  }
  assert.equal(verifyMultiplyExecution(ex,{assembly:"HLT",guidance:ex.guidance},reply(ex)),null);
  for(const lang of ["en","fa"]){const replay=multiplyReplay(ex,lang);assert.equal(replay.split("\n")[2],"# "+ex.guidance);assert.equal(replay.split("\n").filter(x=>!x.startsWith("#")).join("\n"),ex.program+"\n");}
 }
 const ex=multiplyExperiment(0xa55b,1,5);
 assert.equal(ex.clocks.length,45);
 assert.deepEqual(ex.clocks.filter(c=>c.read?.[0]===768).map(c=>c.read),[[768,0xa55b]]);
 assert.equal(multiplyReplay(null,"en"),null);
});

test("All scratch offsets and both operations produce independently checked low words and final ADD carry",()=>{
 for(let operand=0;operand<=65535;operand++)for(const op of ["add","subtract"])for(const ac of [0,1,0x8000,0xffff,(operand*257+123)&65535])for(const e of [0,1]){
  const frames=scratchTrace(ac,e,operand,op),last=frames.at(-1),delta=op==="add"?operand:(65536-operand)%65536;
  const expected=op==="add"?ac+operand:ac-operand;
  assert.equal(last.ac,(expected+65536)%65536);assert.equal(last.e,Number(ac+delta>65535));
  assert.equal(last.scratch,ac);assert.equal(frames.at(-2).ac,delta);assert.equal(last.op,"ADD 300");
  assert.equal(scratchResult(ac,e,operand,op).wide,expected);
 }
});
test("Scratch offset constants and every-clock fixtures distinguish borrow and final carry",()=>{
 assert.deepEqual(scratchBlock(0,"subtract"),["STA 300","CLA","ADD 300"]);
 assert.deepEqual(scratchBlock(65535,"subtract"),["STA 300","CLA","CLE","INC","ADD 300"]);
 assert.deepEqual(scratchPrediction(0,1,1,"subtract","FFFF",0),{acCorrect:true,eCorrect:true});
 assert.deepEqual(scratchPrediction(1,1,1,"subtract","0000",1),{acCorrect:true,eCorrect:true});
 assert.deepEqual(scratchPrediction(1,1,0,"subtract","0001",0),{acCorrect:true,eCorrect:true});
 for(const op of ["add","subtract"])for(const operand of [0,1,2,32768,65535])for(const ac of [0,32768,65535])for(const e of [0,1]){
  const ex=scratchExperiment(ac,e,operand,op),translation={assembly:ex.assembly,guidance:ex.guidance};
  assert.ok(ex.clocks.length<=512);
  assert.deepEqual(ex.clocks.filter(c=>c.write).map(c=>c.write),[[768,ac]]);
  assert.deepEqual(ex.clocks.filter(c=>c.read?.[0]===768).map(c=>c.read),[[768,ac]]);
  assert.deepEqual(verifyMultiplyExecution(ex,translation,reply(ex)),{clocks:ex.clocks.length,...ex.final});
  const bad=reply(ex);bad.frames.find(f=>f.memory_read?.[0]===768).memory_read[1]^=1;assert.equal(verifyMultiplyExecution(ex,translation,bad),null);
 }
});
