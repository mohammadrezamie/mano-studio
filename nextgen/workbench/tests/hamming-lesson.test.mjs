import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {syndrome,hammingEncode,hammingDecode} from "../src/hamming-model.js";

test("Hamming and SECDED: exhaustive single-error correction and double-error detection",()=>{
 assert.equal(hammingEncode(1,false),7);
 assert.equal(hammingEncode(1,true),135);
 assert.equal(hammingEncode(15,true),255);
 for(let data=0;data<16;data++)for(const ext of [false,true]){
  const word=hammingEncode(data,ext),width=ext?8:7;
  assert.equal(syndrome(word),0);
  assert.equal(hammingDecode(word,ext).data,data);
  assert.equal(hammingDecode(word,ext).status,"no-error-indicated");
  for(let p=1;p<=width;p++){
   const result=hammingDecode(word^(1<<(p-1)),ext);
   assert.equal(result.position,p);
   assert.equal(result.data,data);
   assert.equal(result.corrected,word);
   assert.equal(result.status,"corrected-assuming-single");
   if(ext)for(let q=p+1;q<=width;q++){
    const bad=hammingDecode(word^(1<<(p-1))^(1<<(q-1)),ext);
    assert.equal(bad.status,"detected-uncorrectable");
    assert.equal(bad.corrected,null);assert.equal(bad.data,null);
   }
  }
 }
 for(const bad of [-1,16,NaN,1.5])assert.throws(()=>hammingEncode(bad),RangeError);
 for(const bad of [-1,256,NaN,1.5])assert.throws(()=>hammingDecode(bad),RangeError);
 assert.throws(()=>hammingDecode(128,false),RangeError);
 for(const ext of [false,true]){
  const codewords=Array.from({length:16},(_,i)=>hammingEncode(i,ext));
  let minimum=8;
  for(let i=0;i<16;i++)for(let j=i+1;j<16;j++){
   const distance=(codewords[i]^codewords[j]).toString(2).split("1").length-1;
   minimum=Math.min(minimum,distance);
   assert.ok(distance>=(ext?4:3));
  }
  assert.equal(minimum,ext?4:3);
 }
 const ambiguous=hammingDecode(hammingEncode(0,false)^3,false);
 assert.equal(ambiguous.position,3);assert.notEqual(ambiguous.data,0);
});

test("Hamming lesson predicts errors, compares code families and saves the exercise",async()=>{
 const origin="http://127.0.0.1:46621";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46621","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();
    await get("academy-search").fill(lang==="fa"?"همینگ":"SECDED");await get("academy-search").press("Enter");
    await get("hamming-lesson").waitFor();
    assert.equal(await get("hamming-progress").textContent(),"0/1");
    await get("hamming-flip-3").click();
    await get("hamming-guess-corrected-assuming-single").click();await get("hamming-reveal").click();
    assert.equal(await get("hamming-syndrome").textContent(),"3");
    assert.equal(await get("hamming-syndrome-bits").textContent(),"011");
    assert.match(await get("hamming-check-0").textContent(),/= 1$/);assert.match(await get("hamming-check-1").textContent(),/= 1$/);assert.match(await get("hamming-check-2").textContent(),/= 0$/);
    assert.equal(await get("hamming-corrected").textContent(),await get("hamming-tx").textContent());assert.equal(await get("hamming-output").textContent(),"0101");
    await get("hamming-flip-5").click();
    assert.equal(await get("hamming-result").count(),0);
    await get("hamming-guess-detected-uncorrectable").click();await get("hamming-reveal").click();
    assert.equal(await get("hamming-output").textContent(),"—");assert.equal(await get("hamming-corrected").textContent(),"—");assert.equal(await get("hamming-progress").textContent(),"1/1");
    await get("hamming-basic").click();assert.equal(await get("hamming-flip-8").count(),0);
    await get("hamming-flip-1").click();await get("hamming-flip-2").click();
    await get("hamming-guess-corrected-assuming-single").click();await get("hamming-reveal").click();
    assert.notEqual(await get("hamming-output").textContent(),"0101");
    await page.reload();await get("nav-learn").click();await get("hamming-lesson").waitFor();
    assert.equal(await get("hamming-progress").textContent(),"1/1");
    assert.equal(await get("hamming-lesson").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
