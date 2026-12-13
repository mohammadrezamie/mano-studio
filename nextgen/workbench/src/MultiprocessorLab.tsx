import {useEffect,useMemo,useRef,useState} from "react";
import {TracePosition} from "./MemoryTracePresentation";
import {inspectFabricTrace,fabricComparison} from "./fabric-observation.js";
import type {FabricObservation} from "./fabric-observation.js";
import {observeSynchronization,observeCoherence} from "./multiprocessor-observation.js";
import type {SyncObservation,CoherenceObservation} from "./multiprocessor-observation.js";
import "./multiprocessor-comparison.css";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Mode="fabric"|"sync"|"msi";
type Transfer={master:number;bank:number;address:number;write:number|null;old:number;value:number};
type FabricFrame={pending:number[];waiting:number[];priority:number[];transfers:Transfer[]};
type Worker={phase:string;local:number|null;remaining:number};
type SyncFrame={processor:number;event:string;shared:number;owner:number|null;workers:Worker[]};
type CacheLine={state:string;address:number|null;value:number};
type MsiFrame={bus:string;value:number|null;lines:CacheLine[];ram:number[];writebacks:number[];invalidated:boolean};
type FabricResult={mode:"fabric";frames:FabricFrame[];ram:number[];served:number[];waited:number[];observation:FabricObservation};
type SyncResult={mode:"sync";frames:SyncFrame[];final_value:number;expected:number;complete:boolean;observation:SyncObservation};
type Result=FabricResult|SyncResult|{mode:"msi";frames:MsiFrame[];observation:CoherenceObservation};
const hex=(n:number|null,d=4)=>n===null?"—":n.toString(16).toUpperCase().padStart(d,"0");
const defaults:Record<Mode,string>={fabric:"0 W 00 0007\n0 R 10\n1 R 00\n2 W 20 0009\n3 W 30 000B",sync:"0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1",msi:"0 R 0\n1 R 0\n0 W 0 0007\n1 R 0\n1 W 0 0009\n1 E"};
const word=(n:unknown,max=65535):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const maybe=(n:unknown,max=65535)=>n===null||word(n,max);
const array=(a:unknown,n:number,max:number):a is number[]=>Array.isArray(a)&&a.length===n&&a.every(v=>word(v,max));
function parse(mode:Mode,source:string){
 if(source.length>8192)return null;
 if(mode==="sync"){const a=source.trim().split(/\s+/);return a.length<=256&&a.every(x=>/^[01]$/.test(x))?a.map(Number):null;}
 const rows=source.trim().split(/\r?\n/).filter(x=>x.trim());if(!rows.length||rows.length>(mode==="fabric"?128:256))return null;
 const out:Record<string,number|string|null>[]=[];const counts=[0,0,0,0];
 for(const row of rows){const [p,k,a,v,...rest]=row.trim().toUpperCase().split(/\s+/);
  if(rest.length||!(mode==="fabric"?/^[0-3]$/:/^[01]$/).test(p))return null;
  const cpu=Number(p);
  if(mode==="msi"&&k==="E"&&a===undefined){out.push({kind:"evict",cpu});continue;}
  if(!/^[0-9A-F]{1,2}$/.test(a??"")||parseInt(a,16)>=(mode==="fabric"?64:16))return null;
  if(k!=="R"&&k!=="W"||k==="R"&&v!==undefined||k==="W"&&!/^[0-9A-F]{1,4}$/.test(v??""))return null;
  const address=parseInt(a,16);
  if(mode==="fabric"){if(++counts[cpu]>32)return null;out.push({master:cpu,address,write:k==="W"?parseInt(v,16):null});}
  else out.push(k==="W"?{kind:"write",cpu,address,value:parseInt(v,16)}:{kind:"read",cpu,address});
 }return out;
}
function validate(mode:Mode,t:any,requests:unknown[],fabric:string,locked:boolean,repeats:number,initial:number):Result|null{
 const length=requests.length;
 if(!t||!Array.isArray(t.frames)||!t.frames.length||t.frames.length>length)return null;
 if(mode==="fabric"){
  const observation=inspectFabricTrace(t,requests,fabric);
  if(!observation)return null;
  return {...t,mode,observation} as FabricResult;
 }else if(mode==="sync"){
  if(t.frames.length!==length||!word(t.final_value)||!word(t.expected)||typeof t.complete!=="boolean")return null;
  for(const f of t.frames){if(!f||!word(f.processor,1)||!["Acquire","Wait","Read","Increment","Write","Release","Done"].includes(f.event)||!word(f.shared)||!maybe(f.owner,1)||!Array.isArray(f.workers)||f.workers.length!==2||!f.workers.every((w:any)=>w&&["Acquire","Read","Increment","Write","Release","Done"].includes(w.phase)&&maybe(w.local)&&word(w.remaining,8)))return null;}
  if(t.frames[t.frames.length-1].shared!==t.final_value||t.complete!==t.frames[t.frames.length-1].workers.every((w:Worker)=>w.phase==="Done"))return null;
  const observation=observeSynchronization(t,requests,locked,repeats,initial);return observation?{...t,mode,observation} as SyncResult:null;
 }else{
  if(t.frames.length!==length)return null;
  for(const f of t.frames){
   if(!f||!["None","Read","ReadExclusive","Upgrade","Writeback"].includes(f.bus)||!maybe(f.value)||!array(f.ram,16,65535)||!Array.isArray(f.writebacks)||f.writebacks.length>2||!f.writebacks.every((a:unknown)=>word(a,15))||typeof f.invalidated!=="boolean"||!Array.isArray(f.lines)||f.lines.length!==2||!f.lines.every((l:any)=>l&&["Invalid","Shared","Modified"].includes(l.state)&&maybe(l.address,15)&&word(l.value)&&(l.state==="Invalid")===(l.address===null)))return null;
   const [a,b]=f.lines;if(a.address!==null&&a.address===b.address&&(a.state==="Modified"||b.state==="Modified"||a.value!==b.value))return null;
   for(const l of f.lines)if(l.state==="Shared"&&f.ram[l.address]!==l.value)return null;
  }
 }
 const observation=observeCoherence(t,requests);return observation?{...t,mode,observation} as Result:null;
}
export function MultiprocessorLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [mode,setMode]=useState<Mode>("fabric"),[source,setSource]=useState(defaults.fabric),[fabric,setFabric]=useState("bus"),[policy,setPolicy]=useState("rotating"),[locked,setLocked]=useState(false),[repeats,setRepeats]=useState(1),[initial,setInitial]=useState("0000");
 const [result,setResult]=useState<Result|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const drafts=useRef<Record<Mode,string>>({...defaults});
 const rev=useRef(0),running=useRef(false);useEffect(()=>()=>{rev.current++;},[]);
 const [comparison,setComparison]=useState<{bus:FabricResult;crossbar:FabricResult}|null>(null);
 const [syncPair,setSyncPair]=useState<{unlocked:SyncResult;locked:SyncResult}|null>(null);
 const parsed=useMemo(()=>parse(mode,source),[mode,source]),ok=!!parsed?.length&&(mode!=="sync"||/^[0-9a-f]{1,4}$/i.test(initial));
 function reset(){rev.current++;setResult(null);setComparison(null);setSyncPair(null);setIndex(0);setError(false);}
 function selectMode(value:Mode){if(value===mode)return;drafts.current[mode]=source;reset();setMode(value);setSource(drafts.current[value]);}
 function selectFabric(value:string){if(comparison&&(value==="bus"||value==="crossbar")){setFabric(value);setResult(comparison[value]);setIndex(0);}else{reset();setFabric(value);}}
 function selectLock(value:boolean){if(syncPair){setLocked(value);setResult(value?syncPair.locked:syncPair.unlocked);setIndex(0);}else{reset();setLocked(value);}}
 async function run(compare=false){if(!invoke||!parsed||!ok||running.current||(compare&&mode==="msi"))return;
  running.current=true;const id=++rev.current;setBusy(true);setError(false);setResult(null);setComparison(null);setSyncPair(null);setIndex(0);
  try{
   if(compare&&mode==="sync"){
    const pair:SyncResult[]=[];const initialWord=parseInt(initial,16);
    for(const enabled of [false,true]){
     const native=await invoke("trace_synchronization",{locked:enabled,repeats,initial:initialWord,schedule:parsed});
     if(id!==rev.current)return;
     const checked=validate("sync",native,parsed,fabric,enabled,repeats,initialWord);
     if(!checked||checked.mode!=="sync")throw Error("Invalid synchronization trace");pair.push(checked);
    }
    setSyncPair({unlocked:pair[0],locked:pair[1]});setResult(pair[locked?1:0]);return;
   }
   if(compare){
    const pair:Partial<{bus:FabricResult;crossbar:FabricResult}>={};
    for(const kind of ["bus","crossbar"] as const){
     const native=await invoke("trace_fabric",{fabric:kind,policy,requests:parsed});
     if(id!==rev.current)return;
     const checked=validate("fabric",native,parsed,kind,locked,repeats,parseInt(initial,16));
     if(!checked||checked.mode!=="fabric")throw Error("Invalid comparison trace");
     pair[kind]=checked;
    }
    if(pair.bus&&pair.crossbar){setComparison({bus:pair.bus,crossbar:pair.crossbar});setResult(fabric==="crossbar"?pair.crossbar:pair.bus);}
    return;
   }
   const t=mode==="fabric"?await invoke("trace_fabric",{fabric,policy,requests:parsed}):mode==="sync"?await invoke("trace_synchronization",{locked,repeats,initial:parseInt(initial,16),schedule:parsed}):await invoke("trace_coherence",{accesses:parsed});
   if(id!==rev.current)return;const checked=validate(mode,t,parsed,fabric,locked,repeats,parseInt(initial,16));if(!checked)throw Error("Invalid trace");setResult(checked);
  }catch{if(id===rev.current)setError(true);}finally{running.current=false;if(id===rev.current)setBusy(false);}
 }
 const summary=comparison?fabricComparison(comparison.bus.observation,comparison.crossbar.observation):null;
 const observation=result?.mode==="fabric"?result.observation.prefix[index]:null;
 const ff=result?.mode==="fabric"?result.frames[index]:null,sf=result?.mode==="sync"?result.frames[index]:null,mf=result?.mode==="msi"?result.frames[index]:null;
 return <section className="interactiveLesson" data-testid="multiprocessor-lab">
 <h2>{fa?"آزمایشگاه چندپردازنده‌ای":"Multiprocessor laboratory"}</h2><p>{fa?"مدل‌های قطعی آموزشی؛ بدون تأخیر فیزیکی، اجرای دستور پردازنده یا اتصال خودکار به کامپیوتر پایه.":"Deterministic teaching models; no physical delay, CPU instruction execution or automatic Basic Computer integration."}</p>
 <div className="seqControls">{(["fabric","sync","msi"] as const).map(m=><button key={m} disabled={busy} aria-pressed={mode===m} data-testid={"mp-mode-"+m} onClick={()=>selectMode(m)}>{m==="fabric"?(fa?"گذرگاه و Crossbar":"Bus and crossbar"):m==="sync"?(fa?"همگام‌سازی":"Synchronization"):(fa?"انسجام MSI":"MSI coherence")}</button>)}</div>
 {mode==="fabric"&&<><p>{fa?"چهار پردازنده، چهار بانک ۱۶ کلمه‌ای؛ در Crossbar بانک‌های مستقل همزمان پاسخ می‌دهند.":"Four masters, four 16-word banks; independent banks can complete together in a crossbar."}</p><label>{fa?"اتصال":"Interconnect"}<select data-testid="mp-fabric" disabled={busy} value={fabric} onChange={e=>selectFabric(e.target.value)}><option value="bus">{fa?"گذرگاه مشترک":"Shared bus"}</option><option value="crossbar">Crossbar</option></select></label><label>{fa?"اولویت":"Priority"}<select disabled={busy} value={policy} onChange={e=>{reset();setPolicy(e.target.value);}}><option value="rotating">{fa?"چرخشی":"Rotating"}</option><option value="fixed">{fa?"ثابت":"Fixed"}</option></select></label></>}
 {mode==="sync"&&<><p>{fa?"خواندن، افزایش و نوشتن جدا هستند؛ قفل test-and-set اتمی از تداخل جلوگیری می‌کند. ترتیب ناقص ممکن است هنوز پایان نیافته باشد.":"Read, increment and write are separate; an atomic test-and-set lock prevents interference. A partial schedule may not finish."}</p><label><input data-testid="mp-locked" type="checkbox" checked={locked} disabled={busy} onChange={e=>selectLock(e.target.checked)}/>{fa?"قفل اتمی":"Atomic lock"}</label><label>{fa?"تکرار هر پردازنده":"Repeats per CPU"}<select disabled={busy} value={repeats} onChange={e=>{reset();setRepeats(Number(e.target.value));}}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><label>{fa?"مقدار اولیه (هگز)":"Initial word (hex)"}<input dir="ltr" maxLength={4} disabled={busy} value={initial} onChange={e=>{reset();setInitial(e.target.value);}}/></label></>}
 {mode==="msi"&&<p>{fa?"دو پردازنده، هر یک یک خط تک‌کلمه‌ای؛ حافظهٔ اصلی تا بازنویسی Modified می‌تواند قدیمی باشد.":"Two CPUs, one single-word cache line each; RAM may be stale until a Modified line writes back."}</p>}
 <label>{fa?"دنباله ورودی":"Input sequence"}<textarea data-testid="mp-source" dir="ltr" rows={6} maxLength={8192} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label><p className="hint" dir="ltr">{mode==="sync"?"0 1 0 1 …":mode==="fabric"?"0–3 R 00–3F · 0–3 W 00–3F FFFF":"0–1 R 0–F · 0–1 W 0–F FFFF · 0–1 E"}</p>
 <div className="seqControls"><button className="primary" data-testid="mp-run" disabled={!invoke||busy||!ok} onClick={()=>void run()}>{fa?"اجرای آزمایش":"Run experiment"}</button>{mode==="sync"&&<button data-testid="mp-compare-lock" disabled={!invoke||busy||!ok} onClick={()=>void run(true)}>{fa?"مقایسه با قفل و بدون قفل":"Compare locked and unlocked"}</button>}{mode==="fabric"&&<button data-testid="mp-compare" disabled={!invoke||busy||!ok} onClick={()=>void run(true)}>{fa?"مقایسه گذرگاه و Crossbar":"Compare bus and crossbar"}</button>}</div>
 {busy&&<p role="status">{fa?"در حال دریافت رد اجرا…":"Reading native traces…"}</p>}
 {summary&&comparison&&<section className="mpComparison" data-testid="mp-comparison"><h3>{fa?"مقایسه دو اجرای مستقل":"Compare independent runs"}</h3><div className="mpComparisonGrid">{(["bus","crossbar"] as const).map(kind=>{const o=comparison[kind].observation;return <button key={kind} aria-pressed={fabric===kind} data-testid={"mp-view-"+kind} onClick={()=>selectFabric(kind)}><strong>{kind==="bus"?(fa?"گذرگاه":"Shared bus"):"Crossbar"}</strong><span dir="ltr" data-testid={"mp-cycles-"+kind}>{o.cycles}</span><small>{fa?"چرخه مدل":"Model cycles"}</small><meter min={0} max={Math.max(summary.busCycles,summary.crossbarCycles)} value={o.cycles} aria-label={kind==="bus"?"Bus cycles":"Crossbar cycles"}/><small>{fa?"مجموع انتظار پردازنده‌ها":"Total master waits"}: {o.totalWait}</small><small>{fa?"انتقال در چرخه":"Transfers per cycle"}: {(o.transfers/o.cycles).toFixed(2)}</small></button>})}</div><p>{fa?"این مقایسه فقط چرخه‌های مدل را نشان می‌دهد، نه زمان واقعی پردازنده. ترتیب عملیات همزمان ممکن است نتیجهٔ خواندن را تغییر دهد.":"Compare model cycles, not real processor time. Different transaction order can also change read results."}</p></section>}
 {syncPair&&<section className="mpComparison" data-testid="mp-sync-comparison"><h3>{fa?"اثر قفل اتمی":"Atomic lock comparison"}</h3><div className="mpComparisonGrid">{([false,true] as const).map(enabled=>{const o=(enabled?syncPair.locked:syncPair.unlocked).observation;return <button key={String(enabled)} data-testid={enabled?"mp-view-locked":"mp-view-unlocked"} aria-pressed={locked===enabled} onClick={()=>selectLock(enabled)}><strong>{enabled?(fa?"با قفل":"Locked"):(fa?"بدون قفل":"Unlocked")}</strong><span dir="ltr">{hex(o.final)} / {hex(o.expected)}</span><small>{o.outcome==="incomplete"?(fa?"زمان‌بندی ناقص":"Incomplete schedule"):o.outcome==="matches"?(fa?"مطابق مقدار مورد انتظار":"Matches expected value"):(fa?"متفاوت با مقدار مورد انتظار":"Differs from expected value")}</small><small>{fa?"انتظار":"Waits"}: {o.waits}</small></button>})}</div><p>{fa?"مقدار مورد انتظار به پیمانه ۶۵۵۳۶ است؛ نتیجه ناقص را خطای همگام‌سازی تلقی نکنید.":"Expected value is modulo 65536; an incomplete run is not a synchronization failure."}</p></section>}
 {!ok&&<p role="alert">{fa?"ورودی نامعتبر است.":"Invalid input."}</p>}{error&&<p data-testid="mp-error" role="alert">{fa?"رد معتبر دریافت نشد.":"No valid trace received."}</p>}
 {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
 {result&&<div className="cpuTraceDebugger"><div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="mp-position" dir="ltr">{index+1} / {result.frames.length}</span><button data-testid="mp-next" disabled={index===result.frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="mp-last" disabled={index===result.frames.length-1} onClick={()=>setIndex(result.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <TracePosition lang={lang} prefix="mp" min={1} max={result.frames.length} value={index+1} onChange={value=>setIndex(value-1)}/>
 {ff&&observation&&<section className="mpCycle" data-testid="mp-cycle"><h3>{fa?"وضعیت صف‌ها در چرخه انتخاب‌شده":"Queues at the selected cycle"}</h3><div className="mpQueueGrid">{ff.pending.map((n,i)=><div key={i} data-testid={"mp-queue-"+i}><strong dir="ltr">P{i}</strong><span>{fa?"صف پیش از چرخه":"Pending before cycle"}: {n}</span><span>{fa?"انجام‌شده":"Served"}: {observation.served[i]}</span><span>{fa?"انتظار":"Waited"}: {observation.waited[i]}</span><b>{ff.transfers.some(t=>t.master===i)?(fa?"مجوز":"Granted"):ff.waiting.includes(i)?(fa?"در انتظار":"Waiting"):(fa?"بدون درخواست":"Idle")}</b></div>)}</div></section>}
 {ff&&<section className="mpCycle" data-testid="mp-fabric-matrix"><h3>{fa?"مسیرهای فعال در این چرخه":"Active paths in this cycle"}</h3><div className="mpMatrixScroll" role="region" aria-label={fa?"ماتریس انتقال پردازنده و بانک":"Processor-bank transfer matrix"} tabIndex={0}><table className="mpMatrix" dir="ltr"><thead><tr><th scope="col">CPU</th>{[0,1,2,3].map(b=><th key={b} scope="col">B{b}</th>)}</tr></thead><tbody>{[0,1,2,3].map(p=><tr key={p}><th scope="row">P{p}</th>{[0,1,2,3].map(b=>{const t=ff.transfers.find(t=>t.master===p&&t.bank===b);return <td key={b} data-testid={"mp-path-"+p+"-"+b} data-granted={!!t} aria-label={t?(fa?"انتقال فعال":"Granted transfer")+" P"+p+" → B"+b:(fa?"بدون انتقال":"No transfer")}><span>{t?(t.write===null?"R":"W"):"—"}</span>{t&&<small>{hex(t.address,2)}</small>}</td>})}</tr>)}</tbody></table></div><p>{fa?"خانهٔ R یا W فقط انتقال ثبت‌شده در این چرخه را نشان می‌دهد؛ خط تیره به معنی نبود انتقال است، نه نبود اتصال سخت‌افزاری.":"R or W marks an observed transfer in this cycle. A dash means no transfer, not a missing hardware connection."}</p></section>}
 {ff&&<><p data-testid="mp-event" dir="ltr">Grant: {ff.transfers.map(t=>"P"+t.master).join(", ")} · Wait: {ff.waiting.map(p=>"P"+p).join(", ")||"—"}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>Bank</th><th>Address</th><th>Before</th><th>After</th></tr></thead><tbody>{ff.transfers.map(t=><tr key={t.master}><td>P{t.master}</td><td>{t.bank}</td><td>{hex(t.address,2)}</td><td>{hex(t.old)}</td><td>{hex(t.value)}</td></tr>)}</tbody></table></div>{result.mode==="fabric"&&<p dir="ltr">Final model cycles: {result.frames.length} · Served: {result.served.join(" / ")} · Waiting: {result.waited.join(" / ")}</p>}</>}
 {sf&&result.mode==="sync"&&<div className="mpQueueGrid" data-testid="mp-sync-prefix"><div>{fa?"انتظار تا این مرحله":"Waits through this step"}<strong>{result.observation.prefix[index].waits}</strong></div><div>{fa?"نوشتن‌ها":"Writes"}<strong>{result.observation.prefix[index].writes}</strong></div><div>{fa?"تکرارهای کامل‌شده":"Completed increments"}<strong>{result.observation.prefix[index].completed}</strong></div></div>}
 {sf&&<><p data-testid="mp-event" dir="ltr">P{sf.processor} · {sf.event} · Shared {hex(sf.shared)} · Lock {sf.owner===null?"—":"P"+sf.owner}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>Phase</th><th>Local</th><th>Remaining</th></tr></thead><tbody>{sf.workers.map((w,i)=><tr key={i}><td>P{i}</td><td>{w.phase}</td><td>{hex(w.local)}</td><td>{w.remaining}</td></tr>)}</tbody></table></div>{result.mode==="sync"&&index===result.frames.length-1&&<p data-testid="mp-final" dir="ltr">{hex(result.final_value)} / {hex(result.expected)} · {result.complete?"COMPLETE":"INCOMPLETE"}</p>}</>}
 {mf&&result.mode==="msi"&&<section className="mpCycle" data-testid="mp-coherence-prefix"><h3>{fa?"مشاهدهٔ انسجام تا این مرحله":"Coherence through this step"}</h3><div className="mpQueueGrid"><div>{fa?"رخدادهای گزارش‌شده گذرگاه":"Reported bus events"}<strong>{result.observation.prefix[index].busTransactions}</strong></div><div>{fa?"بازنوشت‌ها":"Writebacks"}<strong>{result.observation.prefix[index].writebacks}</strong></div><div>{fa?"نامعتبرسازی‌ها":"Invalidations"}<strong>{result.observation.prefix[index].invalidations}</strong></div></div><small>{fa?"آدرس‌هایی که RAM در آن‌ها با جدیدترین مقدار متفاوت است (مالک Modified):":"Addresses where RAM differs from the latest value (Modified owner):"}</small><p data-testid="mp-stale-ram" dir="ltr">{result.observation.prefix[index].stale.map(a=>hex(a,1)).join(", ")||"—"}</p></section>}
 {mf&&<><p data-testid="mp-event" dir="ltr">{mf.bus} · Value {hex(mf.value)} · Writeback {mf.writebacks.map(a=>hex(a,1)).join(", ")||"—"}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>MSI</th><th>Address</th><th>Cache</th><th>RAM</th></tr></thead><tbody>{mf.lines.map((l,i)=><tr key={i}><td>P{i}</td><td>{l.state}</td><td>{hex(l.address,1)}</td><td>{l.address===null?"—":hex(l.value)}</td><td>{l.address===null?"—":hex(mf.ram[l.address])}</td></tr>)}</tbody></table></div></>}
 </div>}
 </section>;
}
