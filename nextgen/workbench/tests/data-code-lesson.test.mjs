import "./bcd-arithmetic-lesson.test.mjs";
import "./binary16-inspector.test.mjs";
import "./fixed-point-lesson.test.mjs";
import "./hamming-lesson.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {grayEncode,grayDecode,bcdEncode,bcdDecode,popcount,parityFrame,parityValid} from "../src/data-code-model.js";

test("Data codes: literal vectors, all byte patterns and parity error boundaries",()=>{
 const literal=[0,1,3,2,6,7,5,4,12,13,15,14,10,11,9,8];
 literal.forEach((g,b)=>assert.equal(grayEncode(b),g));
 for(let n=0;n<256;n++){
  assert.equal(grayDecode(grayEncode(n)),n);
  assert.equal(grayEncode(grayDecode(n)),n);
  assert.equal(popcount(grayEncode(n)^grayEncode((n+1)%256)),1);
  for(const odd of [false,true]){
   const frame=parityFrame(n,odd);
   assert.equal(frame>>>1,n);assert.equal(parityValid(frame,odd),true);
   for(let bit=0;bit<9;bit++){
    assert.equal(parityValid(frame^(1<<bit),odd),false);
    for(let other=bit+1;other<9;other++)assert.equal(parityValid(frame^(1<<bit)^(1<<other),odd),true);
   }
  }
  const h=n.toString(16).padStart(2,"0");
  assert.equal(bcdDecode(n),/^\d\d$/.test(h)?Number(h):null);
 }
 for(let n=0;n<100;n++)assert.equal(bcdDecode(bcdEncode(n)),n);
 assert.equal(bcdEncode(42),0x42);assert.equal(bcdEncode(99),0x99);
 for(const n of [-1,256,1.5,NaN,Infinity,"42",null])for(const fn of [grayEncode,grayDecode,bcdDecode])assert.throws(()=>fn(n),RangeError);
 for(const n of [-1,100,1.5,NaN])assert.throws(()=>bcdEncode(n),RangeError);
 for(const n of [-1,512,1.5,NaN])assert.throws(()=>parityValid(n,false),RangeError);
});

test("Chapter 3 data codes teach actual transformations and retain quiz progress in both locales",async()=>{
 const origin="http://127.0.0.1:46620";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46620","--strictPort"],{stdio:"ignore"});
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
    await get("nav-learn").click();await get("jump-academy-representation").click();
    await get("data-code-lesson").waitFor();
    assert.equal(await get("gray-code").textContent(),"00000100");
    await get("gray-next").click();assert.equal(await get("gray-code").textContent(),"00001100");assert.equal(await get("gray-distance").textContent(),"1");
    assert.equal(await get("bcd-encoded").textContent(),"42");
    await get("bcd-bit-7").click();assert.match(await get("bcd-decoded").textContent(),/C2/);assert.match(await get("bcd-decoded").textContent(),lang==="fa"?/نامعتبر/:/Invalid/);
    await get("parity-flip-1").click();await get("parity-guess-1").click();await get("parity-reveal").click();assert.equal(await get("parity-result").getAttribute("data-detected"),"true");
    await get("parity-flip-2").click();assert.equal(await get("parity-result").count(),0);
    await get("parity-guess-0").click();await get("parity-reveal").click();assert.equal(await get("parity-result").getAttribute("data-detected"),"false");
    await get("parity-odd").click();assert.equal(await get("parity-tx").textContent(),await get("parity-rx").textContent());
    await get("codes-q-0-0").click();await get("codes-q-1-1").click();await get("codes-q-2-1").click();await get("codes-submit").click();
    assert.equal(await get("codes-score").textContent(),"3/3");assert.equal(await get("codes-best").textContent(),"3/3");
    assert.equal(await get("codes-score").evaluate(e=>document.activeElement===e),true);
    await page.reload();await get("nav-learn").click();await get("data-code-lesson").waitFor();assert.equal(await get("codes-best").textContent(),"3/3");
    assert.equal(await get("data-code-lesson").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
