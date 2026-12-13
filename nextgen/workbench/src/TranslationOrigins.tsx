import {useMemo,useState} from "react";
import {indexOrigins,filterOrigins,originPage,rowSpan} from "./translation-origins.js";
import type {OriginRow} from "./translation-origins.js";
import "./translation-origins.css";
export function selectTextareaRows(element:HTMLTextAreaElement|null,first:number,last=first){
 if(!element)return false;
 const span=rowSpan(element.value,first,last);if(!span)return false;
 element.focus();element.setSelectionRange(span.start,span.end);
 // The browser exposes the selection and native keyboard navigation. Do not
 // estimate scroll offsets from line height (wrapped source can differ).
 return true;
}
export function TranslationOrigins({id,lang,source,output,rows,active,disabled,onSource,onOutput,guided,program}:{id:"rtl"|"reverse";lang:"en"|"fa";source:string;output:string;rows:OriginRow[];active:boolean;disabled:boolean;onSource:(line:number)=>boolean;onOutput:(first:number,last:number)=>boolean;guided:boolean;program:boolean}){
 const fa=lang==="fa",[open,setOpen]=useState(false),[query,setQuery]=useState(""),[page,setPage]=useState(0),[message,setMessage]=useState("");
 const indexed=useMemo(()=>open?indexOrigins(rows,source,output):[],[open,rows,source,output]);
 const filtered=useMemo(()=>filterOrigins(indexed,query),[indexed,query]);
 const view=originPage(filtered,page)!;
 function seek(action:()=>boolean){if(!active||disabled)return;setMessage(action()?"":(fa?"ویرایشگر در دسترس نیست؛ دوباره تلاش کنید.":"Editor unavailable; try again."));}
 return <details className="translationOrigins" data-testid={id+"-origins"} onToggle={e=>{setOpen(e.currentTarget.open);setMessage("");}}>
  <summary>{fa?"ردیابی منشأ دستورها":"Instruction origin explorer"} <span dir="ltr">{rows.length}</span></summary>
  {open&&<div className="translationOriginsBody">
   <p className="hint">{fa?"هر ردیف، خط مبدأ ثبت‌شده توسط موتور و بازه دستور خروجی را نشان می‌دهد؛ این نقشه ترتیب اجرای پردازنده نیست.":"Each row shows the engine-reported source anchor and exact emitted instruction range. This is not CPU execution order."}</p>
   {guided&&<p className="hint">{fa?"چند دستور ممکن است از یک خط ایجاد شوند؛ توالی راهنما معادل یک دستور مستقل مانو نیست.":"Several instructions may share one source anchor. A guided sequence is not one Mano instruction."}</p>}
   {program&&<p className="hint">{fa?"داده‌ها، اعلان‌های چیدمان و توضیحات خارج از بازه دستورها در این فهرست نیستند.":"Data, layout directives and notes outside instruction ranges are not listed here."}</p>}
   <label>{fa?"جست‌وجو در پیش‌نمایش (s:خط مبدأ، o:خط خروجی)":"Search previews (s:source line, o:output line)"}<input data-testid={id+"-origin-search"} dir="auto" maxLength={180} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);setMessage("");}}/></label>
   <div className="translationOriginList" data-testid={id+"-origin-list"}>
    {view.rows.map(row=><div className="translationOriginRow" key={row.ordinal} data-testid={id+"-origin-row-"+row.ordinal}>
     <span className="translationOriginOrdinal" dir="ltr">#{row.ordinal}</span>
     <button type="button" disabled={!active||disabled} data-testid={id+"-origin-source-"+row.ordinal} onClick={()=>seek(()=>onSource(row.line))}><small>{fa?"مبدأ":"Source"} <b dir="ltr">{row.line}</b></small><code dir="ltr">{row.sourcePreview}</code></button>
     <button type="button" disabled={!active||disabled} data-testid={id+"-origin-output-"+row.ordinal} onClick={()=>seek(()=>onOutput(row.first,row.last))}><small>{fa?"خروجی":"Output"} <b dir="ltr">{row.first===row.last?row.first:row.first+"–"+row.last}</b></small><code dir="ltr">{row.outputPreview}</code></button>
    </div>)}
    {!view.rows.length&&<p className="hint">{fa?"نتیجه‌ای پیدا نشد.":"No matching instruction."}</p>}
   </div>
   <div className="translationOriginPaging"><button type="button" disabled={view.page===0} data-testid={id+"-origin-prev"} onClick={()=>setPage(view.page-1)}>{fa?"قبلی":"Previous"}</button><span dir="ltr" data-testid={id+"-origin-page"}>{view.page+1} / {view.pages} · {filtered.length} / {rows.length}</span><button type="button" disabled={view.page+1>=view.pages} data-testid={id+"-origin-next"} onClick={()=>setPage(view.page+1)}>{fa?"بعدی":"Next"}</button></div>
   {message&&<p role="status">{message}</p>}
  </div>}
 </details>;
}
