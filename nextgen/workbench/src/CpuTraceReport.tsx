import {useMemo,useState,useRef,useEffect} from "react";
import {reportJson,reportCsv,traceReport} from "./trace-report.js";
import type {ReportTrace} from "./trace-report.js";
type Format="trace_json"|"trace_csv";
const hex=(n:number,width:number)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuTraceReport({lang,trace,source,index,blocked,onSave}:{lang:"en"|"fa";trace:ReportTrace;source:string;index:number;blocked:boolean;onSave:(content:string,name:string,format:Format)=>Promise<string|null>}){
 const fa=lang==="fa",[scope,setScope]=useState<"selected"|"all">("selected"),[includeSource,setIncludeSource]=useState(false),[changedOnly,setChangedOnly]=useState(false),[status,setStatus]=useState("");
 const request=useRef(false),revision=useRef(0);
 const end=scope==="all"?trace.frames.length:index;
 const report=useMemo(()=>traceReport(trace,end),[trace,end]);
 const s=report.stats;
 useEffect(()=>{revision.current++;setStatus("");},[trace,end,includeSource]);
 async function save(format:Format){
  if(blocked||request.current)return;
  request.current=true;const id=revision.current;
  setStatus(fa?"در حال ذخیره گزارش…":"Saving report…");
  try{
   const content=format==="trace_json"?reportJson(trace,end,includeSource?source:null):reportCsv(trace,end);
   const name=format==="trace_json"?"mano-trace.json":"mano-trace.csv";
   const saved=await onSave(content,name,format);
   if(id===revision.current)setStatus(saved?(fa?"گزارش ذخیره شد: ":"Report saved: ")+saved:(fa?"ذخیره لغو شد":"Save cancelled"));
  }catch(e){if(id===revision.current)setStatus((fa?"خطای ذخیره گزارش: ":"Report save failed: ")+String(e));}
  finally{request.current=false;}
 }
 const metrics=[
  [fa?"سیکل ساعت":"Clocks",s.clocks],[fa?"دستور کامل":"Completed instructions",s.instructions],[fa?"وقفه کامل":"Completed interrupts",s.interrupts],[fa?"واکشی":"Fetches",s.fetches],
  [fa?"خواندن داده":"Data reads",s.dataReads],[fa?"نوشتن":"Writes",s.writes],[fa?"رخداد دستگاه":"Device events",s.deviceEvents],[fa?"آدرس تغییر یافته":"Changed addresses",s.changed]
 ] as const;
 return <details className="cpuTraceDebugger" data-testid="cpu-trace-report">
  <summary>{fa?"تحلیل اجرا و گزارش آزمایشگاه":"Execution analysis & lab report"}</summary>
  <div className="cpuDebugControls"><label>{fa?"دامنه گزارش":"Report scope"}<select data-testid="cpu-report-scope" value={scope} onChange={e=>setScope(e.target.value as "selected"|"all")}><option value="selected">{fa?"تا سیکل انتخاب شده":"Through selected clock"}</option><option value="all">{fa?"تمام رد ثبت شده":"Entire recorded trace"}</option></select></label><span data-testid="cpu-report-range" dir="ltr">{end} / {trace.frames.length}</span></div>
  <p className="hint" data-testid="cpu-report-outcome">{report.selection==="historical_prefix"?(fa?"این گزارش فقط بخشی از تاریخچه است؛ نتیجه نهایی به کل رد ثبت‌شده تعلق دارد.":"Historical prefix only; the recorded stop belongs to the entire trace."):(fa?"نتیجه انتهای رد ثبت‌شده: ":"Recorded trace endpoint: ")+trace.stop}{s.partial&&(fa?" · چرخه دستور/وقفه ناقص است.":" · An instruction/interrupt cycle is incomplete.")}</p>
  <div className="cpuReportMetrics">{metrics.map(([label,value],i)=><div key={i}><small>{label}</small><strong data-testid={"cpu-report-metric-"+i}>{value}</strong></div>)}</div>
  <h3>{fa?"تغییرات حافظه":"Memory changes"}</h3>
  <label><input type="checkbox" checked={changedOnly} onChange={e=>setChangedOnly(e.target.checked)} data-testid="cpu-report-changed-only"/> {fa?"فقط مقادیر متفاوت از تصویر اولیه":"Only values differing from initial image"}</label>
  <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"آدرس":"Address"}</th><th>{fa?"قبل":"Initial"}</th><th>{fa?"بعد":"Selected"}</th><th>{fa?"نوشتن‌ها":"Writes"}</th><th>{fa?"آخرین سیکل":"Last clock"}</th></tr></thead><tbody>{report.touched.filter(row=>!changedOnly||row.before!==row.after).map(row=><tr key={row.address} data-testid="cpu-report-memory-row"><td dir="ltr">{hex(row.address,3)}</td><td dir="ltr">{hex(row.before,4)}</td><td dir="ltr">{hex(row.after,4)}</td><td>{row.count}</td><td>{row.lastClock}</td></tr>)}</tbody></table></div>
  <p className="hint">{fa?"گزارش شامل داده‌های واقعی ثبت‌شده است؛ فایل گزارش پروژه قابل ازسرگیری نیست. CSV متن برنامه را ذخیره نمی‌کند.":"Reports contain actual recorded data, not a resumable project. CSV never includes program source."}</p>
  <label><input type="checkbox" checked={includeSource} onChange={e=>setIncludeSource(e.target.checked)} data-testid="cpu-report-include-source"/> {fa?"افزودن متن اسمبلی به JSON":"Include Assembly source in JSON"}</label>
  <div className="cpuDebugControls"><button disabled={blocked} data-testid="cpu-report-json" onClick={()=>void save("trace_json")}>{fa?"ذخیره گزارش JSON":"Save JSON report"}</button><button disabled={blocked} data-testid="cpu-report-csv" onClick={()=>void save("trace_csv")}>{fa?"ذخیره جدول CSV":"Save CSV table"}</button></div>
  <p role="status" data-testid="cpu-report-status" dir="auto">{status}</p>
 </details>;
}
