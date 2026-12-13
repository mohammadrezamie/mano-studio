import {useEffect,useMemo,useRef,useState} from "react";
import {prepareCpuCache,eventPrefixCount,cpuCacheSummary,indexCacheResidency,cacheResidencyAt,cacheExperimentConfigs,indexCachePolicyComparison,cachePolicyComparisonAt} from "./cpu-cache-observation.js";
import type {CacheWays,ReplayConfig,ReplayResult,CacheExperimentMode} from "./cpu-cache-observation.js";
import type {IndexedTrace,TraceEvent} from "./trace-navigation.js";
import "./cpu-cache-replay.css";
import {indexCacheData,cacheBlockAt,parseCacheAddress,cacheBlockTimeline} from "./cpu-cache-data.js";
import type {CacheDataIndex} from "./cpu-cache-data.js";
type DataReplay=ReplayResult&{dataIndex:CacheDataIndex};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const hex=(n:number,width=3)=>n.toString(16).toUpperCase().padStart(width,"0");
const empty={hits:0,misses:0,reads:0,writes:0};
export function CpuCacheReplay({lang,image,trace,index,onSeek}:{lang:"en"|"fa";image:[number,number][];trace:IndexedTrace;index:number;onSeek:(clock:number)=>void}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [open,setOpen]=useState(false),[ways,setWays]=useState<CacheWays>(1),[replacement,setReplacement]=useState<ReplayConfig["replacement"]>("lru"),[policy,setPolicy]=useState<ReplayConfig["policy"]>("back"),[scope,setScope]=useState<"prefix"|"all">("prefix");
 const [saved,setSaved]=useState<{trace:IndexedTrace;image:[number,number][];runs:DataReplay[];mode:CacheExperimentMode}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [inspectAddress,setInspectAddress]=useState("");
 const serial=useRef(0),lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;serial.current++;};},[]);
 useEffect(()=>{serial.current++;setSaved(null);setError(false);setInspectAddress("");},[trace,image]);
 const prepared=useMemo(()=>open?prepareCpuCache(image,trace.events,trace.last):null,[open,image,trace]);
 const runs=saved?.trace===trace&&saved.image===image?saved.runs:[],active=runs.find(r=>r.ways===ways&&r.replacement===replacement&&r.policy===policy);
 const end=scope==="all"?trace.last:index,count=active?eventPrefixCount(active.frames,end):0;
 const summary=useMemo(()=>active?cpuCacheSummary(active.frames,count):null,[active,count]);
 const residency=useMemo(()=>active?indexCacheResidency(active.frames,active):null,[active]);
 const current=active?.frames.slice(eventPrefixCount(active.frames,index-1),eventPrefixCount(active.frames,index))??[];
 const earlier=active?eventPrefixCount(active.frames,index-1):0,later=active?eventPrefixCount(active.frames,index):0;
 const state=useMemo(()=>cacheResidencyAt(residency,later),[residency,later]);
 const missScope=cacheResidencyAt(residency,count)?.misses;
 const address=inspectAddress===""?(active?.frames[later-1]?.address??0):parseCacheAddress(inspectAddress);
 const block=useMemo(()=>active&&address!==null?cacheBlockAt(active.dataIndex,address,index):null,[active,address,index]);
 const timeline=useMemo(()=>active&&address!==null?cacheBlockTimeline(active.dataIndex,address,index):null,[active,address,index]);
 const comparisonMode=saved?.trace===trace&&saved.image===image?saved.mode:null;
 const policyIndex=useMemo(()=>comparisonMode==="policy"?indexCachePolicyComparison(runs):null,[runs,comparisonMode]);
 const policyRows=useMemo(()=>cachePolicyComparisonAt(policyIndex,end),[policyIndex,end]);
 function clear(){serial.current++;setSaved(null);setError(false);}
 function selectConfig(config:ReplayConfig){
  setWays(config.ways);setReplacement(config.replacement);setPolicy(config.policy);
  if(!runs.some(r=>r.ways===config.ways&&r.replacement===config.replacement&&r.policy===config.policy))clear();
 }
 async function run(mode:CacheExperimentMode){
  if(!invoke||!prepared||!prepared.events.length||lock.current)return;
  lock.current=true;const id=++serial.current;setBusy(true);setError(false);setSaved(null);
  try{
   const next:DataReplay[]=[];
   for(const config of cacheExperimentConfigs({ways,replacement,policy},mode)){
    const reply=await invoke<unknown>("replay_cpu_cache",{...config,image:prepared.image,events:prepared.events});
    if(id!==serial.current)return;
    const dataIndex=indexCacheData(prepared.image,prepared.events,reply,config);
    if(!dataIndex)throw Error("Invalid CPU cache word evidence");
    next.push({...config,frames:dataIndex.frames,dataIndex});
   }
   if(id===serial.current)setSaved({trace,image,runs:next,mode});
  }catch{if(id===serial.current)setError(true);}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 const kind:Record<TraceEvent["kind"],string>={fetch:fa?"واکشی دستور":"Instruction fetch",read:fa?"خواندن داده/اشاره‌گر":"Data/pointer read",write:fa?"نوشتن":"Write"};
 const hit=(value:boolean)=>value?(fa?"اصابت":"Hit"):(fa?"عدم اصابت":"Miss");
 const metrics=summary?[[fa?"دسترسی‌ها":"Accesses",count],[fa?"اصابت":"Hits",summary.totals.hits],[fa?"عدم اصابت":"Misses",summary.totals.misses],[fa?"خواندن RAM (کلمه)":"RAM reads (words)",summary.totals.reads],[fa?"نوشتن RAM (کلمه)":"RAM writes (words)",summary.totals.writes],[fa?"آدرس‌های متمایز":"Distinct words",summary.distinctWords],[fa?"بلوک‌های متمایز":"Distinct blocks",summary.distinctBlocks]] as const:[];
 return <details className="cpuTraceDebugger cpuCacheReplay" data-testid="cpu-cache-replay" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>{fa?"آزمایشگاه تحلیل کشِ اجرای پردازنده":"CPU execution cache laboratory"}</summary>
  {open&&<div className="cpuCacheBody">
   <p>{fa?"رد ثبت‌شدهٔ پردازنده را روی یک کش فرضی بازپخش کنید: حافظهٔ اولیهٔ ۴۰۹۶ کلمه‌ای، ۸ خط چهارکلمه‌ای و آدرس ۱۲ بیتی. واکشی، خواندن و نوشتن با مقادیر واقعی رد تطبیق داده می‌شوند. اجرای اصلی CPU تغییر نمی‌کند.":"Replay the recorded CPU bus stream through a hypothetical cache: its original 4096-word memory image, eight four-word lines and full 12-bit addresses. Fetch/read/write values are cross-checked against the recording. The original CPU execution is unchanged."}</p>
   <div className="cpuDebugControls cpuCacheControls">
    <label>{fa?"هم‌انجمنی":"Associativity"}<select data-testid="cpu-cache-ways" value={ways} disabled={busy} onChange={e=>selectConfig({ways:Number(e.target.value) as CacheWays,replacement,policy})}>{[1,2,4,8].map(w=><option key={w} value={w}>{w===1?(fa?"مستقیم":"Direct mapped"):w===8?(fa?"تمام‌انجمنی":"Fully associative"):w+"-way"}</option>)}</select></label>
    <label>{fa?"جایگزینی":"Replacement"}<select data-testid="cpu-cache-replacement" value={replacement} disabled={busy} onChange={e=>selectConfig({ways,replacement:e.target.value as ReplayConfig["replacement"],policy})}><option value="lru">LRU</option><option value="fifo">FIFO</option></select></label>
    <label>{fa?"سیاست نوشتن":"Write policy"}<select data-testid="cpu-cache-policy" value={policy} disabled={busy} onChange={e=>selectConfig({ways,replacement,policy:e.target.value as ReplayConfig["policy"]})}><option value="back">{fa?"بازنوشت":"Write-back"}</option><option value="through">{fa?"نوشتن مستقیم":"Write-through"}</option></select></label>
    <button className="primary" data-testid="cpu-cache-run" disabled={!invoke||!prepared?.events.length||busy} onClick={()=>void run("single")}>{fa?"بازپخش کش":"Replay cache"}</button>
    <button data-testid="cpu-cache-compare" disabled={!invoke||!prepared?.events.length||busy} onClick={()=>void run("mapping")}>{fa?"مقایسهٔ چهار نگاشت":"Compare four mappings"}</button>
    <button data-testid="cpu-cache-compare-policies" disabled={!invoke||!prepared?.events.length||busy} onClick={()=>void run("policy")}>{fa?"مقایسهٔ چهار ترکیب سیاست":"Compare four policy combinations"}</button>
   </div>
   {!invoke&&<p className="hint">{fa?"موتور بومی در نسخهٔ دسکتاپ در دسترس است.":"Native replay requires the desktop application."}</p>}
   {!prepared&&<p role="status">{fa?"تصویر یا رد حافظه نامعتبر است؛ بازپخش انجام نمی‌شود.":"Invalid recorded memory image or access stream; replay is unavailable."}</p>}
   {prepared&&!prepared.events.length&&<p role="status">{fa?"هنوز دسترسی حافظه ثبت نشده است.":"No recorded memory access yet."}</p>}
   {busy&&<p role="status">{fa?"در حال بازپخش بومی…":"Native cache replay in progress…"}</p>}
   {error&&<p role="alert" data-testid="cpu-cache-error">{fa?"پاسخ موتور با رد پردازنده سازگار نبود؛ نتیجه‌ای نمایش داده نشد.":"Native cache evidence did not match the CPU recording; no result was displayed."}</p>}
   {active&&summary&&<>
    <div className="cpuDebugControls"><label>{fa?"دامنه تحلیل":"Analysis scope"}<select data-testid="cpu-cache-scope" value={scope} onChange={e=>setScope(e.target.value as "prefix"|"all")}><option value="prefix">{fa?"تا چرخه انتخاب شده":"Through selected clock"}</option><option value="all">{fa?"کل رد ثبت شده":"Entire recording"}</option></select></label><span data-testid="cpu-cache-range" dir="ltr">{end} / {trace.last}</span></div>
    <div className="cpuReportMetrics">{metrics.map(([label,value],i)=><div key={i}><small>{label}</small><strong data-testid={"cpu-cache-metric-"+i}>{value}</strong></div>)}</div>
    {comparisonMode==="mapping"&&runs.length===4&&<div className="cpuCacheComparison" data-testid="cpu-cache-comparison">{runs.map(run=>{const n=eventPrefixCount(run.frames,end),t=n?run.frames[n-1].totals:empty;return <div key={run.ways} className="cpuCacheCompareRow" data-testid={"cpu-cache-compare-"+run.ways}><button data-testid={"cpu-cache-view-"+run.ways} aria-pressed={ways===run.ways} onClick={()=>setWays(run.ways)} dir="ltr">{run.ways}×</button><div><meter min={0} max={Math.max(n,1)} value={t.hits} aria-label={fa?"اصابت‌ها":"Hits"}/><small dir="ltr">{t.hits} / {n}</small></div><div><small>{fa?"عدم اصابت":"Misses"}</small><strong>{t.misses}</strong></div><div><small>{fa?"خواندن/نوشتن RAM":"RAM R/W"}</small><strong dir="ltr">{t.reads} / {t.writes}</strong></div></div>})}</div>}
    {policyRows&&<section className="cpuCachePolicyStudy" data-testid="cpu-cache-policy-study">
     <h3>{fa?"مقایسهٔ سیاست‌ها با نگاشت ثابت":"Policy comparison at fixed associativity"}</h3>
     <p className="hint">{fa?"هر چهار ترکیب با تصویر اولیه و رد یکسان اجرا شده‌اند. تعداد کلمه‌های خوانده و نوشته‌شده، و خطوط کثیفِ باقی‌مانده در دامنه تحلیل را مقایسه کنید.":"All four combinations use the same initial image and recording. Compare transferred RAM words and remaining dirty lines within the analysis scope."}</p>
     <div className="cpuCachePolicyGrid">{policyRows.map(row=><button key={row.replacement+"-"+row.policy} data-testid={"cpu-cache-policy-row-"+row.replacement+"-"+row.policy} aria-pressed={replacement===row.replacement&&policy===row.policy} onClick={()=>selectConfig(row)}>
      <strong dir="ltr">{row.replacement.toUpperCase()} · {row.policy==="back"?"WB":"WT"}</strong>
      <span>{fa?"اصابت / دسترسی":"Hits / accesses"} <b dir="ltr">{row.totals.hits} / {row.accesses}</b></span>
      <meter min={0} max={Math.max(1,row.accesses)} value={row.totals.hits} aria-label={fa?"اصابت‌ها":"Hits"}/>
      <span>{fa?"خواندن / نوشتن RAM":"RAM read / write"} <b dir="ltr">{row.totals.reads} / {row.totals.writes}</b></span>
      <span>{fa?"خطوط کثیف":"Dirty lines"} <b data-testid={"cpu-cache-policy-dirty-"+row.replacement+"-"+row.policy}>{row.dirty}</b></span>
     </button>)}</div>
     <p className="hint">{fa?"LRU: قدیمی‌ترین دسترسی؛ FIFO: قدیمی‌ترین ورود. در Write-back، خطوط کثیف هنوز ممکن است نوشته نشده باشند؛ این مقایسه تخلیه نهایی را فرض نمی‌کند.":"LRU uses the oldest access; FIFO uses the oldest insertion. Write-back may retain dirty lines; no final flush is assumed."}</p>
    </section>}
    <div className="cpuCacheKinds">{(["fetch","read","write"] as const).map(k=><div key={k}><small>{kind[k]}</small><strong dir="ltr">{summary.kinds[k].hits} / {summary.kinds[k].hits+summary.kinds[k].misses}</strong><meter min={0} max={Math.max(1,summary.kinds[k].hits+summary.kinds[k].misses)} value={summary.kinds[k].hits} aria-label={kind[k]}/></div>)}</div>
    <h3>{fa?"دسترسی‌های چرخه انتخاب‌شده":"Accesses at selected CPU clock"}</h3>
    <div className="cpuDebugControls"><button data-testid="cpu-cache-prev" disabled={!earlier} onClick={()=>earlier&&onSeek(active.frames[earlier-1].clock)}>{fa?"دسترسی قبلی":"Previous access"}</button><button data-testid="cpu-cache-next" disabled={later>=active.frames.length} onClick={()=>later<active.frames.length&&onSeek(active.frames[later].clock)}>{fa?"دسترسی بعدی":"Next access"}</button></div>
    {current.length?current.map(f=><div className="cpuCacheEvent" key={f.kind} data-testid="cpu-cache-event"><strong>{kind[f.kind]} · {hit(f.hit)}</strong><button type="button" className="cpuCacheAddressLink" dir="ltr" onClick={()=>setInspectAddress(hex(f.address))}>{hex(f.address)} → {hex(f.word,4)}</button><div className="cpuCacheFields" dir="ltr"><span>TAG <b>{f.tag}</b></span><span>SET <b>{f.set}</b></span><span>WAY <b>{f.way}</b></span><span>OFFSET <b>{f.offset}</b></span></div><small>{fa?"بلوک خارج شده":"Evicted block"}: <b dir="ltr">{f.evicted_block===null?"—":hex(f.evicted_block)}</b> · {fa?"بازنوشت":"Writeback"}: {f.written_back?(fa?"بله":"Yes"):(fa?"خیر":"No")}</small></div>):<p className="hint" data-testid="cpu-cache-no-event">{fa?"این چرخه دسترسی حافظه ندارد.":"No memory access at this clock."}</p>}
    {state&&<section className="cpuCacheResidency" data-testid="cpu-cache-residency" aria-label={fa?"وضعیت خطوط حافظه نهان":"Cache line residency"}>
     <div className="cpuCacheResidencyHead"><div><h3>{fa?"وضعیت خطوط کش پس از چرخه انتخاب‌شده":"Cache lines after selected clock"}</h3><p className="hint">{fa?"وضعیت بعد از آخرین دسترسی همین چرخه؛ خط کثیف هنوز ممکن است در RAM بازنوشت نشده باشد.":"State after the last access at this clock; dirty lines may not yet be written back to RAM."}</p></div><strong dir="ltr" data-testid="cpu-cache-resident-count">{state.valid} / 8</strong></div>
     <div className="cpuCacheSlotGrid">{state.lines.map(line=><div key={line.set*ways+line.way} className="cpuCacheSlot" data-testid={"cpu-cache-slot-"+line.set+"-"+line.way} data-active={current.some(f=>f.set===line.set&&f.way===line.way)} data-dirty={line.dirty}>
      <div className="cpuCacheSlotLabel" dir="ltr"><span>S{line.set} · W{line.way}</span>{line.block===null?<b>—</b>:<button type="button" className="cpuCacheAddressLink" data-testid={"cpu-cache-inspect-"+line.set+"-"+line.way} onClick={()=>setInspectAddress(hex(line.block!*4))}>{hex(line.block*4)}</button>}</div>
      <span>{line.block===null?(fa?"خالی":"Empty"):line.dirty?(fa?"کثیف · بازنوشت نشده":"Dirty · not written back"):(fa?"پاک":"Clean")}</span>
      {line.tag!==null&&<small dir="ltr">TAG {line.tag} · T{line.lastClock}</small>}
      {line.insertedClock!==null&&<small>{fa?"ورود":"Inserted"}: <b dir="ltr">T{line.insertedClock} · #{line.insertedEvent}</b></small>}
      {line.lastClock!==null&&<button onClick={()=>onSeek(line.lastClock!)}>{fa?"آخرین دسترسی":"Last access"}</button>}
     </div>)}</div>
     <p className="hint" data-testid="cpu-cache-dirty-count">{fa?"خطوط کثیف":"Dirty lines"}: <b dir="ltr">{state.dirty}</b></p>
    </section>}
    <section className="cpuCacheData" data-testid="cpu-cache-data">
     <h3>{fa?"مقایسه داده‌های کش و RAM":"Cache and RAM word inspector"}</h3>
     <p className="hint">{fa?"وضعیت چهار کلمه بلوک در چرخه انتخاب‌شده، نه انتهای دامنه تحلیل. مقدار منطقی از رد CPU و داده کش از موتور بومی گرفته شده است.":"Four words at the selected clock, not the end of the analysis scope. Logical memory follows the recorded CPU writes; cache data comes from native observations."}</p>
     <div className="cpuDebugControls"><label>{fa?"آدرس هگز (۰۰۰ تا FFF)":"Hex address (000–FFF)"}<input data-testid="cpu-cache-address" dir="ltr" maxLength={3} value={inspectAddress} placeholder={hex(active.frames[later-1]?.address??0)} aria-invalid={address===null||undefined} onChange={e=>setInspectAddress(e.target.value)}/></label>
      <button type="button" data-testid="cpu-cache-follow" disabled={inspectAddress===""} onClick={()=>setInspectAddress("")}>{fa?"دنبال‌کردن دسترسی":"Follow access"}</button></div>
     {address===null?<p role="status">{fa?"یک تا سه رقم هگز وارد کنید.":"Enter one to three hex digits."}</p>:block&&<>
      <div className="cpuCacheDataHeading"><strong dir="ltr">{hex(block.base)}–{hex(block.base+3)}</strong><span data-testid="cpu-cache-data-residency">{block.set===null?(fa?"در کش نیست":"Not resident"):(block.dirty?(fa?"مقیم · کثیف":"Resident · dirty"):(fa?"مقیم · پاک":"Resident · clean"))}</span><b data-testid="cpu-cache-stale-count">{block.rows.filter(row=>row.stale).length} / 4 {fa?"کلمه عقب‌مانده":"stale words"}</b></div>
      <div className="cpuTraceTable" tabIndex={0} aria-label={fa?"مقایسه کلمه‌ها":"Memory word comparison"}><table><thead><tr><th>{fa?"آدرس":"Address"}</th><th>{fa?"منطقی CPU":"CPU logical"}</th><th>{fa?"کش":"Cache"}</th><th>RAM</th><th>{fa?"وضعیت RAM":"RAM state"}</th></tr></thead><tbody>{block.rows.map(row=><tr key={row.address} data-testid={"cpu-cache-word-"+hex(row.address)} data-stale={row.stale} data-selected={row.address===address}><th dir="ltr">{hex(row.address)}</th><td dir="ltr">{hex(row.logical,4)}</td><td dir="ltr">{row.cache===null?"—":hex(row.cache,4)}</td><td dir="ltr">{hex(row.ram,4)}</td><td>{row.stale?(fa?"عقب‌مانده":"Stale"):(fa?"همگام":"Current")}</td></tr>)}</tbody></table></div>
      {timeline&&<div className="cpuCacheBlockTimeline" data-testid="cpu-cache-block-timeline">
       <div className="cpuCacheDataHeading"><h4>{fa?"تاریخچه همین بلوک":"Selected block history"}</h4><small dir="ltr">{timeline.total}</small></div>
       <div className="cpuDebugControls"><button type="button" data-testid="cpu-cache-block-prev" disabled={timeline.previous===null} onClick={()=>{if(timeline.previous!==null){setInspectAddress(hex(address!));onSeek(timeline.previous);}}}>{fa?"تغییر قبلی بلوک":"Previous block event"}</button><button type="button" data-testid="cpu-cache-block-next" disabled={timeline.next===null} onClick={()=>{if(timeline.next!==null){setInspectAddress(hex(address!));onSeek(timeline.next);}}}>{fa?"تغییر بعدی بلوک":"Next block event"}</button></div>
       {timeline.rows.length?<div className="cpuCacheBlockRows">{timeline.rows.map(row=><button type="button" key={row.event+"-"+row.kind} data-testid={"cpu-cache-block-event-"+row.event+"-"+row.kind} data-current={row.clock===index} aria-current={row.clock===index?"step":undefined} onClick={()=>{setInspectAddress(hex(address!));onSeek(row.clock);}}>
        <strong dir="ltr">T{row.clock}</strong><span>{row.kind==="evict"?(row.writeback?(fa?"خروج + بازنوشت":"Eviction + writeback"):(fa?"خروج بلوک":"Eviction")):kind[row.kind]+" · "+hit(row.hit===true)}</span><small dir="ltr">{row.address===null?"—":hex(row.address)}</small></button>)}</div>:<p className="hint">{fa?"هیچ دسترسی یا خروجی برای این بلوک ثبت نشده است.":"No access or eviction recorded for this block."}</p>}
      </div>}
      <p className="hint">{fa?"خط کثیف ممکن است حتی پس از نوشتن مقدار برابر، هیچ کلمه متفاوتی نداشته باشد. در Write-back، RAM پس از بازنوشت همگام می‌شود؛ در Write-through نوشتن هم‌زمان به RAM می‌رسد.":"A dirty line can contain no differing words after a same-value write. Write-back synchronizes RAM on eviction; write-through updates RAM on each write."}</p>
     </>}
    </section>
    {missScope&&<div className="cpuCacheMissKinds" data-testid="cpu-cache-miss-kinds"><div><small>{fa?"عدم اصابت در نخستین دسترسی به بلوک":"First-touch block misses"}</small><strong data-testid="cpu-cache-first-misses">{missScope.first}</strong></div><div><small>{fa?"عدم اصابت در مراجعه دوباره":"Revisit misses"}</small><strong data-testid="cpu-cache-revisit-misses">{missScope.revisit}</strong></div><p className="hint">{fa?"عدم اصابت در مراجعه دوباره لزوماً فقط ناشی از تداخل نیست.":"Revisit misses are not necessarily conflict misses."}</p></div>}
    <h3>{fa?"آدرس‌های پرتکرار":"Most accessed words"}</h3>
    <div className="cpuTraceTable" tabIndex={0} aria-label={fa?"آدرس‌های پرتکرار":"Most accessed words"}><table><thead><tr><th>{fa?"آدرس":"Address"}</th><th>{fa?"دسترسی":"Accesses"}</th><th>{fa?"عدم اصابت":"Misses"}</th><th>{fa?"آخرین چرخه":"Last clock"}</th></tr></thead><tbody>{summary.hotspots.map(row=><tr key={row.address}><td dir="ltr">{hex(row.address)}</td><td>{row.accesses}</td><td>{row.misses}</td><td><button onClick={()=>onSeek(row.lastClock)}>{row.lastClock}</button></td></tr>)}</tbody></table></div>
    <p className="hint">{fa?"این اعداد ترافیک واژه‌های RAM در مدل کش هستند، نه زمان یا سرعت واقعی پردازنده. کش از وضعیت خالی آغاز می‌شود؛ تخلیه نهایی به‌طور ضمنی انجام نمی‌شود.":"These are modeled RAM word transfers, not CPU latency or speed. The cache starts empty and there is no implicit final flush."}</p>
   </>}
  </div>}
 </details>;
}
