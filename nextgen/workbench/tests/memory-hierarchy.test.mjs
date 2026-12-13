import test from "node:test";
import assert from "node:assert/strict";
import {parseMemoryHierarchy,mapVirtualFramesToCache,validateMemoryHierarchy} from "../src/memory-hierarchy.js";
test("parse bounded virtual traces and reject page reuse beyond four resident frames",()=>{
 const parsed=parseMemoryHierarchy(" W 00 cafe \nR 00\nR 10\nW FF 0001");
 assert.equal(parsed.error,null);assert.deepEqual(parsed.pages,[0,1,15]);
 assert.equal(parsed.requests[0].value,0xcafe);
 assert.equal(parseMemoryHierarchy("R 00\nR 10\nR 20\nR 30").pages.length,4);
 assert.equal(parseMemoryHierarchy("R 00\nR 10\nR 20\nR 30\nR 40").reason,"resident_limit");
 assert.equal(parseMemoryHierarchy("W 00").reason,"syntax");
 assert.equal(parseMemoryHierarchy("R 100").reason,"syntax");
 assert.equal(parseMemoryHierarchy("  ").reason,"empty");
 assert.equal(parseMemoryHierarchy("R 00\n".repeat(256)).requests.length,256);
 assert.equal(parseMemoryHierarchy("R 00\n".repeat(257)).reason,"limit");
 assert.equal(parseMemoryHierarchy("x".repeat(8193)).reason,"limit");
});
const pages=entries=>Array.from({length:16},(_,vpn)=>({frame:entries.find(e=>e[0]===vpn)?.[1]??null}));
const virtual={frames:[
 {address:0,vpn:0,offset:0,frame:0,physical:0,value:0xcafe,evicted:null,hit:false,fault:true,write:true,written_back:false,pages:pages([[0,0]]),owners:[0,null,null,null]},
 {address:16,vpn:1,offset:0,frame:1,physical:16,value:0,evicted:null,hit:false,fault:true,write:false,written_back:false,pages:pages([[0,0],[1,1]]),owners:[0,1,null,null]},
 {address:0,vpn:0,offset:0,frame:0,physical:0,value:0xcafe,evicted:null,hit:true,fault:false,write:false,written_back:false,pages:pages([[0,0],[1,1]]),owners:[0,1,null,null]}
]};
const requests=[{kind:"write",address:0,value:0xcafe},{kind:"read",address:16},{kind:"read",address:0}];
const cache={ways:1,replacement:"lru",policy:"back",frames:[
 {kind:"write",address:0,value:0xcafe,hit:false,ram_reads:4,ram_writes:0},
 {kind:"read",address:16,value:0,hit:false,ram_reads:4,ram_writes:0},
 {kind:"read",address:0,value:0xcafe,hit:true,ram_reads:0,ram_writes:0}
]};
const config={ways:1,replacement:"lru",policy:"back"};
test("chain only stable resident page mappings into exact physical cache addresses",()=>{
 const mapped=mapVirtualFramesToCache(virtual,requests);
 assert.deepEqual(mapped.physicalAddresses,[0,16,0]);
 assert.deepEqual(mapped.pageFrames,[[0,0],[1,1]]);
 assert.deepEqual(mapped.requests,requests);
 const before=JSON.stringify([virtual,cache,requests]);
 const summary=validateMemoryHierarchy(virtual,cache,requests,config);
 assert.deepEqual(summary.prefix,[
  {tlbHits:0,pageFaults:1,cacheHits:0,cacheMisses:1,ramReads:4,ramWrites:0},
  {tlbHits:0,pageFaults:2,cacheHits:0,cacheMisses:2,ramReads:8,ramWrites:0},
  {tlbHits:1,pageFaults:2,cacheHits:1,cacheMisses:2,ramReads:8,ramWrites:0}
 ]);
 assert.deepEqual(summary.totals,summary.prefix[2]);
 assert.equal(JSON.stringify([virtual,cache,requests]),before);
});
test("reject frame eviction, remapping, premature allocation, incorrect event state and cross-layer value drift",()=>{
 const mutations=[
  v=>v.frames[1].evicted=0,
  v=>v.frames[1].frame=0,
  v=>v.frames[1].physical=17,
  v=>v.frames[1].owners[1]=0,
  v=>v.frames[1].pages[0].frame=null,
  v=>v.frames[1].owners[0]=null,
  v=>v.frames[0].pages[1].frame=1,
  v=>v.frames[0].owners[1]=1,
  v=>v.frames[1].pages.pop(),
  v=>v.frames[2].owners.push(null),
  v=>v.frames[0].fault=false,
  v=>v.frames[2].fault=true,
  v=>v.frames[0].hit=true,
  v=>v.frames[1].written_back=true,
  v=>v.frames[0].write=false
 ];
 for(const mutate of mutations){const v=structuredClone(virtual);mutate(v);assert.equal(mapVirtualFramesToCache(v,requests),null);}
 const cacheMutations=[
  c=>c.frames[1].value=1,
  c=>c.frames[1].address=17,
  c=>c.frames[1].kind="write",
  c=>c.frames[1].ram_reads=0,
  c=>c.frames[2].ram_reads=4,
  c=>c.frames[0].ram_writes=-1,
  c=>c.frames[0].ram_writes=33,
  c=>c.ways=8,
  c=>c.frames.pop()
 ];
 for(const mutate of cacheMutations){const c=structuredClone(cache);mutate(c);assert.equal(validateMemoryHierarchy(virtual,c,requests,config),null);}
 const badWrite=structuredClone(virtual);badWrite.frames[0].value=1;
 assert.equal(validateMemoryHierarchy(badWrite,cache,requests,config),null);
});
test("maximum bounded trace supports every replay prefix and rejects an overlong input",()=>{
 const q=Array.from({length:256},()=>({kind:"read",address:255}));
 const frames=q.map((r,i)=>({address:r.address,vpn:15,offset:15,frame:0,physical:15,value:0,evicted:null,hit:i>0,fault:i===0,write:false,written_back:false,pages:pages([[15,0]]),owners:[15,null,null,null]}));
 const c={...config,frames:q.map((_,i)=>({kind:"read",address:15,value:0,hit:i>0,ram_reads:i===0?4:0,ram_writes:0}))};
 const result=validateMemoryHierarchy({frames},c,q,config);
 assert.equal(result.prefix.length,256);
 for(let i=0;i<256;i++)assert.deepEqual(result.prefix[i],{tlbHits:i,pageFaults:1,cacheHits:i,cacheMisses:1,ramReads:4,ramWrites:0});
 assert.equal(mapVirtualFramesToCache({frames:[...frames,frames.at(-1)]},[...q,q[0]]),null);
});
