import test from "node:test";
import assert from "node:assert/strict";
import {validateWordAudit,auditPage,auditBits,formatWordAuditReport,parseAuditKey,auditLocate,auditDifferenceSummary,auditDifferenceTarget} from "../src/word-audit.js";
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

test("Exact 16-bit difference masks and bit order, independent of data kind",()=>{
 for(let value=0;value<=65535;value+=257){
  for(let bit=0;bit<16;bit++){
   const row={key:1,expected:word(value),actual:word(value^(1<<bit)),same:false};
   const b=auditBits(row);
   assert.equal(b.mask,1<<bit);assert.equal(b.bits.length,1);assert.equal(b.bits[0],bit);assert.equal(b.kind,"word");
  }
 }
 const all=auditBits({key:1,expected:word(0),actual:word(65535),same:false});assert.equal(all.mask,65535);assert.equal(all.bits.join(","),"15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0");
 const kind=auditBits({key:1,expected:word(1,true),actual:word(1,false),same:false});assert.equal(kind.kind,"kind");assert.equal(kind.mask,0);assert.equal(kind.dataKindChanged,true);
 assert.equal(auditBits({key:1,expected:null,actual:word(1),same:false}).kind,"added");
 assert.equal(auditBits({key:1,expected:word(1),actual:null,same:false}).mask,null);
});

test("Export is deterministic, complete and explicitly scoped, even for entry-only differences",()=>{
 const a=validateWordAudit(listing,false,true);
 const j=JSON.parse(formatWordAuditReport(a,false,"json"));
 assert.equal(j.format,"mano-machine-word-audit");assert.equal(j.scope,"instruction-listing");assert.equal(j.method,"displayed-rtl-recompiled");
 assert.equal(j.omitted_data,1);assert.equal(j.omitted_layout,true);assert.equal(j.rows.length,2);assert.equal(j.rows[1].xor,"0021");
 for(const k of ["original_forward_rtl_semantics_proven","cpu_execution_equivalence_proven","timing_equivalence_proven","interrupt_equivalence_proven"])assert.equal(j[k],false);
 const csv=formatWordAuditReport(a,false,"csv");assert.equal(csv.trimEnd().split("\r\n").length,3);assert.match(csv,/7020,false,7001,false,false,word,0021,5 0,false/);
 const rows=[{key:256,expected:word(0x7800),actual:word(0x7800)},{key:512,expected:word(0x7001),actual:word(0x7001)}];
 const b=validateWordAudit({program:true,provided_rtl:false,matches:false,expected_entry:256,actual_entry:512,omitted_data:0,omitted_layout:false,rows},true,false);
 const q=JSON.parse(formatWordAuditReport(b,true,"json"));assert.equal(q.matches,false);assert.equal(q.different_rows,0);assert.equal(q.expected_entry,"100");assert.equal(q.actual_entry,"200");assert.equal(q.guided_sequence,true);
 const max=validateWordAudit({...listing,matches:true,rows:Array.from({length:4096},(_,i)=>({key:i+1,expected:word(i),actual:word(i)}))},false,true);
 assert.equal(JSON.parse(formatWordAuditReport(max,false,"json")).rows.length,4096);assert.equal(formatWordAuditReport(max,false,"csv").trimEnd().split("\r\n").length,4097);
 assert.throws(()=>formatWordAuditReport({...a,matches:true},false,"json"));
});

test("Worst-case 4096-row audit reports remain inside dedicated four MiB file limit",()=>{
 const rows=Array.from({length:4096},(_,i)=>({key:i+1,expected:word(0),actual:word(65535)}));
 const a=validateWordAudit({...listing,matches:false,rows},false,true);assert.ok(a);
 for(const format of ["json","csv"])for(const evidence of ["current","earlier-verified"])assert.ok(new TextEncoder().encode(formatWordAuditReport(a,true,format,evidence)).length<4*1024*1024);
});

