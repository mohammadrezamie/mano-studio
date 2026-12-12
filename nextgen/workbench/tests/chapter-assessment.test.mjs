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

// Independent expected answers: review against the underlying arithmetic and architecture, not grade's key.
const expected = {
  "xor": "0",
  "demorgan": "NOT A OR NOT B",
  "kmap": "8",
  "mux": "1",
  "decoder": "8",
  "counter": "0",
  "twos": "−8",
  "radix": "42",
  "parity": "1",
  "swap": "A=7, B=2",
  "carry": "AC=0000, E=1",
  "shift": "0100",
  "fetch": "AR←PC",
  "indirect": "0300",
  "memory": "4096",
  "org": "101",
  "sta": "5",
  "bsa": "201",
  "store": "Microinstructions",
  "car": "8",
  "branch": "5",
  "stack": "B",
  "indexed": "106",
  "alu": "0F",
  "ideal": "8",
  "raw": "RAW",
  "vector": "[4,6]",
  "overflow": "1",
  "booth": "A←A−M",
  "division": "Q=3,R=1",
  "fifo": "3",
  "dma": "3",
  "flag": "FGI",
  "cache": "Evicted",
  "page": "3",
  "cam": "Content / key",
  "race": "1",
  "bus": "1",
  "msi": "S"
};
test("each reviewed question agrees with the independent answer oracle",()=>{
 assert.equal(Object.keys(expected).length,questions.length);
 for(const q of questions)assert.equal(q.options[q.answer],expected[q.id],q.id);
});
test("Persian stems preserve the decoder and multiplexer tasks",()=>{
 const decoder=questions.find(q=>q.id==="decoder"),mux=questions.find(q=>q.id==="mux");
 assert.match(decoder.fa,/دیکودر/);assert.doesNotMatch(decoder.fa,/مالتی/);
 for(const input of ["A=0","B=1","S=1"])assert.ok(mux.fa.includes(input));
 assert.equal(new Set(questions.map(q=>q.fa)).size,questions.length);
});
test("preserving the low nibble makes the AND-mask answer unique for every byte",()=>{
 const q=questions.find(q=>q.id==="alu");
 const valid=q.options.filter(mask=>Array.from({length:256},(_,word)=>word).every(word=>(word&parseInt(mask,16))===word%16));
 assert.deepEqual(valid,["0F"]);
});
