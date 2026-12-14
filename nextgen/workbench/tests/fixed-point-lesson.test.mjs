import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {interpretWord,decodeFixed,quantizeFixed} from "../src/fixed-point-model.js";

test("Every 8/16-bit word: distinct signed encodings, negative zeros and fixed point",()=>{
 for(const width of [8,16]){
  const n=2**width;
  for(let w=0;w<n;w++){
   const x=interpretWord(w,width);
   assert.equal(x.twos,w<n/2?w:w-n);
   assert.equal(x.ones,w<n/2?w:w-n+1);
   assert.equal(x.signMagnitude,w<n/2?w:-(w-n/2));
   assert.equal(x.onesNegativeZero,w===n-1);
   assert.equal(x.signMagnitudeNegativeZero,w===n/2);
   for(const f of [0,width-1])assert.equal(decodeFixed(w,width,f).value,x.twos/(2**f));
  }
 }
 for(let f=0;f<8;f++)for(let n=-128;n<=127;n++){
  const q=quantizeFixed(String(n/2**f),8,f);
  assert.equal(q.status,"ok");assert.equal(q.integer,n);
  assert.equal(q.exact,true);assert.equal(q.error,0);
  assert.equal(decodeFixed(q.word,8,f).value,n/2**f);
 }
 for(const [s,f,n] of [["0.125",2,0],["0.375",2,2],["-0.125",2,0],["-0.375",2,-2],["31.875",2,128],["-32.125",2,-128]]){
  const q=quantizeFixed(s,8,f);assert.equal(q.integer,n);assert.equal(q.tie,true);assert.equal(q.status,n===128?"overflow":"ok");
 }
 for(const f of [0,4,8,15])for(const n of [-32768,-32767,-1,0,1,32766,32767]){
  const q=quantizeFixed(String(n/2**f),16,f);
  assert.equal(q.integer,n);assert.equal(q.status,"ok");assert.equal(q.exact,true);
 }
 for(const s of ["","0xFF","1e3","1,5",".5","0.1234567890123456","--1","NaN","Infinity","1000000"])assert.throws(()=>quantizeFixed(s,8,4),RangeError);
 for(const args of [[256,8],[-1,8],[0,9],[0.5,8]])assert.throws(()=>interpretWord(...args),RangeError);
 for(const f of [-1,8,1.5])assert.throws(()=>decodeFixed(0,8,f),RangeError);
 assert.equal(quantizeFixed("1000",8,4).status,"overflow");
 assert.equal(quantizeFixed("-0.5",8,4).word,0xf8);
});

test("Fixed-point experiments, ties, overflow and saved assessment work in both locales",async()=>{
 const origin="http://127.0.0.1:46622";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46622","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);
    const get=id=>page.getByTestId(id);
    await get("nav-learn").click();
    await get("academy-search").fill(lang==="fa"?"ممیز ثابت":"fixed point");
    await get("academy-search").press("Enter");
    await get("fixed-point-lesson").waitFor();
    assert.equal(await get("fixed-value").textContent(),"-0.5");
    await get("fixed-sign").click();assert.equal(await get("fixed-sign-magnitude").textContent(),"−0");assert.equal(await get("fixed-twos-value").textContent(),"-128");
    await get("fixed-ones").click();assert.equal(await get("fixed-ones-value").textContent(),"−0");assert.equal(await get("fixed-twos-value").textContent(),"-1");
    await get("fixed-fraction").fill("2");
    await get("fixed-decimal").fill("0.375");await get("fixed-guess-1").click();await get("fixed-reveal").click();
    assert.equal(await get("fixed-result").getAttribute("data-result"),"rounded");
    assert.equal(await get("fixed-encoded").textContent(),"02");assert.equal(await get("fixed-quantized").textContent(),"0.5");
    await get("fixed-load").click();assert.equal(await get("fixed-value").textContent(),"0.5");
    await get("fixed-decimal").fill("31.875");await get("fixed-guess-2").click();await get("fixed-reveal").click();
    assert.equal(await get("fixed-result").getAttribute("data-result"),"overflow");assert.equal(await get("fixed-load").count(),0);
    await get("fixed-decimal").fill("bad");assert.equal(await get("fixed-reveal").isDisabled(),true);
    await get("fixed-width-16").click();await get("fixed-sign").click();assert.equal(await get("fixed-twos-value").textContent(),"-32768");
    await get("fixed-width-8").click();
    await get("fixed-q-0-2").click();await get("fixed-q-1-0").click();await get("fixed-q-2-1").click();await get("fixed-submit").click();
    assert.equal(await get("fixed-score").textContent(),"3/3");
    assert.equal(await get("fixed-score").evaluate(e=>document.activeElement===e),true);
    await page.reload();await get("nav-learn").click();await get("fixed-point-lesson").waitFor();assert.equal(await get("fixed-best").textContent(),"3/3");
    assert.equal(await get("fixed-point-lesson").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
