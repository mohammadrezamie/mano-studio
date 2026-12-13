import test from "node:test";
import assert from "node:assert/strict";
import {validateWordAudit,auditPage} from "../src/word-audit.js";
const word=(word,data=false)=>({word,data});
const listing={program:false,provided_rtl:true,matches:false,expected_entry:null,actual_entry:null,omitted_data:1,omitted_layout:true,rows:[{key:1,expected:word(0x7800),actual:word(0x7800)},{key:2,expected:word(0x7020),actual:word(0x7001)}]};
test("Native status is independently checked with exact words and scope",()=>{
 const a=validateWordAudit(listing,false,true);assert.ok(a);assert.equal(a.changed,1);assert.equal(a.expected_count,2);assert.equal(a.actual_count,2);
 assert.equal(auditPage(a.rows,true,0).rows[0].key,2);
 for(const bad of [{...listing,matches:true},{...listing,provided_rtl:false},{...listing,expected_entry:0},{...listing,rows:[{key:2,expected:word(1),actual:word(2)}]},{...listing,rows:[{key:1,expected:word(65536),actual:word(2)}]},{...listing,rows:[{key:1,expected:word(1,true),actual:word(2)}]}])assert.equal(validateWordAudit(bad,false,true),null);
});
test("Full-program entry, allocated address and data kind cannot be ignored",()=>{
 const a={program:true,provided_rtl:false,matches:false,expected_entry:256,actual_entry:256,omitted_data:0,omitted_layout:false,rows:[{key:256,expected:word(0x7800),actual:word(0x7800)},{key:768,expected:word(5,true),actual:word(5,false)}]};
 const result=validateWordAudit(a,true,false);assert.ok(result);assert.equal(result.changed,1);
 for(const bad of [{...a,matches:true},{...a,actual_entry:0},{...a,omitted_data:1},{...a,rows:[...a.rows,a.rows[0]]}])assert.equal(validateWordAudit(bad,true,false),null);
 const shifted={...a,expected_entry:256,actual_entry:512,rows:[{key:256,expected:word(0x7800),actual:null},{key:512,expected:null,actual:word(0x7800)}]};
 assert.equal(validateWordAudit(shifted,true,false).changed,2);
});
test("Every word and page in a maximum-sized listing",()=>{
 const rows=Array.from({length:4096},(_,i)=>({key:i+1,expected:word(i),actual:word(i)}));
 const a=validateWordAudit({...listing,matches:true,rows},false,true);assert.ok(a);assert.equal(a.changed,0);
 for(let i=0;i<205;i++){const view=auditPage(a.rows,false,i);assert.ok(view.rows.length<=20);assert.equal(view.rows[0].key,20*i+1);}
 assert.equal(auditPage(a.rows,true,0).count,0);
 for(let i=0;i<4096;i++){assert.equal(a.rows[i].expected.word,i);assert.equal(a.rows[i].same,true);}
});

test("Sequence sides cannot contain holes; entry-only differences remain differences",()=>{
 const hole={...listing,rows:[{key:1,expected:null,actual:word(1)},{key:2,expected:word(2),actual:word(2)}]};
 assert.equal(validateWordAudit(hole,false,true),null);
 const rows=[{key:256,expected:word(0x7800),actual:word(0x7800)},{key:512,expected:word(0x7001),actual:word(0x7001)}];
 const a=validateWordAudit({program:true,provided_rtl:true,matches:false,expected_entry:256,actual_entry:512,omitted_data:0,omitted_layout:false,rows},true,true);
 assert.ok(a);assert.equal(a.changed,0);assert.equal(a.matches,false);
});
