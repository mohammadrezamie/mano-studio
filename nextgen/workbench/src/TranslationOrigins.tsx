import {revealTextareaSelection} from "./revealTextareaSelection";
import {useMemo,useRef,useState} from "react";
import {indexOrigins,filterOrigins,originPage,rowSpan,originCoverage,originAnchorPage,filterOriginGaps} from "./translation-origins.js";
import type {OriginRow} from "./translation-origins.js";
import "./translation-origins.css";
export function selectTextareaRows(element:HTMLTextAreaElement|null,first:number,last=first){
 if(!element)return false;
 const span=rowSpan(element.value,first,last);if(!span)return false;
 revealTextareaSelection(element,span.start,span.end);
 return true;
}
export function TranslationOrigins({id,lang,source,output,rows,active,disabled,onSource,onOutput,guided,program}:{id:"rtl"|"reverse";lang:"en"|"fa";source:string;output:string;rows:OriginRow[];active:boolean;disabled:boolean;onSource:(line:number)=>boolean;onOutput:(first:number,last:number)=>boolean;guided:boolean;program:boolean}){
 const fa=lang==="fa",[open,setOpen]=useState(false),[query,setQuery]=useState(""),[page,setPage]=useState(0),[message,setMessage]=useState("");
 const indexed=useMemo(()=>open?indexOrigins(rows,source,output):[],[open,rows,source,output]);
 const filtered=useMemo(()=>filterOrigins(indexed,query),[indexed,query]);
 const view=originPage(filtered,page)!;
 const coverage=useMemo(()=>open?originCoverage(rows,output):null,[open,rows,output]);
 const [gapQuery,setGapQuery]=useState(""),[gapPage,setGapPage]=useState(0);
 const gapMatches=useMemo(()=>filterOriginGaps(coverage?.gaps??[],gapQuery),[coverage,gapQuery]);
 const gapView=originPage(gapMatches,gapPage)!;
 const gapInput=useRef<HTMLInputElement>(null);
 function changeGapQuery(value:string){setGapQuery(value);setGapPage(0);setMessage("");}
 function clearGapQuery(){gapInput.current?.focus();changeGapQuery("");}
 const [selected,setSelected]=useState<number|null>(null);
 const searchInput=useRef<HTMLInputElement>(null);
 function changeQuery(value:string){setQuery(value);setPage(0);setMessage("");}
 function clearQuery(){searchInput.current?.focus();changeQuery("");}
 function jump(ordinal:number){
  const next=originAnchorPage(indexed,ordinal);
  if(next!==null){setQuery("");setPage(next);setSelected(ordinal);}
 }
 function seek(action:()=>boolean){if(!active||disabled)return;setMessage(action()?"":(fa?"ویرایشگر در دسترس نیست؛ دوباره تلاش کنید.":"Editor unavailable; try again."));}
 return <details className="translationOrigins" data-testid={id+"-origins"} open={open}>
  <summary onClick={e=>{e.preventDefault();setOpen(v=>!v);setMessage("");}}>{fa?"ردیابی منشأ دستورها":"Instruction origin explorer"} <span dir="ltr">{rows.length}</span></summary>
  {open&&<div className="translationOriginsBody">
   <p className="hint">{fa?"هر ردیف، خط مبدأ ثبت‌شده توسط موتور و بازه دستور خروجی را نشان می‌دهد؛ این نقشه ترتیب اجرای پردازنده نیست.":"Each row shows the engine-reported source anchor and exact emitted instruction range. This is not CPU execution order."}</p>
   {coverage&&<div className="translationOriginMetrics" data-testid={id+"-origin-metrics"}>
    <div><small>{fa?"دستورهای خروجی":"Instructions"}</small><strong dir="ltr">{coverage.instructions}</strong></div>
    <div><small>{fa?"خط‌های مبدأ ثبت‌شده":"Source anchors"}</small><strong dir="ltr">{coverage.anchors}</strong></div>
    <div><small>{fa?"ردیف‌های خروجی نگاشت‌شده":"Mapped output rows"}</small><strong dir="ltr">{coverage.mapped} / {coverage.total}</strong></div>
    <div><small>{fa?"ردیف‌های خارج از نگاشت":"Unmapped rows"}</small><strong dir="ltr">{coverage.unmapped}</strong></div>
   </div>}
   {coverage&&coverage.gaps.length>0&&<details className="translationOriginGaps" data-testid={id+"-origin-gaps"}>
    <summary>{fa?"ردیف‌های خارج از بازه دستورها":"Rows outside instruction ranges"} ({coverage.gaps.length})</summary>
    <p className="hint">{fa?"این بازه‌ها ممکن است شامل اعلان، داده، توضیح یا جداکننده باشند؛ این شمارش خطای تبدیل نیست.":"These ranges can contain directives, data, notes or separators. This count does not indicate a conversion error."}</p>
    <label>{fa?"یافتن بازه با شمارهٔ ردیف خروجی":"Find a gap by output row or range"}
     <input ref={gapInput} dir="ltr" inputMode="text" maxLength={48} aria-describedby={id+"-gap-help"} data-testid={id+"-gap-search"} value={gapQuery} onChange={e=>changeGapQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"&&gapQuery&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();clearGapQuery();}}}/>
    </label>
    <div className="translationOriginPaging"><small id={id+"-gap-help"}>{fa?"مثال: ۲۵ یا ۲۵–۴۰":"Example: 25 or 25–40"}</small>{gapQuery&&<button type="button" data-testid={id+"-gap-clear"} onClick={clearGapQuery}>{fa?"پاک‌کردن":"Clear"}</button>}</div>
    <div className="translationGapResults" data-testid={id+"-gap-results"}>{gapView.rows.map(g=><button type="button" key={g.first} disabled={!active||disabled} data-testid={id+"-origin-gap-"+g.first} dir="ltr" onClick={()=>seek(()=>onOutput(g.first,g.last))}>{g.first===g.last?g.first:g.first+"–"+g.last}</button>)}</div>
    {!gapView.rows.length&&<p className="hint">{fa?"بازه‌ای پیدا نشد.":"No matching gap."}</p>}
    <div className="translationOriginPaging"><button type="button" data-testid={id+"-gap-prev"} aria-disabled={gapView.page===0} onClick={()=>{if(gapView.page>0)setGapPage(gapView.page-1);}}>{fa?"قبلی":"Previous"}</button><span dir="ltr" role="status" aria-atomic="true" data-testid={id+"-gap-page"}>{gapView.page+1} / {gapView.pages} · {gapMatches.length} / {coverage.gaps.length}</span><button type="button" data-testid={id+"-gap-next"} aria-disabled={gapView.page+1>=gapView.pages} onClick={()=>{if(gapView.page+1<gapView.pages)setGapPage(gapView.page+1);}}>{fa?"بعدی":"Next"}</button></div>
   </details>}
   {guided&&<p className="hint">{fa?"چند دستور ممکن است از یک خط ایجاد شوند؛ توالی راهنما معادل یک دستور مستقل مانو نیست.":"Several instructions may share one source anchor. A guided sequence is not one Mano instruction."}</p>}
   {program&&<p className="hint">{fa?"داده‌ها، اعلان‌های چیدمان و توضیحات خارج از بازه دستورها در این فهرست نیستند.":"Data, layout directives and notes outside instruction ranges are not listed here."}</p>}
   <label>{fa?"جست‌وجو در متن مبدأ و خروجی نگاشت‌شده":"Search mapped source and output"}
    <input ref={searchInput} data-testid={id+"-origin-search"} aria-describedby={id+"-origin-query-help"} dir="auto" maxLength={180} value={query} onChange={e=>changeQuery(e.target.value)} onKeyDown={e=>{
     if(e.key==="Escape"&&query&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();clearQuery();}
    }}/></label>
   <div className="translationOriginPaging">
    <small id={id+"-origin-query-help"}>{fa?"متن، شمارهٔ خط مبدأ یا خروجی، یا بازه:":"Search text, or a source/output line or range:"} <bdi dir="ltr">s:2</bdi> · <bdi dir="ltr">o:2–4</bdi></small>
    {query&&<button type="button" data-testid={id+"-origin-clear"} onClick={clearQuery}>{fa?"پاک‌کردن جست‌وجو":"Clear search"}</button>}
   </div>
   <p role="status" aria-atomic="true" className="visuallyHidden" data-testid={id+"-origin-search-status"}>{query.trim()&&(fa?filtered.length.toLocaleString("fa-IR")+" دستور پیدا شد.":filtered.length+(filtered.length===1?" instruction found.":" instructions found."))}</p>
   <div className="translationOriginList" data-testid={id+"-origin-list"}>
    {view.rows.map(row=><div className="translationOriginRow" key={row.ordinal} data-testid={id+"-origin-row-"+row.ordinal} data-selected={selected===row.ordinal}>
     <span className="translationOriginOrdinal" dir="ltr">#{row.ordinal}</span>
     <button type="button" disabled={!active||disabled} data-testid={id+"-origin-source-"+row.ordinal} onClick={()=>{setSelected(row.ordinal);seek(()=>onSource(row.line));}}><small>{fa?"مبدأ":"Source"} <b dir="ltr">{row.line}</b></small><code dir="ltr">{row.sourceMatchPreview??row.sourcePreview}</code></button>
     <button type="button" disabled={!active||disabled} data-testid={id+"-origin-output-"+row.ordinal} onClick={()=>{setSelected(row.ordinal);seek(()=>onOutput(row.first,row.last));}}><small>{fa?"خروجی":"Output"} <b dir="ltr">{row.first===row.last?row.first:row.first+"–"+row.last}</b>{row.outputMatch&&<span data-testid={id+"-origin-output-match-"+row.ordinal} data-line={row.outputMatch.line}> · {fa?"تطبیق در خط":"Match on row"} <b dir="ltr">{row.outputMatch.line}</b></span>}</small><code dir="ltr">{row.outputMatch?.preview??row.outputPreview}</code></button>
    </div>)}
    {!view.rows.length&&<p className="hint">{fa?"نتیجه‌ای پیدا نشد.":"No matching instruction."}</p>}
   </div>
   {selected!==null&&<div className="translationOriginPaging" data-testid={id+"-origin-selected"}>
    <span dir="ltr" role="status" aria-atomic="true">#{selected} / {rows.length}</span>
    <button type="button" aria-disabled={selected<=1} data-testid={id+"-origin-previous-instruction"} onClick={()=>{if(selected>1)jump(selected-1);}}>{fa?"دستور قبلی":"Previous instruction"}</button>
    <button type="button" aria-disabled={selected>=rows.length} data-testid={id+"-origin-next-instruction"} onClick={()=>{if(selected<rows.length)jump(selected+1);}}>{fa?"دستور بعدی":"Next instruction"}</button>
   </div>}
   <div className="translationOriginPaging"><button type="button" aria-disabled={view.page===0} data-testid={id+"-origin-prev"} onClick={()=>{if(view.page>0)setPage(view.page-1);}}>{fa?"قبلی":"Previous"}</button><span dir="ltr" role="status" aria-atomic="true" data-testid={id+"-origin-page"}>{view.page+1} / {view.pages} · {filtered.length} / {rows.length}</span><button type="button" aria-disabled={view.page+1>=view.pages} data-testid={id+"-origin-next"} onClick={()=>{if(view.page+1<view.pages)setPage(view.page+1);}}>{fa?"بعدی":"Next"}</button></div>
   {message&&<p role="status">{message}</p>}
  </div>}
 </details>;
}
