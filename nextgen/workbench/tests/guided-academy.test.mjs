import "./data-code-lesson.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../src/guided-academy.js";
function verify(m,assert){
 const expected=["1","1","0","0","-128","255","9,2","0001,1","100","BEEF","102","201,101","9","13","FFFF,0000","043F","8","1","0,1","4,1","12","1","4,3","1","1","2"];
 const routeSet=new Set(["academy-logic","sequential","academy-representation","rtl","cpu","academy-micro","academy-cpu-organization","academy-pipeline","academy-arithmetic","academy-io","academy-cache","academy-multiprocessor"]);
 const all=m.units.flatMap(u=>u.questions);
 assert(m.units.length===13&&all.length===26&&new Set(all.map(x=>x.id)).size===26,"coverage");let cases=0,progress=[];
 for(const [i,u] of m.units.entries()){assert(u.chapter===i+1&&routeSet.has(u.route)&&u.prereqEn&&u.prereqFa&&u.conceptEn&&u.conceptFa&&u.taskEn&&u.taskFa&&u.gaps,"unit metadata");}
 for(const [i,q] of all.entries()){assert(q.options[q.answer]===expected[i]&&q.en&&q.fa&&q.enWhy&&q.faWhy&&new Set(q.options).size===q.options.length,"independent literal key");for(let j=0;j<q.options.length;j++){const result=m.recordPrediction([],q.id,j);assert(result.correct===(q.options[j]===expected[i])&&result.progress.length===Number(result.correct),"answer gate");cases++;}progress=m.recordPrediction(progress,q.id,q.answer).progress;}
 assert(progress.length===26&&m.filterUnits("",progress,true).length===0&&m.filterUnits("pipeline",[],false).some(u=>u.chapter===9)&&m.filterUnits("پشته",[],false).some(u=>u.chapter===8),"filter");
 assert(m.readProgress(JSON.stringify([all[0].id,all[0].id,"unknown",7])).length===1,"storage sanitation");
 for(const bad of ["{","null","{}",'"foo"'])assert(m.readProgress(bad).length===0,"malformed storage");
 assert(m.recordPrediction(progress,all[0].id,0).progress.length===26,"wrong retry does not remove prior progress");
 let invalid=false;try{m.recordPrediction([],"unknown",0)}catch{invalid=true}assert(invalid,"unknown answer");
 return {chapters:m.units.length,predictions:all.length,cases};
}

test("guided curriculum answer and storage contracts",()=>assert.deepEqual(verify(m,(ok,msg)=>assert.ok(ok,msg)),{chapters:13,predictions:26,cases:78}));
