import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Source read cancellation and completion preserve drafts and keyboard focus",async()=>{
 const url="http://127.0.0.1:4333";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4333","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<80;i++){if(await fetch(url).then(r=>r.ok,()=>false))break;await new Promise(r=>setTimeout(r,150));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:lang==="fa"?390:1100,height:840}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     const read=File.prototype.arrayBuffer;
     window.delayedSourceReads=[];
     File.prototype.arrayBuffer=function(){
      if(!this.name.startsWith("pending-"))return read.call(this);
      return new Promise((ok,no)=>window.delayedSourceReads.push({ok,no,file:this}));
     };
     window.completeSourceRead=async(reject=false)=>{
      const request=window.delayedSourceReads.shift();
      if(reject)request.no(Error("Late read failed"));
      else request.ok(await read.call(request.file));
      await new Promise(ok=>requestAnimationFrame(ok));
     };
     window.__TAURI__={core:{invoke:async(command)=>{
      if(command==="translate_rtl")return {assembly:"HLT",lines:[1],guidance:null};
      if(command==="translate_assembly")return {rtl:"S ← 0",lines:[1],data_words:0,symbolic:true,layout_omitted:false};
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);
    const cases=[
     {id:"rtl",draft:"S ← 0",record:"AC ← 0",enter:async()=>{await get("nav-rtl").click();await get("rtl-editor-toggle").click();},status:"rtl-status",output:"rtl-output",expected:"HLT",extension:"rtl"},
     {id:"reverse",draft:"HLT",record:"CLA",enter:()=>get("direction-reverse").click(),status:"reverse-status",output:"reverse-output",expected:"S ← 0",extension:"asm"},
     {id:"cpu",draft:"HLT",record:"CLA",enter:()=>get("nav-cpu").click(),status:"cpu-save-status",extension:"asm"},
    ];
    for(const {id,draft,record,enter,status,output,expected,extension} of cases){
     await enter();
     await get(id+"-source").fill(draft);
     if(output){await get(id+"-convert").click();await page.waitForFunction(([id,value])=>document.querySelector('[data-testid="'+id+'"]')?.value===value,[output,expected]);}
     const file=get(id==="rtl"?"rtl-file-input":id+"-file");
     for(const reject of [false,true]){
      await file.setInputFiles({name:"pending-example."+extension,mimeType:"text/plain",buffer:Buffer.from(record)});
      await page.waitForFunction(()=>window.delayedSourceReads.length===1);
      const cancel=get(id+"-cancel-source-read");
      assert.equal(await cancel.count(),1,id+": pending read must have an explicit cancel action");
      if(reject){await cancel.focus();await page.keyboard.press("Escape");}else await cancel.click();
      assert.equal(await get(id+"-open-source").evaluate(el=>document.activeElement===el),true);
      assert.match(await get(status).innerText(),lang==="fa"?/خواندن فایل لغو شد/:/File read cancelled/);
      await page.evaluate(reject=>window.completeSourceRead(reject),reject);
      assert.equal(await get(id+"-source").inputValue(),draft);
      assert.equal(await get(id+"-file-confirm").count(),0);
      assert.equal(await get(id==="cpu"?"cpu-file-error":id+"-error").count(),0);
      if(output)assert.equal(await get(output).inputValue(),expected);
     }
     for(const scenario of ["identical","unreadable","moved-focus","replacement"]){
      const another= scenario==="replacement";
      await file.setInputFiles({name:"pending-complete."+extension,mimeType:"text/plain",buffer:Buffer.from(another?record:draft)});
      await page.waitForFunction(()=>window.delayedSourceReads.length===1);
      const focus=get(scenario==="moved-focus"?id+"-source":id+"-cancel-source-read");
      await focus.focus();
      assert.equal(await focus.evaluate(el=>document.activeElement===el),true);
      await page.evaluate(reject=>window.completeSourceRead(reject),scenario==="unreadable");
      await get(id+"-cancel-source-read").waitFor({state:"detached"});
      const destination=get(another?id+"-file-cancel":scenario==="moved-focus"?id+"-source":id+"-open-source");
      assert.equal(await destination.evaluate(el=>document.activeElement===el),true,id+": focus after "+scenario);
      const diagnostic=get(id==="cpu"?"cpu-file-error":id+"-error");
      assert.equal(await diagnostic.count(),scenario==="unreadable"?1:0);
      if(scenario==="unreadable")assert.equal(await diagnostic.getAttribute("role"),"alert");
      if(another)await destination.click();
      assert.equal(await get(id+"-source").inputValue(),draft);
      if(output)assert.equal(await get(output).inputValue(),expected);
     }
     {
      // A file read and a newer keyboard task can finish in either order.
      await file.setInputFiles({name:"pending-review."+extension,mimeType:"text/plain",buffer:Buffer.from(record)});
      await page.waitForFunction(()=>window.delayedSourceReads.length===1);
      const outputEditor=get(output??"nav-rtl");
      await outputEditor.focus();
      await page.evaluate(()=>window.completeSourceRead());
      const keep=get(id+"-file-cancel");
      await keep.waitFor();
      assert.equal(await outputEditor.evaluate(el=>document.activeElement===el),true,id+": delayed review must not interrupt newer keyboard focus");
      assert.equal(await get(id+"-source").inputValue(),draft);
      if(output)assert.equal(await outputEditor.inputValue(),expected);
      await keep.focus();
      await page.keyboard.press("Escape");
      await keep.waitFor({state:"detached"});
      assert.equal(await get(id+"-source").inputValue(),draft);
      if(output)assert.equal(await outputEditor.inputValue(),expected);
     }
     if(id==="cpu"){
      // A file picker can leave a workspace control focused. When the user
      // does not move after that read begins, the safe Keep action owns review.
      const existing=get("nav-rtl");
      await existing.focus();
      await file.setInputFiles({name:"pending-original.asm",mimeType:"text/plain",buffer:Buffer.from(record)});
      await page.waitForFunction(()=>window.delayedSourceReads.length===1);
      assert.equal(await existing.evaluate(el=>document.activeElement===el),true);
      await page.evaluate(()=>window.completeSourceRead());
      const keep=get("cpu-file-cancel");
      await keep.waitFor();
      assert.equal(await keep.evaluate(el=>document.activeElement===el),true);
      await page.keyboard.press("Escape");
      await keep.waitFor({state:"detached"});
      assert.equal(await get("cpu-source").inputValue(),draft);
     }
     await file.setInputFiles({name:"new-example."+extension,mimeType:"text/plain",buffer:Buffer.from(record)});
     await get(id+"-file-confirm").click();
     assert.equal(await get(id+"-source").inputValue(),record);
     for(const ownsFocus of [true,false]){
      await get(id+"-source").fill("");
      await file.setInputFiles({name:"pending-empty."+extension,mimeType:"text/plain",buffer:Buffer.from(record)});
      await page.waitForFunction(()=>window.delayedSourceReads.length===1);
      const cancel=get(id+"-cancel-source-read");
      const newer=get(output??"nav-rtl");
      const focus=ownsFocus?cancel:newer;
      await focus.focus();
      assert.equal(await focus.evaluate(el=>document.activeElement===el),true);
      await page.evaluate(()=>window.completeSourceRead());
      await cancel.waitFor({state:"detached"});
      assert.equal(await get(id+"-source").inputValue(),record);
      assert.equal(await get(id+"-file-confirm").count(),0);
      const destination=ownsFocus?get(id+"-open-source"):newer;
      assert.equal(await destination.evaluate(el=>document.activeElement===el),true,
       id+": empty draft import must keep or safely restore focus");
     }
    }
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
