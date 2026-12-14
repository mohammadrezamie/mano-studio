import test from "node:test";
import assert from "node:assert/strict";
import {sourceScalarSpan,physicalRows,rowSpan,validateOrigins,indexOrigins,filterOrigins,originPage,originCoverage,originAnchorPage,filterOriginGaps} from "../src/translation-origins.js";
test("Physical source rows preserve mixed CRLF, Unicode and BOM offsets",()=>{
 const text="\uFEFF# فارسی 🔬\r\nAC ← 0\rAC ← AC + 1\n";
 assert.deepEqual(physicalRows(text),["\uFEFF# فارسی 🔬","AC ← 0","AC ← AC + 1",""]);
 assert.equal(text.slice(...Object.values(rowSpan(text,2))),"AC ← 0");
 assert.equal(text.slice(...Object.values(rowSpan(text,2,3))),"AC ← 0\rAC ← AC + 1");
 assert.deepEqual(rowSpan(text,4),{start:text.length,end:text.length});
 for(const [a,b] of [[0,1],[2,1],[1,5],[1.5,2],[Infinity,Infinity]])assert.equal(rowSpan(text,a,b),null);
});
test("Guided repeated anchors and exact reverse ranges with unmapped notes",()=>{
 const raw=[[2,1,1],[2,2,2],[4,4,5]];
 const source="# note\nAC ← 1\n\nHLT",output="CLA\nINC\n\n# HLT\nS ← 0\n\n# note";
 const rows=validateOrigins(raw,[2,2,4],source,output);
 assert.ok(rows);assert.deepEqual(rows[2],{ordinal:3,line:4,first:4,last:5});
 const index=indexOrigins(rows,source,output);
 assert.deepEqual(filterOrigins(index,"s:2").map(r=>r.ordinal),[1,2]);
 assert.deepEqual(filterOrigins(index,"o:5").map(r=>r.ordinal),[3]);
 assert.equal(filterOrigins(index,"o:7").length,0);
 assert.equal(filterOrigins(index,"hlt").length,1);
 assert.equal(filterOrigins(index,"   ").length,3);
 for(const malformed of [null,[],[[2,1,1],[2,1,2],[4,4,5]],[[2,1,1],[2,2,2],[4,4,8]],[[3,1,1],[2,2,2],[4,4,5]],[[2,1,1],[2,2,2],[4,3,5]],[[2,1,1],[2,2,2],[4,5,4]],[[2,1,1],[2,2,2],[4,4,5,6]],[[2,1,1],[2,2,2],[4,4,"5"]]])assert.equal(validateOrigins(malformed,[2,2,4],source,output),null);
});
test("Large origin listings render bounded pages and deterministic search",()=>{
 const source=Array.from({length:4096},(_,i)=>"LDA "+i.toString(16)).join("\n");
 const output=Array.from({length:4096},(_,i)=>"# "+i+"\nAC ← DR").join("\n\n");
 const raw=Array.from({length:4096},(_,i)=>[i+1,3*i+1,3*i+2]);
 const rows=validateOrigins(raw,raw.map(r=>r[0]),source,output);assert.ok(rows);
 const indexed=indexOrigins(rows,source,output);
 for(let i=0;i<205;i++){
  const page=originPage(indexed,i);assert.ok(page.rows.length<=20);
  assert.equal(page.rows[0].ordinal,i*20+1);
 }
 for(let i=1;i<=4096;i++){
  assert.equal(filterOrigins(indexed,"s:"+i)[0].ordinal,i);
  assert.equal(filterOrigins(indexed,"o:"+(3*i-1))[0].ordinal,i);
 }
 for(let i=1;i<=180;i++){
  const first=(i*79)%12286+1,last=first+(i*13)%70;
  const local=n=>String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
  const expected=raw.flatMap(([line,a,b])=>Array.from({length:b-a+1},(_,x)=>a+x).some(n=>first<=n&&n<=last)?[line]:[]);
  assert.deepEqual(filterOrigins(indexed,"o:"+local(first)+"–"+local(last)).map(r=>r.ordinal),expected);
 }
 assert.equal(originPage(indexed,999).rows.length,16);
 assert.equal(originPage(indexed,-1).page,0);
 assert.equal(originPage(indexed,0,101),null);
 assert.equal(originPage([],0).pages,1);
});

test("Selection skips no physical row and preserves empty and terminal lines",()=>{
 for(const source of ["","a","a\n","a\r","a\r\n","a\r\nb\r\n\r\nc\n","🔬\rفارسی\n"]){
  const rows=physicalRows(source);
  for(let first=1;first<=rows.length;first++)for(let last=first;last<=rows.length;last++){
   const span=rowSpan(source,first,last);
   assert.ok(span);assert.deepEqual(physicalRows(source.slice(span.start,span.end)),rows.slice(first-1,last));
  }
  assert.equal(rowSpan(source,rows.length+1),null);
 }
});

