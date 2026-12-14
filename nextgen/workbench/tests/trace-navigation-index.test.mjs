import test from "node:test";
import assert from "node:assert/strict";
import {adjacentClock,firstEventRowAt,hasReplayClock,indexCpuTrace,replayClockIndex,selectedInstructionRow} from "../src/trace-navigation.js";

test("Indexed replay agrees with an independent recorded event and boundary scan",()=>{
 const limit=8192,trace={frames:Array.from({length:limit},(_,i)=>({
  timing:i%4,interrupt:i%28<4,source_line:i%4===1?i%23:null,
  memory_read:i%4===1||i%19===0?[i%17,i%65536]:null,
  memory_write:i%4===1||i%23===0?[i%17,(i+1)%65536]:null,
  registers:{sc:(i+1)%4},
 }))};
 const saved=JSON.stringify(trace),indexed=indexCpuTrace(trace);
 let cases=0;
 for(const markers of [
  {fetch:null,watch:null,mode:"both"},
  {fetch:1,watch:1,mode:"both"},
  {fetch:4,watch:10,mode:"read"},
  {fetch:null,watch:1,mode:"write"},
  {fetch:16,watch:null,mode:"both"},
  {fetch:0xfff,watch:0xfff,mode:"both"},
 ]){
  const events=indexed.events.filter(e=>e.kind==="fetch"?e.address===markers.fetch:e.address===markers.watch&&(markers.mode==="both"||e.kind===markers.mode));
  const indexedClocks=replayClockIndex(indexed.events,markers);
  assert.deepEqual(indexedClocks,[...new Set(events.map(e=>e.clock))]);
  const positions=new Set([0,1,2,63,64,65,127,128,129,limit-1,limit,...Array.from({length:512},(_,i)=>(i*31)%limit)]);
  for(const clock of positions){
   assert.equal(hasReplayClock(indexedClocks,clock),events.some(e=>e.clock===clock));
   assert.equal(adjacentClock(indexedClocks,clock,1),events.find(e=>e.clock>clock)?.clock??null);
   assert.equal(adjacentClock(indexedClocks,clock,-1),events.findLast(e=>e.clock<clock)?.clock??null);
   assert.equal(adjacentClock(indexed.boundaries,clock,1),indexed.boundaries.find(c=>c>clock)??null);
   assert.equal(adjacentClock(indexed.boundaries,clock,-1),indexed.boundaries.findLast(c=>c<clock)??null);
   assert.equal(selectedInstructionRow(indexed.instructions,clock),indexed.instructions.findIndex(r=>r.start<=clock&&clock<=r.end));
   assert.equal(firstEventRowAt(indexed.events,clock),indexed.events.findIndex(r=>r.clock===clock));
   cases++;
  }
 }
 assert(cases>3000);
 assert.equal(JSON.stringify(trace),saved);
 assert.equal(firstEventRowAt([],0),-1);
 assert.equal(selectedInstructionRow([],0),-1);
 assert.equal(adjacentClock([0,9,9,9,12],9,-1),0);
 assert.equal(adjacentClock([0,9,9,9,12],9,1),12);
});
