import {useEffect,useMemo,useRef,useState} from "react";
import {AddressFields,TracePosition,TraceRate,TraceChangeSummary} from "./MemoryTracePresentation";
import {cacheAddressFields,pagingAddressFields,changedCacheLines,changedPageFrames} from "./memory-trace-presentation.js";
import {parseMemoryHierarchy,mapVirtualFramesToCache,validateMemoryHierarchy} from "./memory-hierarchy.js";
import {validateCacheTrace} from "./CacheLab";
import {validateVirtualMemoryTrace} from "./VirtualMemoryLab";
import "./memory-hierarchy.css";
type Ways=1|2|4|8;
type Replacement="lru"|"fifo";
type WritePolicy="back"|"through";
type Request={kind:"read";address:number}|{kind:"write";address:number;value:number};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const examples=[
 ["Locality","محلی بودن","W 00 CAFE\nR 00\nR 01\nR 10\nR 00"],
 ["Conflict","تداخل","R 00\nR 20\nR 40\nR 00"],
 ["Page boundary","مرز صفحه","W 0F ABCD\nR 10\nR 0F\nW 20 1234"]
] as const;
const hex=(n:number,d=2)=>n.toString(16).toUpperCase().padStart(d,"0");
type CacheRun={ways:Ways;trace:any;summary:NonNullable<ReturnType<typeof validateMemoryHierarchy>>};
type Result={virtual:any;caches:CacheRun[];requests:Request[]};
export function MemoryHierarchyLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [source,setSource]=useState<string>(examples[0][2]),[tlbSize,setTlbSize]=useState<2|4>(4),[ways,setWays]=useState<Ways>(1),[replacement,setReplacement]=useState<Replacement>("lru"),[writePolicy,setWritePolicy]=useState<WritePolicy>("back");
 const [result,setResult]=useState<Result|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const revision=useRef(0),lock=useRef(false);useEffect(()=>()=>{revision.current++;},[]);
 const parsed=useMemo(()=>parseMemoryHierarchy(source),[source]);
 function reset(){revision.current++;setResult(null);setIndex(0);setError(false);}
 async function run(compare=false){
  if(!invoke||busy||lock.current||parsed.error!==null)return;
  lock.current=true;const id=++revision.current;setBusy(true);setError(false);setResult(null);setIndex(0);
  try{
   const virtual=await invoke("trace_virtual_memory",{policy:"fifo",tlbSize,requests:parsed.requests});
   if(id!==revision.current)return;
   if(!validateVirtualMemoryTrace(virtual,"fifo",tlbSize,parsed.requests))throw Error("Invalid virtual-memory trace");
   const mapped=mapVirtualFramesToCache(virtual,parsed.requests);if(!mapped)throw Error("Unstable physical frame mapping");
   const configurations:Ways[]=compare?[1,2,4,8]:[ways],caches:CacheRun[]=[];
   for(const w of configurations){
    const trace=await invoke("trace_cache",{ways:w,replacement,policy:writePolicy,requests:mapped.requests});
    if(id!==revision.current)return;
    if(!validateCacheTrace(trace,w,replacement,writePolicy,mapped.requests))throw Error("Invalid cache trace");
    const summary=validateMemoryHierarchy(virtual,trace,parsed.requests,{ways:w,replacement,policy:writePolicy});
    if(!summary)throw Error("Virtual-to-cache observation mismatch");
    caches.push({ways:w,trace,summary});
   }
   if(id===revision.current)setResult({virtual,caches,requests:parsed.requests});
  }catch{if(id===revision.current)setError(true);}finally{lock.current=false;if(id===revision.current)setBusy(false);}
 }
 const active=result?.caches.find(r=>r.ways===ways)??result?.caches[0],vf=result?.virtual.frames[index],cf=active?.trace.frames[index];
 const paging=vf?pagingAddressFields(vf.address,vf.frame):null,cacheFields=cf?cacheAddressFields(cf.address,active!.ways):null;
 const previousVirtual=result&&index>0?result.virtual.frames[index-1]:null;
 const previousCache=active&&index>0?active.trace.frames[index-1]:null;
 const changedPages=vf?changedPageFrames(previousVirtual??{owners:[null,null,null,null],ram:Array.from({length:4},()=>Array(16).fill(0))},vf):[];
 const changedLines=cf?changedCacheLines(previousCache?.lines??Array.from({length:8},()=>({tag:null,data:[0,0,0,0],dirty:false,inserted:0,used:0})),cf.lines):[];
 const inputError=parsed.reason==="resident_limit"?(fa?"این آزمایشگاه ترکیبی حداکثر چهار صفحهٔ مجازیِ مقیم را پشتیبانی می‌کند. برای بررسی جایگزینی صفحه از آزمایشگاه مستقل حافظهٔ مجازی استفاده کنید.":"This composed lab supports at most four resident virtual pages. Use the standalone virtual-memory lab to study page replacement."):parsed.reason==="empty"?(fa?"حداقل یک درخواست وارد کنید.":"Enter at least one request."):parsed.error!==null?(fa?"ساختار ورودی نامعتبر است؛ قالب R آدرس یا W آدرس مقدار است.":"Invalid input. Use R address or W address value."):null;
 return <section className="interactiveLesson memoryHierarchy" data-testid="memory-hierarchy-lab">
  <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱۲ · آزمایشگاه ترکیبی":"CHAPTER 12 · COMPOSED LAB"}</span><h2>{fa?"مسیر کامل آدرس: حافظهٔ مجازی تا حافظهٔ نهان":"Address pipeline: virtual memory to cache"}</h2><p>{fa?"یک درخواست را از آدرس مجازی تا قاب فیزیکی و سپس تگ، مجموعه و واژهٔ کش دنبال کنید. هر دو موتور بومی اجرا می‌شوند و مقدار هر مرحله با مرحلهٔ بعد تطبیق داده می‌شود.":"Follow each virtual request through page translation into a physical frame, then cache tag, set and word offset. Both native engines run; each observed value is checked across the boundary."}</p></div></div>
  <div className="mhExamples">{examples.map(([en,faTitle,example],i)=><button key={i} data-testid={"mh-case-"+i} disabled={busy} onClick={()=>{reset();setSource(example);}}>{fa?faTitle:en}</button>)}</div>
  <div className="cpuDebugControls mhControls">
   <label>{fa?"اندازهٔ TLB":"TLB size"}<select data-testid="mh-tlb-size" value={tlbSize} disabled={busy} onChange={e=>{reset();setTlbSize(Number(e.target.value) as 2|4);}}><option value={2}>2</option><option value={4}>4</option></select></label>
   <label>{fa?"هم‌انجمنی حافظهٔ نهان":"Cache associativity"}<select data-testid="mh-ways" value={ways} disabled={busy} onChange={e=>{const w=Number(e.target.value) as Ways;setWays(w);if(result&&!result.caches.some(r=>r.ways===w))reset();}}>{[1,2,4,8].map(w=><option key={w} value={w}>{w===1?(fa?"مستقیم":"Direct mapped"):w===8?(fa?"تمام‌انجمنی":"Fully associative"):w+"-way"}</option>)}</select></label>
   <label>{fa?"جایگزینی خط حافظهٔ نهان":"Cache replacement"}<select data-testid="mh-replacement" value={replacement} disabled={busy} onChange={e=>{reset();setReplacement(e.target.value as Replacement);}}><option value="lru">LRU</option><option value="fifo">FIFO</option></select></label>
   <label>{fa?"سیاست نوشتن حافظهٔ نهان":"Cache write policy"}<select data-testid="mh-write-policy" value={writePolicy} disabled={busy} onChange={e=>{reset();setWritePolicy(e.target.value as WritePolicy);}}><option value="back">{fa?"بازنوشت":"Write-back"}</option><option value="through">{fa?"نوشتن مستقیم":"Write-through"}</option></select></label>
  </div>
  <label>{fa?"رد درخواست‌ها (آدرس و مقدار هگزادسیمال)":"Request trace (hex addresses and values)"}<textarea data-testid="mh-source" dir="ltr" rows={6} maxLength={8192} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}} spellCheck={false}/></label>
  <p className="hint"><span dir="ltr">R 00 · W 10 CAFE · 00–FF</span> · <span dir={fa?"rtl":"ltr"}>{fa?"حداکثر ۲۵۶ درخواست · حداکثر ۴ صفحهٔ مجازی":"max 256 requests · max 4 resident pages"}</span></p>
  {inputError&&<p role="alert" data-testid="mh-input-error">{inputError}{parsed.error!==null&&parsed.reason!=="empty"&&<span dir="ltr"> · line {parsed.error}</span>}</p>}
  <div className="seqControls"><button className="primary" data-testid="mh-run" disabled={!invoke||busy||parsed.error!==null} onClick={()=>void run(false)}>{fa?"اجرای مسیر آدرس":"Run address pipeline"}</button><button data-testid="mh-compare" disabled={!invoke||busy||parsed.error!==null} onClick={()=>void run(true)}>{fa?"مقایسهٔ چهار نگاشت کش":"Compare four cache mappings"}</button></div>
  {!invoke&&<p className="hint">{fa?"برای اجرای موتورهای بومی، نسخهٔ دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
  {busy&&<p role="status">{fa?"در حال اجرای دو موتور بومی…":"Running both native engines…"}</p>}
  {error&&<p role="alert" data-testid="mh-error">{fa?"رد اجرا یا تطبیق بین لایه‌ها معتبر نبود؛ نتیجه‌ای نمایش داده نشد.":"A native trace or cross-layer value did not validate; no result was published."}</p>}
  {result&&vf&&cf&&<div className="cpuTraceDebugger">
   <div className="seqControls"><button data-testid="mh-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبلی":"Previous"}</button><span data-testid="mh-position" dir="ltr">{index+1} / {result.requests.length}</span><button data-testid="mh-next" disabled={index===result.requests.length-1} onClick={()=>setIndex(i=>i+1)}>{fa?"بعدی":"Next"}</button><button data-testid="mh-last" disabled={index===result.requests.length-1} onClick={()=>setIndex(result.requests.length-1)}>{fa?"پایان":"Last"}</button></div>
   <TracePosition lang={lang} prefix="mh" min={1} max={result.requests.length} value={index+1} onChange={value=>setIndex(value-1)}/>
   {result.caches.length===4&&<div className="cpuTraceTable"><table data-testid="mh-comparison"><thead><tr><th>{fa?"راه":"Ways"}</th><th>{fa?"اصابت":"Hit"}</th><th>{fa?"عدم اصابت":"Miss"}</th><th>{fa?"خواندن RAM":"RAM reads"}</th><th>{fa?"نوشتن RAM":"RAM writes"}</th></tr></thead><tbody>{result.caches.map(run=>{const t=run.trace.frames[index].totals;return <tr key={run.ways} data-testid={"mh-comparison-row-"+run.ways}><td><button data-testid={"mh-view-"+run.ways} aria-pressed={ways===run.ways} onClick={()=>setWays(run.ways)}>{run.ways}</button></td><td>{t.hits}</td><td>{t.misses}</td><td>{t.reads}</td><td>{t.writes}</td></tr>})}</tbody></table></div>}
   <section className="mhPipeline" data-testid="mh-address-pipeline"><div><small>{fa?"آدرس مجازی":"Virtual address"}</small><strong data-testid="mh-va" dir="ltr">{hex(vf.address)}</strong></div><span aria-hidden="true">→</span><div><small>{fa?"ترجمهٔ صفحه":"Page translation"}</small><strong dir="ltr">VPN {hex(vf.vpn,1)} · PFN {hex(vf.frame,1)}</strong></div><span aria-hidden="true">→</span><div><small>{fa?"آدرس فیزیکی":"Physical address"}</small><strong data-testid="mh-pa" dir="ltr">{hex(vf.physical)}</strong></div><span aria-hidden="true">→</span><div><small>{fa?"کش":"Cache"}</small><strong data-testid="mh-cache-address" dir="ltr">{hex(cf.address,3)}</strong></div></section>
   {paging&&cacheFields&&<><AddressFields lang={lang} testId="mh-virtual-fields" fields={[{label:fa?"شماره صفحه":"VPN",value:paging.vpn},{label:fa?"افست صفحه":"Page offset",value:paging.offset}]}/><AddressFields lang={lang} testId="mh-physical-fields" fields={[{label:fa?"قاب":"Frame",value:paging.frame},{label:fa?"افست فیزیکی":"Physical offset",value:paging.offset}]}/><AddressFields lang={lang} testId="mh-cache-fields" fields={[{label:fa?"برچسب":"Tag",value:cacheFields.tag},{label:fa?"مجموعه":"Set",value:cacheFields.set},{label:fa?"افست واژه":"Word offset",value:cacheFields.offset}]}/></>}
   <div className="memoryTraceRates"><TraceRate lang={lang} label={fa?"نسبت اصابت TLB":"TLB hit rate"} count={vf.totals.hits} total={vf.totals.accesses} testId="mh-tlb-rate"/><TraceRate lang={lang} label={fa?"نسبت خطای صفحه":"Page fault rate"} count={vf.totals.faults} total={vf.totals.accesses} testId="mh-fault-rate"/><TraceRate lang={lang} label={fa?"نسبت اصابت حافظهٔ نهان":"Cache hit rate"} count={cf.totals.hits} total={cf.totals.hits+cf.totals.misses} testId="mh-cache-rate"/></div>
   <div className="mhEvents"><div><small>TLB</small><strong data-testid="mh-tlb-event">{vf.hit?(fa?"اصابت":"HIT"):(fa?"عدم اصابت":"MISS")}</strong></div><div><small>{fa?"صفحه":"Page"}</small><strong data-testid="mh-page-event">{vf.fault?(fa?"خطای صفحه":"FAULT"):(fa?"مقیم":"RESIDENT")}</strong></div><div><small>{fa?"کش":"Cache"}</small><strong data-testid="mh-cache-event">{cf.hit?(fa?"اصابت":"HIT"):(fa?"عدم اصابت":"MISS")}</strong></div><div><small>{fa?"مقدار":"Observed word"}</small><strong dir="ltr">{hex(vf.value,4)}</strong></div></div>
   <p className="hint" data-testid="mh-model-note">{fa?"محدودیت علمی: هر موتور حافظهٔ مستقل و با RAM صفرشده است؛ رد فیزیکی VM به موتور حافظهٔ نهان بعدی داده می‌شود و مقدار هر درخواست تطبیق داده می‌شود. برای جلوگیری از استفادهٔ دوباره از قاب فیزیکی، حداکثر چهار صفحهٔ مجازی مجاز است. این مدل زمان واقعی سخت‌افزار یا یک RAM مشترک واحد را شبیه‌سازی نمی‌کند.":"Scientific boundary: the two independent native models each start with zeroed RAM. The VM's physical-address stream feeds the cache model and each request value is cross-checked. At most four virtual pages are allowed to avoid physical-frame reuse. This is not real hardware timing or one shared physical RAM implementation."}</p>
   <TraceChangeSummary lang={lang} label={fa?"قاب‌های فیزیکی تغییرکرده":"Changed physical frames"} changed={changedPages.map(i=>fa?"قاب "+i:"Frame "+i)} testId="mh-changed-pages"/>
   <TraceChangeSummary lang={lang} label={fa?"خطوط کش تغییرکرده":"Changed cache lines"} changed={changedLines.map(i=>fa?"خط "+i:"Line "+i)} testId="mh-changed-lines"/>
   <div className="cpuReportMetrics"><div><small>{fa?"خطاهای صفحه":"Page faults"}</small><strong>{vf.totals.faults}</strong></div><div><small>{fa?"اصابت‌های کش":"Cache hits"}</small><strong>{cf.totals.hits}</strong></div><div><small>{fa?"خواندن RAM (کلمه)":"RAM reads (words)"}</small><strong>{cf.totals.reads}</strong></div><div><small>{fa?"نوشتن RAM (کلمه)":"RAM writes (words)"}</small><strong>{cf.totals.writes}</strong></div></div>
  </div>}
 </section>;
}