test("Exact output coverage distinguishes repeated anchors and unassigned gaps",()=>{
 const rows=validateOrigins([[2,2,2],[2,3,3],[5,6,8]],[2,2,5],"# note\nAC ← 1\n\n# note\nHLT","ORG 100\nCLA\nINC\n\n# note\n# HLT\nT0: AR ← PC\nS ← 0\nEND");
 assert.deepEqual(originCoverage(rows,"ORG 100\nCLA\nINC\n\n# note\n# HLT\nT0: AR ← PC\nS ← 0\nEND"),{instructions:3,anchors:2,mapped:5,total:9,unmapped:4,gaps:[{first:1,last:1},{first:4,last:5},{first:9,last:9}]});
 assert.equal(originAnchorPage(rows,3,2),1);assert.equal(originAnchorPage(rows,1,2),0);assert.equal(originAnchorPage(rows,0),null);assert.equal(originAnchorPage(rows,4),null);
});
test("4096 origins and 4095 separator gaps remain bounded and exact",()=>{
 const raw=Array.from({length:4096},(_,i)=>({ordinal:i+1,line:i+1,first:2*i+1,last:2*i+1}));
 const output=Array.from({length:4096},()=> "CLA").join("\n\n");
 const c=originCoverage(raw,output);assert.equal(c.mapped,4096);assert.equal(c.total,8191);assert.equal(c.unmapped,4095);assert.equal(c.gaps.length,4095);
 for(let i=1;i<=4096;i++)assert.equal(originAnchorPage(raw,i),Math.floor((i-1)/20));
 for(let i=0;i<c.gaps.length;i++)assert.deepEqual(c.gaps[i],{first:2*i+2,last:2*i+2});
});

test("Origin search accepts localized coordinates and exact row ranges without changing literal previews",()=>{
 const index=indexOrigins([
  {line:2,ordinal:1,first:1,last:2},
  {line:2,ordinal:2,first:4,last:5},
  {line:5,ordinal:3,first:7,last:9},
 ],"# note\nAC ← ۷\n\n\nHLT","# CLA\nAC ← 0\n\n# INC\nAC ← AC + 1\n\n# HLT\nS ← 0\n# end");
 const result=query=>filterOrigins(index,query).map(row=>row.ordinal);
 assert.deepEqual(result("s:۲"),[1,2]);
 assert.deepEqual(result(" O :  ٢ "),[1]);
 assert.deepEqual(result("o:۲–۴"),[1,2]);
 assert.deepEqual(result("o:٣-٤"),[2]);
 assert.deepEqual(result("s:۲ − ٥"),[1,2,3]);
 assert.deepEqual(result("o:۳"),[]);
 for(const query of ["s:۰","o:٥-٢","s:۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۲","o:۰-5"])assert.deepEqual(result(query),[]);
 assert.deepEqual(result("AC ← ۷"),[1,2]);
 assert.deepEqual(result("AC ← 7"),[]);
});

test("Origin previews do not cut supplementary code points in half",()=>{
 for(const size of [178,179,180]){
  const source="a".repeat(size)+"🔬x";
  const [record]=indexOrigins([{line:1,ordinal:1,first:1,last:1}],source,source);
  const expected="a".repeat(Math.min(size,180))+(size===178?"🔬":"")+"…";
  assert.equal(record.sourcePreview,expected);
  assert.equal(record.outputPreview,expected);
 }
});

test("Scalar diagnostic ranges match an independent Unicode oracle without needing the row suffix",()=>{
 const samples=["","A","🔬","\uFEFF🔬T","\uFEFF\uFEFFfoo", "a\uD800X\uDC00ب","T: آزمون←😀"];
 for(let i=0;i<48;i++)samples.push(Array.from({length:i},(_,j)=>["A","😀","\u0301","\uFEFF","ب","\uD800","\uDC00"][(i+7*j+j*j)%7]).join(""));
 for(const text of samples)for(const line of [1,2]){
  const marker=line===1&&text.startsWith("\uFEFF")?1:0;
  const chars=Array.from(text.slice(marker));
  for(let column=1;column<=chars.length+3;column++){
   const start=marker+chars.slice(0,column-1).join("").length;
   assert.deepEqual(sourceScalarSpan(text,line,column),{start,end:start+(chars[column-1]?.length??0)});
  }
 }
 const large="\uFEFF🔬X"+"آ".repeat(300000);
 assert.deepEqual(sourceScalarSpan(large,1,2),{start:3,end:4});
 assert.deepEqual(sourceScalarSpan(large,1,300003),{start:large.length,end:large.length});
 const document="\uFEFF🔬X\r\n"+Array(100000).fill("RTL").join("\n");
 assert.deepEqual(rowSpan(document,1),{start:0,end:4});
 assert.deepEqual(rowSpan(document,2),{start:6,end:9});
});

