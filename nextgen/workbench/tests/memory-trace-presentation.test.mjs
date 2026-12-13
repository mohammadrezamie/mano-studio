import test from "node:test";
import assert from "node:assert/strict";
import {cacheAddressFields,pagingAddressFields,ratio,changedCacheLines,changedPageFrames} from "../src/memory-trace-presentation.js";

test("all 4096 cache address/mapping combinations reconstruct the exact 10-bit word address",()=>{
 for(const ways of [1,2,4,8])for(let a=0;a<1024;a++){
  const fields=cacheAddressFields(a,ways);
  assert.equal(fields.tag+fields.set+fields.offset,fields.address);
  assert.equal(parseInt(fields.address,2),a);
  assert.equal(fields.set.length,Math.log2(8/ways));
  assert.equal(fields.offset.length,2);
 }
 assert.deepEqual(cacheAddressFields(0x3ff,1),{tag:"11111",set:"111",offset:"11",address:"1111111111"});
 assert.deepEqual(cacheAddressFields(0x3ff,8),{tag:"11111111",set:"",offset:"11",address:"1111111111"});
});
test("all 1024 page/frame combinations preserve the offset and physical frame",()=>{
 for(let a=0;a<256;a++)for(let f=0;f<4;f++){
  const fields=pagingAddressFields(a,f);
  assert.equal(parseInt(fields.vpn+fields.offset,2),a);
  assert.equal(fields.frame+fields.offset,fields.physical);
  assert.equal(parseInt(fields.physical,2),16*f+a%16);
 }
});
test("rates and addresses fail closed outside the model domain",()=>{
 for(const a of [-1,1024,0.5,NaN,null,"0"])assert.equal(cacheAddressFields(a,1),null);
 for(const w of [0,3,16,"1"])assert.equal(cacheAddressFields(0,w),null);
 for(const a of [-1,256,0.5,null])assert.equal(pagingAddressFields(a,0),null);
 for(const f of [-1,4,1.5,null])assert.equal(pagingAddressFields(0,f),null);
 for(const [n,d] of [[0,0],[-1,1],[2,1],[1,257],[1.5,2],["1",2]])assert.equal(ratio(n,d),null);
 assert.equal(ratio(0,1),0);assert.equal(ratio(1,1),1);assert.equal(ratio(1,4),.25);
});

test("cache changes distinguish allocations, writes and dirty writebacks from access timestamps",()=>{
 const empty=Array.from({length:8},()=>({tag:null,dirty:false,data:[0,0,0,0],used:0}));
 const loaded=empty.map((l,i)=>i===3?{tag:5,dirty:false,data:[0,0,0,0],used:1}:l);
 assert.deepEqual(changedCacheLines(empty,loaded),[3]);
 const hit=loaded.map((l,i)=>i===3?{...l,used:2}:l);
 assert.deepEqual(changedCacheLines(loaded,hit),[]);
 const write=hit.map((l,i)=>i===3?{...l,dirty:true,data:[1,0,0,0]}:l);
 assert.deepEqual(changedCacheLines(hit,write),[3]);
 const flush=write.map((l,i)=>i===3?{...l,dirty:false}:l);
 assert.deepEqual(changedCacheLines(write,flush),[3]);
 const invalidated=flush.map((l,i)=>i===3?empty[3]:l);
 assert.deepEqual(changedCacheLines(flush,invalidated),[3]);
 assert.deepEqual(changedCacheLines([],empty),[]);
});
test("physical changes report actual allocation and RAM word differences",()=>{
 const empty={owners:[null,null,null,null],ram:Array.from({length:4},()=>Array(16).fill(0))};
 const loaded={...empty,owners:[null,5,null,null]};
 assert.deepEqual(changedPageFrames(empty,loaded),[1]);
 const write={...loaded,ram:loaded.ram.map((row,i)=>i===1?row.map((v,j)=>j===7?0xcafe:v):row)};
 assert.deepEqual(changedPageFrames(loaded,write),[1]);
 assert.deepEqual(changedPageFrames(write,write),[]);
 const evicted={...loaded,owners:[null,7,null,null]};
 assert.deepEqual(changedPageFrames(write,evicted),[1]);
 assert.deepEqual(changedPageFrames(null,empty),[]);
});
