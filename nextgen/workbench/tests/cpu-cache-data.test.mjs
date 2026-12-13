import test from "node:test";
import assert from "node:assert/strict";
import {indexCacheData,cacheBlockAt,parseCacheAddress,cacheBlockTimeline} from "../src/cpu-cache-data.js";
const image=[[4092,1],[4093,2],[4094,3],[4095,4],[2047,5]];
const events=[{clock:1,kind:"read",address:4095,word:4},{clock:2,kind:"write",address:4094,word:9},{clock:3,kind:"read",address:2047,word:5},{clock:4,kind:"read",address:4094,word:9}];
const config={ways:1,replacement:"lru",policy:"back"};
function fixture(policy="back"){
 const through=policy==="through";
 const frames=events.map((e,i)=>({...e,tag:Math.floor(e.address/32),set:7,way:0,offset:e.address%4,hit:i===1,evicted_block:[null,null,1023,511][i],written_back:!through&&i===2,ram_reads:i===1?0:4,ram_writes:through&&i===1?1:!through&&i===2?4:0,
 line_words:[[1,2,3,4],[1,2,9,4],[0,0,0,5],[1,2,9,4]][i],
 writeback_words:!through&&i===2?[1,2,9,4]:null,
 totals:{hits:i?1:0,misses:i?i:1,reads:i?i*4:4,writes:through&&i>=1?1:!through&&i>=2?4:0}}));
 return {...config,policy,frames};
}
test("literal block words, write-back stale RAM, eviction and backwards seek",()=>{
 const r=fixture(),idx=indexCacheData(image,events,r,config);assert.ok(idx);
 const at=t=>cacheBlockAt(idx,4094,t);
 assert.deepEqual(at(0).rows.map(r=>r.cache),[null,null,null,null]);
 assert.deepEqual(at(1).rows.map(r=>r.cache),[1,2,3,4]);
 assert.equal(at(2).dirty,true);assert.deepEqual(at(2).rows[2],{address:4094,logical:9,ram:3,cache:9,stale:true});
 assert.equal(at(3).set,null);assert.deepEqual(at(3).rows[2],{address:4094,logical:9,ram:9,cache:null,stale:false});
 assert.deepEqual(at(4).rows.map(r=>r.cache),[1,2,9,4]);assert.equal(at(2).rows[2].ram,3);
 assert.deepEqual(cacheBlockAt(idx,0,4).rows.map(r=>r.ram),[0,0,0,0]);
 assert.equal(cacheBlockAt(idx,4096,4),null);assert.equal(cacheBlockAt(idx,0,4097),null);
});
test("write-through RAM current and reject falsified untouched words or writeback",()=>{
 const r=fixture("through"),c={...config,policy:"through"},idx=indexCacheData(image,events,r,c);assert.ok(idx);
 assert.deepEqual(cacheBlockAt(idx,4094,2).rows[2],{address:4094,logical:9,ram:9,cache:9,stale:false});
 assert.equal(cacheBlockAt(idx,4094,2).dirty,false);
 for(const [i,change] of [[0,{line_words:[7,2,3,4]}],[1,{line_words:[1,2,3,4]}],[2,{writeback_words:[0,2,9,4]}],[2,{writeback_words:null}],[3,{line_words:[1,2,9,5]}],[0,{writeback_words:[0,0,0,0]}],[0,{line_words:[1,2,3]}],[0,{line_words:[1,2,3,65536]}]]){
  const r=fixture();r.frames[i]={...r.frames[i],...change};assert.equal(indexCacheData(image,events,r,config),null);
 }
 const same=[{clock:1,kind:"write",address:0,word:0}],frame={...same[0],tag:0,set:0,way:0,offset:0,hit:false,evicted_block:null,written_back:false,ram_reads:4,ram_writes:0,totals:{hits:0,misses:1,reads:4,writes:0},line_words:[0,0,0,0],writeback_words:null};
 const copy=indexCacheData([],same,{...config,frames:[frame]},config);assert.ok(copy);assert.equal(cacheBlockAt(copy,0,1).dirty,true);assert.equal(cacheBlockAt(copy,0,1).rows.some(r=>r.stale),false);
});
test("8192 observations, same clock order and every clock with bounded history",()=>{
 const stream=[],frames=[];
 for(let clock=1;clock<=4096;clock++){
  for(const [kind,word] of [["read",clock-1],["write",clock]]){
   const e={clock,kind,address:4095,word},i=stream.length;
   stream.push(e);frames.push({...e,tag:127,set:7,way:0,offset:3,hit:i>0,evicted_block:null,written_back:false,ram_reads:i?0:4,ram_writes:0,totals:{hits:i,misses:1,reads:4,writes:0},line_words:[0,0,0,word],writeback_words:null});
  }
 }
 const idx=indexCacheData([],stream,{...config,frames},config);assert.ok(idx);
 const h=idx.blocks.get(1023);assert.equal(h.line.length,8192);assert.equal(h.logical.length,4096);assert.equal(h.ram.length,0);
 for(let clock=0;clock<=4096;clock++){const state=cacheBlockAt(idx,4095,clock),row=state.rows[3];assert.equal(row.logical,clock);assert.equal(row.ram,0);assert.equal(row.cache,clock||null);assert.equal(row.stale,clock>0);}
 for(const [s,n] of [["0",0],["fff",4095],["ABC",2748],["1000",null],["",null],[" 1",null],["0x1",null],["G",null]])assert.equal(parseCacheAddress(s),n);
});

test("Block event navigation includes eviction/writeback and strictly different clocks",()=>{
 const idx=indexCacheData(image,events,fixture(),config);
 const at=t=>cacheBlockTimeline(idx,4094,t);
 assert.equal(at(0).previous,null);assert.equal(at(0).next,1);
 assert.equal(at(2).previous,1);assert.equal(at(2).next,3);
 assert.deepEqual(at(3).rows.map(r=>[r.clock,r.kind,r.writeback]),[[1,"read",false],[2,"write",false],[3,"evict",true],[4,"read",false]]);
 assert.equal(at(4).previous,3);assert.equal(at(4).next,null);
 assert.equal(cacheBlockTimeline(idx,0,4).total,0);
 assert.equal(cacheBlockTimeline(idx,-1,4),null);
 const es=[{clock:2,kind:"read",address:0,word:0},{clock:2,kind:"write",address:0,word:1},{clock:4,kind:"read",address:0,word:1}];
 const frames=es.map((e,i)=>({...e,tag:0,set:0,way:0,offset:0,hit:i>0,evicted_block:null,written_back:false,ram_reads:i?0:4,ram_writes:0,totals:{hits:i,misses:1,reads:4,writes:0},line_words:[e.word,0,0,0],writeback_words:null}));
 const same=indexCacheData([],es,{...config,frames},config);
 const middle=cacheBlockTimeline(same,0,2);
 assert.equal(middle.previous,null);assert.equal(middle.next,4);assert.equal(middle.rows.filter(r=>r.clock===2).length,2);
 assert.equal(cacheBlockTimeline(same,0,3).previous,2);
});
