import {useEffect,useRef,useState} from "react";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Mode="fabric"|"sync"|"msi";
type Transfer={master:number;bank:number;address:number;write:number|null;old:number;value:number};
type FabricFrame={pending:number[];waiting:number[];priority:number[];transfers:Transfer[]};
type Worker={phase:string;local:number|null;remaining:number};
type SyncFrame={processor:number;event:string;shared:number;owner:number|null;workers:Worker[]};
type CacheLine={state:string;address:number|null;value:number};
type MsiFrame={bus:string;value:number|null;lines:CacheLine[];ram:number[];writebacks:number[];invalidated:boolean};
type Result={mode:"fabric";frames:FabricFrame[];ram:number[];served:number[];waited:number[]}|{mode:"sync";frames:SyncFrame[];final_value:number;expected:number;complete:boolean}|{mode:"msi";frames:MsiFrame[]};
const hex=(n:number|null,d=4)=>n===null?"—":n.toString(16).toUpperCase().padStart(d,"0");
const defaults:Record<Mode,string>={fabric:"0 W 00 0007\n0 R 10\n1 R 00\n2 W 20 0009\n3 W 30 000B",sync:"0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1 0 1",msi:"0 R 0\n1 R 0\n0 W 0 0007\n1 R 0\n1 W 0 0009\n1 E"};
const word=(n:unknown,max=65535):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const maybe=(n:unknown,max=65535)=>n===null||word(n,max);
const array=(a:unknown,n:number,max:number):a is number[]=>Array.isArray(a)&&a.length===n&&a.every(v=>word(v,max));
function parse(mode:Mode,source:string){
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
function validate(mode:Mode,t:any,length:number):Result|null{
 if(!t||!Array.isArray(t.frames)||!t.frames.length||t.frames.length>length)return null;
 if(mode==="fabric"){
  if(!array(t.ram,64,65535)||!array(t.served,4,32)||!array(t.waited,4,128)||t.served.reduce((a:number,b:number)=>a+b,0)!==length)return null;
  let transfers=0;
  for(const f of t.frames){
   if(!f||!array(f.pending,4,32)||!array(f.priority,4,3)||!Array.isArray(f.waiting)||!f.waiting.every((v:unknown)=>word(v,3))||!Array.isArray(f.transfers)||f.transfers.length<1||f.transfers.length>4)return null;
   const masters=new Set<number>(),banks=new Set<number>();
   for(const x of f.transfers){if(!x||!word(x.master,3)||!word(x.bank,3)||!word(x.address,63)||x.bank!==Math.floor(x.address/16)||!maybe(x.write)||!word(x.old)||!word(x.value)||masters.has(x.master)||banks.has(x.bank))return null;masters.add(x.master);banks.add(x.bank);transfers++;}
  }if(transfers!==length)return null;
 }else if(mode==="sync"){
  if(t.frames.length!==length||!word(t.final_value)||!word(t.expected)||typeof t.complete!=="boolean")return null;
  for(const f of t.frames){if(!f||!word(f.processor,1)||!["Acquire","Wait","Read","Increment","Write","Release","Done"].includes(f.event)||!word(f.shared)||!maybe(f.owner,1)||!Array.isArray(f.workers)||f.workers.length!==2||!f.workers.every((w:any)=>w&&["Acquire","Read","Increment","Write","Release","Done"].includes(w.phase)&&maybe(w.local)&&word(w.remaining,8)))return null;}
  if(t.frames[t.frames.length-1].shared!==t.final_value||t.complete!==t.frames[t.frames.length-1].workers.every((w:Worker)=>w.phase==="Done"))return null;
 }else{
  if(t.frames.length!==length)return null;
  for(const f of t.frames){
   if(!f||!["None","Read","ReadExclusive","Upgrade","Writeback"].includes(f.bus)||!maybe(f.value)||!array(f.ram,16,65535)||!Array.isArray(f.writebacks)||f.writebacks.length>2||!f.writebacks.every((a:unknown)=>word(a,15))||typeof f.invalidated!=="boolean"||!Array.isArray(f.lines)||f.lines.length!==2||!f.lines.every((l:any)=>l&&["Invalid","Shared","Modified"].includes(l.state)&&maybe(l.address,15)&&word(l.value)&&(l.state==="Invalid")===(l.address===null)))return null;
   const [a,b]=f.lines;if(a.address!==null&&a.address===b.address&&(a.state==="Modified"||b.state==="Modified"||a.value!==b.value))return null;
   for(const l of f.lines)if(l.state==="Shared"&&f.ram[l.address]!==l.value)return null;
  }
 }
 return {...t,mode} as Result;
}
export function MultiprocessorLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [mode,setMode]=useState<Mode>("fabric"),[source,setSource]=useState(defaults.fabric),[fabric,setFabric]=useState("bus"),[policy,setPolicy]=useState("rotating"),[locked,setLocked]=useState(false),[repeats,setRepeats]=useState(1),[initial,setInitial]=useState("0000");
 const [result,setResult]=useState<Result|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const rev=useRef(0),running=useRef(false);useEffect(()=>()=>{rev.current++;},[]);
 const parsed=parse(mode,source),ok=!!parsed?.length&&(mode!=="sync"||/^[0-9a-f]{1,4}$/i.test(initial));
 function reset(){rev.current++;setResult(null);setIndex(0);setError(false);}
 async function run(){if(!invoke||!parsed||!ok||running.current)return;
  running.current=true;const id=++rev.current;setBusy(true);setError(false);setResult(null);setIndex(0);
  try{
   const t=mode==="fabric"?await invoke("trace_fabric",{fabric,policy,requests:parsed}):mode==="sync"?await invoke("trace_synchronization",{locked,repeats,initial:parseInt(initial,16),schedule:parsed}):await invoke("trace_coherence",{accesses:parsed});
   if(id!==rev.current)return;const checked=validate(mode,t,parsed.length);if(!checked)throw Error("Invalid trace");setResult(checked);
  }catch{if(id===rev.current)setError(true);}finally{running.current=false;if(id===rev.current)setBusy(false);}
 }
 const ff=result?.mode==="fabric"?result.frames[index]:null,sf=result?.mode==="sync"?result.frames[index]:null,mf=result?.mode==="msi"?result.frames[index]:null;
 return <section className="interactiveLesson" data-testid="multiprocessor-lab">
 <h2>{fa?"آزمایشگاه چندپردازنده‌ای":"Multiprocessor laboratory"}</h2><p>{fa?"مدل‌های قطعی آموزشی؛ بدون تأخیر فیزیکی، اجرای دستور پردازنده یا اتصال خودکار به کامپیوتر پایه.":"Deterministic teaching models; no physical delay, CPU instruction execution or automatic Basic Computer integration."}</p>
 <div className="seqControls">{(["fabric","sync","msi"] as const).map(m=><button key={m} disabled={busy} aria-pressed={mode===m} data-testid={"mp-mode-"+m} onClick={()=>{reset();setMode(m);setSource(defaults[m]);}}>{m==="fabric"?(fa?"گذرگاه و Crossbar":"Bus and crossbar"):m==="sync"?(fa?"همگام‌سازی":"Synchronization"):(fa?"انسجام MSI":"MSI coherence")}</button>)}</div>
 {mode==="fabric"&&<><p>{fa?"چهار پردازنده، چهار بانک ۱۶ کلمه‌ای؛ در Crossbar بانک‌های مستقل همزمان پاسخ می‌دهند.":"Four masters, four 16-word banks; independent banks can complete together in a crossbar."}</p><label>{fa?"اتصال":"Interconnect"}<select data-testid="mp-fabric" disabled={busy} value={fabric} onChange={e=>{reset();setFabric(e.target.value);}}><option value="bus">{fa?"گذرگاه مشترک":"Shared bus"}</option><option value="crossbar">Crossbar</option></select></label><label>{fa?"اولویت":"Priority"}<select disabled={busy} value={policy} onChange={e=>{reset();setPolicy(e.target.value);}}><option value="rotating">{fa?"چرخشی":"Rotating"}</option><option value="fixed">{fa?"ثابت":"Fixed"}</option></select></label></>}
 {mode==="sync"&&<><p>{fa?"خواندن، افزایش و نوشتن جدا هستند؛ قفل test-and-set اتمی از تداخل جلوگیری می‌کند. ترتیب ناقص ممکن است هنوز پایان نیافته باشد.":"Read, increment and write are separate; an atomic test-and-set lock prevents interference. A partial schedule may not finish."}</p><label><input data-testid="mp-locked" type="checkbox" checked={locked} disabled={busy} onChange={e=>{reset();setLocked(e.target.checked);}}/>{fa?"قفل اتمی":"Atomic lock"}</label><label>{fa?"تکرار هر پردازنده":"Repeats per CPU"}<select disabled={busy} value={repeats} onChange={e=>{reset();setRepeats(Number(e.target.value));}}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><label>{fa?"مقدار اولیه (هگز)":"Initial word (hex)"}<input dir="ltr" maxLength={4} disabled={busy} value={initial} onChange={e=>{reset();setInitial(e.target.value);}}/></label></>}
 {mode==="msi"&&<p>{fa?"دو پردازنده، هر یک یک خط تک‌کلمه‌ای؛ حافظهٔ اصلی تا بازنویسی Modified می‌تواند قدیمی باشد.":"Two CPUs, one single-word cache line each; RAM may be stale until a Modified line writes back."}</p>}
 <label>{fa?"دنباله ورودی":"Input sequence"}<textarea data-testid="mp-source" dir="ltr" rows={6} maxLength={8192} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label><p className="hint" dir="ltr">{mode==="sync"?"0 1 0 1 …":mode==="fabric"?"0–3 R 00–3F · 0–3 W 00–3F FFFF":"0–1 R 0–F · 0–1 W 0–F FFFF · 0–1 E"}</p>
 <button className="primary" data-testid="mp-run" disabled={!invoke||busy||!ok} onClick={()=>void run()}>{fa?"اجرای آزمایش":"Run experiment"}</button>
 {!ok&&<p role="alert">{fa?"ورودی نامعتبر است.":"Invalid input."}</p>}{error&&<p data-testid="mp-error" role="alert">{fa?"رد معتبر دریافت نشد.":"No valid trace received."}</p>}
 {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
 {result&&<div className="cpuTraceDebugger"><div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="mp-position" dir="ltr">{index+1} / {result.frames.length}</span><button data-testid="mp-next" disabled={index===result.frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="mp-last" disabled={index===result.frames.length-1} onClick={()=>setIndex(result.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 {ff&&<><p data-testid="mp-event" dir="ltr">Grant: {ff.transfers.map(t=>"P"+t.master).join(", ")} · Wait: {ff.waiting.map(p=>"P"+p).join(", ")||"—"}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>Bank</th><th>Address</th><th>Before</th><th>After</th></tr></thead><tbody>{ff.transfers.map(t=><tr key={t.master}><td>P{t.master}</td><td>{t.bank}</td><td>{hex(t.address,2)}</td><td>{hex(t.old)}</td><td>{hex(t.value)}</td></tr>)}</tbody></table></div>{result.mode==="fabric"&&<p dir="ltr">Total cycles: {result.frames.length} · Served: {result.served.join(" / ")} · Waiting: {result.waited.join(" / ")}</p>}</>}
 {sf&&<><p data-testid="mp-event" dir="ltr">P{sf.processor} · {sf.event} · Shared {hex(sf.shared)} · Lock {sf.owner===null?"—":"P"+sf.owner}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>Phase</th><th>Local</th><th>Remaining</th></tr></thead><tbody>{sf.workers.map((w,i)=><tr key={i}><td>P{i}</td><td>{w.phase}</td><td>{hex(w.local)}</td><td>{w.remaining}</td></tr>)}</tbody></table></div>{result.mode==="sync"&&index===result.frames.length-1&&<p data-testid="mp-final" dir="ltr">{hex(result.final_value)} / {hex(result.expected)} · {result.complete?"COMPLETE":"INCOMPLETE"}</p>}</>}
 {mf&&<><p data-testid="mp-event" dir="ltr">{mf.bus} · Value {hex(mf.value)} · Writeback {mf.writebacks.map(a=>hex(a,1)).join(", ")||"—"}</p><div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>CPU</th><th>MSI</th><th>Address</th><th>Cache</th><th>RAM</th></tr></thead><tbody>{mf.lines.map((l,i)=><tr key={i}><td>P{i}</td><td>{l.state}</td><td>{hex(l.address,1)}</td><td>{l.address===null?"—":hex(l.value)}</td><td>{l.address===null?"—":hex(mf.ram[l.address])}</td></tr>)}</tbody></table></div></>}
 </div>}
 </section>;
}