test("Exact decimal row and hex address input, including Persian and Arabic digits",()=>{
 for(let n=0;n<4096;n++){
  assert.equal(parseAuditKey(n.toString(16),true),n);
  assert.equal(parseAuditKey("0x"+n.toString(16).toUpperCase(),true),n);
  assert.equal(parseAuditKey(String(n+1),false),n+1);
 }
 for(const [input,program,value] of [["۴۰۹۶",false,4096],["١٢٣",false,123],["۰xFf",true,255],[" ۰۰۰ ",true,0],["0000",true,null],["12junk",true,null],["0x",true,null],["1g",true,null],["0",false,null],["4097",false,null],["1000",true,null],["1.2",false,null],["0x12",false,null],["-1",true,null],["1 2",true,null],["+",false,null],["".padEnd(33,"0"),false,null]])assert.equal(parseAuditKey(input,program),value);
});
test("Navigation crosses page boundaries, respects filters, and never invents sparse addresses",()=>{
 const rows=Array.from({length:4096},(_,i)=>({key:i,expected:word(i),actual:word(i%3===0?i^1:i),same:i%3!==0}));
 for(let i=0;i<4096;i++){
  assert.deepEqual(auditLocate(rows,i,false),{key:i,page:Math.floor(i/20)});
  assert.deepEqual(auditLocate(rows,i,true),i%3===0?{key:i,page:Math.floor(i/60)}:null);
 }
 const sparse=[rows[0],rows[60],rows[4095]];
 assert.equal(auditLocate(sparse,1,false),null);
 assert.equal(auditDifferenceTarget(sparse,null,"first"),0);
 assert.equal(auditDifferenceTarget(sparse,0,"previous"),null);
 assert.equal(auditDifferenceTarget(sparse,0,"next"),60);
 assert.equal(auditDifferenceTarget(sparse,59,"previous"),0);
 assert.equal(auditDifferenceTarget(sparse,60,"last"),4095);
 assert.equal(auditDifferenceTarget(sparse,4095,"next"),null);
 assert.equal(auditDifferenceTarget([],null,"last"),null);
});
test("Primary difference categories are exhaustive, disjoint and do not alter report bytes",()=>{
 const rows=[{key:0,expected:word(1),actual:word(1)},{key:1,expected:word(1),actual:word(2,true)},{key:2,expected:word(1),actual:word(1,true)},{key:3,expected:null,actual:word(3)},{key:4,expected:word(4),actual:null}];
 const a=validateWordAudit({program:true,provided_rtl:true,matches:false,expected_entry:0,actual_entry:0,omitted_data:0,omitted_layout:false,rows},true,true);
 const report=formatWordAuditReport(a,false,"json");
 assert.deepEqual(auditDifferenceSummary(a.rows),{equal:1,word:1,kind:1,added:1,missing:1});
 assert.equal(auditDifferenceTarget(a.rows,2,"next"),3);
 assert.equal(formatWordAuditReport(a,false,"json"),report);
});

test("Only a report from an interrupted recheck marks earlier evidence in both export formats",()=>{
 const a=validateWordAudit({program:false,provided_rtl:false,matches:true,expected_entry:null,actual_entry:null,omitted_data:0,omitted_layout:false,rows:[{key:1,expected:{word:0x7001,data:false},actual:{word:0x7001,data:false}}]},false,false);
 const current=JSON.parse(formatWordAuditReport(a,false,"json"));
 const earlier=JSON.parse(formatWordAuditReport(a,false,"json","earlier-verified"));
 assert.equal(current.version,1);assert.equal(current.evidence_state,undefined);
 assert.equal(earlier.version,2);assert.equal(earlier.evidence_state,"earlier-verified");
 assert.deepEqual(earlier.rows,current.rows);
 assert.equal(earlier.matches,true);assert.equal(earlier.original_forward_rtl_semantics_proven,false);
 const currentCsv=formatWordAuditReport(a,false,"csv");
 const earlierCsv=formatWordAuditReport(a,false,"csv","earlier-verified");
 const [header,row]=currentCsv.trimEnd().split("\r\n");
 assert.equal(earlierCsv,header+",report_version,evidence_state\r\n"+row+",2,earlier-verified\r\n");
 assert.throws(()=>formatWordAuditReport(a,false,"csv","pending"));
});
