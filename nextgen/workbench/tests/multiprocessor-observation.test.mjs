import test from "node:test";
import assert from "node:assert/strict";
import {observeSynchronization,observeCoherence} from "../src/multiprocessor-observation.js";
const worker=(phase,local,remaining=1)=>({phase,local,remaining});
const frame=(processor,event,shared,owner,a,b)=>({processor,event,shared,owner,workers:[a,b]});
const unlocked={frames:[
 frame(0,"Read",0,null,worker("Increment",0),worker("Read",null)),
 frame(1,"Read",0,null,worker("Increment",0),worker("Increment",0)),
 frame(0,"Increment",0,null,worker("Write",1),worker("Increment",0)),
 frame(1,"Increment",0,null,worker("Write",1),worker("Write",1)),
 frame(0,"Write",1,null,worker("Done",1,0),worker("Write",1)),
 frame(1,"Write",1,null,worker("Done",1,0),worker("Done",1,0))
 ],final_value:1,expected:2,complete:true};
const locked={frames:[
 frame(0,"Acquire",0,0,worker("Read",null),worker("Acquire",null)),
 frame(1,"Wait",0,0,worker("Read",null),worker("Acquire",null)),
 frame(0,"Read",0,0,worker("Increment",0),worker("Acquire",null)),
 frame(1,"Wait",0,0,worker("Increment",0),worker("Acquire",null)),
 frame(0,"Increment",0,0,worker("Write",1),worker("Acquire",null)),
 frame(1,"Wait",0,0,worker("Write",1),worker("Acquire",null))
 ],final_value:0,expected:2,complete:false};
const schedule=[0,1,0,1,0,1];
test("distinguish completed lost increment from incomplete locked schedule",()=>{
 const a=observeSynchronization(unlocked,schedule,false,1,0),b=observeSynchronization(locked,schedule,true,1,0);
 assert.equal(a.outcome,"differs");assert.equal(a.prefix[5].completed,2);assert.equal(b.outcome,"incomplete");assert.equal(b.waits,3);
 for(const change of [t=>t.expected=1,t=>t.frames[0].processor=1,t=>t.frames[2].shared=1,t=>t.frames[4].owner=1,t=>t.frames[5].workers[0].remaining=1,t=>t.complete=false]){
 const t=JSON.parse(JSON.stringify(unlocked));change(t);assert.equal(observeSynchronization(t,schedule,false,1,0),null);
 }
 const bad=JSON.parse(JSON.stringify(locked));bad.frames[1].owner=1;assert.equal(observeSynchronization(bad,schedule,true,1,0),null);
});
const line=(state,address,value)=>({state,address,value});
const zero=Array(16).fill(0),seven=[7,...Array(15).fill(0)];
const requests=[{kind:"write",cpu:0,address:0,value:7},{kind:"read",cpu:1,address:0}];
const msi={frames:[
 {bus:"ReadExclusive",value:7,lines:[line("Modified",0,7),line("Invalid",null,0)],ram:zero,writebacks:[],invalidated:false},
 {bus:"Read",value:7,lines:[line("Shared",0,7),line("Shared",0,7)],ram:seven,writebacks:[0],invalidated:false}
 ]};
test("distinguish modified stale RAM from shared current RAM",()=>{
 const o=observeCoherence(msi,requests);
 assert.deepEqual(o.prefix[0],{busTransactions:1,writebacks:0,invalidations:0,stale:[0]});
 assert.deepEqual(o.prefix[1],{busTransactions:2,writebacks:1,invalidations:0,stale:[]});
 for(const change of [t=>t.frames[1].value=8,t=>t.frames[1].writebacks=[],t=>t.frames[1].ram[0]=0,t=>t.frames[0].lines[0].value=9]){
 const t=JSON.parse(JSON.stringify(msi));change(t);assert.equal(observeCoherence(t,requests),null);
 }
});

test("completed locked trace preserves mutual exclusion and modulo-65536 wrap",()=>{
 const schedule=[0,0,0,0,0,1,1,1,1,1],a=worker("Acquire",null),b=worker("Acquire",null),done0=worker("Done",0,0);
 const t={frames:[
 frame(0,"Acquire",65535,0,worker("Read",null),b),
 frame(0,"Read",65535,0,worker("Increment",65535),b),
 frame(0,"Increment",65535,0,worker("Write",0),b),
 frame(0,"Write",0,0,worker("Release",0),b),
 frame(0,"Release",0,null,done0,b),
 frame(1,"Acquire",0,1,done0,worker("Read",null)),
 frame(1,"Read",0,1,done0,worker("Increment",0)),
 frame(1,"Increment",0,1,done0,worker("Write",1)),
 frame(1,"Write",1,1,done0,worker("Release",1)),
 frame(1,"Release",1,null,done0,worker("Done",1,0))
 ],final_value:1,expected:1,complete:true};
 const o=observeSynchronization(t,schedule,true,1,65535);
 assert.equal(o.outcome,"matches");assert.equal(o.prefix[9].completed,2);assert.equal(o.writes,2);
 for(const change of [x=>x.frames[2].workers[0].local=1,x=>x.frames[1].workers[1].phase="Read",x=>x.frames[3].workers[0].phase="Done",x=>x.frames[4].owner=0]){
 const bad=JSON.parse(JSON.stringify(t));change(bad);assert.equal(observeSynchronization(bad,schedule,true,1,65535),null);
 }
});
test("modified eviction writes back the prior value; reject spurious writeback and invalidation",()=>{
 const q=[requests[0],{kind:"evict",cpu:0}];
 const t={frames:[msi.frames[0],{bus:"Writeback",value:null,lines:[line("Invalid",null,0),line("Invalid",null,0)],ram:seven,writebacks:[0],invalidated:false}]};
 assert.deepEqual(observeCoherence(t,q).prefix[1].stale,[]);
 for(const change of [x=>x.frames[1].writebacks=[0,0],x=>x.frames[1].ram[0]=8,x=>x.frames[0].invalidated=true,x=>x.frames[1].writebacks=[1]]){
 const bad=JSON.parse(JSON.stringify(t));change(bad);assert.equal(observeCoherence(bad,q),null);
 }
});
