import test from "node:test";
import assert from "node:assert/strict";
import {parseShiftHex,shiftLessonTrace,shiftLessons} from "../src/shift-lesson.js";
test("strict hex and localized digits",()=>{
 for(const [s,n] of [["A003",0xa003],[" fF ",255],["۱۲۳۴",0x1234],["a٢",0xa2]])assert.equal(parseShiftHex(s),n);
 for(const s of ["","0x12","12 3","FFFFF","-1","G","١٢٣٤٥",null,123])assert.equal(parseShiftHex(s),null);
});
test("literal microinstruction states and final carry",()=>{
 assert.deepEqual(shiftLessonTrace(0xa003,1,"left",3),[
  {op:null,ac:0xa003,e:1},{op:"CLE",ac:0xa003,e:0},{op:"CIL",ac:0x4006,e:1},
  {op:"CLE",ac:0x4006,e:0},{op:"CIL",ac:0x800c,e:0},{op:"CLE",ac:0x800c,e:0},{op:"CIL",ac:0x0018,e:1}
 ]);
 assert.deepEqual(shiftLessonTrace(0xa003,1,"right",2).at(-1),{op:"CIR",ac:0x2800,e:1});
 assert.deepEqual(shiftLessonTrace(0xa003,1,"left",0),[{op:null,ac:0xa003,e:1},{op:"CMA",ac:0x5ffc,e:1},{op:"CMA",ac:0xa003,e:1}]);
});
test("every count and direction matches independent unsigned arithmetic across boundary and sampled words",()=>{
 for(const direction of ["left","right"])for(let count=0;count<=16;count++)for(let ac=0;ac<=65535;ac+=257)for(const e of [0,1]){
  const frames=shiftLessonTrace(ac,e,direction,count),actual=frames.at(-1);
  const expected=direction==="left"?(ac*2**count)%65536:Math.floor(ac/2**count);
  const carry=count===0?e:Math.floor(ac/2**(direction==="left"?16-count:count-1))%2;
  assert.equal(actual.ac,expected);assert.equal(actual.e,carry);assert.equal(frames.length,count===0?3:2*count+1);
 }
 for(const v of [[-1,0,"left",0],[65536,0,"right",1],[1,2,"left",0],[1,0,"other",1],[1,0,"left",17],[1,0,"left",0.5]])assert.equal(shiftLessonTrace(...v),null);
 assert.equal(Object.keys(shiftLessons).length,8);
});

test("Signed shift shows only executed SPA/CME steps and preserves the sign",()=>{
 assert.deepEqual(shiftLessonTrace(0x8001,1,"arithmetic",1),[
  {op:null,ac:0x8001,e:1},{op:"CLE",ac:0x8001,e:0},{op:"SPA",ac:0x8001,e:0},
  {op:"CME",ac:0x8001,e:1},{op:"CIR",ac:0xc000,e:1}
 ]);
 assert.deepEqual(shiftLessonTrace(1,1,"arithmetic",1),[
  {op:null,ac:1,e:1},{op:"CLE",ac:1,e:0},{op:"SPA",ac:1,e:0},{op:"CIR",ac:0,e:1}
 ]);
 for(let n=0;n<=16;n++)for(let ac=0;ac<=65535;ac+=257)for(const e of [0,1]){
  const signed=ac>=32768?ac-65536:ac;
  const expected=(Math.floor(signed/2**n)+65536)%65536;
  const trace=shiftLessonTrace(ac,e,"arithmetic",n);
  assert.equal(trace.at(-1).ac,expected);
  assert.equal(trace.at(-1).e,n===0?e:Math.floor(ac/2**(n-1))%2);
  assert.equal(trace.length,n===0?3:1+n*(ac>=32768?4:3));
 }
});


test("Carry rotations move the old E into AC without losing any bit",()=>{
 assert.deepEqual(shiftLessonTrace(0x8001,1,"rotate-left",1),[{op:null,ac:0x8001,e:1},{op:"CIL",ac:3,e:1}]);
 assert.deepEqual(shiftLessonTrace(0x8001,1,"rotate-right",1).at(-1),{op:"CIR",ac:0xc000,e:1});
 for(const d of ["rotate-left","rotate-right"])for(let ac=0;ac<=65535;ac+=257)for(const e of [0,1]){
  const full=shiftLessonTrace(ac,e,d,17);assert.equal(full.length,18);assert.equal(full.at(-1).ac,ac);assert.equal(full.at(-1).e,e);
  assert.equal(shiftLessonTrace(ac,e,d,18),null);
 }
});
