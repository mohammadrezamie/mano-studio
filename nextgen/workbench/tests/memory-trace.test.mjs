import test from "node:test";
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {indexMemoryTrace} from "../src/memory-trace.js";

function reference(trace,clock){
 const words=new Map(trace.image);
 for(const frame of trace.frames.slice(0,clock)){
  if(frame.memory_write)words.set(...frame.memory_write);
 }
 return words;
}
test("Memory index preserves initial, repeated, zero and unwritten words at exact clock boundaries",()=>{
 const trace={image:[[0,0x1234],[0xfff,0xabcd]],frames:[
  {memory_write:null},{memory_write:[0,0]},{memory_write:[1,0x9999]},
  {memory_write:[0,0xffff]},{memory_write:[0xfff,0]}
 ]};
 const before=JSON.stringify(trace),index=indexMemoryTrace(trace);
 for(const clock of [0,5,2,1,4,3,0]){
  const expected=reference(trace,clock);
  for(let address=0;address<4096;address++)assert.equal(index.wordAt(address,clock),expected.get(address)??0);
 }
 assert.equal(JSON.stringify(trace),before);
 assert.equal(indexMemoryTrace({image:[],frames:[]}).wordAt(0xfff,0),0);
});
test("Dense maximum-size memory and 512-frame trace agree at every forward and reverse snapshot",t=>{
 const trace={image:Array.from({length:4096},(_,a)=>[a,(a*13)&0xffff]),frames:Array.from({length:512},(_,i)=>({
  memory_write:i%4===0?null:[i%3===0?0xfff:(i*17)%4096,(i*97)&0xffff]
 }))};
 const clocks=[...Array.from({length:513},(_,i)=>i),...Array.from({length:513},(_,i)=>512-i)];
 const addresses=clock=>[0,1,0xfff,17,34,51,(clock*17)%4096,(clock*17+1)%4096];
 let start=performance.now();
 const expected=clocks.map(clock=>{const words=reference(trace,clock);return addresses(clock).map(a=>words.get(a)??0);});
 const baseline=performance.now()-start;
 start=performance.now();
 const index=indexMemoryTrace(trace);
 const actual=clocks.map(clock=>addresses(clock).map(a=>index.wordAt(a,clock)));
 const indexed=performance.now()-start;
 assert.deepEqual(actual,expected);
 t.diagnostic("Informational same-process timings, not a threshold: old "+baseline.toFixed(2)+" ms; indexed "+indexed.toFixed(2)+" ms; 1026 snapshots, 8 addresses each.");
});
