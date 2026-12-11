import test from "node:test";
import assert from "node:assert/strict";
import {beginHistory,commitHistory,undoHistory,redoHistory,HISTORY_LIMIT} from "../src/architecture-history.js";
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
test("Atomic snapshot restores all removed links, layout and edge count",()=>{
 const a={parts:["A","B"],links:[["A","B"]],layout:{A:[40,40],B:[290,40]},steps:"4"};
 const b={parts:["A"],links:[],layout:{A:[40,40]},steps:"4"};
 const c={...b,layout:{A:[60,40]},steps:"16"};
 let h=beginHistory(a);h=commitHistory(h,b,equal);h=commitHistory(h,c,equal);
 assert.deepEqual(undoHistory(undoHistory(h)).present,a);assert.deepEqual(redoHistory(undoHistory(h)).present,c);
 assert.deepEqual(a.links,[["A","B"]]);assert.equal(commitHistory(h,{...c},equal),h);
});
test("History cap, redo invalidation and no-op boundary",()=>{
 let h=beginHistory(0);for(let i=1;i<=200;i++)h=commitHistory(h,i,Object.is);
 assert.equal(h.past.length,HISTORY_LIMIT);for(let i=0;i<HISTORY_LIMIT;i++)h=undoHistory(h);assert.equal(h.present,136);assert.equal(undoHistory(h),h);
 h=redoHistory(h);assert.equal(h.present,137);h=commitHistory(h,999,Object.is);assert.equal(h.future.length,0);assert.equal(redoHistory(h),h);
});
test("All 4096 short operation sequences agree with independent history oracle",()=>{
 for(let n=0;n<4096;n++){let h=beginHistory(0),values=[0],i=0;
 for(let j=0;j<6;j++){const action=(n>>(2*j))&3;
 if(action===0){const v=j+1;h=commitHistory(h,v,Object.is);values=values.slice(0,i+1);values.push(v);i++;}
 else if(action===1){h=undoHistory(h);i=Math.max(0,i-1);}
 else if(action===2){h=redoHistory(h);i=Math.min(values.length-1,i+1);}
 else h=commitHistory(h,h.present,Object.is);
 assert.equal(h.present,values[i]);assert.equal(h.past.length,i);assert.equal(h.future.length,values.length-i-1);
 }}
});
