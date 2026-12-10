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

import {indexCpuTrace,parseTraceAddress,adjacentClock,replayMatches,matchingClock} from "../src/trace-navigation.js";
test("Trace debugger indexes completed and partial instructions without altering recorded data",()=>{
 const frame=(timing,sc,read=null,write=null,source_line=null)=>({timing,registers:{sc},memory_read:read,memory_write:write,source_line});
 const trace={frames:[frame(0,1),frame(1,2,[0xfff,0xb123],null,2),frame(2,3),frame(3,4,[0x123,0xa000]),frame(4,0,null,[0,0x7001]),frame(0,1),frame(1,2,[0,0x7001])]};
 const before=JSON.stringify(trace),indexed=indexCpuTrace(trace);
 assert.deepEqual(indexed.boundaries,[0,5,7]);
 assert.deepEqual(indexed.instructions,[{start:1,end:5,address:0xfff,word:0xb123,sourceLine:2,complete:true},{start:6,end:7,address:0,word:0x7001,sourceLine:null,complete:false}]);
 assert.deepEqual(indexed.events.map(e=>[e.clock,e.kind,e.address,e.word]),[[2,"fetch",0xfff,0xb123],[4,"read",0x123,0xa000],[5,"write",0,0x7001],[7,"fetch",0,0x7001]]);
 for(const [index,prev,next] of [[0,null,5],[1,0,5],[5,0,7],[6,5,7],[7,5,null]]){assert.equal(adjacentClock(indexed.boundaries,index,-1),prev);assert.equal(adjacentClock(indexed.boundaries,index,1),next);}
 assert.deepEqual(indexCpuTrace({frames:[]}).boundaries,[0]);
 const markers={fetch:0,watch:0,mode:"write"};
 assert.equal(matchingClock(indexed.events,0,1,markers),5);
 assert.equal(matchingClock(indexed.events,5,1,markers),7);
 assert.equal(matchingClock(indexed.events,7,-1,markers),5);
 assert.equal(matchingClock(indexed.events,7,1,markers),null);
 assert.equal(replayMatches(indexed.events[1],{fetch:null,watch:0x123,mode:"read"}),true);
 assert.equal(replayMatches(indexed.events[1],{fetch:null,watch:0x123,mode:"write"}),false);
 assert.equal(replayMatches(indexed.events[3],{fetch:null,watch:0,mode:"both"}),false);
 assert.equal(JSON.stringify(trace),before);
 for(const [input,want] of [["0",0],[" FFF ",4095],["0x12a",298],["",null],["1000",null],["-1",null],["1.2",null],["0x",null]])assert.equal(parseTraceAddress(input),want);
});

test("Hardware interrupt cycles are separate from instruction fetches and preserve real bus writes",()=>{
 const frame=(timing,sc,interrupt=false,read=null,write=null)=>({timing,interrupt,registers:{sc},source_line:null,memory_read:read,memory_write:write});
 const trace={frames:[frame(0,1,true),frame(1,2,true,null,[0,0x102]),frame(2,0,true),frame(0,1),frame(1,2,false,[1,0xf800]),frame(2,3),frame(3,0)]};
 const result=indexCpuTrace(trace);
 assert.deepEqual(result.boundaries,[0,3,7]);
 assert.deepEqual(result.instructions,[{start:1,end:3,address:null,word:null,sourceLine:null,complete:true,interrupt:true},{start:4,end:7,address:1,word:0xf800,sourceLine:null,complete:true}]);
 assert.deepEqual(result.events,[{clock:2,kind:"write",address:0,word:0x102},{clock:5,kind:"fetch",address:1,word:0xf800}]);
 assert.equal(matchingClock(result.events,0,1,{fetch:0,watch:null,mode:"both"}),null);
 assert.equal(matchingClock(result.events,0,1,{fetch:null,watch:0,mode:"write"}),2);
});
