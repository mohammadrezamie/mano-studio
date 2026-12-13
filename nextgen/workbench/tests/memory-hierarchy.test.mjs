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
 assert.equal(parseMemoryHierarchy("R 00\n".repeat(257)).reason,"limit");
 assert.equal(parseMemoryHierarchy("x".repeat(8193)).reason,"limit");
});
const pages=(vpn,frame)=>{const a=Array.from({length:16},()=>({frame:null,dirty:false,loaded:0,used:0}));a[vpn]={frame,dirty:false,loaded:1,used:1};return a;};
const virtual={frames:[
 {address:0,vpn:0,offset:0,frame:0,physical:0,value:0xcafe,evicted:null,hit:false,fault:true,pages:pages(0,0),owners:[0,null,null,null]},
 {address:16,vpn:1,offset:0,frame:1,physical:16,value:0xbeef,evicted:null,hit:false,fault:true,pages:pages(1,1),owners:[0,1,null,null]}
]};
const requests=[{kind:"write",address:0,value:0xcafe},{kind:"read",address:16}];
const cache={ways:1,replacement:"lru",policy:"back",frames:[
 {kind:"write",address:0,value:0xcafe,hit:false,ram_reads:4,ram_writes:0},
 {kind:"read",address:16,value:0xbeef,hit:true,ram_reads:0,ram_writes:0}
]};
test("chain only stable resident page mappings into exact physical cache addresses",()=>{
 const mapped=mapVirtualFramesToCache(virtual,requests);
 assert.deepEqual(mapped.physicalAddresses,[0,16]);
 assert.deepEqual(mapped.pageFrames,[[0,0],[1,1]]);
 assert.deepEqual(mapped.requests,[{kind:"write",address:0,value:0xcafe},{kind:"read",address:16}]);
 const summary=validateMemoryHierarchy(virtual,cache,requests,{ways:1,replacement:"lru",policy:"back"});
 assert.deepEqual(summary.totals,{tlbHits:0,pageFaults:2,cacheHits:1,cacheMisses:1,ramReads:4,ramWrites:0});
});
test("reject frame eviction, remapping, bad translation and cross-layer value drift",()=>{
 const mutate=(fn)=>{const v=structuredClone(virtual);fn(v);return v;};
 assert.equal(mapVirtualFramesToCache(mutate(v=>v.frames[1].evicted=0),requests),null);
 assert.equal(mapVirtualFramesToCache(mutate(v=>v.frames[1].frame=0),requests),null);
 assert.equal(mapVirtualFramesToCache(mutate(v=>v.frames[1].physical=17),requests),null);
 assert.equal(mapVirtualFramesToCache(mutate(v=>v.frames[1].owners[1]=0),requests),null);
 const badCache=structuredClone(cache);badCache.frames[1].value=0;
 assert.equal(validateMemoryHierarchy(virtual,badCache,requests,{ways:1,replacement:"lru",policy:"back"}),null);
 const badWrite=structuredClone(virtual);badWrite.frames[0].value=1;
 assert.equal(validateMemoryHierarchy(badWrite,cache,requests,{ways:1,replacement:"lru",policy:"back"}),null);
 const badConfig=structuredClone(cache);badConfig.ways=8;
 assert.equal(validateMemoryHierarchy(virtual,badConfig,requests,{ways:1,replacement:"lru",policy:"back"}),null);
});
