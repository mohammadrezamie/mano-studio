import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
test("Both translator audits preserve scope, distinguish differences and suppress stale replies",async()=>{
 const url="http://127.0.0.1:4397",server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4397","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();
  for(const lang of ["en","fa"]){
   const page=await browser.newPage({viewport:{width:1024,height:768}});
   try{
    await page.addInitScript(lang=>{
     localStorage.setItem("mano.lang",lang);localStorage.setItem("mano.tour","done");window.auditCalls=[];window.auditMode="ok";window.copiedReports=[];window.savedReports=[];window.saveMode="ok";
     Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.blockClipboard)throw Error("blocked");if(window.deferClipboard)await new Promise(resolve=>window.finishCopy=resolve);window.copiedReports.push(text);}}});
     window.__TAURI__={core:{invoke:async(command,args)=>{
      if(command==="translate_rtl")return {assembly:"CLA",lines:[1],guidance:null};
      if(command==="translate_assembly"&&args.mode==="program")return {rtl:"MANO-PROGRAM 1\nENTRY 100\nWORD 100 7800\nT3: AC ← 0, SC ← 0\nDATA 200 0001\nEND-PROGRAM",lines:[2],data_words:0,symbolic:true,layout_omitted:false,program:{entry:256,words:2,data_words:1}};
      if(command==="translate_assembly")return {rtl:"AC ← 0",lines:[1],data_words:1,symbolic:true,layout_omitted:true};
      if(command==="save_export_file"){window.savedReports.push(args);if(window.saveMode==="cancel")return new Promise(resolve=>window.finishSave=()=>resolve(null));if(window.saveMode==="fail")throw Error("save failed");if(window.saveMode==="defer")await new Promise(resolve=>window.finishSave=resolve);return "C:/reports/"+args.fileName;}
      if(command==="verify_translation_words"){
       window.auditCalls.push(args);
       if(window.auditMode==="limit")throw {stage:"reference",line:1,column:1,code:"AUDIT_LIMIT",message:"Machine-word audit supports at most 4096 words per side"};
       if(window.auditMode==="audit-refusal")throw window.auditRefusal;
       if(window.auditMode==="block")throw {stage:"encode",line:1,column:1,code:"ASM_UNRESOLVED",message:"Unresolved operand"};
       if(window.auditMode==="defer")await new Promise(resolve=>window.finishAudit=resolve);
       if(window.auditMode==="interrupt-audit"){
        await new Promise(resolve=>window.finishAudit=resolve);
        throw {stage:"unknown",line:1,column:1,code:"AUDIT_INTERNAL",message:"Machine-word audit worker did not complete"};
       }
       if(args.program&&window.auditMode==="entry-only")return {program:true,provided_rtl:true,matches:false,expected_entry:256,actual_entry:512,omitted_data:0,omitted_layout:false,rows:[{key:256,expected:{word:0x7800,data:false},actual:{word:0x7800,data:false}},{key:512,expected:{word:0x7001,data:false},actual:{word:0x7001,data:false}}]};
       if(args.program&&window.auditMode==="large")return {program:true,provided_rtl:true,matches:false,expected_entry:256,actual_entry:256,omitted_data:0,omitted_layout:false,rows:Array.from({length:65},(_,i)=>({key:256+i*2,expected:{word:0x7800,data:false},actual:{word:i===21||i===64?0x7001:0x7800,data:false}}))};
       if(args.program)return {program:true,provided_rtl:true,matches:window.auditMode!=="bad",expected_entry:256,actual_entry:256,omitted_data:0,omitted_layout:false,rows:[{key:256,expected:{word:0x7800,data:false},actual:{word:0x7800,data:false}},{key:512,expected:{word:1,data:true},actual:{word:1,data:true}}]};
       const reverse=args.rtl!==null,changed=window.auditMode==="difference";
       return {program:false,provided_rtl:reverse,matches:!changed,expected_entry:null,actual_entry:null,omitted_data:reverse?1:0,omitted_layout:reverse,rows:[{key:1,expected:{word:0x7800,data:false},actual:{word:changed?0x7001:0x7800,data:false}}]};
      }
      return {};
     }}};
    },lang);
    const get=id=>page.getByTestId(id);
    await page.goto(url);await get("nav-rtl").click();
    if(!await get("rtl-source").isVisible())await get("rtl-editor-toggle").click();
    await get("rtl-source").fill("AC ← 0");await get("rtl-convert").click();
    await get("rtl-audit-run").click();await get("rtl-audit-status").waitFor();
    assert.equal(await get("rtl-audit-status").getAttribute("data-match"),"true");
    assert.deepEqual(await page.evaluate(()=>window.auditCalls[0]),{assembly:"CLA",rtl:null,program:false});
    await page.evaluate(()=>window.auditMode="difference");await get("rtl-audit-run").click();await page.locator('[data-testid="rtl-audit-status"][data-audit-state="current"][data-match="false"]').waitFor();
    assert.equal(await get("rtl-audit-status").getAttribute("data-match"),"false");
    await get("rtl-audit-differences").check();assert.match(await get("rtl-audit-row-1").innerText(),/7001/);
    await get("rtl-audit-select-1").click();await get("rtl-audit-bit-detail").waitFor();
    assert.match(await get("rtl-audit-xor").innerText(),/0801/);
    assert.equal(await get("rtl-audit-bit-detail").locator("code[data-changed=true]").count(),4);
    await get("rtl-audit-copy-report").click();await page.waitForFunction(()=>window.copiedReports.length===1);
    const report=JSON.parse(await page.evaluate(()=>window.copiedReports[0]));assert.equal(report.rows[0].xor,"0801");assert.equal(report.matches,false);assert.equal(report.cpu_execution_equivalence_proven,false);
    await get("rtl-audit-report-format").selectOption("csv");await page.evaluate(()=>window.blockClipboard=true);await get("rtl-audit-copy-report").click();await get("rtl-audit-report-fallback").waitFor();assert.match(await get("rtl-audit-report-fallback").inputValue(),/7800,false,7001,false,false,word,0801/);
    await page.evaluate(()=>window.blockClipboard=false);
    await get("rtl-audit-save-report").click();await page.waitForFunction(()=>window.savedReports.length===1);
    const saved=await page.evaluate(()=>window.savedReports[0]);assert.equal(saved.format,"audit_csv");assert.equal(saved.fileName,"mano-rtl-audit.csv");// The DOM textarea normalizes CRLF to LF; native and clipboard payloads must retain exact CSV bytes.
    const expectedCsv="scope,method,guided_sequence,original_forward_rtl_semantics_proven,cpu_execution_equivalence_proven,timing_equivalence_proven,interrupt_equivalence_proven,matches,expected_entry,actual_entry,omitted_data,omitted_layout,expected_count,actual_count,different_rows,key,reference_hex,reference_data,rebuilt_hex,rebuilt_data,same,difference,xor,differing_bits,data_kind_changed\r\n"+"instruction-listing,generated-addressed-rtl-recompiled,false,false,false,false,false,false,,,0,false,1,1,1,1,7800,false,7001,false,false,word,0801,11 0,false\r\n";
    assert.equal(saved.content,expectedCsv);
    assert.equal(await get("rtl-audit-report-fallback").inputValue(),expectedCsv.replaceAll("\r\n","\n"));
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-audit-save-status"]').textContent.length>0);
    await page.evaluate(()=>window.saveMode="cancel");await get("rtl-audit-save-report").focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>window.savedReports.length===2&&typeof window.finishSave==="function");assert.equal(await get("rtl-audit-save-report").isDisabled(),true);await page.evaluate(()=>{window.finishSave();window.finishSave=null;});await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-audit-save-status"]').textContent.length>0);assert.match(await get("rtl-audit-save-status").innerText(),/cancelled|لغو/);
    assert.equal(await get("rtl-audit-save-report").evaluate(el=>document.activeElement===el),true,"Cancelled audit export lost keyboard focus");
    await page.evaluate(()=>window.saveMode="fail");await get("rtl-audit-save-report").click();await page.waitForFunction(()=>window.savedReports.length===3);await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-audit-save-status"]').textContent.length>0);assert.match(await get("rtl-audit-save-status").innerText(),/failed|ناموفق/);await page.evaluate(()=>window.saveMode="ok");
    // A pending clipboard action must not race with another save, format change or audit.
    await page.evaluate(()=>window.deferClipboard=true);
    await get("rtl-audit-copy-report").focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>typeof window.finishCopy==="function");
    for(const id of ["rtl-audit-save-report","rtl-audit-copy-report","rtl-audit-report-format","rtl-audit-run"])assert.equal(await get(id).isDisabled(),true);
    const outputCopy=get("rtl-copy-output");
    assert.equal(await outputCopy.getAttribute("aria-disabled"),"true","Report and output share the clipboard");
    const releaseReport=await page.evaluate(()=>{window.reportFinish=window.finishCopy;return window.copiedReports.length;});
    await outputCopy.dispatchEvent("click");
    assert.equal(await page.evaluate(()=>window.finishCopy===window.reportFinish),true,"The blocked output must not start another clipboard request");
    assert.equal(releaseReport,1);
    await page.evaluate(()=>{window.reportFinish();window.deferClipboard=false;});await page.waitForFunction(()=>window.copiedReports.length===2);
    assert.equal(await page.evaluate(()=>window.copiedReports[1]),expectedCsv);
    await page.waitForFunction(()=>document.querySelector('[data-testid="rtl-audit-copy-report"]')?.disabled===false);
    assert.equal(await get("rtl-audit-copy-report").evaluate(el=>document.activeElement===el),true,"Audit copy lost keyboard focus");
    await page.evaluate(()=>{window.auditMode="interrupt-audit";window.finishAudit=null;});
    const rerun=get("rtl-audit-run"),nBefore=await page.evaluate(()=>window.auditCalls.length);
    await rerun.press("Enter");await page.waitForFunction(()=>typeof window.finishAudit==="function");
    assert(await get("rtl-audit-status").isVisible(),"Verified word evidence must stay visible during a recheck");
    assert.equal(await get("rtl-audit-status").getAttribute("data-audit-state"),"pending");
    assert.equal(await get("rtl-audit-bit-detail").count(),1);
    assert.equal(await get("rtl-audit-report-format").isDisabled(),true);
    assert.equal(await get("rtl-audit-copy-report").isDisabled(),true);
    assert.equal(await get("rtl-audit-save-report").isDisabled(),true);
    assert.equal(await rerun.evaluate(el=>document.activeElement===el),true);
    await page.keyboard.press("Enter");assert.equal(await page.evaluate(()=>window.auditCalls.length),nBefore+1);
    await page.evaluate(()=>{window.finishAudit();window.finishAudit=null;});
    await get("rtl-audit-error").filter({hasText:"AUDIT_INTERNAL"}).waitFor();
    assert.equal(await get("rtl-audit-status").getAttribute("data-audit-state"),"earlier");
    assert.equal(await get("rtl-audit-status").getAttribute("data-match"),"false");
    assert.match(await get("rtl-audit-xor").innerText(),/0801/);
    await get("rtl-audit-report-earlier").waitFor();
    assert.equal(await get("rtl-audit-report-status").innerText(),"");
    await get("rtl-audit-save-report").click();await page.waitForFunction(()=>window.savedReports.length===4);
    const earlierSaved=await page.evaluate(()=>window.savedReports.pop());
    const [currentHeader,currentRow]=expectedCsv.trimEnd().split("\r\n");
    assert.equal(earlierSaved.fileName,"mano-rtl-audit-earlier.csv");
    assert.equal(earlierSaved.content,currentHeader+",report_version,evidence_state\r\n"+currentRow+",2,earlier-verified\r\n");
    await get("rtl-audit-report-format").selectOption("json");
    await page.evaluate(()=>window.blockClipboard=true);
    await get("rtl-audit-copy-report").click();await get("rtl-audit-report-fallback").waitFor();
    const earlierJson=JSON.parse(await get("rtl-audit-report-fallback").inputValue());
    assert.equal(earlierJson.version,2);assert.equal(earlierJson.evidence_state,"earlier-verified");
    assert.deepEqual(earlierJson.rows,report.rows);
    await page.evaluate(()=>{window.blockClipboard=false;window.auditMode="difference";});
    await get("rtl-audit-run").click();await page.locator('[data-testid="rtl-audit-status"][data-audit-state="current"][data-match="false"]').waitFor();
    assert.equal(await get("rtl-audit-report-earlier").count(),0);
    assert.equal(await get("rtl-audit-report-fallback").count(),0);
    await get("rtl-audit-save-report").click();await page.waitForFunction(()=>window.savedReports.length===4);
    const currentSaved=await page.evaluate(()=>window.savedReports.pop());
    assert.equal(currentSaved.fileName,"mano-rtl-audit.json");
    assert.deepEqual(JSON.parse(currentSaved.content),report);
    const refusal={line:1,column:1,code:"AUDIT_INTERNAL",message:"Machine-word audit worker did not complete"};
    for(const envelope of [refusal,{...refusal,stage:"transport"},{...refusal,stage:"encode"},{...refusal,stage:"unknown",column:0}]){
     const transferred=await page.evaluate(()=>[window.copiedReports.length,window.savedReports.length]);
     await page.evaluate(envelope=>{window.auditMode="audit-refusal";window.auditRefusal=envelope;},envelope);
     await get("rtl-audit-run").press("Enter");
     await get("rtl-audit-error").waitFor();
     for(const id of ["status","bit-detail","report","copy-report","save-report","report-fallback"]){
      assert.equal(await get("rtl-audit-"+id).count(),0,"Unconfirmed interruption exposed earlier "+id+": "+JSON.stringify(envelope));
     }
     assert.deepEqual(await page.evaluate(()=>[window.copiedReports.length,window.savedReports.length]),transferred);
     assert.equal(await get("rtl-output").inputValue(),"CLA","Rejecting an audit must not erase the translated Assembly");
     assert.equal(await get("rtl-audit-run").evaluate(el=>document.activeElement===el),true);
     await page.evaluate(()=>window.auditMode="difference");
     await get("rtl-audit-run").press("Enter");
     await page.locator('[data-testid="rtl-audit-status"][data-audit-state="current"][data-match="false"]').waitFor();
    }
    await page.evaluate(()=>{window.auditMode="defer";window.finishAudit=null;});await get("rtl-audit-run").click();await page.waitForFunction(()=>typeof window.finishAudit==="function");
    await get("rtl-source").fill("S ← 0");await page.evaluate(()=>window.finishAudit());assert.equal(await get("rtl-word-audit").count(),0);
    await page.evaluate(()=>window.auditMode="ok");
    await get("direction-reverse").click();await get("reverse-source").fill("CLA\nHEX 0001");await get("reverse-convert").click();await get("reverse-audit-run").click();await get("reverse-audit-omissions").waitFor();
    assert.deepEqual(await page.evaluate(()=>window.auditCalls.at(-1)),{assembly:"CLA\nHEX 0001",rtl:"AC ← 0",program:false});
    await page.evaluate(()=>window.auditMode="block");await get("reverse-audit-run").click();await get("reverse-audit-error").waitFor();assert.match(await get("reverse-audit-error").innerText(),/ASM_UNRESOLVED/);
    assert.equal(await get("reverse-audit-status").count(),0);assert.equal(await get("reverse-output").inputValue(),"AC ← 0");
    await page.evaluate(()=>window.auditMode="limit");await get("reverse-audit-run").click();await get("reverse-audit-error").waitFor();
    assert.match(await get("reverse-audit-error").innerText(),lang==="fa"?/AUDIT_LIMIT.*۴۰۹۶/:/AUDIT_LIMIT.*4096/);
    assert.equal(await get("reverse-audit-status").count(),0);
    assert.equal(await get("reverse-audit-save-report").count(),0);
    assert.equal(await get("reverse-output").inputValue(),"AC ← 0");

    await page.evaluate(()=>window.auditMode="ok");
    await get("reverse-source").fill("ORG 100\nCLA\nORG 200\nHEX 0001\nEND");await get("reverse-mode").selectOption("program");await get("reverse-convert").click();
    await get("reverse-audit-run").click();await get("reverse-audit-entry").waitFor();
    assert.equal(await get("reverse-audit-entry").innerText(),"ENTRY 100 → 100");
    assert.match(await get("reverse-audit-row-512").innerText(),/0001 · DATA/);
    await get("reverse-audit-copy-report").click();await page.waitForFunction(()=>window.copiedReports.length===3);const full=JSON.parse(await page.evaluate(()=>window.copiedReports[2]));assert.equal(full.scope,"allocated-memory-image");assert.equal(full.expected_entry,"100");assert.equal(full.rows[1].reference.data,true);
    await get("reverse-audit-save-report").click();await page.waitForFunction(()=>window.savedReports.length===4);const savedFull=await page.evaluate(()=>window.savedReports[3]);assert.equal(savedFull.format,"audit_json");assert.equal(savedFull.fileName,"mano-assembly-audit.json");assert.deepEqual(JSON.parse(savedFull.content),full);
    await page.waitForFunction(()=>document.querySelector('[data-testid="reverse-audit-save-report"]')?.disabled===false);
    await page.evaluate(()=>{window.saveMode="defer";window.finishSave=null;});await get("reverse-audit-save-report").focus();await page.keyboard.press("Enter");await page.waitForFunction(()=>typeof window.finishSave==="function");
    assert.equal(await get("reverse-audit-save-report").isDisabled(),true);assert.equal(await get("reverse-audit-report-format").isDisabled(),true);assert.equal(await get("reverse-audit-run").isDisabled(),true);
    await get("reverse-source").fill("CLA");await page.evaluate(()=>{window.finishSave();window.saveMode="ok";});assert.equal(await get("reverse-word-audit").count(),0);assert.equal(await get("reverse-source").evaluate(el=>document.activeElement===el),true);
    await get("reverse-source").fill("ORG 100\nCLA\nORG 200\nHEX 0001\nEND");await get("reverse-convert").click();await get("reverse-audit-run").click();await get("reverse-audit-entry").waitFor();
    assert.equal(await get("reverse-audit-save-status").innerText(),"");
    await page.evaluate(()=>window.auditMode="large");await get("reverse-audit-run").click();await page.locator('[data-testid="reverse-audit-status"][data-audit-state="current"][data-match="false"]').waitFor();
    assert.equal(await get("reverse-audit-count-word").locator("strong").innerText(),"2");
    assert.equal(await get("reverse-audit-count-equal").locator("strong").innerText(),"63");
    await get("reverse-audit-diff-first").click();await get("reverse-audit-select-298").waitFor();
    assert.equal(await get("reverse-audit-page").innerText(),"2 / 4");assert.equal(await get("reverse-audit-select-298").getAttribute("aria-pressed"),"true");
    await get("reverse-audit-diff-next").click();await get("reverse-audit-select-384").waitFor();
    assert.equal(await get("reverse-audit-page").innerText(),"4 / 4");assert.equal(await get("reverse-audit-diff-next").isDisabled(),true);
    await get("reverse-audit-differences").check();assert.equal(await get("reverse-audit-page").innerText(),"1 / 1");assert.equal(await get("reverse-audit-bit-detail").count(),0);
    await get("reverse-audit-diff-last").click();assert.equal(await get("reverse-audit-select-384").getAttribute("aria-pressed"),"true");
    await get("reverse-audit-jump-input").fill(lang==="fa"?"۱۰۰":"0x100");await get("reverse-audit-jump").click();
    assert.equal(await get("reverse-audit-differences").isChecked(),false);assert.equal(await get("reverse-audit-select-256").getAttribute("aria-pressed"),"true");
    await get("reverse-audit-jump-input").fill("101");await get("reverse-audit-jump").click();await get("reverse-audit-jump-error").waitFor();
    assert.equal(await get("reverse-audit-select-256").getAttribute("aria-pressed"),"true");
    await get("reverse-audit-jump-input").fill("1000");await get("reverse-audit-jump-input").press("Enter");assert.equal(await get("reverse-audit-jump-input").getAttribute("aria-invalid"),"true");
    await get("reverse-audit-next-page").click();assert.equal(await get("reverse-audit-bit-detail").count(),0);
    await page.evaluate(()=>window.auditMode="entry-only");await get("reverse-audit-run").click();await get("reverse-audit-entry-difference").waitFor();
    assert.equal(await get("reverse-audit-diff-first").isDisabled(),true);await get("reverse-audit-rebuilt-entry").click();
    assert.equal(await get("reverse-audit-select-512").getAttribute("aria-pressed"),"true");
    await page.evaluate(()=>{window.auditMode="interrupt-audit";window.finishAudit=null;window.blockClipboard=true;});
    await get("reverse-audit-run").click();
    await page.waitForFunction(()=>typeof window.finishAudit==="function");
    await page.evaluate(()=>window.finishAudit());
    await get("reverse-audit-report-earlier").waitFor();
    assert.equal(await get("reverse-audit-select-512").getAttribute("aria-pressed"),"true");
    await get("reverse-audit-copy-report").click();
    await get("reverse-audit-report-fallback").waitFor();
    const earlierImage=JSON.parse(await get("reverse-audit-report-fallback").inputValue());
    assert.equal(earlierImage.evidence_state,"earlier-verified");assert.equal(earlierImage.scope,"allocated-memory-image");
    assert.equal(earlierImage.matches,false);assert.equal(earlierImage.different_rows,0);
    assert.deepEqual([earlierImage.expected_entry,earlierImage.actual_entry],["100","200"]);
    await page.evaluate(()=>{window.auditMode="bad";window.blockClipboard=false;});await get("reverse-audit-run").click();await get("reverse-audit-error").waitFor();
    assert.equal(await get("reverse-audit-status").count(),0);
   }finally{await page.close();}
  }
 }finally{await browser?.close();server.kill();}
});
