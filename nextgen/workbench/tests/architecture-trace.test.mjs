import test from "node:test";
import assert from "node:assert/strict";
import {transitions,adjacentChange,traceWindow,signalText,traceCsv,cycleGroups} from "../src/architecture-trace.js";
test("Every transition in all 8-sample binary waveforms and 4-bit word pair",()=>{
 for(let n=0;n<256;n++){const values=Array.from({length:8},(_,i)=>(n>>i)&1);const expected=values.flatMap((v,i)=>i&&v!==values[i-1]?[i]:[]);const t=transitions(values);assert.deepEqual(t.edges,expected);assert.equal(t.rises+t.falls,expected.length);assert.equal(t.flips,expected.length);
 for(let i=0;i<8;i++){assert.equal(adjacentChange(t.edges,i,1),expected.filter(e=>e>i)[0]??null);assert.equal(adjacentChange(t.edges,i,-1),expected.filter(e=>e<i).at(-1)??null);}}
 for(let a=0;a<16;a++)for(let b=0;b<16;b++){const t=transitions([a,b]);assert.equal(t.flips,Array.from({length:4},(_,i)=>Number(((a>>i)&1)!==((b>>i)&1))).reduce((s,v)=>s+v,0));}
});
test("Window always contains cursor including final short page",()=>{
 for(let n=1;n<=129;n++)for(const size of [8,16,32])for(let cursor=0;cursor<n;cursor++){const {start,end}=traceWindow(n,cursor,size);assert.ok(start<=cursor&&cursor<end&&start>=0&&end<=n);assert.equal(end-start,Math.min(n,size));}
});
test("Exact cycle members exclude downstream nodes and preserve independent cycles",()=>{
 assert.deepEqual(cycleGroups(["A","B","C","D","E","F"],[["A","B"],["B","A"],["B","C"],["D","D"],["E","F"]]),[["A","B"],["D"]]);
 assert.deepEqual(cycleGroups(["A","B"],[["A","B"]]),[]);
 const ids=Array.from({length:64},(_,i)=>"P"+i);assert.deepEqual(cycleGroups(ids,ids.map((id,i)=>[id,ids[(i+1)%64]])),[ids]);
});
test("Trace export contains original edge numbers and exact selected words",()=>{
 const signals=[{key:"Q.0",label:"Q.OUT",width:4,values:[14,15,0]},{key:"C.0",label:"C.OUT",width:1,values:[0,1,0]}],frames=[{edge:0},{edge:1},{edge:2}];
 const before=JSON.stringify(signals);assert.equal(traceCsv(signals,frames,"hex"),"edge,Q.OUT (4b),C.OUT (1b)\r\n0,0xE,0x0\r\n1,0xF,0x1\r\n2,0x0,0x0\r\n");
 assert.equal(traceCsv(signals,frames,"bin").split("\r\n")[1],"0,0b1110,0b0");assert.equal(signalText(65535,16,"hex"),"FFFF");assert.equal(signalText(0,16,"bin"),"0000000000000000");assert.equal(JSON.stringify(signals),before);
});
