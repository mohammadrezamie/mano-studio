import test from "node:test";
import assert from "node:assert/strict";
import {prepareCpuCache,eventPrefixCount,validCpuCacheReply,cpuCacheSummary,indexCacheResidency,cacheResidencyAt,cacheExperimentConfigs,cachePolicyComparison,indexCachePolicyComparison,cachePolicyComparisonAt} from "../src/cpu-cache-observation.js";
const image=[[0xfff,0x7001],[0x7ff,0xabcd]];
const events=[{clock:2,kind:"fetch",address:0xfff,word:0x7001},{clock:5,kind:"read",address:0x7ff,word:0xabcd},{clock:6,kind:"write",address:0xfff,word:0xcafe},{clock:8,kind:"read",address:0xfff,word:0xcafe}];
const config={ways:1,replacement:"lru",policy:"back"};
const frames=events.map((e,i)=>({...e,tag:Math.floor(e.address/32),set:Math.floor(e.address/4)%8,offset:e.address%4,way:0,hit:i===3,evicted_block:[null,1023,511,null][i],written_back:false,ram_reads:i===3?0:4,ram_writes:0,totals:{hits:i===3?1:0,misses:Math.min(i+1,3),reads:4*Math.min(i+1,3),writes:0}}));
const reply={...config,frames};
test("Full 12-bit image, zero-filled RAM, ordered same-clock events and immutable projection",()=>{
 const before=JSON.stringify({image,events});assert.deepEqual(prepareCpuCache(image,events,8),{image,events});
 assert.equal(JSON.stringify({image,events}),before);
 assert.deepEqual(prepareCpuCache([], [{clock:1,kind:"read",address:4095,word:0},{clock:1,kind:"write",address:4095,word:65535},{clock:2,kind:"fetch",address:4095,word:65535}],2)?.events.length,3);
 for(const [im,ev,last] of [[[...image,image[0]],events,8],[image,events,7],[image,[{...events[0],word:1}],8],[image,[{...events[0],address:4096}],8],[image,[{...events[0],clock:0}],8],[image,[events[1],events[0]],8],[image,[events[2],{...events[3],clock:6}],8],[image,[events[0],events[0]],8],[[],[],4097]])assert.equal(prepareCpuCache(im,ev,last),null);
 assert.equal(prepareCpuCache([],[],0)?.events.length,0);
});
test("Reply binds all accesses, address fields, eviction, policy traffic and cumulative totals",()=>{
 assert.equal(validCpuCacheReply(reply,events,config),true);
 for(const [key,value] of [["clock",3],["kind","write"],["address",0],["word",0],["tag",0],["set",0],["offset",0],["way",1],["hit",null],["evicted_block",2],["written_back",true],["ram_reads",3],["ram_writes",1],["totals",{hits:1,misses:0,reads:4,writes:0}]]){
  const bad={...reply,frames:frames.map((f,i)=>i===0?{...f,[key]:value}:f)};
  assert.equal(validCpuCacheReply(bad,events,config),false,key);
 }
 assert.equal(validCpuCacheReply({...reply,ways:8},events,config),false);
 assert.equal(validCpuCacheReply({...reply,frames:frames.slice(1)},events,config),false);
 assert.equal(validCpuCacheReply({...reply,frames:frames.map((f,i)=>i===3?{...f,evicted_block:511}:f)},events,config),false);
 const through={...config,policy:"through"};
 const tf=frames.map((f,i)=>({...f,ram_writes:i===2?1:0,totals:{...f.totals,writes:i>=2?1:0}}));
 assert.equal(validCpuCacheReply({...through,frames:tf},events,through),true);
 assert.equal(validCpuCacheReply({...through,frames},events,through),false);
});
test("Prefix lookup includes both accesses at the exact clock and hotspot ordering is deterministic",()=>{
 const same=[{clock:2},{clock:5},{clock:5},{clock:9}];
 for(const [clock,want] of [[0,0],[1,0],[2,1],[4,1],[5,3],[8,3],[9,4],[99,4]])assert.equal(eventPrefixCount(same,clock),want);
 assert.deepEqual(cpuCacheSummary(frames,0).totals,{hits:0,misses:0,reads:0,writes:0});
 const s=cpuCacheSummary(frames,4);assert.deepEqual(s.totals,{hits:1,misses:3,reads:12,writes:0});
 assert.deepEqual(s.kinds,{fetch:{hits:0,misses:1},read:{hits:1,misses:1},write:{hits:0,misses:1}});
 assert.equal(s.distinctWords,2);assert.equal(s.distinctBlocks,2);assert.deepEqual(s.hotspots,[{address:4095,accesses:3,misses:2,lastClock:8},{address:2047,accesses:1,misses:1,lastClock:5}]);
});
test("Maximum 8192-event input and every prefix are bounded without loss",()=>{
 const stream=[];for(let clock=1;clock<=4096;clock++){stream.push({clock,kind:"read",address:4095,word:clock-1},{clock,kind:"write",address:4095,word:clock});}
 const input=prepareCpuCache([],stream,4096);assert.equal(input.events.length,8192);
 for(let clock=0;clock<=4096;clock++)assert.equal(eventPrefixCount(input.events,clock),clock*2);
 assert.equal(prepareCpuCache([], [...stream,stream.at(-1)],4096),null);
});

