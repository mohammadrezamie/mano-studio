import {useLayoutEffect,useRef,useState,useMemo} from "react";
import {validateWordAudit,auditPage,auditBits,formatWordAuditReport,parseAuditKey,auditLocate,auditDifferenceSummary,auditDifferenceTarget} from "./word-audit.js";
import type {WordAudit,AuditWord} from "./word-audit.js";
import {diagnostic,localizeDiagnostic} from "./rtl";
import {saveExportFile} from "./model";
import type {Diagnostic} from "./rtl";
import {beginClipboardWrite,clipboardWaitMessage,useClipboardWritePending} from "./clipboard-write";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import "./word-audit.css";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const hex=(n:number,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
export function WordAuditPanel({id,lang,assembly,rtl,program,guided,active,disabled}:{id:"rtl"|"reverse";lang:"en"|"fa";assembly:string;rtl:string|null;program:boolean;guided:boolean;active:boolean;disabled:boolean}){
 const fa=lang==="fa",[result,setResult]=useState<WordAudit|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState<{stage:string;diagnostic:Diagnostic}|null>(null),[onlyChanged,setOnlyChanged]=useState(false),[page,setPage]=useState(0),[selected,setSelected]=useState<number|null>(null);
 const [reportFormat,setReportFormat]=useState<"json"|"csv">("json"),[reportState,setReportState]=useState<"idle"|"pending"|"copied"|"manual">("idle");
 const [saving,setSaving]=useState(false),[saveStatus,setSaveStatus]=useState<"idle"|"saved"|"cancelled"|"failed">("idle");
 const [copying,setCopying]=useState(false);
 const clipboardPending=useClipboardWritePending();
 const [jump,setJump]=useState(""),[jumpProblem,setJumpProblem]=useState<"invalid"|"missing"|null>(null);
 const focusRow=useRef<number|null>(null),tableRef=useRef<HTMLDivElement|null>(null);
 const saveLock=useRef(false),copyLock=useRef(false),reportEpoch=useRef(0);
 const epoch=useRef(0),lock=useRef(false);
 function clearResult(){
  setResult(null);setOnlyChanged(false);setPage(0);setSelected(null);setJump("");setJumpProblem(null);focusRow.current=null;
 }
 useLayoutEffect(()=>{epoch.current++;lock.current=false;clearResult();setBusy(false);setError(null);return()=>{epoch.current++;};},[assembly,rtl,program,active]);
 const view=useMemo(()=>result?auditPage(result.rows,onlyChanged,page):null,[result,onlyChanged,page]);
 const earlier=result!==null&&error!==null;
 useLayoutEffect(()=>{reportEpoch.current++;setReportState("idle");setSaveStatus("idle");return()=>{reportEpoch.current++;};},[result,reportFormat,guided,active,disabled,earlier]);
 const report=useMemo(()=>result?formatWordAuditReport(result,guided,reportFormat,earlier?"earlier-verified":"current"):"",[result,guided,reportFormat,earlier]);
 const trackReportFocus=useNativeSaveFocus(active&&!disabled&&result!==null,saving||copying);
 async function copyReport(button:HTMLButtonElement){
  if(!active||disabled||!result||lock.current||copyLock.current||saveLock.current)return;
  const write=beginClipboardWrite(report);
  if(!write)return;
  const finishFocus=trackReportFocus(button);
  const request=++reportEpoch.current;copyLock.current=true;setCopying(true);setReportState("pending");
  try{const success=await write;if(request===reportEpoch.current)setReportState(success?"copied":"manual");}
  finally{finishFocus();copyLock.current=false;setCopying(false);}
 }
 async function saveReport(button:HTMLButtonElement){
  if(!active||disabled||!result||lock.current||copyLock.current||saveLock.current)return;
  const finishFocus=trackReportFocus(button);
  const request=++reportEpoch.current;saveLock.current=true;setSaving(true);setSaveStatus("idle");
  try{
   const name=(id==="rtl"?"mano-rtl-audit":"mano-assembly-audit")+(earlier?"-earlier":"")+"."+reportFormat;
   const saved=await saveExportFile(report,name,reportFormat==="json"?"audit_json":"audit_csv");
   if(request===reportEpoch.current)setSaveStatus(saved?"saved":"cancelled");
  }catch{if(request===reportEpoch.current)setSaveStatus("failed");}
  finally{finishFocus();saveLock.current=false;setSaving(false);}
 }
 const breakdown=useMemo(()=>result?auditDifferenceSummary(result.rows):null,[result]);
 const targets=useMemo(()=>result?{first:auditDifferenceTarget(result.rows,selected,"first"),previous:auditDifferenceTarget(result.rows,selected,"previous"),next:auditDifferenceTarget(result.rows,selected,"next"),last:auditDifferenceTarget(result.rows,selected,"last")}:null,[result,selected]);
 useLayoutEffect(()=>{
  if(focusRow.current===null)return;
  const key=focusRow.current;focusRow.current=null;
  tableRef.current?.querySelector<HTMLButtonElement>('[data-testid="'+id+'-audit-select-'+key+'"]')?.focus();
 },[id,view,selected]);
 function locate(key:number,allowMatching:boolean){
  if(!result||!active||disabled)return;
  const filter=onlyChanged&&!allowMatching;
  const found=auditLocate(result.rows,key,filter);
  if(!found){setJumpProblem("missing");return;}
  if(onlyChanged&&allowMatching)setOnlyChanged(false);
  setJumpProblem(null);setJump(program?hex(key,3):String(key));
  if(view?.page===found.page&&filter===onlyChanged&&selected===key){
   focusRow.current=null;
   tableRef.current?.querySelector<HTMLButtonElement>('[data-testid="'+id+'-audit-select-'+key+'"]')?.focus();
  }else focusRow.current=key;
  setPage(found.page);setSelected(key);
 }
 function submitJump(){if(!active||disabled)return;const key=parseAuditKey(jump,program);if(key===null){setJumpProblem("invalid");return;}locate(key,true);}
 function changePage(next:number){focusRow.current=null;setPage(next);setSelected(null);setJumpProblem(null);}
 const detail=view?.rows.find(r=>r.key===selected);
 const bits=detail?auditBits(detail):null;
 async function run(){
  if(!active||disabled||lock.current||copyLock.current||saveLock.current||!tauri?.core?.invoke)return;
  const current=++epoch.current;lock.current=true;setBusy(true);setError(null);
  try{
   const reply=await tauri.core.invoke<unknown>("verify_translation_words",{assembly,rtl,program});
   if(current!==epoch.current)return;
   const validated=validateWordAudit(reply,program,rtl!==null);
   if(!validated)throw Error("Invalid native audit reply");
   clearResult();setResult(validated);
  }catch(e){
   if(current!==epoch.current)return;
   const reportedStage=typeof e==="object"&&e!==null&&"stage" in e?e.stage:undefined;
   const stage=typeof reportedStage==="string"&&["reference","render","recompile","encode"].includes(reportedStage)?reportedStage:"unknown";
   const fault=diagnostic(e);
   // The fallback label is for display only. Earlier evidence can survive
   // only the explicit native interrupted-worker diagnostic.
   if(reportedStage!=="unknown"||fault.code!=="AUDIT_INTERNAL")clearResult();
   setError({stage,diagnostic:fault});
  }finally{if(current===epoch.current){lock.current=false;setBusy(false);}}
 }
 const stages:Record<string,string>=fa?{reference:"اسمبل ورودی مرجع",render:"تولید RTL آدرس‌دار",recompile:"تبدیل مجدد RTL",encode:"کدگذاری مجدد",unknown:"پاسخ موتور"}:{reference:"Assemble reference",render:"Render addressed RTL",recompile:"Recompile RTL",encode:"Encode rebuilt listing",unknown:"Engine reply"};
 const auditState=busy?"pending":error?"earlier":"current";
 const cell=(w:AuditWord|null)=>w===null?"—":hex(w.word)+(program?(w.data?" · DATA":" · WORD"):"");
 const scoped=program?(fa?"تصویر حافظه، نوع داده/دستور و ENTRY":"Allocated memory, data/instruction kind and ENTRY"):(fa?"فقط ترتیب کلمات دستور؛ بدون اثبات چیدمان و داده‌ها":"Instruction words in source order only; not layout or data");
 return <section className="wordAudit" data-testid={id+"-word-audit"}>
  <div className="wordAuditHeading"><h3>{fa?"آزمون رفت‌وبرگشت کلمات ماشین":"Machine-word round-trip audit"}</h3><button type="button" data-testid={id+"-audit-run"} disabled={!active||disabled||saving||copying||!tauri?.core?.invoke} aria-disabled={busy||undefined} onClick={()=>void run()}>{busy?(fa?"در حال بررسی…":"Checking…"):(fa?"بررسی واقعی":"Run audit")}</button></div>
  <p className="hint">{rtl===null?(fa?"خروجی اسمبلی با RTL آدرس‌دار تولیدشده از همان خروجی و اسمبل مجدد سنجیده می‌شود؛ اثبات مستقلی از معادل بودن RTL اصلی نیست.":"Checks emitted Assembly against newly rendered addressed RTL and its reassembly; not independent proof of the original RTL semantics."):(fa?"خود خروجی RTL نمایش‌داده‌شده، بدون افزودن آدرس گمشده، دوباره تبدیل و با اسمبلی ورودی مقایسه می‌شود.":"Recompiles the displayed RTL itself, without filling missing addresses, and compares it with the original Assembly.")}</p>
  <p className="hint">{scoped}. {fa?"این آزمون اجرای پردازنده، زمان‌بندی یا وقفه را تضمین نمی‌کند.":"Not a CPU execution, timing or interrupt equivalence proof."} {guided&&(fa?"توالی راهنما همچنان غیرتک‌دستوری است.":"Guided sequences remain non-single-instruction expansions.")}</p>
  {error&&<p role="status" className="rtlError" data-testid={id+"-audit-error"}>{fa?"بررسی کامل نشد":"Audit incomplete"} · {stages[error.stage]} · {error.diagnostic.code} · {localizeDiagnostic(error.diagnostic,lang).message}</p>}
  {result&&view&&<>
   <p role="status" data-testid={id+"-audit-status"} data-match={result.matches} data-audit-state={auditState}>
    {auditState==="pending"?(fa?"بررسی جدید در جریان است؛ نتیجهٔ تأییدشدهٔ قبلی: ":"Recheck pending; earlier verified result: ")
     :auditState==="earlier"?(fa?"بررسی جدید کامل نشد؛ نتیجهٔ تأییدشدهٔ قبلی: ":"Recheck incomplete; earlier verified result: "):null}
    {result.matches?(fa?"در محدوده اعلام‌شده، کلمات یکسان‌اند.":"Words match within the stated scope."):(fa?"اختلاف در کلمات یا نقطه ورود پیدا شد.":"Word or entry differences found.")}</p>
   <div className="wordAuditMetrics"><div>{fa?"مرجع":"Reference"}<strong>{result.expected_count}</strong></div><div>{fa?"بازسازی":"Rebuilt"}<strong>{result.actual_count}</strong></div><div>{fa?"ردیف متفاوت":"Different rows"}<strong>{result.changed}</strong></div></div>
   {program&&<div className="wordAuditEntryLinks"><p dir="ltr" data-testid={id+"-audit-entry"}>ENTRY {hex(result.expected_entry!,3)} → {hex(result.actual_entry!,3)}</p><button type="button" disabled={disabled||!active} data-testid={id+"-audit-reference-entry"} onClick={()=>locate(result.expected_entry!,true)}>{fa?"ورود مرجع":"Reference entry"}</button><button type="button" disabled={disabled||!active} data-testid={id+"-audit-rebuilt-entry"} onClick={()=>locate(result.actual_entry!,true)}>{fa?"ورود بازسازی":"Rebuilt entry"}</button>{result.expected_entry!==result.actual_entry&&<p className="rtlError" data-testid={id+"-audit-entry-difference"}>{fa?"نقطه ورود متفاوت است؛ حتی اگر همه کلمات برابر باشند.":"Entry points differ, even if all words match."}</p>}</div>}
   {(result.omitted_data>0||result.omitted_layout)&&<p className="rtlError" data-testid={id+"-audit-omissions"}>{fa?"این تطبیق فقط دستورها را پوشش می‌دهد؛ داده و چیدمان اصلی در این آزمون سنجیده نشده‌اند.":"Match is instruction-only: original data and/or layout were not checked."} ({result.omitted_data} DATA)</p>}
   <section className="wordAuditReport" data-testid={id+"-audit-report"}>
    <h4>{fa?"گزارش کامل آزمون":"Complete audit report"}</h4>
    {earlier&&<p className="hint" data-testid={id+"-audit-report-earlier"}>{fa?"گزارشِ ذخیره یا کپی‌شده مشخص می‌کند که نتیجه مربوط به آزمون قبلی است.":"Saved and copied reports identify this as an earlier result."}</p>}
    <p className="hint">{fa?"همه ردیف‌ها و محدودیت‌های آزمون؛ مستقل از فیلتر و صفحه فعلی. متن ورودی در گزارش درج نمی‌شود.":"All rows and audit limitations, independent of the current filter and page. Source text is not included."}</p>
    <div className="wordAuditHeading"><label>{fa?"قالب گزارش":"Report format"} <select aria-label={fa?"قالب گزارش":"Report format"} data-testid={id+"-audit-report-format"} disabled={busy||saving||copying} value={reportFormat} onChange={e=>setReportFormat(e.target.value as "json"|"csv")}><option value="json">JSON</option><option value="csv">CSV</option></select></label><button type="button" disabled={!active||disabled||busy||saving||copying} data-testid={id+"-audit-copy-report"} aria-disabled={clipboardPending||undefined} onClick={event=>void copyReport(event.currentTarget)}>{fa?"کپی گزارش":"Copy report"}</button><button type="button" disabled={!active||disabled||busy||saving||copying} data-testid={id+"-audit-save-report"} onClick={event=>void saveReport(event.currentTarget)}>{saving?(fa?"در حال ذخیره…":"Saving…"):(fa?"ذخیره گزارش":"Save report")}</button></div>
    <p className="hint" role="status" data-testid={id+"-audit-save-status"}>{saveStatus==="saved"?(fa?"گزارش ذخیره شد.":"Report saved."):saveStatus==="cancelled"?(fa?"ذخیره لغو شد.":"Save cancelled."):saveStatus==="failed"?(fa?"ذخیره ناموفق بود؛ کپی گزارش همچنان ممکن است.":"Save failed; you can still copy the report."):""}</p>
    <p className="hint" role="status" data-testid={id+"-audit-report-status"}>{reportState==="pending"?(fa?"در حال کپی…":"Copying…"):clipboardPending?clipboardWaitMessage(lang):reportState==="copied"?(fa?"گزارش کپی شد.":"Report copied."):reportState==="manual"?(fa?"متن کامل گزارش را دستی کپی کنید.":"Copy the complete report manually."):""}</p>
    {reportState==="manual"&&!busy&&!clipboardPending&&active&&!disabled&&<textarea data-testid={id+"-audit-report-fallback"} aria-label={fa?"متن گزارش":"Report text"} readOnly dir="ltr" spellCheck={false} value={report} onFocus={e=>e.currentTarget.select()}/>}
   </section>
   {breakdown&&targets&&<section className="wordAuditNavigator" aria-label={fa?"پیمایش مقایسه":"Comparison navigation"}>
    <h4>{fa?"پیدا کردن اختلاف‌ها":"Find differences"}</h4>
    <div className="wordAuditBreakdown">{([["equal",fa?"برابر":"Equal"],["word",fa?"بیت متفاوت":"Different bits"],["kind",fa?"فقط نوع متفاوت":"Kind only"],["added",fa?"افزوده":"Added"],["missing",fa?"حذف‌شده":"Missing"]] as const).map(([key,label])=><div key={key} data-testid={id+"-audit-count-"+key}>{label}<strong dir="ltr">{breakdown[key]}</strong></div>)}</div>
    <p className="hint">{fa?"دسته‌ها هم‌پوشانی ندارند؛ اگر بیت و نوع هر دو متفاوت باشند، ردیف در بیت متفاوت شمرده می‌شود.":"Categories are disjoint; a row with both changed bits and kind counts under Different bits."}</p>
    <form className="wordAuditJump" onSubmit={e=>{e.preventDefault();submitJump();}}>
     <label>{program?(fa?"آدرس شانزدهی (000–FFF)":"Hex address (000–FFF)"):(fa?"شماره دستور (1–4096)":"Instruction row (1–4096)")}<input dir="ltr" value={jump} maxLength={32} spellCheck={false} autoComplete="off" disabled={!active||disabled} aria-invalid={jumpProblem!==null} aria-describedby={jumpProblem?id+"-audit-jump-error":undefined} data-testid={id+"-audit-jump-input"} onChange={e=>{setJump(e.target.value);setJumpProblem(null);}}/></label><button type="submit" disabled={!active||disabled||!jump.trim()} data-testid={id+"-audit-jump"}>{fa?"برو":"Go to row"}</button>
    </form>
    {jumpProblem&&<p className="rtlError" role="status" id={id+"-audit-jump-error"} data-testid={id+"-audit-jump-error"}>{jumpProblem==="invalid"?(fa?"شماره یا آدرس نامعتبر است.":"Invalid row or address."):(fa?"این ردیف در مقایسه موجود نیست.":"This row is not present in the comparison.")}</p>}
    <div className="wordAuditNavButtons">{([["first",fa?"اولین اختلاف":"First difference"],["previous",fa?"اختلاف قبلی":"Previous difference"],["next",fa?"اختلاف بعدی":"Next difference"],["last",fa?"آخرین اختلاف":"Last difference"]] as const).map(([key,label])=><button type="button" key={key} disabled={!active||disabled||targets[key]===null} data-testid={id+"-audit-diff-"+key} onClick={()=>{const target=targets[key];if(target!==null)locate(target,false);}}>{label}</button>)}</div>
   </section>}
   <label className="wordAuditFilter"><input type="checkbox" checked={onlyChanged} data-testid={id+"-audit-differences"} onChange={e=>{setOnlyChanged(e.target.checked);changePage(0);}}/>{fa?"فقط اختلاف‌ها":"Differences only"}</label>
   <div className="wordAuditTable" tabIndex={0} ref={tableRef}><table><thead><tr><th>{program?(fa?"آدرس":"Address"):"#"} </th><th>{fa?"مرجع":"Reference"}</th><th>{fa?"بازسازی":"Rebuilt"}</th><th>{fa?"نتیجه":"Result"}</th></tr></thead><tbody>{view.rows.map(row=><tr key={row.key} data-testid={id+"-audit-row-"+row.key} data-match={row.same}><th dir="ltr"><button type="button" className="auditWordSelect" aria-pressed={selected===row.key} data-testid={id+"-audit-select-"+row.key} onClick={()=>{setSelected(selected===row.key?null:row.key);setJump(program?hex(row.key,3):String(row.key));setJumpProblem(null);}}>{program?hex(row.key,3):row.key}</button></th><td dir="ltr">{cell(row.expected)}</td><td dir="ltr">{cell(row.actual)}</td><td>{row.same?(fa?"یکسان":"Match"):(fa?"متفاوت":"Different")}</td></tr>)}</tbody></table></div>
   {detail&&bits&&<div className="auditBits" data-testid={id+"-audit-bit-detail"}>
    <h4>{fa?"مقایسه بیت‌به‌بیت":"Bit-by-bit comparison"} · <span dir="ltr">{program?hex(detail.key,3):detail.key}</span></h4>
    {bits.mask!==null?<><div className="auditBitRows" dir="ltr">
     <small>{fa?"بیت":"Bit"}</small>{Array.from({length:16},(_,i)=><small key={i}>{15-i}</small>)}
     {([["REF",detail.expected!.word],["NEW",detail.actual!.word]] as const).map(([name,value])=><div className="auditBitLine" key={name}><small>{name}</small>{Array.from({length:16},(_,i)=><code key={i} data-changed={bits.bits.includes(15-i)}>{(value>>(15-i))&1}</code>)}</div>)}
    </div><p data-testid={id+"-audit-xor"} dir="ltr">XOR = {hex(bits.mask)} · Δ bits: {bits.bits.length?bits.bits.join(", "):"—"}</p></>:<p>{bits.kind==="added"?(fa?"کلمه فقط در بازسازی موجود است.":"Word exists only in rebuilt output."):(fa?"کلمه در بازسازی موجود نیست.":"Word missing from rebuilt output.")}</p>}
    {bits.dataKindChanged&&<p>{fa?"نوع داده/دستور متفاوت است؛ حتی اگر بیت‌ها یکسان باشند.":"Data/instruction kind differs, even if the bits match."}</p>}
   </div>}
   {view.count===0&&<p className="hint">{program&&result.expected_entry!==result.actual_entry?(fa?"ردیف‌ها یکسان‌اند، اما نقطه ورود متفاوت است.":"Rows match, but the entry point differs."):(fa?"ردیف متفاوتی وجود ندارد.":"No differing rows.")}</p>}
   <div className="wordAuditHeading"><button type="button" data-testid={id+"-audit-prev-page"} disabled={view.page===0} onClick={()=>changePage(view.page-1)}>{fa?"قبلی":"Previous"}</button><span dir="ltr" data-testid={id+"-audit-page"}>{view.page+1} / {view.pages}</span><button type="button" data-testid={id+"-audit-next-page"} disabled={view.page+1>=view.pages} onClick={()=>changePage(view.page+1)}>{fa?"بعدی":"Next"}</button></div>
  </>}
 </section>;
}
