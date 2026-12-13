import test from "node:test";
import assert from "node:assert/strict";
import {inspectFabricTrace,fabricComparison} from "../src/fabric-observation.js";
const requests=[{master:0,address:0,write:7},{master:1,address:16,write:9}];
const transfer=(q,old=0)=>({...q,bank:Math.floor(q.address/16),old,value:q.write??old});
const frame=(pending,waiting,transfers)=>({pending,waiting,transfers,priority:[0,0,0,0]});
const ram=Array(64).fill(0);ram[0]=7;ram[16]=9;
const bus={frames:[frame([1,1,0,0],[1],[transfer(requests[0])]),frame([0,1,0,0],[],[transfer(requests[1])])],ram,served:[1,1,0,0],waited:[0,1,0,0]};
const crossbar={frames:[frame([1,1,0,0],[],requests.map(q=>transfer(q)))],ram,served:[1,1,0,0],waited:[0,0,0,0]};
test("observed independent banks complete in one crossbar cycle, two bus cycles",()=>{
 const a=inspectFabricTrace(bus,requests,"bus"),b=inspectFabricTrace(crossbar,requests,"crossbar");
 assert.deepEqual(a.prefix[0],{served:[1,0,0,0],waited:[0,1,0,0],granted:1,busyBanks:1});
 assert.deepEqual(b.prefix[0],{served:[1,1,0,0],waited:[0,0,0,0],granted:2,busyBanks:2});
 assert.deepEqual(fabricComparison(a,b),{busCycles:2,crossbarCycles:1,cycleDelta:1,busTransfersPerCycle:1,crossbarTransfersPerCycle:2});
});
test("reject unrelated requests, corrupted memory, counters and impossible grants",()=>{
 for(const change of [
  t=>t.frames[0].pending[0]=0,t=>t.frames[0].waiting=[],t=>t.frames[0].waiting=[1,1],t=>t.frames[0].transfers[0].address=1,t=>t.frames[0].transfers[0].old=9,t=>t.frames[0].transfers[0].value=9,t=>t.frames[0].transfers[0].write=9,t=>t.ram[0]=9,t=>t.served[0]=0,t=>t.waited[1]=0,t=>t.frames.pop()
 ]){const t=JSON.parse(JSON.stringify(bus));change(t);assert.equal(inspectFabricTrace(t,requests,"bus"),null);}
 assert.equal(inspectFabricTrace(crossbar,requests,"bus"),null);
 assert.equal(inspectFabricTrace(bus,requests.slice(1),"bus"),null);
});
test("same-bank conflicts and per-master FIFO preserve actual read order",()=>{
 const q=[{master:0,address:0,write:7},{master:0,address:0,write:null},{master:1,address:0,write:9}];
 const end=Array(64).fill(0);end[0]=9;
 const t={frames:[frame([2,1,0,0],[1],[transfer(q[0])]),frame([1,1,0,0],[1],[transfer(q[1],7)]),frame([0,1,0,0],[],[transfer(q[2],7)])],ram:end,served:[2,1,0,0],waited:[0,2,0,0]};
 assert.equal(inspectFabricTrace(t,q,"crossbar").cycles,3);
 const bad=JSON.parse(JSON.stringify(t));bad.frames[0].transfers.push(transfer(q[2]));bad.frames[0].waiting=[];
 assert.equal(inspectFabricTrace(bad,q,"crossbar"),null);
 const swapped=JSON.parse(JSON.stringify(t));swapped.frames[0].transfers[0]=transfer(q[1]);assert.equal(inspectFabricTrace(swapped,q,"bus"),null);
});
