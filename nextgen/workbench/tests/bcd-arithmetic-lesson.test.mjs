import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {packedDigits,decimalWord,bcdArithmetic} from "../src/bcd-arithmetic-model.js";

test("BCD exhaustive two-digit arithmetic and four-digit carry/borrow boundaries",()=>{
 for(let a=0;a<100;a++)for(let b=0;b<100;b++)for(const op of ["ADD","SUB"]){
  const q=bcdArithmetic(op,decimalWord(a,2),decimalWord(b,2),2),n=op==="ADD"?a+b:a-b;
  assert.equal(q.decimal,(n+100)%100);assert.equal(q.carry,Number(op==="ADD"?n>=100:n>=0));assert.equal(q.borrow,op==="SUB"?Number(n<0):null);
  for(const s of q.steps){assert.equal(s.correction,s.raw>9?6:0);assert.equal(s.digit,(s.a+s.operand+s.carryIn)%10);assert.equal(s.carryOut,Number(s.raw>=10));}
 }
 for(let a=0;a<10000;a++){
  assert.equal(packedDigits(decimalWord(a,4),4),a);
  for(const b of [0,1,9999,(a*7919+123)%10000])for(const op of ["ADD","SUB"]){
   const q=bcdArithmetic(op,decimalWord(a,4),decimalWord(b,4),4),n=op==="ADD"?a+b:a-b;
   assert.equal(q.decimal,(n+10000)%10000);assert.equal(q.carry,Number(op==="ADD"?n>=10000:n>=0));assert.equal(q.borrow,op==="SUB"?Number(n<0):null);
  }
 }
 for(const word of [-1,0x1a,0x100,NaN,1.5])assert.throws(()=>packedDigits(word,2),RangeError);
 for(const value of [-1,100,NaN,0.5])assert.throws(()=>decimalWord(value,2),RangeError);
 assert.throws(()=>bcdArithmetic("MUL",0,0,2),RangeError);
 assert.throws(()=>bcdArithmetic("ADD",0,0,3),RangeError);
});
test("BCD step-by-step correction, carry chain and borrow in both locales",async()=>{
 const origin="http://127.0.0.1:46624";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46624","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("BCD arithmetic");await get("jump-academy-representation").click();
    await get("bcd-arithmetic").waitFor();
    assert.equal(await get("bcd-alu-next").isDisabled(),true);
    async function reveal(n){await get("bcd-alu-guess-"+n).click();await get("bcd-alu-reveal").click();assert.equal(await get("bcd-alu-correction").textContent(),"+"+n);}
    await reveal(6);assert.equal(await get("bcd-alu-digit").textContent(),"5");assert.equal(await get("bcd-alu-carry-out").textContent(),"1");await get("bcd-alu-next").click();
    await reveal(6);assert.equal(await get("bcd-alu-word").textContent(),"25");assert.equal(await get("bcd-alu-carry").textContent(),"1");
    await get("bcd-alu-example-borrow").click();await reveal(0);await get("bcd-alu-next").click();await reveal(0);
    assert.equal(await get("bcd-alu-word").textContent(),"78");assert.equal(await get("bcd-alu-borrow").textContent(),"1");
    await get("bcd-alu-example-chain").click();for(let i=0;i<4;i++){await reveal(6);if(i<3)await get("bcd-alu-next").click();}
    assert.equal(await get("bcd-alu-word").textContent(),"0000");assert.equal(await get("bcd-alu-carry").textContent(),"1");
    await get("bcd-alu-a").fill("00AF");assert.equal(await get("bcd-alu-invalid").count(),1);assert.equal(await get("bcd-alu-word").count(),0);
    assert.equal(await get("bcd-arithmetic").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