test("Resident line timeline follows reported transitions and supports backwards seeks",()=>{
 const index=indexCacheResidency(frames,config);assert.ok(index);
 const cold=cacheResidencyAt(index,0);assert.equal(cold.valid,0);assert.equal(cold.dirty,0);
 assert.equal(cacheResidencyAt(index,1).lines[7].block,1023);
 assert.equal(cacheResidencyAt(index,2).lines[7].block,511);
 assert.deepEqual(cacheResidencyAt(index,4).misses,{first:2,revisit:1});
 assert.equal(cacheResidencyAt(index,4).lines[7].block,1023);assert.equal(cacheResidencyAt(index,4).dirty,1);
 assert.equal(cacheResidencyAt(index,2).dirty,0);assert.equal(cacheResidencyAt(index,1).lines[7].lastClock,2);
 assert.equal(cacheResidencyAt(index,-1),null);assert.equal(cacheResidencyAt(index,5),null);
 for(const [i,change] of [[0,{hit:true}],[1,{evicted_block:null}],[2,{evicted_block:1023}],[3,{hit:false}],[3,{written_back:true}]])assert.equal(indexCacheResidency(frames.map((f,j)=>j===i?{...f,...change}:f),config),null);
});
test("Dirty eviction, write-through and spare ways are checked against prior residency",()=>{
 const make=(address,kind,way,hit,evicted_block,written_back,clock)=>({address,kind,way,hit,evicted_block,written_back,clock,set:Math.floor(address/4)%4,tag:Math.floor(address/16)});
 const c={...config,ways:2};const rows=[make(0,"write",0,false,null,false,1),make(16,"read",1,false,null,false,2),make(32,"read",0,false,0,true,3)];
 const idx=indexCacheResidency(rows,c);assert.ok(idx);assert.equal(cacheResidencyAt(idx,2).dirty,1);assert.equal(cacheResidencyAt(idx,3).dirty,0);assert.equal(cacheResidencyAt(idx,3).valid,2);
 assert.equal(indexCacheResidency([rows[0],{...rows[2],clock:2}],c),null);
 assert.equal(indexCacheResidency([rows[0],rows[1],{...rows[2],written_back:false}],c),null);
 assert.equal(indexCacheResidency(rows,{...c,policy:"through"}),null);
 assert.equal(cacheResidencyAt(indexCacheResidency(rows.slice(0,2),{...c,policy:"through"}),2).dirty,0);
});
test("Residency stores one observation per event and answers all bounded prefixes",()=>{
 const n=8192,rows=Array.from({length:n},(_,i)=>({clock:Math.floor(i/2)+1,address:4095,kind:i%2?"write":"read",set:7,tag:127,way:0,hit:i>0,evicted_block:null,written_back:false}));
 const idx=indexCacheResidency(rows,config);assert.ok(idx);
 assert.equal(idx.histories.reduce((s,h)=>s+h.length,0),n);
 for(let i=0;i<=n;i++){const state=cacheResidencyAt(idx,i);assert.equal(state.valid,i?1:0);assert.equal(state.dirty,i>=2?1:0);assert.equal(state.misses.first,i?1:0);assert.equal(state.misses.revisit,0);}
});