test("Literal search checks complete anchors and emitted rows, never unmapped gaps",()=>{
 const prefix=" ".repeat(195);
 const source="# unrelated flag\n"+prefix+"AC ← 0 // class-note İtem ب";
 const output="# CLA\r\n"+prefix+"AC ← 0, SC ← 0\n# unmatched row DATA 2\n# HLT\nS ← 0";
 const rows=validateOrigins([[2,1,2],[2,4,5]],[2,2],source,output);
 assert.ok(rows);
 const index=indexOrigins(rows,source,output);
 const find=q=>filterOrigins(index,q);
 assert.deepEqual(find("class-note").map(r=>r.ordinal),[1,2]);
 assert.deepEqual(find("i\u0307tem ب").map(r=>r.ordinal),[1,2]);
 assert.deepEqual(find("AC ← 0, SC ← 0").map(r=>r.ordinal),[1]);
 assert.equal(find("ac ← 0, sc ← 0")[0].outputMatch?.line,2);
 assert.match(find("ac ← 0, sc ← 0")[0].outputMatch?.preview??"",/AC ← 0, SC ← 0/);
 assert.equal(find("class-note")[0].sourceMatch,true);
 assert.equal(find("unmatched row").length,0);
 assert.equal(find("unrelated flag").length,0);
 assert.equal(find("o:3").length,0);
 assert.equal(find("o:2")[0].outputMatch,undefined);
 assert.ok(index.every(r=>r.sourcePreview.length<=181&&r.outputPreview.length<=181));
 assert.equal(index[0].sourceSearch,index[1].sourceSearch,"guided anchors share one compiled source row");
 const large="🧪".repeat(180000)+" ScientificToken "+"ب".repeat(140000);
 const outputLines=[large,"CLA","ScientificToken again"];
 const long=filterOrigins(indexOrigins([{line:1,ordinal:1,first:1,last:3}],large,outputLines.join("\n")),"scientifictoken")[0];
 assert.equal(long.outputMatch.line,1,"first mapped matching row wins");
 assert.match(long.outputMatch.preview,/ScientificToken/);
 assert.ok(long.outputMatch.preview.length<=182);
 assert.equal(/[\uD800-\uDBFF]…$/u.test(long.outputMatch.preview),false);
 assert.equal(/^…[\uDC00-\uDFFF]/u.test(long.outputMatch.preview),false);
});

test("A large repeated guided anchor is searched once per query",()=>{
 const count=4096,anchor="آ".repeat(220000)+" unique classroom note";
 const rows=Array.from({length:count},(_,i)=>({ordinal:i+1,line:1,first:i+1,last:i+1}));
 const indexed=indexOrigins(rows,anchor,"CLA\n".repeat(count));
 const shared=indexed[0].sourceSearch,folded=shared.folded;
 let reads=0;
 Object.defineProperty(shared,"folded",{get(){reads++;return folded;}});
 assert.equal(filterOrigins(indexed,"absent literal").length,0);
 assert.equal(reads,1);
 reads=0;
 assert.equal(filterOrigins(indexed,"Classroom Note").length,count);
 assert.equal(reads,2,"one lookup and one bounded preview, not one scan per instruction");
});

test("Matched excerpts preserve their original spelling after length-changing case folds",()=>{
 const source="İ".repeat(220)+" 🔬 کلاس مقصد "+ "Z".repeat(70);
 const output="İ".repeat(230)+" 🧪 FinalCaseToken "+ "X".repeat(75);
 const rows=indexOrigins([{line:1,ordinal:1,first:1,last:1}],source,output);
 const [sourceHit]=filterOrigins(rows,"کلاس مقصد");
 const [outputHit]=filterOrigins(rows,"finalcasetoken");
 assert.match(sourceHit.sourceMatchPreview,/🔬 کلاس مقصد/);
 assert.match(outputHit.outputMatch.preview,/🧪 FinalCaseToken/);
 assert.ok(sourceHit.sourceMatchPreview.startsWith("…"));
 assert.ok(outputHit.outputMatch.preview.length<=182);
 const insideExpansion=filterOrigins(indexOrigins([{line:1,ordinal:1,first:1,last:1}],"🧪".repeat(100)+"İtem","CLA"),"\u0307tem")[0];
 assert.match(insideExpansion.sourceMatchPreview,/İtem/);
});


test("Every unmapped range can be paged and located by localized inclusive coordinates",()=>{
 const gaps=Array.from({length:4095},(_,i)=>({first:3*i+2,last:3*i+3}));
 for(let i=0;i<205;i++){
  const page=originPage(gaps,i);assert.ok(page.rows.length<=20);
  assert.deepEqual(page.rows,gaps.slice(i*20,i*20+20));
 }
 for(let i=0;i<gaps.length;i++){
  const gap=gaps[i],fa=String(gap.last).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
  assert.deepEqual(filterOriginGaps(gaps,fa),[gap]);
  assert.deepEqual(filterOriginGaps(gaps,String(gap.first-1)),[]);
 }
 for(let i=0;i<180;i++){
  const first=(i*79)%12286+1,last=first+(i*13)%70;
  assert.deepEqual(filterOriginGaps(gaps,first+"–"+last),gaps.filter(g=>g.last>=first&&g.first<=last));
 }
 assert.equal(filterOriginGaps(gaps," "),gaps);
 for(const q of ["0","۲–۱","-1","1.5","9e3","9007199254740992","s:2","۲-","abc"])assert.deepEqual(filterOriginGaps(gaps,q),[]);
 assert.deepEqual(filterOriginGaps(gaps,"٢–۳"),[gaps[0]]);
 assert.deepEqual(filterOriginGaps([],"2"),[]);
});
