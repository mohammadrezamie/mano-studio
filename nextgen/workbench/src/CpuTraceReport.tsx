import {useMemo,useState,useRef,useLayoutEffect} from "react";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import {reportJson,reportCsv,indexTraceReport,previewTraceReport} from "./trace-report.js";
import type {ReportTrace} from "./trace-report.js";
type Format="trace_json"|"trace_csv";
const memoryPageSize=64;
const hex=(n:number,width:number)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuTraceReport({lang,trace,source,index,active,blocked,onSave}:{lang:"en"|"fa";trace:ReportTrace;source:string;index:number;active:boolean;blocked:boolean;onSave:(content:string,name:string,format:Format)=>Promise<string|null>}){
 const fa=lang==="fa",[scope,setScope]=useState<"selected"|"all">("selected"),[includeSource,setIncludeSource]=useState(false),[changedOnly,setChangedOnly]=useState(false),[status,setStatus]=useState("");
 const [opened,setOpened]=useState(false),[saving,setSaving]=useState(false),[memoryPage,setMemoryPage]=useState(0);
 const request=useRef(false),revision=useRef(0);
 const end=scope==="all"?trace.frames.length:index;
 const reportIndex=useMemo(()=>opened&&active?indexTraceReport(trace):null,[trace,opened,active]);
 const report=useMemo(()=>reportIndex?previewTraceReport(reportIndex,end):null,[reportIndex,end]);
 const shown=useMemo(()=>report?.touched.filter(row=>!changedOnly||row.before!==row.after)??[],[report,changedOnly]);
 const pages=Math.max(1,Math.ceil(shown.length/memoryPageSize)),page=Math.min(memoryPage,pages-1);
 const first=page*memoryPageSize;
 useLayoutEffect(()=>{setMemoryPage(0);},[trace]);
 useLayoutEffect(()=>{if(memoryPage>page)setMemoryPage(page);},[memoryPage,page]);
 const trackSaveFocus=useNativeSaveFocus(active&&opened,saving);
 useLayoutEffect(()=>{revision.current++;setStatus("");return()=>{revision.current++;};},[trace,end,includeSource,source,active,opened]);
 async function save(format:Format,button:HTMLButtonElement){
  if(!active||!opened||blocked||request.current)return;
  request.current=true;
  const id=revision.current,finishFocus=trackSaveFocus(button);
  setSaving(true);
  setStatus(fa?"در حال ذخیره گزارش…":"Saving report…");
  try{
   const content=format==="trace_json"?reportJson(trace,end,includeSource?source:null):reportCsv(trace,end);
   const name=format==="trace_json"?"mano-trace.json":"mano-trace.csv";
   const saved=await onSave(content,name,format);
   if(id===revision.current)setStatus(saved?(fa?"گزارش ذخیره شد: ":"Report saved: ")+saved:(fa?"ذخیره لغو شد":"Save cancelled"));
  }catch{if(id===revision.current)setStatus(fa?"خطای ذخیره گزارش.":"Report save failed.");}
  finally{finishFocus();request.current=false;setSaving(false);}
 }
 const s=report?.stats;
 const metrics=[
  [fa?"سیکل ساعت":"Clocks",s?.clocks],[fa?"دستور کامل":"Completed instructions",s?.instructions],[fa?"وقفه کامل":"Completed interrupts",s?.interrupts],[fa?"واکشی":"Fetches",s?.fetches],
  [fa?"خواندن داده":"Data reads",s?.dataReads],[fa?"نوشتن":"Writes",s?.writes],[fa?"رخداد دستگاه":"Device events",s?.deviceEvents],[fa?"آدرس تغییر یافته":"Changed addresses",s?.changed]
 ] as const;
 return <details className="cpuTraceDebugger" data-testid="cpu-trace-report" onToggle={event=>setOpened(event.currentTarget.open)}>
  <summary>{fa?"تحلیل اجرا و گزارش آزمایشگاه":"Execution analysis & lab report"}</summary>
  {report&&s&&<>
 <div className="cpuDebugControls"><label>{fa?"دامنه گزارش":"Report scope"}<select data-testid="cpu-report-scope" value={scope} onChange={e=>{setScope(e.target.value as "selected"|"all");setMemoryPage(0);}}><option value="selected">{fa?"تا سیکل انتخاب شده":"Through selected clock"}</option><option value="all">{fa?"تمام رد ثبت شده":"Entire recorded trace"}</option></select></label><span data-testid="cpu-report-range" dir="ltr">{end} / {trace.frames.length}</span></div>
  <p className="hint" data-testid="cpu-report-outcome">{report.selection==="historical_prefix"?(fa?"این گزارش فقط بخشی از تاریخچه است؛ نتیجه نهایی به کل رد ثبت‌شده تعلق دارد.":"Historical prefix only; the recorded stop belongs to the entire trace."):(fa?"نتیجه انتهای رد ثبت‌شده: ":"Recorded trace endpoint: ")+trace.stop}{s.partial&&(fa?" · چرخه دستور/وقفه ناقص است.":" · An instruction/interrupt cycle is incomplete.")}</p>
  <div className="cpuReportMetrics">{metrics.map(([label,value],i)=><div key={i}><small>{label}</small><strong data-testid={"cpu-report-metric-"+i}>{value}</strong></div>)}</div>
  <h3>{fa?"تغییرات حافظه":"Memory changes"}</h3>
  <label><input type="checkbox" checked={changedOnly} onChange={e=>{setChangedOnly(e.target.checked);setMemoryPage(0);}} data-testid="cpu-report-changed-only"/> {fa?"فقط مقادیر متفاوت از تصویر اولیه":"Only values differing from initial image"}</label>
  <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"آدرس":"Address"}</th><th>{fa?"قبل":"Initial"}</th><th>{fa?"بعد":"Selected"}</th><th>{fa?"نوشتن‌ها":"Writes"}</th><th>{fa?"آخرین سیکل":"Last clock"}</th></tr></thead><tbody>{shown.slice(first,first+memoryPageSize).map(row=><tr key={row.address} data-testid="cpu-report-memory-row"><td dir="ltr">{hex(row.address,3)}</td><td dir="ltr">{hex(row.before,4)}</td><td dir="ltr">{hex(row.after,4)}</td><td>{row.count}</td><td>{row.lastClock}</td></tr>)}</tbody></table></div>
  {shown.length===0&&<p className="hint" data-testid="cpu-report-memory-empty">{changedOnly?(fa?"مقداری نسبت به تصویر اولیه تغییر نکرده است.":"No values differ from the initial image."):(fa?"در این بازه چیزی در حافظه نوشته نشده است.":"No memory writes in this scope.")}</p>}
  {pages>1&&<div className="cpuDebugControls" role="group" aria-label={fa?"صفحه‌های تغییرات حافظه":"Memory change pages"}>
   <button type="button" aria-disabled={page===0} data-testid="cpu-report-memory-prev" onClick={()=>{if(page>0)setMemoryPage(page-1);}}>{fa?"صفحه قبل":"Previous page"}</button>
   <span role="status" dir="ltr" data-testid="cpu-report-memory-page">{first+1}–{Math.min(first+memoryPageSize,shown.length)} / {shown.length}</span>
   <button type="button" aria-disabled={page===pages-1} data-testid="cpu-report-memory-next" onClick={()=>{if(page<pages-1)setMemoryPage(page+1);}}>{fa?"صفحه بعد":"Next page"}</button>
  </div>}
  <p className="hint">{fa?"گزارش شامل داده‌های واقعی ثبت‌شده است؛ فایل گزارش پروژه قابل ازسرگیری نیست. CSV متن برنامه را ذخیره نمی‌کند.":"Reports contain actual recorded data, not a resumable project. CSV never includes program source."}</p>
  <label><input type="checkbox" checked={includeSource} onChange={e=>setIncludeSource(e.target.checked)} data-testid="cpu-report-include-source"/> {fa?"افزودن متن اسمبلی به JSON":"Include Assembly source in JSON"}</label>
  <div className="cpuDebugControls"><button disabled={blocked||saving} data-testid="cpu-report-json" onClick={event=>void save("trace_json",event.currentTarget)}>{fa?"ذخیره گزارش JSON":"Save JSON report"}</button><button disabled={blocked||saving} data-testid="cpu-report-csv" onClick={event=>void save("trace_csv",event.currentTarget)}>{fa?"ذخیره جدول CSV":"Save CSV table"}</button></div>
  <p role="status" data-testid="cpu-report-status" dir="auto">{status}</p>
 </>}
 </details>;
}
