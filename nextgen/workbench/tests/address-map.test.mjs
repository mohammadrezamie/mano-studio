import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {sampleMap,parseAddressMap,decodeAddress,parseMapAddress} from "../src/address-map-model.js";

test("Every 16-bit address, read/write access, independent interval oracle",()=>{
 const map=parseAddressMap(sampleMap,16);
 assert.equal(map.error,null);assert.equal(map.covered,0x3200);
 for(let a=0;a<65536;a++)for(const op of ["R","W"]){
  const expected=a<0x1000?["ROM",a,op==="R"?"ok":"denied"]:a>=0x4000&&a<0x6000?["RAM",a-0x4000,"ok"]:a>=0x8000&&a<0x8100?["GPIO",a-0x8000,"ok"]:a>=0x8100&&a<0x8200?["UART",a-0x8100,"ok"]:[null,null,"unmapped"];
  const q=decodeAddress(map,a,op);
  assert.equal(q.device,expected[0]);assert.equal(q.offset,expected[1]);assert.equal(q.status,expected[2]);
  for(let i=0;i<map.regions.length;i++){
   const r=map.regions[i],s=q.selected[i],active=(BigInt(a)&BigInt(r.mask))===BigInt(r.base);
   assert.equal(s.selected,active);assert.equal(s.offset,active?a-r.base:null);
  }
 }
});
test("Overlapping select lines, coverage union, width limits, and invalid maps",()=>{
 const map=parseAddressMap("A 000 400 R\nB 200 200 W\nC 800 100 RW",12);
 assert.deepEqual(map.overlaps,[{a:"A",b:"B",start:512,end:1023}]);assert.equal(map.covered,1280);
 for(let a=0;a<4096;a++)for(const op of ["R","W"]){
  const q=decodeAddress(map,a,op);
  assert.equal(q.status,a>=512&&a<1024?"conflict":a<512?op==="R"?"ok":"denied":a>=2048&&a<2304?"ok":"unmapped");
  if(q.status==="conflict"){assert.equal(q.device,null);assert.equal(q.offset,null);}
 }
 const high=parseAddressMap("HIGH FFFF0000 10000 RW",32);
 assert.equal(high.regions[0].mask,0xffff0000);assert.equal(decodeAddress(high,0xffffffff,"W").offset,0xffff);
 assert.equal(decodeAddress(high,0xfffeffff,"R").status,"unmapped");
 const full=parseAddressMap("ALL 0 100000000 RW",32);
 assert.equal(full.covered,4294967296);assert.equal(full.regions[0].mask,0);assert.equal(decodeAddress(full,0xffffffff,"R").offset,0xffffffff);
 const writeOnly=parseAddressMap("PORT F000 1000 W",16);
 assert.equal(decodeAddress(writeOnly,0xffff,"R").status,"denied");assert.equal(decodeAddress(writeOnly,0xffff,"W").status,"ok");
 for(const [source,code] of [["","MAP_EMPTY"],["A 1 10 RW","MAP_ALIGNMENT"],["A 0 3 RW","MAP_ALIGNMENT"],["A 0 0 RW","MAP_ALIGNMENT"],["A 10000 1 R","MAP_ALIGNMENT"],["A 0 20000 R","MAP_ALIGNMENT"],["A 0 1 RX","MAP_SYNTAX"],["A 0 1 R\na 1 1 W","MAP_NAME"],["A 0 1 R extra","MAP_SYNTAX"],["#".repeat(4097),"MAP_LIMIT"],[Array.from({length:33},(_,i)=>"D"+i+" "+i.toString(16)+" 1 R").join("\n"),"MAP_LIMIT"]])assert.equal(parseAddressMap(source,16).error.code,code);
 assert.equal(parseMapAddress("FFFFFFFF",32),0xffffffff);assert.equal(parseMapAddress("100000000",32),null);assert.equal(parseMapAddress("XYZ",16),null);
 for(const a of [-1,1.5,65536,NaN])assert.throws(()=>decodeAddress(parseAddressMap(sampleMap,16),a,"R"),RangeError);
 assert.throws(()=>parseAddressMap(sampleMap,8),RangeError);
 assert.throws(()=>decodeAddress(parseAddressMap(sampleMap,16),0,"X"),RangeError);
});
test("Bilingual memory-map prediction and conflict diagnostics in the Academy",async()=>{
 const origin="http://127.0.0.1:46626",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","46626","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<80;i++){if(server.exitCode!==null)break;if(await fetch(origin).then(r=>r.ok,()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true);browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const context=await browser.newContext({viewport:{width:lang==="fa"?390:1100,height:760},reducedMotion:"reduce"});
   try{
    await context.addInitScript(lang=>{localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");},lang);
    const page=await context.newPage();await page.goto(origin);const get=id=>page.getByTestId(id);
    await get("nav-learn").click();await get("academy-search").fill("address decoder");await get("jump-academy-cache").click();await get("address-map-lab").waitFor();
    async function reveal(status){await get("map-guess-"+status).click();await get("map-reveal").click();assert.equal(await get("map-result").getAttribute("data-result"),status);}
    await reveal("ok");assert.equal(await get("map-device").textContent(),"GPIO · +0004");assert.equal(await get("map-cs-2").textContent(),"0");
    await get("map-address").fill("0001");await get("map-operation").selectOption("W");await reveal("denied");
    await get("map-address").fill("3000");await reveal("unmapped");assert.equal(await get("map-device").count(),0);
    await get("map-overlap").click();await reveal("conflict");assert.equal(await get("map-cs-2").textContent(),"0");assert.equal(await get("map-cs-4").textContent(),"0");
    await get("map-large").click();await reveal("ok");assert.equal(await get("map-device").textContent(),"GPIO · +00000004");
    await get("map-source").fill("BAD 1001 100 RW");assert.equal(await get("map-invalid").count(),1);assert.equal(await get("map-result").count(),0);
    assert.equal(await get("address-map-lab").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   }finally{await context.close();}
  }
 }finally{await browser?.close();server.kill();}
});
