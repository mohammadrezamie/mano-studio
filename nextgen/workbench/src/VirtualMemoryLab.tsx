import {useEffect,useMemo,useRef,useState} from "react";
import {pagingAddressFields,changedPageFrames} from "./memory-trace-presentation.js";
import {AddressFields,TracePosition,TraceRate,TraceChangeSummary} from "./MemoryTracePresentation";
type Request={kind:"read";address:number}|{kind:"write";address:number;value:number};
type Page={frame:number|null;dirty:boolean;loaded:number;used:number};
type Frame={address:number;vpn:number;offset:number;physical:number;frame:number;hit:boolean;fault:boolean;value:number;write:boolean;evicted:number|null;written_back:boolean;pages:Page[];owners:(number|null)[];tlb:[number,number][];ram:number[][];totals:{accesses:number;hits:number;faults:number;page_ins:number;page_outs:number}};
type Trace={policy:"fifo"|"lru";tlb_size:2|4;frames:Frame[]};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const hex=(n:number,d:number)=>n.toString(16).toUpperCase().padStart(d,"0");
const examples=["W 00 CAFE\nR 10\nR 20\nR 30\nR 00\nR 40\nR 00","R 00\nR 01\nR 10\nR 11\nR 20\nR 00"];
function parse(source:string){
 const requests:Request[]=[];if(source.length>8192)return {requests:[],error:1};const rows=source.split(/\r?\n/);
 for(let i=0;i<rows.length;i++){
 const t=rows[i].trim().toUpperCase().split(/\s+/);if(!t[0])continue;
 if(requests.length>=256||!/^[0-9A-F]{1,2}$/.test(t[1]??""))return {requests:[],error:i+1};
 const address=parseInt(t[1],16);
 if(t[0]==="R"&&t.length===2)requests.push({kind:"read",address});
 else if(t[0]==="W"&&t.length===3&&/^[0-9A-F]{1,4}$/.test(t[2]))requests.push({kind:"write",address,value:parseInt(t[2],16)});
 else return {requests:[],error:i+1};
 }return {requests,error:null};
}
function valid(t:Trace,policy:Trace["policy"],size:Trace["tlb_size"],requests:Request[]){
 if(!t||t.policy!==policy||t.tlb_size!==size||!Array.isArray(t.frames)||t.frames.length!==requests.length)return false;
 let hits=0,faults=0,outs=0;const words=Array(256).fill(0);
 for(let i=0;i<requests.length;i++){
 const f=t.frames[i],r=requests[i],vpn=Math.floor(r.address/16),offset=r.address%16;
 if(!f||f.address!==r.address||f.vpn!==vpn||f.offset!==offset||!Number.isInteger(f.frame)||f.frame<0||f.frame>=4||f.physical!==f.frame*16+offset||typeof f.hit!=="boolean"||typeof f.fault!=="boolean"||f.hit&&f.fault||f.write!==(r.kind==="write"))return false;
 if(r.kind==="write")words[r.address]=r.value;
 if(f.value!==words[r.address]||!Array.isArray(f.pages)||f.pages.length!==16||!Array.isArray(f.owners)||f.owners.length!==4||!Array.isArray(f.ram)||f.ram.length!==4||!Array.isArray(f.tlb)||f.tlb.length>size)return false;
 if(f.owners[f.frame]!==vpn||f.pages[vpn]?.frame!==f.frame)return false;
 // Every row is rendered, including unallocated frames; reject malformed IPC before publication.
 if(f.ram.some(row=>!Array.isArray(row)||row.length!==16||row.some(w=>!Number.isInteger(w)||w<0||w>65535)))return false;
 if(typeof f.written_back!=="boolean"||(f.evicted!==null&&(!Number.isInteger(f.evicted)||f.evicted<0||f.evicted>=16)))return false;
 for(let v=0;v<16;v++){
 const p=f.pages[v];if(!p||typeof p.dirty!=="boolean")return false;
 if(p.frame===null){if(p.dirty)return false;continue;}
 if(!Number.isInteger(p.frame)||p.frame<0||p.frame>=4||f.owners[p.frame]!==v)return false;
 const ram=f.ram[p.frame];if(!Array.isArray(ram)||ram.length!==16||ram.some((w,j)=>w!==words[v*16+j]))return false;
 }
 for(let j=0;j<4;j++){const v=f.owners[j];if(v!==null&&(!Number.isInteger(v)||v<0||v>=16||f.pages[v]?.frame!==j))return false;}
 const seen=new Set<number>();for(const entry of f.tlb){if(!Array.isArray(entry)||entry.length!==2)return false;const [v,j]=entry;if(!Number.isInteger(v)||v<0||v>=16||seen.has(v)||f.pages[v]?.frame!==j||j===null||!Number.isInteger(j))return false;seen.add(v);}
 if(f.hit)hits++;if(f.fault)faults++;if(f.written_back)outs++;
 if(!f.totals||f.totals.accesses!==i+1||f.totals.hits!==hits||f.totals.faults!==faults||f.totals.page_ins!==faults||f.totals.page_outs!==outs)return false;
 }return true;
}
export function VirtualMemoryLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [source,setSource]=useState(examples[0]),[policy,setPolicy]=useState<Trace["policy"]>("fifo"),[size,setSize]=useState<Trace["tlb_size"]>(4);
 const [runs,setRuns]=useState<Trace[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const revision=useRef(0),lock=useRef(false);useEffect(()=>()=>{revision.current++;},[]);
 const parsed=useMemo(()=>parse(source),[source]);
 function reset(){revision.current++;setRuns([]);setIndex(0);setError(false);}
 async function run(compare:boolean){
 if(!invoke||busy||lock.current||parsed.error!==null||!parsed.requests.length)return;
 const id=++revision.current;lock.current=true;setBusy(true);setError(false);setRuns([]);setIndex(0);
 try{const results:Trace[]=[];const policies:Trace["policy"][]=compare?["fifo","lru"]:[policy];
 for(const p of policies){const t=await invoke<Trace>("trace_virtual_memory",{policy:p,tlbSize:size,requests:parsed.requests});if(id!==revision.current)return;if(!valid(t,p,size,parsed.requests))throw Error("Invalid paging trace");results.push(t);}
 if(id===revision.current)setRuns(results);
 }catch{if(id===revision.current)setError(true);}finally{lock.current=false;if(id===revision.current)setBusy(false);}
 }
 const trace=runs.find(t=>t.policy===policy)??runs[0],f=trace?.frames[index];
 const addressFields=f?pagingAddressFields(f.address,f.frame):null;
 const prior=trace&&index>0?trace.frames[index-1]:{owners:Array<number|null>(4).fill(null),ram:Array.from({length:4},()=>Array<number>(16).fill(0))};
 const changed=f?changedPageFrames(prior,f):[];
 return <section className="interactiveLesson" data-testid="vm-lab">
 <h2>{fa?"حافظه مجازی و ترجمه آدرس":"Virtual memory and address translation"}</h2>
 <p>{fa?"۱۶ صفحه مجازی، چهار قاب فیزیکی، ۱۶ کلمه در هر صفحه و TLB با ۲ یا ۴ ورودی. مقایسه سیاست جایگزینی صفحه، خطای صفحه و بازنوشت؛ مدل تک‌فرایندی آموزشی، نه سیستم عامل واقعی.":"Sixteen virtual pages, four physical frames, sixteen words per page and a two- or four-entry TLB. Compare page replacement, faults and dirty writeback; an independent single-process teaching model, not an operating system."}</p>
 <div className="seqControls">{examples.map((s,i)=><button key={i} data-testid={"vm-case-"+i} disabled={busy} onClick={()=>{reset();setSource(s);}}>{i===0?(fa?"جایگزینی و بازنوشت":"Eviction and writeback"):(fa?"محلی بودن دسترسی":"Locality")}</button>)}</div>
 <div className="cpuDebugControls"><label>{fa?"جایگزینی صفحه":"Page replacement"}<select data-testid="vm-policy" value={policy} disabled={busy} onChange={e=>{const p=e.target.value as Trace["policy"];if(!runs.some(t=>t.policy===p))reset();setPolicy(p);}}><option value="fifo">FIFO</option><option value="lru">LRU</option></select></label><label>TLB<select data-testid="vm-size" value={size} disabled={busy} onChange={e=>{reset();setSize(Number(e.target.value) as Trace["tlb_size"]);}}><option value={2}>2</option><option value={4}>4</option></select></label></div>
 <label>{fa?"درخواست‌های مجازی (هگز)":"Virtual requests (hex)"}<textarea data-testid="vm-source" dir="ltr" rows={7} maxLength={8192} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label>
 {parsed.error!==null&&<p role="alert">{fa?"درخواست نامعتبر در خط ":"Invalid request on line "}{parsed.error}</p>}
 <div className="seqControls"><button className="primary" data-testid="vm-run" disabled={!invoke||busy||parsed.error!==null||!parsed.requests.length} onClick={()=>void run(false)}>{fa?"اجرا":"Run paging"}</button><button data-testid="vm-compare" disabled={!invoke||busy||parsed.error!==null||!parsed.requests.length} onClick={()=>void run(true)}>{fa?"مقایسه FIFO و LRU":"Compare FIFO and LRU"}</button></div>
 {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}{busy&&<p role="status">{fa?"در حال محاسبه…":"Calculating…"}</p>}{error&&<p role="alert">{fa?"رد معتبر ترجمه دریافت نشد.":"No valid translation trace received."}</p>}
 {trace&&f&&<div className="cpuTraceDebugger">
 <div className="seqControls"><button data-testid="vm-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبل":"Previous"}</button><span data-testid="vm-position" dir="ltr">{index+1} / {trace.frames.length}</span><button data-testid="vm-next" disabled={index===trace.frames.length-1} onClick={()=>setIndex(i=>i+1)}>{fa?"بعد":"Next"}</button><button data-testid="vm-last" disabled={index===trace.frames.length-1} onClick={()=>setIndex(trace.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <TracePosition lang={lang} prefix="vm" min={1} max={trace.frames.length} value={index+1} onChange={value=>setIndex(value-1)}/>
 <div className="memoryTraceRates"><TraceRate lang={lang} label={fa?"نسبت اصابت TLB":"TLB hit rate"} count={f.totals.hits} total={f.totals.accesses} testId="vm-hit-rate"/><TraceRate lang={lang} label={fa?"نسبت خطای صفحه":"Page fault rate"} count={f.totals.faults} total={f.totals.accesses} testId="vm-fault-rate"/></div>
 {runs.length===2&&<table data-testid="vm-comparison"><thead><tr><th>Policy</th><th>TLB hit</th><th>Fault</th><th>Page-out</th></tr></thead><tbody>{runs.map(t=><tr key={t.policy}><td><button data-testid={"vm-view-"+t.policy} onClick={()=>setPolicy(t.policy)}>{t.policy.toUpperCase()}</button></td><td>{t.frames[index].totals.hits}</td><td>{t.frames[index].totals.faults}</td><td>{t.frames[index].totals.page_outs}</td></tr>)}</tbody></table>}
 {addressFields&&<><AddressFields lang={lang} testId="vm-address-fields" fields={[{label:"VPN",value:addressFields.vpn},{label:"Offset",value:addressFields.offset}]}/><AddressFields lang={lang} testId="vm-physical-fields" fields={[{label:"Frame",value:addressFields.frame},{label:"Offset",value:addressFields.offset}]}/></>}
 <p className="hint">{fa?"عدم اصابت TLB لزوماً خطای صفحه نیست؛ صفحه ممکن است در RAM حاضر باشد.":"A TLB miss is not necessarily a page fault: the page may already be resident in RAM."}</p>
 <p data-testid="vm-translation" dir="ltr">VA {hex(f.address,2)} → VPN {hex(f.vpn,1)} · Offset {hex(f.offset,1)} → Frame {f.frame} → PA {hex(f.physical,2)}</p>
 <p data-testid="vm-event" dir="ltr">{f.hit?"TLB HIT":"TLB MISS"} · {f.fault?"PAGE FAULT":"RESIDENT"}{f.evicted!==null?" · Evicted "+hex(f.evicted,1):""}{f.written_back?" · WRITE-BACK":""}</p>
 <p data-testid="vm-value" dir="ltr">Value = {hex(f.value,4)}</p>
 <div className="cpuReportMetrics">{Object.entries(f.totals).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 <TraceChangeSummary lang={lang} label={fa?"قاب‌های فیزیکی تغییرکرده":"Changed physical frames"} changed={changed.map(i=>"Frame "+i)} testId="vm-changed-frames"/>
 <div className="cpuTraceTable" tabIndex={0} role="region" aria-label={fa?"جدول صفحه‌ها":"Page table"}><table data-testid="vm-pages"><thead><tr><th>VPN</th><th>Frame</th><th>Dirty</th><th>Loaded</th><th>Used</th></tr></thead><tbody>{f.pages.map((p,i)=><tr key={i} data-current={i===f.vpn}><td>{hex(i,1)}</td><td>{p.frame??"—"}</td><td>{Number(p.dirty)}</td><td>{p.loaded||"—"}</td><td>{p.used||"—"}</td></tr>)}</tbody></table></div>
 <p data-testid="vm-tlb" dir="ltr">TLB (LRU → MRU): {f.tlb.map(([v,j])=>hex(v,1)+"→"+j).join(" · ")}</p>
 <div className="cpuTraceTable" tabIndex={0} role="region" aria-label={fa?"جدول قاب‌های حافظه":"Physical frame table"}><table data-testid="vm-ram"><thead><tr><th>Frame / VPN</th>{Array.from({length:16},(_,i)=><th key={i}>{hex(i,1)}</th>)}</tr></thead><tbody>{f.ram.map((row,i)=><tr key={i}><td>{i} / {f.owners[i]===null?"—":hex(f.owners[i]!,1)}</td>{row.map((v,j)=><td key={j} dir="ltr">{hex(v,4)}</td>)}</tr>)}</tbody></table></div>
 </div>}
 </section>;
}

export type VirtualMemoryTrace=Trace;
export function validateVirtualMemoryTrace(trace:unknown,policy:Trace["policy"],size:Trace["tlb_size"],requests:Request[]):trace is VirtualMemoryTrace{
 return valid(trace as Trace,policy,size,requests);
}
