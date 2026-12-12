import test from "node:test";
import assert from "node:assert/strict";
import {questions,selectQuestions,grade,readBest} from "../src/chapter-assessment.js";
test("39 distinct bilingual items, three per chapter",()=>{
 assert.equal(questions.length,39);assert.equal(new Set(questions.map(q=>q.id)).size,39);
 for(let c=1;c<=13;c++)assert.equal(selectQuestions(c).length,3);
 for(const q of questions){assert.ok(q.en&&q.fa&&q.enWhy&&q.faWhy);assert.equal(q.options.length,4);assert.equal(q.faOptions.length,4);assert.equal(new Set(q.options).size,4);assert.equal(new Set(q.faOptions).size,4);assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4);}
});
test("all 64 answer patterns for each chapter grade exactly",()=>{
 for(let c=1;c<=13;c++){const qs=selectQuestions(c);for(let n=0;n<64;n++){const a=[n&3,(n>>2)&3,(n>>4)&3];assert.equal(grade(qs,a),a.filter((x,i)=>x===qs[i].answer).length);}}
 const all=selectQuestions(0);assert.equal(grade(all,all.map(q=>q.answer)),39);assert.equal(grade(all,all.map(q=>(q.answer+1)%4)),0);
});
test("reject malformed scores or incomplete answers and clamp persisted shape",()=>{
 const qs=selectQuestions(1);for(const a of [null,[],[0,1],[0,1,-1],[0,1,4],[0,1,NaN],[0,1,1.2],new Array(3)])assert.throws(()=>grade(qs,a));
 for(const raw of [null,"{","null","[]","false"])assert.deepEqual(readBest(raw),{});
 assert.deepEqual(readBest('{"0":39,"1":3,"2":4,"3":-1,"4":"2","14":3,"__proto__":9}'),{0:39,1:3});
});
