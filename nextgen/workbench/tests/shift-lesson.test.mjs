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
 assert.equal(Object.keys(shiftLessons).length,4);
});
