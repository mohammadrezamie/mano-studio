import {adjacentClock,matchingClock,parseTraceAddress,replayMatches} from "./trace-navigation.js";
import type {IndexedTrace,ReplayMarkers} from "./trace-navigation.js";
const hex=(n:number,width:number)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuTraceDebugger({lang,index,trace,markers,onMarkers,onSeek}:{lang:"en"|"fa";index:number;trace:IndexedTrace;markers:ReplayMarkers;onMarkers:(m:ReplayMarkers)=>void;onSeek:(clock:number)=>void}){
 const fa=lang==="fa";
 const active={fetch:parseTraceAddress(markers.fetch),watch:parseTraceAddress(markers.watch),mode:markers.mode};
 const invalidFetch=!!markers.fetch.trim()&&active.fetch===null,invalidWatch=!!markers.watch.trim()&&active.watch===null;
 const previous=adjacentClock(trace.boundaries,index,-1),next=adjacentClock(trace.boundaries,index,1);
 const prevMatch=matchingClock(trace.events,index,-1,active),nextMatch=matchingClock(trace.events,index,1,active);
 const matched=trace.events.some(event=>event.clock===index&&replayMatches(event,active));
 const finished=trace.instructions.filter(row=>row.complete&&!row.interrupt).length;
 const interrupts=trace.instructions.filter(row=>row.complete&&row.interrupt).length;
 const kind={fetch:fa?"واکشی دستور":"Fetch",read:fa?"خواندن داده/اشاره‌گر":"Data/pointer read",write:fa?"نوشتن":"Write"};
 return <section className="cpuTraceDebugger" data-testid="cpu-debugger" aria-label={fa?"اشکال‌زدایی رد اجرا":"Trace debugger"}>
  <h2>{fa?"اشکال‌زدایی و تاریخچه اجرا":"Trace debugger & history"}</h2>
  <p className="hint">{fa?"رد ثبت‌شده را در مرز دستورها مرور کنید؛ توقف‌های بازپخش پس از واکشی یا دسترسی حافظه رخ می‌دهند و اجرای موتور را تغییر نمی‌دهند.":"Navigate recorded instruction boundaries. Replay stops after a matching fetch or memory access; it does not change native execution."}</p>
  <div className="cpuDebugControls">
   <button data-testid="cpu-prev-instruction" disabled={previous===null} onClick={()=>previous!==null&&onSeek(previous)}>{fa?"مرز دستور قبل":"Previous instruction boundary"}</button>
   <button data-testid="cpu-next-instruction" disabled={next===null} onClick={()=>next!==null&&onSeek(next)}>{fa?"مرز دستور بعد":"Next instruction boundary"}</button>
   <span data-testid="cpu-instruction-count">{fa?"دستور کامل: ":"Completed instructions: "}{finished}</span>
   {interrupts>0&&<span data-testid="cpu-interrupt-count">{fa?"وقفه کامل: ":"Completed interrupts: "}{interrupts}</span>}
   {trace.instructions.some(row=>!row.complete)&&<span className="hint">{fa?"آخرین دستور ناقص است.":"Final instruction is incomplete."}</span>}
  </div>
  <div className="cpuDebugControls">
   <label>{fa?"آدرس توقف واکشی (هگز)":"Fetch stop address (hex)"}<input data-testid="cpu-break-address" dir="ltr" value={markers.fetch} onChange={e=>onMarkers({...markers,fetch:e.target.value})} aria-invalid={invalidFetch} placeholder="100"/></label>
   <label>{fa?"آدرس پایش داده (هگز)":"Data watch address (hex)"}<input data-testid="cpu-watch-address" dir="ltr" value={markers.watch} onChange={e=>onMarkers({...markers,watch:e.target.value})} aria-invalid={invalidWatch} placeholder="300"/></label>
   <label>{fa?"نوع پایش":"Watch access"}<select data-testid="cpu-watch-mode" value={markers.mode} onChange={e=>onMarkers({...markers,mode:e.target.value as ReplayMarkers["mode"]})}><option value="both">{fa?"خواندن و نوشتن":"Read and write"}</option><option value="read">{fa?"خواندن":"Read"}</option><option value="write">{fa?"نوشتن":"Write"}</option></select></label>
   <button data-testid="cpu-prev-match" disabled={prevMatch===null} onClick={()=>prevMatch!==null&&onSeek(prevMatch)}>{fa?"توقف قبلی":"Previous match"}</button>
   <button data-testid="cpu-next-match" disabled={nextMatch===null} onClick={()=>nextMatch!==null&&onSeek(nextMatch)}>{fa?"توقف بعدی":"Next match"}</button>
   <button data-testid="cpu-clear-markers" onClick={()=>onMarkers({fetch:"",watch:"",mode:"both"})}>{fa?"پاک کردن توقف‌ها":"Clear stops"}</button>
  </div>
  {(invalidFetch||invalidWatch)&&<p role="status">{fa?"آدرس نامعتبر نادیده گرفته می‌شود؛ محدوده 000 تا FFF است.":"Invalid marker is ignored; use 000–FFF."}</p>}
  {matched&&<p role="status" data-testid="cpu-match-status">{fa?"توقف مطابق در چرخهٔ ":"Matching replay stop at clock "}{index}</p>}
  <details open><summary>{fa?"تاریخچه دستورها":"Instruction history"}</summary>
   <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"چرخه":"Clock"}</th><th>PC</th><th>IR</th><th>{fa?"منبع":"Source"}</th><th>{fa?"وضعیت":"Status"}</th></tr></thead><tbody>
    {trace.instructions.map(row=><tr key={row.start} data-current={index>=row.start&&index<=row.end} data-testid="cpu-instruction-row"><td><button onClick={()=>onSeek(row.end)} dir="ltr">{row.start}–{row.end}</button></td><td dir="ltr">{row.address===null?"—":hex(row.address,3)}</td><td dir="ltr">{row.interrupt?"INT":row.word===null?"—":hex(row.word,4)}</td><td>{row.sourceLine??"—"}</td><td>{row.complete?(fa?"کامل":"Complete"):(fa?"ناقص":"Partial")}</td></tr>)}
   </tbody></table></div>
  </details>
  <details><summary>{fa?"رخدادهای حافظه":"Memory events"} ({trace.events.length})</summary>
   <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"چرخه":"Clock"}</th><th>{fa?"نوع":"Type"}</th><th>{fa?"آدرس":"Address"}</th><th>{fa?"مقدار":"Word"}</th></tr></thead><tbody>
    {trace.events.map((event,i)=><tr key={i} data-current={index===event.clock}><td><button onClick={()=>onSeek(event.clock)}>{event.clock}</button></td><td>{kind[event.kind]}</td><td dir="ltr">{hex(event.address,3)}</td><td dir="ltr">{hex(event.word,4)}</td></tr>)}
   </tbody></table></div>
  </details>
 </section>;
}
