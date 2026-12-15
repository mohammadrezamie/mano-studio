import "./floating-alu.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../src/floating-pipeline.js";
function verify(m,assert){
 let encodings=0,pairs=0;
 const refUnits=w=>{const e=(w>>10)&31,f=w&1023;return e===31?null:(w>=32768?-1:1)*(e?(1024+f)*2**(e-1):f);};
 for(let w=0;w<65536;w++){const d=m.decodeHalf(w),u=refUnits(w);assert(d.units===u,"decode");if(u!==null)assert(m.encodeUnits(u,w>>15).word===w,"roundtrip");encodings++;}
 function reference(op,a,b){
 if(op==="SUB")b^=32768;
 const av=refUnits(a),bv=refUnits(b);
 if(av===null||bv===null){if((av===null&&(a&1023))||(bv===null&&(b&1023))||(av===null&&bv===null&&(a>>15)!==(b>>15)))return 0x7e00;return av===null?a:b;}
 const v=av+bv,sgn=v<0||v===0&&a===0x8000&&b===0x8000?32768:0,x=Math.abs(v);
 if(x>=65520*2**24)return sgn|0x7c00;
 let lo=0,hi=0x7bff;while(lo<hi){const mid=Math.floor((lo+hi+1)/2);if(refUnits(mid)<=x)lo=mid;else hi=mid-1;}
 if(lo===0x7bff)return sgn|lo;
 const dl=x-refUnits(lo),dh=refUnits(lo+1)-x;return sgn|(dl<dh||dl===dh&&lo%2===0?lo:lo+1);
 }
 const hex=w=>w.toString(16).padStart(4,"0");
 const demo=m.runFloating(m.example);assert(demo.rows.length===9&&demo.results.map(x=>x.word).join(",")===[0x3e00,0x3c00,0x3c00,2,0x7c00,0x7e00].join(","),"demo");
 assert(demo.rows[0].compare.exponent===0&&demo.rows[0].compare.shifts[1]===1&&demo.rows[1].align.right===0.5&&demo.rows[2].add.exactUnits===1.5*2**24&&demo.rows[3].round.word===0x3e00,"actual stage alignment");
 let seed=913;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>16;};
 const boundary=[0,0x8000,1,0x8001,0x3ff,0x400,0x3c00,0x3c01,0x1000,0x7bff,0xfbff,0x7c00,0xfc00,0x7d00,0x7e00];
 for(const op of ["ADD","SUB"]){
 const jobs=[];for(const a of boundary)for(const b of boundary)jobs.push([a,b]);
 for(let i=0;i<4096;i++)jobs.push([random(),random()]);
 for(let i=0;i<jobs.length;i+=128){const batch=jobs.slice(i,i+128);const p=m.runFloating(batch.map(([a,b])=>op+" "+hex(a)+" "+hex(b)).join("\n"));assert(p.rows.length===batch.length+3,"pipeline latency");
 for(const [j,[a,b]] of batch.entries()){assert(p.results[j].word===reference(op,a,b)&&p.results[j].job.number===j+1,"independent nearest-even oracle");pairs++;}}
 }
 for(const s of ["","MUL 0000 0000","ADD 0 0000","ADD 0000 FFFFF","SUB 0000 0000 trailing",Array(129).fill("ADD 0000 0000").join("\n")]){let bad=false;try{m.runFloating(s)}catch{bad=true}assert(bad,"invalid source");}
 return {encodings,pairs};
}

test("binary16 encoding and independent nearest-even pipeline oracle",()=>assert.deepEqual(verify(m,(ok,msg)=>assert.ok(ok,msg)),{encodings:65536,pairs:8642}));
