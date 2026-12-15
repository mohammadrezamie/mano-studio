import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {inspectHalf,encodeHalfDecimal} from "../src/binary16-inspector.js";

function decimal(n,d){const negative=n<0n;let v=n<0n?-n:n;const whole=v/d;let rem=v%d,frac="";while(rem){rem*=10n;frac+=String(rem/d);rem%=d;}return (negative?"-":"")+whole+(frac?"."+frac:"");}
test("All binary16 words and every finite nearest-even midpoint",()=>{
 for(let w=0;w<65536;w++){
  const x=inspectHalf(w),e=w>>10&31,f=w&1023,negative=Boolean(w&32768);
  assert.equal(x.kind,e===31?(f?"nan":"infinity"):e?"normal":f?"subnormal":"zero");
  if(e<31){
   assert.equal(x.value,(negative?-1:1)*(e?(1+f/1024)*2**(e-15):f*2**-24));
   const q=encodeHalfDecimal(w===32768?"-0":decimal(BigInt(x.units),2n**24n));
   assert.equal(q.word,w);assert.equal(q.status,"exact");
  }else if(f){assert.equal(x.quietNaN,Boolean(f&512));assert.equal(x.value,null);}
 }
 for(let w=0;w<0x7bff;w++){
  const a=inspectHalf(w).units,b=inspectHalf(w+1).units;
  const input=decimal(BigInt(a+b),2n**25n);
  for(const sign of [0,32768]){
   const q=encodeHalfDecimal((sign?"-":"")+input);
   assert.equal(q.word,sign|(w+w%2));assert.equal(q.tie,true);
  }
 }
 for(const [s,w,status] of [["65520",0x7c00,"overflow"],["-65520",0xfc00,"overflow"],["65519.999",0x7bff,"rounded"],["0.0000000298023223876953125",0,"underflow-to-zero"]]){
  const q=encodeHalfDecimal(s);assert.equal(q.word,w);assert.equal(q.status,status);
 }
 for(const input of ["","NaN","Inf","1e-3",".5","0x3c00","1234567","0.12345678901234567890123456",null])assert.throws(()=>encodeHalfDecimal(input),RangeError);
 for(const w of [-1,65536,1.2,NaN])assert.throws(()=>inspectHalf(w));
});
test("Binary16 field editing, signed zero, special values and exact rounding in both languages",async()=>{
 const origin="http://127.0.0.1:46623";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46623","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("binary16");await get("jump-academy-representation").click();
    await get("binary16-inspector").waitFor();assert.equal(await get("binary16-value").textContent(),"1");
    await get("binary16-bit-15").click();assert.equal(await get("binary16-value").textContent(),"-1");
    await get("binary16-preset-8000").click();assert.equal(await get("binary16-value").textContent(),"−0");
    await get("binary16-preset-0001").click();assert.equal(await get("binary16-kind").getAttribute("data-kind"),"subnormal");
    await get("binary16-preset-0400").click();assert.equal(await get("binary16-kind").getAttribute("data-kind"),"normal");
    await get("binary16-preset-7C00").click();assert.equal(await get("binary16-value").textContent(),"+∞");
    await get("binary16-preset-7E00").click();assert.equal(await get("binary16-kind").getAttribute("data-kind"),"nan");
    for(const [input,status,word] of [["1.00048828125","rounded","3C00"],["0.0000000298023223876953125","underflow-to-zero","0000"],["65520","overflow","7C00"],["-0","exact","8000"]]){
     await get("binary16-decimal").fill(input);await get("binary16-guess-"+status).click();await get("binary16-reveal").click();
     assert.equal(await get("binary16-result").getAttribute("data-result"),status);assert.equal(await get("binary16-encoded").textContent(),word);
     await get("binary16-load").click();assert.equal(await get("binary16-word").textContent(),word);
    }
    await get("binary16-decimal").fill("bad");assert.equal(await get("binary16-reveal").isDisabled(),true);
    assert.equal(await get("binary16-inspector").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
