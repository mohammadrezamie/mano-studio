import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("CPU cache replay uses exact original image and recorded bus events; prefix, comparison and corruption in both locales",async()=>{
 const url="http://127.0.0.1:4397";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4397","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.cacheReplayCalls=[];window.cacheCorrupt=false;
     const initial={ar:0,dr:0,ir:0,ac:0,pc:0xf00,sc:0,i:false,e:false,running:true,fgi:false,fgo:true,ien:false,input:0,output:0,r:false,tr:0};
     const image=[[0xf00,0x2fff],[0xf01,0x37ff],[0xf02,0x4f00],[0xfff,0xcafe],[0x7ff,0]];
     const events=[{clock:2,kind:"fetch",address:0xf00,word:0x2fff},{clock:5,kind:"read",address:0xfff,word:0xcafe},{clock:8,kind:"fetch",address:0xf01,word:0x37ff},{clock:11,kind:"write",address:0x7ff,word:0xcafe},{clock:13,kind:"fetch",address:0xf02,word:0x4f00},{clock:18,kind:"fetch",address:0xf00,word:0x2fff},{clock:21,kind:"read",address:0xfff,word:0xcafe}];
     const starts=[1,7,12,17],ends=[6,11,16,22];
     const frames=Array.from({length:21},(_,i)=>{
      const clock=i+1,start=starts.findLast(x=>x<=clock),timing=clock-start,event=events.find(e=>e.clock===clock);
      return {timing,registers:{...initial,sc:ends.includes(clock)?0:timing+1},memory_read:event&&event.kind!=="write"?[event.address,event.word]:null,memory_write:event?.kind==="write"?[event.address,event.word]:null,rtl:"—",source_line:null};
     });
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="trace_cpu")return {image,initial,stop:"LIMIT",frames};
      if(command==="replay_cpu_cache"){
       window.cacheReplayCalls.push(structuredClone(args));
       if(JSON.stringify(args.image)!==JSON.stringify(image)||JSON.stringify(args.events)!==JSON.stringify(events))throw Error("wrong observed stream");
       const direct=args.ways===1,sets=8/args.ways;let hits=0,misses=0,reads=0,writes=0;
       const logical=new Map(image);
       const words=b=>Array.from({length:4},(_,j)=>logical.get(b*4+j)??0);
       const rows=events.map((e,i)=>{
        const block=Math.floor(e.address/4),hit=[false,false,true,false,true,true,!direct][i];
        const evicted=direct?(i===3?1023:i===6?511:null):null;
        const written_back=direct&&i===6&&args.policy==="back",ram_reads=hit?0:4,ram_writes=(written_back?4:0)+(args.policy==="through"&&e.kind==="write"?1:0);
        if(hit)hits++;else misses++;reads+=ram_reads;writes+=ram_writes;
        const writeback_words=written_back?words(evicted):null;
        if(e.kind==="write")logical.set(e.address,e.word);
        const line_words=words(block);
        return {...e,line_words,writeback_words,tag:Math.floor(block/sets),set:block%sets,offset:e.address%4,way:args.ways===8?(i===3?2:[1,6].includes(i)?1:0):!direct&&i===3?1:0,hit,evicted_block:evicted,written_back,ram_reads,ram_writes,totals:{hits,misses,reads,writes}};
       });
       if(window.cacheCorrupt)rows[0].word^=1;
       if(window.cacheCorruptWords)rows[0].line_words[0]^=1;
       return {ways:args.ways,replacement:args.replacement,policy:args.policy,frames:rows};
      }
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-cpu").click();
    const source="ORG F00\nLDA FFF\nSTA 7FF\nBUN F00\nORG FFF\nHEX CAFE\nORG 7FF\nHEX 0000\nEND";
    await get("cpu-source").fill(source);await get("cpu-run").click();await get("cpu-cache-replay").waitFor();
    await get("cpu-cache-replay").locator("summary").click();await get("cpu-cache-compare").click();await get("cpu-cache-comparison").waitFor();
    assert.equal(await get("cpu-cache-metric-0").textContent(),"0");
    assert.equal(await get("cpu-cache-resident-count").textContent(),"0 / 8");
    await get("cpu-cache-next").click();assert.match(await get("cpu-clock").textContent(),/^2 \//);
    assert.equal(await get("cpu-cache-metric-0").textContent(),"1");assert.match(await get("cpu-cache-event").textContent(),/F00.*2FFF/);
    await get("cpu-cache-scope").selectOption("all");assert.equal(await get("cpu-cache-metric-0").textContent(),"7");assert.equal(await get("cpu-cache-metric-1").textContent(),"3");assert.equal(await get("cpu-cache-metric-4").textContent(),"4");
    await get("cpu-last").click();assert.equal(await get("cpu-cache-resident-count").textContent(),"2 / 8");assert.equal(await get("cpu-cache-first-misses").textContent(),"3");assert.equal(await get("cpu-cache-revisit-misses").textContent(),"1");assert.match(await get("cpu-cache-event").textContent(),lang==="fa"?/عدم اصابت/:/Miss/);
    await get("cpu-cache-address").fill("7FF");
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"false");
    assert.match(await get("cpu-cache-word-7FF").innerText(),/CAFE/);
    await get("cpu-cache-block-prev").click();assert.match(await get("cpu-clock").textContent(),/^11 \//);
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"true");
    await get("cpu-cache-block-next").click();assert.match(await get("cpu-clock").textContent(),/^21 \//);
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"false");
    assert.equal(await get("cpu-cache-block-event-7-evict").getAttribute("aria-current"),"step");
    await get("cpu-cache-view-4").click();assert.equal(await get("cpu-cache-resident-count").textContent(),"3 / 8");
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"true");
    assert.match(await get("cpu-cache-word-7FF").innerText(),/CAFE/);
    assert.match(await get("cpu-cache-stale-count").textContent(),/^1 \/ 4/);
    await get("cpu-cache-address").fill("G");assert.equal(await get("cpu-cache-address").getAttribute("aria-invalid"),"true");
    assert.equal(await get("cpu-cache-word-7FF").count(),0);
    await get("cpu-cache-inspect-1-1").click();assert.equal(await get("cpu-cache-address").inputValue(),"7FC");
    await get("cpu-cache-follow").click();assert.equal(await get("cpu-cache-address").inputValue(),"");assert.equal(await get("cpu-cache-slot-1-1").getAttribute("data-dirty"),"true");assert.equal(await get("cpu-cache-revisit-misses").textContent(),"0");assert.equal(await get("cpu-cache-metric-1").textContent(),"4");assert.equal(await get("cpu-cache-metric-4").textContent(),"0");
    assert.match(await get("cpu-cache-event").textContent(),lang==="fa"?/خواندن داده\/اشاره‌گر.*اصابت/:/Data\/pointer read.*Hit/);
    await get("cpu-cache-prev").click();assert.match(await get("cpu-clock").textContent(),/^18 \//);
    await get("cpu-cache-scope").selectOption("prefix");assert.equal(await get("cpu-cache-metric-0").textContent(),"6");
    assert.deepEqual(await page.evaluate(()=>window.cacheReplayCalls.map(c=>c.ways)),[1,2,4,8]);assert.equal(await get("cpu-source").inputValue(),source);
    await page.setViewportSize({width:520,height:768});
    assert.equal(await get("cpu-cache-replay").evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await get("cpu-cache-policy").selectOption("through");assert.equal(await get("cpu-cache-comparison").count(),0);
    await get("cpu-cache-compare-policies").click();await get("cpu-cache-policy-study").waitFor();
    assert.deepEqual(await page.evaluate(()=>window.cacheReplayCalls.slice(-4).map(c=>[c.ways,c.replacement,c.policy])),[[4,"lru","back"],[4,"lru","through"],[4,"fifo","back"],[4,"fifo","through"]]);
    assert.equal(await get("cpu-cache-policy-dirty-lru-back").textContent(),"1");assert.equal(await get("cpu-cache-policy-dirty-lru-through").textContent(),"0");
    await get("cpu-cache-policy-row-fifo-back").click();assert.equal(await get("cpu-cache-replacement").inputValue(),"fifo");assert.equal(await get("cpu-cache-policy").inputValue(),"back");
    assert.equal(await get("cpu-cache-slot-1-1").getAttribute("data-dirty"),"true");
    assert.equal(await page.evaluate(()=>window.cacheReplayCalls.length),8);
    await get("cpu-cache-address").fill("7FF");
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"true");
    await get("cpu-cache-policy-row-fifo-through").click();
    assert.equal(await get("cpu-cache-word-7FF").getAttribute("data-stale"),"false");
    await get("cpu-cache-ways").selectOption("2");assert.equal(await get("cpu-cache-policy-study").count(),0);
    await page.evaluate(()=>window.cacheCorruptWords=true);await get("cpu-cache-run").click();await get("cpu-cache-error").waitFor();
    assert.equal(await get("cpu-cache-data").count(),0);
    await page.evaluate(()=>window.cacheCorruptWords=false);
    await page.evaluate(()=>window.cacheCorrupt=true);await get("cpu-cache-run").click();await get("cpu-cache-error").waitFor();assert.equal(await get("cpu-cache-metric-0").count(),0);
    await get("cpu-source").fill(source+"\n; changed draft");assert.equal(await get("cpu-cache-replay").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
