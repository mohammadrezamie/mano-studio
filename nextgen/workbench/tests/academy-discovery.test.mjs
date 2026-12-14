import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {matchesDiscovery,normalizeDiscovery} from "../src/discovery-search.js";

test("Discovery normalizes bilingual spellings, marks, digits and multi-term queries",()=>{
 assert.equal(normalizeDiscovery("كِش ۱۲"),"کش 12");
 for(const [q,fields,expected] of [
  ["خط‌لوله",["خط لوله"],true],["ریزبرنامه",["ریز برنامه"],true],
  ["DMA وقفه",["DMA","وقفه"],true],["Booth DIVISION",["Booth and division"],true],
  ["حافظه زرافه",["حافظه"],false],["   ",["test"],true],
  ["١٣",["chapter 13"],true],["مكمل دو",["مکمل دو"],true],
  ["CPU 8",["CPU","chapter 9"],false],["chapter 2",["chapter 12"],false],
  ["فصل ۱۲",["فصل 12"],true],["12",["section 112"],false]
 ])assert.equal(matchesDiscovery(q,fields),expected,q);
});

test("Academy search finds actual labs in either language without replacing an active experiment",async()=>{
 const origin="http://127.0.0.1:46619";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46619","--strictPort"],{stdio:"ignore"});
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
    await get("home-search").fill("ASM ریزعملیات");
    assert.equal(await get("home-rtl").count(),1);
    assert.equal(await get("home-cpu").count(),0);
    await get("home-search").fill("");
    await get("nav-learn").click();
    const search=get("academy-search"),nav=get("academy-nav");
    await search.waitFor();assert.equal(await nav.getByRole("button").count(),15);
    await get("jump-academy-representation").click();
    await get("repr-16").click();await get("repr-all").click();
    assert.equal(await get("repr-hex").textContent(),"FFFF");
    await search.fill("BCD");
    assert.equal(await nav.getByRole("button").count(),1);
    await search.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-representation");
    await get("parity-flip-1").click();
    const rx=await get("parity-rx").textContent();
    await search.fill("تشخيص خطا");
    assert.equal(await nav.getByRole("button").count(),1);
    assert.equal(await get("jump-academy-representation").count(),1);
    assert.equal(await get("parity-rx").textContent(),rx);
    await search.fill("DMA وقفه");
    assert.equal(await nav.getByRole("button").count(),1);
    await search.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-io");
    await search.fill("فصل ۱۲");
    assert.equal(await nav.getByRole("button").count(),2);
    assert.equal(await get("jump-academy-cache").count(),1);
    assert.equal(await get("jump-academy-memory-hierarchy").count(),1);
    await search.fill("سرريز");assert.equal(await nav.getByRole("button").count(),1);
    await get("jump-academy-addition").click();
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"academy-addition");
    await search.fill("zz-no-such-topic");
    assert.equal(await nav.getByRole("button").count(),0);
    assert.equal(await get("repr-hex").textContent(),"FFFF");
    await search.press("Escape");assert.equal(await search.inputValue(),"");
    assert.equal(await nav.getByRole("button").count(),15);
    await search.fill("Booth");await get("academy-search-clear").click();
    assert.equal(await search.evaluate(el=>document.activeElement===el),true);
    assert.equal(await get("repr-hex").textContent(),"FFFF");
    const box=page.locator(".academyDiscovery");assert.equal(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
