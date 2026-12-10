import {useEffect,useRef,useState} from "react";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Mode="burst"|"cycle_steal";
type Direction="to_memory"|"from_memory";
type DmaFrame={cycle:number;action:string;owner:string;request:boolean;grant:boolean;address:number|null;value:number|null;remaining:number;irq:boolean};
type Dma={mode:Mode;direction:Direction;start:number;frames:DmaFrame[];memory:number[];device:number[]};
type Edge={read:boolean;write:number|null};
type FifoFrame={read_value:number|null;error:"underflow"|"overflow"|null;read_pointer:number;write_pointer:number;contents:number[];cells:number[]};
type Fifo={capacity:number;frames:FifoFrame[]};
const hex=(n:number,d=4)=>n.toString(16).toUpperCase().padStart(d,"0");
const word=(n:number)=>Number.isInteger(n)&&n>=0&&n<=65535;
function words(s:string){const tokens=s.trim().split(/\s+/);return tokens.length<=64&&tokens.every(t=>/^[0-9a-f]{1,4}$/i.test(t))?tokens.map(t=>parseInt(t,16)):null;}
function edges(s:string){
 const rows=s.split(/\r?\n/),out:Edge[]=[];
 for(let i=0;i<rows.length;i++){const t=rows[i].trim().toUpperCase().split(/\s+/);if(!t[0])continue;
 if(out.length>=256)return null;
 if(t.length===1&&(t[0]==="R"||t[0]==="IDLE"))out.push({read:t[0]==="R",write:null});
 else if(t.length===2&&(t[0]==="W"||t[0]==="RW")&&/^[0-9A-F]{1,4}$/.test(t[1]))out.push({read:t[0]==="RW",write:parseInt(t[1],16)});
 else return null;
 }return out;
}
function validDma(t:Dma,mode:Mode,direction:Direction,start:number,data:number[]){
 if(!t||t.mode!==mode||t.direction!==direction||t.start!==start||!Array.isArray(t.frames)||t.frames.length!==(mode==="burst"?data.length+3:data.length*5-1)||!Array.isArray(t.memory)||t.memory.length!==64||!t.memory.every(word)||!Array.isArray(t.device))return false;
 const expected=Array(64).fill(0);data.forEach((v,i)=>expected[start+i]=v);
 if(t.memory.some((v,i)=>v!==expected[i])||JSON.stringify(t.device)!==JSON.stringify(direction==="from_memory"?data:[]))return false;
 let transferred=0;const actions:string[]=[];
 data.forEach((_,i)=>{if(i===0||mode==="cycle_steal")actions.push("request","grant");actions.push("transfer");if(i===data.length-1||mode==="cycle_steal"){actions.push("release");if(i!==data.length-1)actions.push("cpu_cycle");}});
 for(let i=0;i<t.frames.length;i++){const f=t.frames[i],action=actions[i],transfer=action==="transfer",owned=action==="grant"||transfer;
 if(!f||f.cycle!==i+1||f.action!==action||f.owner!==(owned?"DMA":"CPU")||f.grant!==owned||f.request!==(owned||action==="request")||f.irq!==(i===t.frames.length-1)||f.address!==(transfer?start+transferred:null)||f.value!==(transfer?data[transferred]:null))return false;
 if(transfer)transferred++;if(f.remaining!==data.length-transferred)return false;
 }return transferred===data.length;
}
function validFifo(t:Fifo,capacity:number,input:Edge[]){
 if(!t||t.capacity!==capacity||!Array.isArray(t.frames)||t.frames.length!==input.length)return false;
 const queue:number[]=[],cells=Array(capacity).fill(0);let rp=0,wp=0;
 for(let i=0;i<input.length;i++){const e=input[i],f=t.frames[i],error=e.read&&!queue.length?"underflow":!e.read&&e.write!==null&&queue.length===capacity?"overflow":null;let value=null;
 if(!error){if(e.read){value=queue.shift()!;rp=(rp+1)%capacity;}if(e.write!==null){queue.push(e.write);cells[wp]=e.write;wp=(wp+1)%capacity;}}
 if(!f||f.error!==error||f.read_value!==value||f.read_pointer!==rp||f.write_pointer!==wp||JSON.stringify(f.contents)!==JSON.stringify(queue)||JSON.stringify(f.cells)!==JSON.stringify(cells))return false;
 }return true;
}
export function IoTransferLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [mode,setMode]=useState<Mode>("burst"),[direction,setDirection]=useState<Direction>("to_memory"),[start,setStart]=useState("0F"),[source,setSource]=useState("1234 0000 FFFF");
 const [runs,setRuns]=useState<Dma[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [capacity,setCapacity]=useState(4),[fifoSource,setFifoSource]=useState("RW 0009\nW 0001\nW 0002\nW 0003\nW 0004\nW 0005\nRW 0006\nR"),[fifo,setFifo]=useState<Fifo|null>(null),[fi,setFi]=useState(0),[fb,setFb]=useState(false),[fe,setFe]=useState(false);
 const rev=useRef(0),fr=useRef(0),lock=useRef(false),fl=useRef(false);useEffect(()=>()=>{rev.current++;fr.current++;},[]);
 const data=words(source),address=/^[0-3]?[0-9a-f]$/i.test(start)?parseInt(start,16):null,valid=data!==null&&address!==null&&address+data.length<=64;
 const input=edges(fifoSource);
 function reset(){rev.current++;setRuns([]);setIndex(0);setError(false);}
 function resetF(){fr.current++;setFifo(null);setFi(0);setFe(false);}
 async function run(compare:boolean){
 if(!invoke||!valid||data===null||address===null||busy||lock.current)return;
 const id=++rev.current;lock.current=true;setBusy(true);setError(false);setRuns([]);setIndex(0);
 try{const modes:Mode[]=compare?["burst","cycle_steal"]:[mode];const out:Dma[]=[];
 for(const m of modes){const t=await invoke<Dma>("trace_dma",{mode:m,direction,start:address,words:data});if(id!==rev.current)return;if(!validDma(t,m,direction,address,data))throw Error("Invalid DMA trace");out.push(t);}
 setRuns(out);
 }catch{if(id===rev.current)setError(true);}finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 async function runF(){
 if(!invoke||!input?.length||fb||fl.current)return;
 const id=++fr.current;fl.current=true;setFb(true);setFe(false);setFifo(null);setFi(0);
 try{const t=await invoke<Fifo>("trace_fifo",{capacity,edges:input});if(id!==fr.current)return;if(!validFifo(t,capacity,input))throw Error("Invalid FIFO trace");setFifo(t);}
 catch{if(id===fr.current)setFe(true);}finally{fl.current=false;if(id===fr.current)setFb(false);}
 }
 const trace=runs.find(t=>t.mode===mode)??runs[0],f=trace?.frames[index],q=fifo?.frames[fi];
 return <section className="interactiveLesson" data-testid="io-transfer-lab">
 <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱۱ · سازمان ورودی و خروجی":"CHAPTER 11 · INPUT-OUTPUT ORGANIZATION"}</span><h2>{fa?"دسترسی مستقیم حافظه (DMA)":"Direct memory access (DMA)"}</h2><p>{fa?"در مدل مستقل آموزشی، CPU فقط کاربر انتزاعی گذرگاه است. انتقال کلمات، درخواست، اعطا، رهاسازی و IRQ پایان را بررسی کنید. چرخه‌ها رویداد پروتکل‌اند نه زمان واقعی.":"In this independent teaching model, the CPU is an abstract bus user. Inspect word transfer, request, grant, release and completion IRQ. Cycles are protocol events, not physical timing."}</p></div></div>
 <div className="cpuDebugControls"><label>{fa?"حالت":"Mode"}<select data-testid="dma-mode" disabled={busy} value={mode} onChange={e=>{const m=e.target.value as Mode;if(!runs.some(t=>t.mode===m))reset();setIndex(0);setMode(m);}}><option value="burst">Burst</option><option value="cycle_steal">Cycle stealing</option></select></label>
 <label>{fa?"جهت":"Direction"}<select data-testid="dma-direction" disabled={busy} value={direction} onChange={e=>{reset();setDirection(e.target.value as Direction);}}><option value="to_memory">{fa?"دستگاه به حافظه":"Device to memory"}</option><option value="from_memory">{fa?"حافظه به دستگاه":"Memory to device"}</option></select></label>
 <label>{fa?"آدرس شروع (هگز)":"Start address (hex)"}<input data-testid="dma-start" dir="ltr" maxLength={2} disabled={busy} value={start} onChange={e=>{reset();setStart(e.target.value);}}/></label></div>
 <label>{direction==="to_memory"?(fa?"کلمات ورودی دستگاه":"Device input words"):(fa?"کلمات اولیه حافظه":"Initial memory words")}<textarea data-testid="dma-source" dir="ltr" rows={2} maxLength={512} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label>
 <p className="hint" dir="ltr">64 × 16 bit · 00–3F</p>
 {!valid&&<p role="alert">{fa?"کلمات یا محدوده آدرس نامعتبر است.":"Invalid words or address range."}</p>}
 <div className="seqControls"><button className="primary" data-testid="dma-run" disabled={!invoke||!valid||busy} onClick={()=>void run(false)}>{fa?"اجرا":"Run DMA"}</button><button data-testid="dma-compare" disabled={!invoke||!valid||busy} onClick={()=>void run(true)}>{fa?"مقایسه حالت‌ها":"Compare modes"}</button></div>
 {error&&<p role="alert">{fa?"رد معتبر DMA دریافت نشد.":"No valid DMA trace received."}</p>}
 {trace&&f&&<div className="cpuTraceDebugger">
 {runs.length===2&&<table data-testid="dma-comparison"><thead><tr><th>Mode</th><th>{fa?"رویدادها":"Events"}</th><th>{fa?"فرصت CPU بین انتقال‌ها":"CPU cycles between transfers"}</th></tr></thead><tbody>{runs.map(t=><tr key={t.mode}><td><button data-testid={"dma-view-"+t.mode} onClick={()=>{setMode(t.mode);setIndex(0);}}>{t.mode}</button></td><td>{t.frames.length}</td><td>{t.frames.filter(f=>f.action==="cpu_cycle").length}</td></tr>)}</tbody></table>}
 <div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبل":"Previous"}</button><span data-testid="dma-position" dir="ltr">{index+1} / {trace.frames.length}</span><button data-testid="dma-next" disabled={index===trace.frames.length-1} onClick={()=>setIndex(i=>i+1)}>{fa?"بعد":"Next"}</button><button data-testid="dma-last" disabled={index===trace.frames.length-1} onClick={()=>setIndex(trace.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <p data-testid="dma-event" dir="ltr">{f.action} · Owner {f.owner} · REQ {Number(f.request)} · GNT {Number(f.grant)} · IRQ {Number(f.irq)} · Remaining {f.remaining}</p>
 <p dir="ltr">{f.address===null?"—":hex(f.address,2)+" : "+hex(f.value!)}</p>
 <div className="cpuTraceTable"><table><thead><tr><th>Cycle</th><th>Action</th><th>Owner</th><th>Address</th><th>Word</th><th>IRQ</th></tr></thead><tbody>{trace.frames.map((r,i)=><tr key={i} data-current={i===index}><td><button onClick={()=>setIndex(i)}>{r.cycle}</button></td><td>{r.action}</td><td>{r.owner}</td><td>{r.address===null?"—":hex(r.address,2)}</td><td>{r.value===null?"—":hex(r.value)}</td><td>{Number(r.irq)}</td></tr>)}</tbody></table></div>
 {index===trace.frames.length-1&&<p data-testid="dma-result" dir="ltr">{direction==="to_memory"?"RAM: ":"Device: "}{(direction==="to_memory"?trace.memory.slice(address!,address!+data!.length):trace.device).map(v=>hex(v)).join(" ")}</p>}
 </div>}
 <h2>{fa?"صف حلقوی همگام":"Synchronous circular FIFO"}</h2><p>{fa?"یک خواندن و یک نوشتن در هر لبه؛ تعویض در صف پر مجاز است، عبور مستقیم در صف خالی مجاز نیست. لبه نامعتبر بدون تغییر وضعیت ثبت می‌شود.":"One read and one write per edge; full exchange is allowed, empty bypass is not. Rejected edges are recorded without changing state."}</p>
 <label>{fa?"ظرفیت":"Capacity"}<select data-testid="fifo-capacity" disabled={fb} value={capacity} onChange={e=>{resetF();setCapacity(Number(e.target.value));}}>{[4,8,16].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>{fa?"لبه‌ها (هگز)":"Edges (hex)"}<textarea data-testid="fifo-source" dir="ltr" rows={6} maxLength={8192} disabled={fb} value={fifoSource} onChange={e=>{resetF();setFifoSource(e.target.value);}}/></label><p className="hint" dir="ltr">R · W 0001 · RW 0002 · IDLE</p>
 <button className="primary" data-testid="fifo-run" disabled={!invoke||fb||!input?.length} onClick={()=>void runF()}>{fa?"اجرای صف":"Run FIFO"}</button>
 {input===null&&<p role="alert">{fa?"دستور صف نامعتبر است.":"Invalid FIFO edge."}</p>}{fe&&<p role="alert">{fa?"رد معتبر صف دریافت نشد.":"No valid FIFO trace received."}</p>}
 {fifo&&q&&<div className="cpuTraceDebugger"><div className="seqControls"><button disabled={fi===0} onClick={()=>setFi(i=>i-1)}>{fa?"قبل":"Previous"}</button><span data-testid="fifo-position" dir="ltr">{fi+1} / {fifo.frames.length}</span><button data-testid="fifo-next" disabled={fi===fifo.frames.length-1} onClick={()=>setFi(i=>i+1)}>{fa?"بعد":"Next"}</button><button data-testid="fifo-last" disabled={fi===fifo.frames.length-1} onClick={()=>setFi(fifo.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <p data-testid="fifo-event" dir="ltr">{q.error??"Accepted"} · Read {q.read_value===null?"—":hex(q.read_value)} · RP {q.read_pointer} · WP {q.write_pointer} · Depth {q.contents.length}/{capacity}</p>
 <div className="cpuTraceTable"><table><thead><tr>{q.cells.map((_,i)=><th key={i}>{i}</th>)}</tr></thead><tbody><tr>{q.cells.map((v,i)=><td key={i} dir="ltr">{hex(v)} {i===q.read_pointer?"R":""}{i===q.write_pointer?"W":""}</td>)}</tr></tbody></table></div>
 <p className="hint">{fa?"سلول‌های قدیمی ممکن است همچنان داده داشته باشند؛ محتویات منطقی صف فقط از شمارنده و اشاره‌گرها تعیین می‌شود.":"Stale physical cells may retain data; logical contents follow occupancy and pointers."}</p>
 <p data-testid="fifo-result" dir="ltr">{q.contents.map(v=>hex(v)).join(" ")||"—"}</p></div>}
 {!invoke&&<p className="hint">{fa?"اجرای واقعی به نسخه دسکتاپ نیاز دارد.":"Native execution requires the desktop application."}</p>}
 </section>;
}
