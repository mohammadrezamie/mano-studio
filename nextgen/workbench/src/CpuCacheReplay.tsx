import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import type {TraceEvent} from "./trace-navigation.js";
import {prepareCpuCacheReplay,validateCpuCacheReply,cpuCacheStats,cpuCacheWindow,cpuCachePrefixCount} from "./cpu-cache-replay.js";
import type {CpuCacheConfig,CpuCacheReply} from "./cpu-cache-replay.js";
import "./cpu-cache-replay.css";
type Recorded={image:[number,number][];frames:readonly unknown[]};
type Lang="en"|"fa";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const hex=(n:number,d:number)=>n.toString(16).toUpperCase().padStart(d,"0");
const initial:CpuCacheConfig={ways:1,replacement:"lru",policy:"back"};
type Qualified={trace:Recorded;reply:CpuCacheReply};
export function CpuCacheReplay({lang,trace,events,clock,blocked,onSeek}:{lang:Lang;trace:Recorded;events:TraceEvent[];clock:number;blocked:boolean;onSeek:(clock:number)=>void}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [scope,setScope]=useState<"whole"|"selected">("whole"),[config,setConfig]=useState<CpuCacheConfig>(initial);
 const [qualified,setQualified]=useState<Qualified|null>(null),[failure,setFailure]=useState<Recorded|null>(null),[cursor,setCursor]=useState(0),[busy,setBusy]=useState(false);
 const [stale,setStale]=useState(false);
 const mounted=useRef(false),lock=useRef(false),latest=useRef(trace);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;}},[]);
 useLayoutEffect(()=>{if(latest.current!==trace){latest.current=trace;setStale(qualified!==null||lock.current);setQualified(null);setFailure(null);setCursor(0);}},[trace]);
 // Copy and validate the bounded native recording once per trace identity,
 // not once per CPU clock. Prefix count is a binary search of recorded events.
 const recording=useMemo(()=>prepareCpuCacheReplay(trace.image,events,trace.frames.length,trace.frames.length),[trace,events]);
 const throughClock=scope==="whole"?trace.frames.length:clock;
 const eventCount=recording?cpuCachePrefixCount(recording.events,throughClock):0;
 const result=qualified?.trace===trace?qualified.reply:null;
 const frame=result?.frames[cursor],stats=useMemo(()=>result?cpuCacheStats(result.frames):null,[result]);
 const range=result?cpuCacheWindow(result.frames.length,cursor):{start:0,end:0};
 const labels={fetch:fa?"واکشی دستور":"Instruction fetch",read:fa?"خواندن داده/اشاره‌گر":"Data/pointer read",write:fa?"نوشتن حافظه":"Memory write"};
 const changeConfig=(next:CpuCacheConfig)=>{setConfig(next);setQualified(null);setFailure(null);setCursor(0);setStale(false);};
 async function analyze(){
  if(!invoke||blocked||busy||lock.current||!recording||!eventCount)return;
  lock.current=true;setBusy(true);setQualified(null);setFailure(null);setCursor(0);setStale(false);
  const captured=trace,request={image:recording.image,events:recording.events.slice(0,eventCount),throughClock},settings=config;
  try{
   const reply=await invoke("trace_cpu_cache",{...settings,image:request.image,events:request.events,clocks:request.throughClock});
   if(!validateCpuCacheReply(reply,request,settings))throw Error("Invalid recorded-cache result");
   if(mounted.current&&latest.current===captured)setQualified({trace:captured,reply});
  }catch{if(mounted.current&&latest.current===captured)setFailure(captured);}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 return <details className="cpuTraceDebugger cpuCacheReplay" data-testid="cpu-cache-replay">
  <summary>{fa?"تحلیل حافظهٔ نهان روی رد واقعی پردازنده":"Cache analysis of the recorded CPU trace"}</summary>
  <div className="cpuCacheBody">
   <p className="hint">{fa?"دسترسی‌های حافظهٔ همین رد ثبت‌شده، شامل واکشی دستور، خواندن و نوشتن، با تصویر اولیهٔ ۴۰۹۶ کلمه‌ای به موتور کش داده می‌شوند. اجرای پردازنده تکرار یا تغییر نمی‌کند؛ ترافیک بر حسب واژه است، نه سیکل یا زمان سخت‌افزار.":"Replay the memory transactions in this recorded trace, including instruction fetches, reads and writes, against the existing cache engine initialized from the 4,096-word CPU image. CPU execution is neither repeated nor changed. Traffic is measured in words, not cycles or physical latency."}</p>
   <div className="cpuCacheControls">
    <label>{fa?"محدودهٔ تحلیل":"Analysis scope"}<select data-testid="cpu-cache-scope" disabled={busy||blocked} value={scope} onChange={e=>{setScope(e.target.value as "whole"|"selected");setQualified(null);setFailure(null);setStale(false);}}><option value="whole">{fa?"کل رد ثبت‌شده":"Whole recorded trace"}</option><option value="selected">{fa?"تا چرخهٔ انتخابی":"Through selected clock"}</option></select></label>
    <label>{fa?"نگاشت کش":"Cache mapping"}<select data-testid="cpu-cache-ways" disabled={busy||blocked} value={config.ways} onChange={e=>changeConfig({...config,ways:Number(e.target.value) as CpuCacheConfig["ways"]})}>{[1,2,4,8].map(w=><option key={w} value={w}>{w===1?(fa?"مستقیم":"Direct mapped"):w===8?(fa?"تمام‌انجمنی":"Fully associative"):fa?w+" راه":w+"-way"}</option>)}</select></label>
    <label>{fa?"جایگزینی":"Replacement"}<select data-testid="cpu-cache-replacement" disabled={busy||blocked} value={config.replacement} onChange={e=>changeConfig({...config,replacement:e.target.value as CpuCacheConfig["replacement"]})}><option value="lru">LRU</option><option value="fifo">FIFO</option></select></label>
    <label>{fa?"سیاست نوشتن":"Write policy"}<select data-testid="cpu-cache-policy" disabled={busy||blocked} value={config.policy} onChange={e=>changeConfig({...config,policy:e.target.value as CpuCacheConfig["policy"]})}><option value="back">{fa?"بازنوشت":"Write-back"}</option><option value="through">{fa?"نوشتن مستقیم":"Write-through"}</option></select></label>
   </div>
   <div className="cpuCacheActions"><button className="primary" data-testid="cpu-cache-run" disabled={!invoke||blocked||busy||!recording||!eventCount} onClick={()=>void analyze()}>{busy?(fa?"در حال تحلیل…":"Analyzing…"):(fa?"تحلیل رد حافظه":"Analyze recorded accesses")}</button><span data-testid="cpu-cache-ready" className="hint">{recording?<><b dir="ltr">{eventCount}</b> {fa?"دسترسی تا چرخهٔ":"accesses through clock"} <b dir="ltr">{throughClock}</b></>:(fa?"رد حافظه نامعتبر است.":"Invalid recorded memory trace.")}</span></div>
   {!invoke&&<p className="hint">{fa?"اجرای موتور بومی به نسخهٔ دسکتاپ نیاز دارد.":"Native replay requires the desktop application."}</p>}
   {busy&&<p role="status">{fa?"رد ثابتِ انتخاب‌شده در حال تحلیل است.":"Analyzing the captured trace prefix."}</p>}
   {failure===trace&&<p role="alert" data-testid="cpu-cache-error">{fa?"مقادیر رد اجرا یا پاسخ کش سازگار نبود؛ نتیجه‌ای نمایش داده نشد.":"Recorded words or the cache reply did not validate; no result was published."}</p>}
   {stale&&!busy&&<p role="status" data-testid="cpu-cache-stale">{fa?"رد پردازنده تغییر کرده است. برای رد جدید دوباره تحلیل کنید.":"The CPU trace has changed. Analyze the new recording."}</p>}
   {result&&frame&&stats&&<section data-testid="cpu-cache-result" className="cpuCacheResult">
    <div className="cpuCacheResultHead"><strong>{fa?"نتیجهٔ ثبت‌شده":"Recorded analysis"}</strong><span data-testid="cpu-cache-result-clock" dir="ltr">{result.through_clock} / {trace.frames.length}</span></div>
    <p className="hint">{fa?"این نتیجه فقط تا چرخهٔ ثبت‌شده است؛ جابه‌جایی بازپخش پردازنده آن را تغییر نمی‌دهد.":"This result is pinned to its recorded clock prefix; navigating CPU replay does not change it."}</p>
    <div className="cpuReportMetrics"><div><small>{fa?"اصابت":"Hits"}</small><strong data-testid="cpu-cache-hits">{stats.totals.hits}</strong></div><div><small>{fa?"عدم اصابت":"Misses"}</small><strong data-testid="cpu-cache-misses">{stats.totals.misses}</strong></div><div><small>{fa?"خواندن RAM (واژه)":"RAM reads (words)"}</small><strong>{stats.totals.reads}</strong></div><div><small>{fa?"نوشتن RAM (واژه)":"RAM writes (words)"}</small><strong>{stats.totals.writes}</strong></div></div>
    <div className="cpuCacheKinds">{(["fetch","read","write"] as const).map(kind=>{const s=stats.byKind[kind],n=s.hits+s.misses;return <div key={kind} data-testid={"cpu-cache-kind-"+kind}><small>{labels[kind]}</small><strong dir="ltr">{s.hits} / {n}</strong>{n>0?<meter min={0} max={n} value={s.hits} aria-label={labels[kind]+": "+s.hits+" / "+n}/>:<span className="hint">{fa?"بدون دسترسی":"No accesses"}</span>}</div>})}</div>
    <div className="cpuCacheActions"><button data-testid="cpu-cache-prev" disabled={cursor===0} onClick={()=>setCursor(i=>i-1)}>{fa?"قبلی":"Previous"}</button><span data-testid="cpu-cache-position" dir="ltr">{cursor+1} / {result.frames.length}</span><button data-testid="cpu-cache-next" disabled={cursor===result.frames.length-1} onClick={()=>setCursor(i=>i+1)}>{fa?"بعدی":"Next"}</button><button data-testid="cpu-cache-last" disabled={cursor===result.frames.length-1} onClick={()=>setCursor(result.frames.length-1)}>{fa?"پایان":"Last"}</button><button data-testid="cpu-cache-seek" onClick={()=>onSeek(frame.clock)} disabled={blocked}>{fa?"رفتن به چرخهٔ پردازنده":"Seek CPU clock"} <b dir="ltr">{frame.clock}</b></button></div>
    <label className="cpuCacheRange">{fa?"دسترسی انتخابی":"Selected access"}<input type="range" min={0} max={result.frames.length-1} disabled={result.frames.length===1} value={cursor} onChange={e=>setCursor(Number(e.target.value))} data-testid="cpu-cache-jump"/></label>
    <div className="cpuCacheObservation"><div><small>{labels[frame.kind]}</small><strong data-testid="cpu-cache-address" dir="ltr">{hex(frame.address,3)}</strong></div><div><small>{fa?"مقدار مشاهده‌شده":"Observed word"}</small><strong data-testid="cpu-cache-word" dir="ltr">{hex(frame.value,4)}</strong></div><div><small>{fa?"نتیجهٔ کش":"Cache outcome"}</small><strong data-testid="cpu-cache-event">{frame.hit?(fa?"اصابت":"HIT"):(fa?"عدم اصابت":"MISS")}</strong></div><div><small>{fa?"مجموعه / راه / برچسب":"Set / way / tag"}</small><strong dir="ltr">{frame.set} / {frame.way} / {hex(frame.tag,3)}</strong></div></div>
    <div className="cpuCacheWords" data-testid="cpu-cache-line">{frame.line.data.map((word,offset)=><div key={offset} data-active={offset===frame.offset}><small>{fa?"واژه":"Word"} {offset}</small><strong dir="ltr">{hex(word,4)}</strong></div>)}</div>
    <p className="hint">{fa?"ترافیک این دسترسی":"Access traffic"}: <b dir="ltr">R {frame.ram_reads} · W {frame.ram_writes}</b> · {frame.line.dirty?(fa?"خط تغییر یافته":"Dirty line"):(fa?"خط بدون تغییر":"Clean line")}{frame.evicted_block!==null&&<> · {fa?"بلوک جایگزین‌شده":"Evicted block"} <b dir="ltr">{hex(frame.evicted_block,3)}</b></>}{frame.written_back&&<> · {fa?"بازنوشت انجام شد":"Writeback occurred"}</>}</p>
    <p className="hint"><b dir="ltr">{range.start+1}–{range.end} / {result.frames.length}</b> · {fa?"جدول فقط پنجرهٔ پیرامون دسترسی انتخابی را نشان می‌دهد.":"Table shows a bounded window around the selected access."}</p>
    <div className="cpuTraceTable" tabIndex={0} role="region" aria-label={fa?"تاریخچهٔ دسترسی کش":"Cache access history"}><table data-testid="cpu-cache-history"><thead><tr><th>{fa?"چرخه":"Clock"}</th><th>{fa?"نوع":"Kind"}</th><th>{fa?"آدرس":"Address"}</th><th>{fa?"واژه":"Word"}</th><th>{fa?"کش":"Cache"}</th><th>R/W</th></tr></thead><tbody>{result.frames.slice(range.start,range.end).map((f,i)=><tr key={f.clock} data-current={range.start+i===cursor}><td><button data-testid={"cpu-cache-clock-"+f.clock} aria-pressed={range.start+i===cursor} onClick={()=>setCursor(range.start+i)}>{f.clock}</button></td><td>{labels[f.kind]}</td><td dir="ltr">{hex(f.address,3)}</td><td dir="ltr">{hex(f.value,4)}</td><td>{f.hit?(fa?"اصابت":"Hit"):(fa?"عدم اصابت":"Miss")}</td><td dir="ltr">{f.ram_reads}/{f.ram_writes}</td></tr>)}</tbody></table></div>
   </section>}
  </div>
 </details>;
}