test("LRU and FIFO independently distinguish a hit from an insertion",()=>{
 const c={...config,ways:2};
 const ev=(address,way,hit,evicted_block,clock)=>({address,kind:"read",way,hit,evicted_block,written_back:false,clock,set:0,tag:address/16});
 const start=[ev(0,0,false,null,1),ev(16,1,false,null,2),ev(0,0,true,null,3)];
 const lru=[...start,ev(32,1,false,4,4)],fifo=[...start,ev(32,0,false,0,4)];
 assert.ok(indexCacheResidency(lru,c));assert.ok(indexCacheResidency(fifo,{...c,replacement:"fifo"}));
 assert.equal(indexCacheResidency(fifo,c),null);assert.equal(indexCacheResidency(lru,{...c,replacement:"fifo"}),null);
 assert.equal(indexCacheResidency([{...start[0],way:1}],c),null);
 const before=cacheResidencyAt(indexCacheResidency(lru,c),3);
 assert.equal(before.lines[0].insertedEvent,1);assert.equal(before.lines[0].event,3);assert.equal(before.lines[0].insertedClock,1);
});
test("Experiment matrix binds four policies to one mapping and one recording",()=>{
 assert.deepEqual(cacheExperimentConfigs(config,"mapping").map(x=>x.ways),[1,2,4,8]);
 assert.deepEqual(cacheExperimentConfigs(config,"policy").map(x=>x.replacement+"-"+x.policy),["lru-back","lru-through","fifo-back","fifo-through"]);
 assert.deepEqual(cacheExperimentConfigs(config,"single"),[config]);assert.deepEqual(cacheExperimentConfigs({...config,ways:3},"policy"),[]);
 const runs=cacheExperimentConfigs(config,"policy").map(c=>({...c,frames:frames.map((f,i)=>({...f,ram_writes:c.policy==="through"&&i===2?1:0,totals:{...f.totals,writes:c.policy==="through"&&i>=2?1:0}}))}));
 const all=cachePolicyComparison(runs,8);assert.ok(all);assert.deepEqual(all.map(r=>r.dirty),[1,0,1,0]);assert.deepEqual(all.map(r=>r.totals.writes),[0,1,0,1]);assert.deepEqual(all.map(r=>r.accesses),[4,4,4,4]);
 assert.deepEqual(cachePolicyComparison(runs,0).map(r=>r.dirty),[0,0,0,0]);assert.deepEqual(cachePolicyComparison(runs,5).map(r=>r.accesses),[2,2,2,2]);
 assert.equal(cachePolicyComparison([runs[0],runs[0],runs[2],runs[3]],8),null);
 assert.equal(cachePolicyComparison(runs.map((r,i)=>i===1?{...r,frames:r.frames.map((f,j)=>j===0?{...f,word:999}:f)}:r),8),null);
});

test("Index policy matrix once and seek every clock without rescanning the observations",()=>{
 const configs=cacheExperimentConfigs(config,"policy"),stream=Array.from({length:8192},(_,i)=>({clock:Math.floor(i/2)+1,address:4095,word:i%2?Math.floor(i/2)+1:Math.floor(i/2),kind:i%2?"write":"read",set:7,tag:127,way:0,hit:i>0,evicted_block:null,written_back:false}));
 const runs=configs.map(c=>({...c,frames:stream.map((f,i)=>({...f,totals:{hits:i,misses:1,reads:4,writes:c.policy==="through"?Math.floor((i+1)/2):0}}))}));
 const indexed=indexCachePolicyComparison(runs);assert.ok(indexed);
 for(let clock=0;clock<=4096;clock++){
  const rows=cachePolicyComparisonAt(indexed,clock);assert.equal(rows.length,4);
  for(const row of rows){assert.equal(row.accesses,clock*2);assert.equal(row.totals.hits,Math.max(0,clock*2-1));assert.equal(row.totals.writes,row.policy==="through"?clock:0);assert.equal(row.dirty,clock>0&&row.policy==="back"?1:0);}
 }
 assert.equal(cachePolicyComparisonAt(indexed,4097),null);
 assert.equal(indexCachePolicyComparison([null,...runs.slice(1)]),null);
});

test("Experiment parameters and comparison rows do not carry the full trace payload",()=>{
 const c={...config,frames,extra:"unexpected"};
 for(const mode of ["single","mapping","policy"])for(const item of cacheExperimentConfigs(c,mode))assert.deepEqual(Object.keys(item).sort(),["policy","replacement","ways"]);
});
