import test from "node:test";
import assert from "node:assert/strict";
import {prepareCpuCacheReplay,validateCpuCacheReply,cpuCacheStats,cpuCacheWindow,cpuCachePrefixCount} from "../src/cpu-cache-replay.js";
const image=[[0x100,0x2ffe],[0x101,0x3fff],[0x102,0x7001],[0xffe,0xcafe],[0xfff,0]];
const events=[
 {clock:2,kind:"fetch",address:0x100,word:0x2ffe},
 {clock:5,kind:"read",address:0xffe,word:0xcafe},
 {clock:8,kind:"fetch",address:0x101,word:0x3fff},
 {clock:11,kind:"write",address:0xfff,word:0xcafe},
 {clock:13,kind:"fetch",address:0x102,word:0x7001}
];
const config={ways:1,replacement:"lru",policy:"back"};
const known=[
 {hit:false,tag:8,set:0,offset:0,way:0,ram_reads:4,ram_writes:0,line:{data:[0x2ffe,0x3fff,0x7001,0],dirty:false},totals:{hits:0,misses:1,reads:4,writes:0}},
 {hit:false,tag:127,set:7,offset:2,way:0,ram_reads:4,ram_writes:0,line:{data:[0,0,0xcafe,0],dirty:false},totals:{hits:0,misses:2,reads:8,writes:0}},
 {hit:true,tag:8,set:0,offset:1,way:0,ram_reads:0,ram_writes:0,line:{data:[0x2ffe,0x3fff,0x7001,0],dirty:false},totals:{hits:1,misses:2,reads:8,writes:0}},
 {hit:true,tag:127,set:7,offset:3,way:0,ram_reads:0,ram_writes:0,line:{data:[0,0,0xcafe,0xcafe],dirty:true},totals:{hits:2,misses:2,reads:8,writes:0}},
 {hit:true,tag:8,set:0,offset:2,way:0,ram_reads:0,ram_writes:0,line:{data:[0x2ffe,0x3fff,0x7001,0],dirty:false},totals:{hits:3,misses:2,reads:8,writes:0}}
];
const reply={...config,through_clock:15,frames:events.map((e,i)=>({...e,...known[i],value:e.word,evicted_block:null,written_back:false}))};
test("preserve actual 12-bit image, access order, type and every recorded prefix",()=>{
 const before=JSON.stringify([image,events]);
 for(let clock=0;clock<=15;clock++){
  const p=prepareCpuCacheReplay(image,events,clock,15);
  assert.deepEqual(p.image,image);assert.deepEqual(p.events,events.filter(e=>e.clock<=clock));assert.equal(p.throughClock,clock);
 }
 assert.equal(JSON.stringify([image,events]),before);
 const full=prepareCpuCacheReplay(image,events,15,15);assert.equal(validateCpuCacheReply(reply,full,config),true);
 assert.deepEqual(cpuCacheStats(reply.frames),{byKind:{fetch:{hits:2,misses:1},read:{hits:0,misses:1},write:{hits:1,misses:0}},totals:{hits:3,misses:2,reads:8,writes:0}});
 const p=prepareCpuCacheReplay(image,events,5,15);assert.equal(validateCpuCacheReply({...reply,through_clock:5,frames:reply.frames.slice(0,2)},p,config),true);
});
test("reject malformed image, duplicate address, unsafe clock or reordered access",()=>{
 for(const bad of [[[4096,0]],[[0,-1]],[[0,0],[0,1]],[[1,2,3]],null])assert.equal(prepareCpuCacheReplay(bad,events,15,15),null);
 for(const mutate of [e=>e[0].clock=0,e=>e[1].clock=e[0].clock,e=>e[2].address=4096,e=>e[0].kind="flush",e=>e[0].word=65536,e=>e[0].clock=16,e=>e.reverse()]){
  const e=structuredClone(events);mutate(e);assert.equal(prepareCpuCacheReplay(image,e,15,15),null);
 }
 assert.equal(prepareCpuCacheReplay(image,events,16,15),null);
 assert.equal(prepareCpuCacheReplay(image,events,0,4097),null);
});
test("reject mismatched native reply even when the totals look plausible",()=>{
 const p=prepareCpuCacheReplay(image,events,15,15);
 const mutations=[
  r=>r.through_clock=14,r=>r.ways=2,r=>r.frames.pop(),r=>r.frames[0].clock=3,r=>r.frames[1].kind="fetch",
  r=>r.frames[1].address=0x3fe,r=>r.frames[1].word=0,r=>r.frames[1].value=0,r=>r.frames[1].tag=31,
  r=>r.frames[1].set=0,r=>r.frames[1].offset=0,r=>r.frames[1].way=1,r=>r.frames[2].ram_reads=4,
  r=>r.frames[2].evicted_block=64,r=>r.frames[0].written_back=true,r=>r.frames[3].line.dirty=false,
  r=>r.frames[3].line.data[3]=0,r=>r.frames[4].totals.hits=2,r=>r.frames[1].ram_writes=1
 ];
 for(const mutate of mutations){const r=structuredClone(reply);mutate(r);assert.equal(validateCpuCacheReply(r,p,config),false);}
 const through=structuredClone(reply);through.policy="through";
 through.frames[3].line.dirty=false;through.frames[3].ram_writes=1;through.frames[3].totals.writes=1;through.frames[4].totals.writes=1;
 assert.equal(validateCpuCacheReply(through,p,{...config,policy:"through"}),true);
 through.frames[3].line.dirty=true;assert.equal(validateCpuCacheReply(through,p,{...config,policy:"through"}),false);
});
test("bounded event window always includes selection without rendering the full trace",()=>{
 for(const length of [1,2,24,25,4096])for(let index=0;index<length;index++){
  const {start,end}=cpuCacheWindow(length,index);assert.ok(start<=index&&end>index&&start>=0&&end<=length&&end-start<=24);
 }
 const e=Array.from({length:4096},(_,i)=>({clock:i+1,kind:"write",address:i,word:i}));
 assert.equal(prepareCpuCacheReplay([],e,4096,4096).events.length,4096);
 assert.deepEqual(cpuCacheWindow(0,0),{start:0,end:0});
});

test("prefix count agrees with a linear oracle for every clock in a dense sparse-clock recording",()=>{
 const events=Array.from({length:1365},(_,i)=>({clock:3*i+2,kind:"read",address:i,word:0}));
 for(let clock=0;clock<=4096;clock++)assert.equal(cpuCachePrefixCount(events,clock),events.filter(e=>e.clock<=clock).length);
 assert.equal(cpuCachePrefixCount([],4096),0);
});
