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

import {traceReport,reportJson,reportCsv,indexTraceReport,previewTraceReport} from "../src/trace-report.js";
test("Trace report distinguishes partial prefixes, interrupts, restored words and zero-clock device events",()=>{
 const regs={pc:0x100,ar:0,ir:0,dr:0,ac:0,sc:0,e:false,i:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0,r:false,tr:0};
 const frame=(timing,sc,interrupt,read,write)=>({timing,interrupt,memory_read:read,memory_write:write,source_line:null,rtl:"not exported to csv",registers:{...regs,sc}});
 const trace={initial:regs,image:[[0,9]],stop:"HALT",frames:[
  frame(0,1,true,null,null),frame(1,2,true,null,[0,0x102]),frame(2,0,true,null,null),
  frame(0,1,false,null,null),frame(1,2,false,[1,0x3100],null),frame(2,3,false,null,null),frame(3,4,false,null,null),frame(4,0,false,null,[0,9])
 ],device_events:[{clock:0,kind:"input",byte:0x42,registers:{...regs,fgi:true,input:0x42}},{clock:3,kind:"output_ack",byte:0x41,registers:{...regs,fgo:true}}]};
 const before=JSON.stringify(trace),part=traceReport(trace,2);
 assert.deepEqual(part.stats,{clocks:2,instructions:0,interrupts:0,partial:true,fetches:0,dataReads:0,writes:1,deviceEvents:1,touched:1,changed:1});
 assert.equal(part.selection,"historical_prefix");assert.equal(part.recordedStop,"HALT");
 assert.deepEqual(part.touched,[{address:0,before:9,after:258,count:1,lastClock:2}]);
 const full=traceReport(trace,8);
 assert.deepEqual(full.stats,{clocks:8,instructions:1,interrupts:1,partial:false,fetches:1,dataReads:0,writes:2,deviceEvents:2,touched:1,changed:0});
 assert.deepEqual(full.touched,[{address:0,before:9,after:9,count:2,lastClock:8}]);
 const json=JSON.parse(reportJson(trace,2,"=UNTRUSTED()"));
 assert.equal(json.source,"=UNTRUSTED()");assert.equal(json.frames.length,2);assert.equal(json.device_events.length,1);assert.equal(json.recordedClocks,8);
 assert.equal(JSON.parse(reportJson(trace,0)).source,null);
 const csv=reportCsv(trace,8).trimEnd().split("\r\n");
 assert.equal(csv.length,12);assert.match(csv[2],/^"0","device_input"/);assert.match(csv[4],/^"2","write","RT1","0","258"/);
 assert.match(csv[6],/^"3","output_ack"/);assert.ok(csv.every(line=>!line.includes("not exported to csv")));
 assert.equal(JSON.stringify(trace),before);
 assert.throws(()=>traceReport(trace,-1));assert.throws(()=>traceReport(trace,9));assert.throws(()=>traceReport(trace,1.5));
});
test("Maximum bounded report retains every clock and event in order",()=>{
 const regs={pc:0,ar:0,ir:0,dr:0,ac:0,sc:0,e:false,i:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0,r:false,tr:0};
 const trace={initial:regs,image:Array.from({length:4096},(_,a)=>[a,a]),stop:"CAPACITY",frames:Array.from({length:4096},(_,i)=>({timing:i%4,registers:{...regs,sc:(i+1)%4},source_line:null,rtl:"—",memory_read:null,memory_write:[i,i^0xffff]})),device_events:[]};
 const json=reportJson(trace,4096);assert.ok(Buffer.byteLength(json)<8*1024*1024);
 const parsed=JSON.parse(json);assert.equal(parsed.frames.length,4096);assert.equal(parsed.touched.length,4096);assert.equal(parsed.stats.changed,4096);
 assert.equal(reportCsv(trace,4096).trimEnd().split("\r\n").length,4098);
});

test("Indexed report preview matches literal export for every sampled historical prefix",()=>{
 const regs={pc:0,ar:0,ir:0,dr:0,ac:0,sc:0,e:false,i:false,running:true,fgi:false,fgo:false,ien:false,input:0,output:0,r:false,tr:0};
 let seed=0x5ea718fe;
 const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 let compared=0;
 const verify=(trace,clocks)=>{
  const raw=JSON.stringify(trace),index=indexTraceReport(trace);
  for(const clock of clocks){
   const {stats,touched,selection}=traceReport(trace,clock);
   assert.deepEqual(previewTraceReport(index,clock),{stats,touched,selection});
   compared++;
  }
  assert.equal(JSON.stringify(trace),raw);
  for(const clock of [-1,1.5,NaN,trace.frames.length+1])assert.throws(()=>previewTraceReport(index,clock),/Invalid trace boundary/);
 };
 verify({initial:regs,image:[],stop:"READY",frames:[],device_events:[{clock:0}]},[0]);
 for(let i=0;i<32;i++){
  const length=23+i;
  const frames=Array.from({length},(_,i)=>{
   const timing=i%9===0?0:next(5),interrupt=next(7)===0;
   return {timing,interrupt,memory_read:next(3)===0?[next(11),next(256)]:null,memory_write:next(3)===0?[next(7),next(16)]:null,registers:{...regs,sc:next(3)},rtl:"fixture"};
  });
  const image=Array.from({length:6},(_,i)=>[i,next(16)]);
  const device_events=[{clock:length},{clock:0},{clock:3},{clock:3}];
  verify({initial:regs,image,stop:"PAUSED",frames,device_events},Array.from({length:length+1},(_,i)=>i));
 }
 const length=8192,frames=Array.from({length},(_,n)=>({
  timing:n%4,interrupt:n%16<4,registers:{...regs,sc:(n+1)%4},rtl:"fixture",
  memory_read:n%4===1?[n%4096,n]:null,memory_write:n%13===0?[n%128,n%31]:null,
 }));
 verify({initial:regs,image:[[0,9]],stop:"CAPACITY",frames,device_events:[{clock:0},{clock:4096},{clock:8192}]},
  [...Array.from({length:130},(_,i)=>(i*31)%length),...Array.from({length:130},(_,i)=>(8192-i*53)),0,1,4095,4096,4097,8191,8192]);
 assert.equal(compared,1532);
});
