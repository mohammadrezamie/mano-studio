import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../src/cpu-organization.js";
function verify(m,assert){
 let transfers=0,displacements=0,stackEdges=0;
 const words=[1,2,3,4,5,6,7],src=[65535,...words];
 const oracle={0:(x,y)=>x,1:(x,y)=>x+1,2:(x,y)=>x+y,5:(x,y)=>x-y,6:(x,y)=>x-1,8:(x,y)=>x&y,10:(x,y)=>x|y,12:(x,y)=>x^y,14:(x,y)=>65535-x,16:(x,y)=>Math.floor(x/2),24:(x,y)=>x*2};
 for(const op of Object.keys(oracle).map(Number))for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let d=0;d<8;d++){
 const t=m.transfer(words,65535,a,b,d,op),v=(oracle[op](src[a],src[b])+65536)%65536;
 assert(t.output===v&&t.word===(a<<11|b<<8|d<<5|op)&&t.after.every((n,i)=>n===(i===d-1?v:words[i])),"register control");transfers++;
 }
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const mode of ["register","memory"]){let s=m.newStack(mode);
 for(let i=0;i<64;i++){const t=m.stackStep(s,"push",100+i);assert(t.address===(mode==="register"?(i+1)%64:0x43f-i),"push address");s=t.state;stackEdges++;}
 let failed=false;try{m.stackStep(s,"push",1)}catch{failed=true}assert(failed&&s.depth===64,"overflow");
 for(let i=63;i>=0;i--){const t=m.stackStep(s,"pop");assert(t.value===100+i&&t.address===(mode==="register"?(i+1)%64:0x43f-i),"LIFO");s=t.state;stackEdges++;}
 failed=false;try{m.stackStep(s,"pop")}catch{failed=true}assert(failed&&s.depth===0,"underflow");}
 const mem=new Map([[256,512],[512,43981],[65535,9]]);
 const rows=[["implied",0,0,0,null,null,0,[]],["immediate",256,0,0,null,256,0,[]],["register",0,256,0,null,256,256,[]],["register_indirect",0,256,0,256,512,256,[[256,512]]],["auto_increment",0,65535,0,65535,9,0,[[65535,9]]],["auto_decrement",0,0,0,65535,9,65535,[[65535,9]]],["direct",256,0,0,256,512,0,[[256,512]]],["indirect",256,0,0,512,43981,0,[[256,512],[512,43981]]],["relative",65535,0,0,65535,9,0,[[65535,9]]],["indexed",1,65535,0,0,0,65535,[[0,0]]],["base",65534,514,0,512,43981,514,[[512,43981]]]];
 for(const [mode,f,r,pc,ea,operand,after,reads] of rows)assert(eq(m.resolveAddress(mode,f,r,pc,mem),{ea,operand,after,reads}),"address literal "+mode);
 const empty=new Map();for(const mode of ["relative","indexed","base"])for(let f=0;f<65536;f++){assert(m.resolveAddress(mode,f,65534,65534,empty).ea===(65534+f)%65536,"displacement");displacements++;}
 for(const fn of [()=>m.parseMemory("0001:2\\n0001:3".replace("\\n","\n")),()=>m.parseHex("10000"),()=>m.transfer(words,0,0,0,1,31),()=>m.resolveAddress("invalid",0,0,0,mem)]){let failed=false;try{fn()}catch{failed=true}assert(failed,"invalid input");}
 return {transfers,displacements,stackEdges,addressModes:rows.length};
}

test("Chapter 8 legacy-compatible functional models",()=>assert.deepEqual(verify(m,(ok,msg)=>assert.ok(ok,msg)),{transfers:5632,displacements:196608,stackEdges:256,addressModes:11}));
