import test from "node:test";
import assert from "node:assert/strict";
import {validateMicroTrace} from "../src/microprogram-trace.js";
function verify(assert,validate){
 const start={car:0,sbr:31,ac:7,dr:5,ar:9,pc:2047},after={...start,car:1,ac:5,dr:7},last={...after,car:2,dr:8,pc:0};
 const control=[[0,0x94001],[1,0xFA802]],memory=[[9,3]],watch=[9,10];
 const trace={frames:[{word:0x94001,fields:[4,5,0,0,0,1],before:start,after,condition:true,next:"AD",candidates:[1,1,31,0],read:null,write:null},{word:0xFA802,fields:[7,6,5,0,0,2],before:after,after:last,condition:true,next:"AD",candidates:[2,2,31,0],read:null,write:[9,3,7]}],final_registers:last,watched:[[9,7],[10,0]],stop:"UNINITIALIZED_CONTROL"};
 const run=t=>validate(t,control,memory,start,3,watch);
 assert(run(trace),"literal swap/write/wrap trace");
 const mutations=[t=>t.frames[0].after.ac=7,t=>t.frames[0].condition=false,t=>t.frames[0].next="CAR+1",t=>t.frames[0].candidates[3]=4,t=>t.frames[0].fields[1]=0,t=>t.frames[0].read=[9,3],t=>t.frames[1].write[1]=2,t=>t.frames[1].write[2]=8,t=>t.frames[1].after.dr=6,t=>t.frames[1].after.pc=2047,t=>t.frames[1].after.sbr=0,t=>t.watched[0][1]=3,t=>t.watched[1][1]=1,t=>t.final_registers.ac=12,t=>t.stop="STEP_LIMIT",t=>t.frames.pop(),t=>t.frames[0].read=undefined,t=>t.frames[0].candidates.push(0),t=>t.frames[0]=null,t=>t.watched[0].push(0)];
 for(const change of mutations){const t=JSON.parse(JSON.stringify(trace));change(t);assert(!run(t),"corrupt trace must fail");}
 let branches=0;
 for(const car of [0,63,127])for(const ac of [0,1,32768,65535])for(const dr of [0,2048,30720,32768,65535])for(let cd=0;cd<4;cd++)for(let br=0;br<4;br++){
  const before={car,sbr:31,ac,dr,ar:0,pc:0},word=cd*512+br*128+22;
  const condition=cd===0||cd===1&&dr>=32768||cd===2&&ac>=32768||cd===3&&ac===0;
  const seq=car===127?0:car+1,map=(dr&0x7800)>>>9,next=br===2?"SBR":br===3?"MAP":condition?"AD":"CAR+1";
  const after={...before,car:next==="SBR"?31:next==="MAP"?map:next==="AD"?22:seq,sbr:br===1&&condition?seq:31};
  const frame={word,fields:[0,0,0,cd,br,22],before,after,condition,next,candidates:[seq,22,31,map],read:null,write:null};
  assert(validate({frames:[frame],final_registers:after,watched:[],stop:"STEP_LIMIT"},[[car,word]],[],before,1,[]),"branch oracle");branches++;
 }
 const b={car:0,sbr:0,ac:0,dr:123,ar:5,pc:0},a={...b,car:8,ac:123,dr:0};
 const f={word:0x94608,fields:[4,5,0,3,0,8],before:b,after:a,condition:true,next:"AD",candidates:[1,8,0,0],read:null,write:null};
 assert(validate({frames:[f],final_registers:a,watched:[],stop:"STEP_LIMIT"},[[0,f.word]],[],b,1,[]),"pre-edge zero condition");
 return {branches,mutations:mutations.length,literal:2};
}
test("literal edge replay, corrupt traces and branch oracle",()=>{assert.deepEqual(verify((ok,msg)=>assert.ok(ok,msg),validateMicroTrace),{branches:960,mutations:20,literal:2});});
