import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {floatingAlu} from "../src/floating-alu.js";
import {decodeHalf,encodeUnits} from "../src/floating-pipeline.js";

const modes=["nearest","zero","up","down"];
test("All finite half encodings retain identity and agree with independent add/sub pipeline",()=>{
 for(let w=0;w<65536;w++){
  const x=decodeHalf(w);if(x.units===null)continue;
  for(const mode of modes){
   assert.equal(floatingAlu("MUL",w,0x3c00,mode).word,w);
   assert.equal(floatingAlu("DIV",w,0x3c00,mode).word,w);
  }
  for(const b of [1,0x3c00,0x7bff]){
   const u=decodeHalf(b).units;
   assert.equal(floatingAlu("ADD",w,b,"nearest").word,encodeUnits(x.units+u).word);
   assert.equal(floatingAlu("SUB",w,b,"nearest").word,encodeUnits(x.units-u).word);
  }
 }
});
test("Exact rational directed bounds, ties, special values and invalid input",()=>{
 const cases=[
 ["MUL",1,0x3800,"nearest",0,"rounded-to-zero"],["MUL",1,0x3800,"up",1,"rounded"],
 ["MUL",0x8001,0x3800,"down",0x8001,"rounded"],["MUL",0x7bff,0x4000,"nearest",0x7c00,"overflow-to-infinity"],
 ["MUL",0x7bff,0x4000,"zero",0x7bff,"above-finite-range"],
 ["DIV",0x3c00,0,"nearest",0x7c00,"divide-by-zero"],["DIV",0,0,"nearest",0x7e00,"invalid"],
 ["MUL",0,0x7c00,"nearest",0x7e00,"invalid"],["SUB",0x3c00,0x3c00,"down",0x8000,"exact"],
 ["ADD",0x8000,0x8000,"up",0x8000,"exact"],["DIV",0xbc00,0x7c00,"nearest",0x8000,"exact"],
 ["ADD",0x3c00,0x1000,"nearest",0x3c00,"rounded"],["ADD",0x3c00,0x1000,"up",0x3c01,"rounded"],
 ["DIV",0x3c00,0x4200,"nearest",0x3555,"rounded"],["DIV",0x3c00,0x4200,"up",0x3556,"rounded"],
 ["ADD",0x7c00,0xfc00,"nearest",0x7e00,"invalid"],["SUB",0x7c00,0x7c00,"nearest",0x7e00,"invalid"],
 ["ADD",0x7c01,0,"nearest",0x7e00,"nan"],["DIV",0xfc00,0,"nearest",0xfc00,"infinity"]];
 for(const [op,a,b,m,w,status] of cases){
  const q=floatingAlu(op,a,b,m);assert.equal(q.word,w);assert.equal(q.status,status);
 }
 assert.deepEqual(floatingAlu("DIV",0x3c00,0x4200,"nearest").exact,{numerator:"1",denominator:"3"});
 assert.equal(floatingAlu("MUL",1,0x3800,"nearest").rounding.tie,true);
 // Use exact rational inequalities rather than the implementation's search algorithm.
 for(let i=0;i<4096;i++){
  const a=(i*7919+123)&65535,b=(i*3571+321)&65535;
  const x=decodeHalf(a),y=decodeHalf(b);
  if(x.units===null||y.units===null||x.units===0||y.units===0)continue;
  for(const op of ["MUL","DIV"]){
   const num=op==="MUL"?BigInt(x.units)*BigInt(y.units):BigInt(x.units);
   const den=op==="MUL"?1n<<48n:BigInt(y.units);
   for(const mode of modes){
    const q=floatingAlu(op,a,b,mode),v=decodeHalf(q.word);
    const n=BigInt(q.exact.numerator),d=BigInt(q.exact.denominator);
    assert.equal(n*den,num*d);
    if(v.units!==null){
     const delta=BigInt(v.units)*d-n*(1n<<24n);
     if(mode==="up")assert.ok(delta>=0n);
     if(mode==="down")assert.ok(delta<=0n);
     if(mode==="zero")assert.ok(n>0n?delta<=0n:delta>=0n);
    }
    if(q.rounding){assert.ok(BigInt(q.rounding.distanceLowerNumerator)>=0n);assert.ok(BigInt(q.rounding.distanceUpperNumerator)>=0n);}
   }
  }
 }
 for(const bad of [-1,65536,1.5,NaN,"3C00",null]){
  assert.throws(()=>floatingAlu("SUB",0,bad,"nearest"));
  assert.throws(()=>floatingAlu("ADD",bad,0,"nearest"));
 }
 assert.throws(()=>floatingAlu("BAD",0,0,"nearest"),RangeError);
 assert.throws(()=>floatingAlu("ADD",0,0,"bad"),RangeError);
});
test("Interactive four-mode ALU and exact trace in both locales",async()=>{
 const origin="http://127.0.0.1:46625",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46625","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("jump-academy-arithmetic").click();await get("floating-alu").waitFor();
    async function predict(expected){await get("float-alu-prediction").fill(expected);await get("float-alu-reveal").click();assert.equal(await get("float-alu-word").textContent(),expected);}
    await predict("3C00");assert.equal(await get("float-alu-compare-up").textContent(),"3C01");
    await get("float-alu-mode").selectOption("up");assert.equal(await get("float-alu-result").count(),0);await predict("3C01");
    await get("float-alu-case-3").click();await predict("3556");assert.equal(await get("float-alu-exact").textContent(),"1 / 3");
    await get("float-alu-case-4").click();await get("float-alu-mode").selectOption("zero");await predict("7BFF");assert.equal(await get("float-alu-compare-nearest").textContent(),"7C00");
    await get("float-alu-case-5").click();await predict("7C00");assert.equal(await get("float-alu-status").getAttribute("data-status"),"divide-by-zero");
    await get("float-alu-a").fill("BAD");assert.equal(await get("float-alu-result").count(),0);
    assert.equal(await get("floating-alu").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
