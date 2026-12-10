import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("RTL diagnostics identify bare digits and invisible markers at their original offsets",async()=>{
 const url="http://127.0.0.1:4257";
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4257","--strictPort"],{stdio:"ignore"});
 const bad="# یادداشت\nAC ← M[۱۰۰]",fixed="# یادداشت\nAC ← M[HEX(۱۰۰)]";
 const badBom="\uFEFF# Classroom note\nD۷\uFEFF I′T3: AC ← 0, SC ← 0";
 const fixedBom=badBom.slice(0,badBom.lastIndexOf("\uFEFF"))+badBom.slice(badBom.lastIndexOf("\uFEFF")+1);
 const badSeparator="# Classroom note\nT₃: E ← 0, SC ← 0 ؛ D۷ I′ T۳ rB۱۱:= AC ← 0, SC ← 0";
 const fixedSeparator=badSeparator.replace(":=",":");
 const separatorIndex=badSeparator.indexOf(":=")+1;
 const separatorColumn=Array.from(badSeparator.slice(badSeparator.indexOf("\n")+1,separatorIndex)).length+1;
 let browser;
 try{
  for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage();
   try{
    await page.addInitScript(({lang,bad,fixed,badBom,fixedBom,badSeparator,fixedSeparator,separatorColumn})=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command!=="translate_rtl")return {};
      if(args.source===bad)throw {line:2,column:8,code:"RTL_LOCALIZED_DIGIT",message:"Use ASCII digits here. In an explicit address radix, such as HEX(۱۰۰), localized digits are allowed."};
      if(args.source===fixed)return {assembly:"LDA 100",lines:[2],guidance:null};
      if(args.source===badBom)throw {line:2,column:3,code:"RTL_BOM",message:"Remove this byte-order marker (BOM). Only one is allowed at the start of the document."};
      if(args.source===fixedBom)return {assembly:"CLA",lines:[2],guidance:null};
      if(args.source===badSeparator)throw {line:2,column:separatorColumn,code:"RTL_TIMING_SEPARATOR",message:"Use only a colon after the timing label; remove this equals sign"};
      if(args.source===fixedSeparator)return {assembly:"CLE\nCLA",lines:[2,2],guidance:null};
      throw Error("Unexpected input fixture");
     }}};
    },{lang,bad,fixed,badBom,fixedBom,badSeparator,fixedSeparator,separatorColumn});
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();
    await get("rtl-editor-toggle").click();
    const source=get("rtl-source");
    await source.fill(bad);await get("rtl-convert").click();
    const error=get("rtl-error");await error.waitFor();
    assert.match(await error.innerText(),/RTL_LOCALIZED_DIGIT/);
    assert.match(await error.innerText(),lang==="fa"?/رقم‌های لاتین/:/Use ASCII digits/);
    assert.match(await error.innerText(),/HEX\(۱۰۰\)/);
    assert.equal(await get("rtl-output").inputValue(),"");
    await error.click();
    assert.equal(await source.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),"۱");
    await source.fill(fixed);await get("rtl-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="LDA 100");
    assert.equal(await error.count(),0);

    // A real Rust regression asserts the payload; this browser checks the
    // displayed diagnostic and that deleting its selection preserves all RTL.
    await source.fill(badBom);await get("rtl-convert").click();
    await error.waitFor();
    assert.match(await error.innerText(),/RTL_BOM/);
    assert.match(await error.innerText(),lang==="fa"?/نشانگر آغاز متن/:/Remove this byte-order marker/);
    assert.equal(await get("rtl-output").inputValue(),"");
    assert.equal(await get("rtl-export").isDisabled(),true);
    await error.click();
    assert.deepEqual(await source.evaluate(el=>[el.selectionStart,el.selectionEnd]),
     [badBom.lastIndexOf("\uFEFF"),badBom.lastIndexOf("\uFEFF")+1]);
    await source.press("Backspace");
    assert.equal(await source.inputValue(),fixedBom);
    await get("rtl-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLA");
    assert.equal(await error.count(),0);

    await source.fill(badSeparator);await get("rtl-convert").click();
    await error.waitFor();
    assert.match(await error.innerText(),/RTL_TIMING_SEPARATOR/);
    assert.match(await error.innerText(),lang==="fa"?/این علامت مساوی/:/remove this equals sign/);
    assert.equal(await get("rtl-output").inputValue(),"");
    assert.equal(await get("rtl-export").isDisabled(),true);
    await error.click();
    assert.deepEqual(await source.evaluate(el=>[el.selectionStart,el.selectionEnd]),[separatorIndex,separatorIndex+1]);
    await source.press("Backspace");
    assert.equal(await source.inputValue(),fixedSeparator);
    await get("rtl-convert").click();
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-output"]')?.value==="CLE\nCLA");
    assert.equal(await error.count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
