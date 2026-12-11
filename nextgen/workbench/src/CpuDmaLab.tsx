import {useEffect,useRef,useState} from "react";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Reg={ac:number;pc:number;sc:number;running:boolean;e:boolean};
type Tick={timing:number;rtl:string;read:[number,number]|null;write:[number,number]|null};
type Transfer={address:number;before:number;value:number;after:number;write:boolean};
type Frame={action:"C"|"D";before:Reg;after:Reg;ticks:Tick[];transfers:Transfer[];remaining:number;completion:boolean;idle:boolean;watched:number[]};
type Trace={frames:Frame[];output:number[];remaining:number;complete:boolean;registers:Reg;watched:number[]};
const initialSource="ORG 100\nLDA 200\nADD 201\nSTA 202\nHLT\nORG 200\nDEC 2\nDEC 3\nDEC 0\nEND";
const hex=(n:number,d=4)=>n.toString(16).toUpperCase().padStart(d,"0");
const word=(n:unknown,max=65535):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const isReg=(r:any):r is Reg=>!!r&&word(r.ac)&&word(r.pc,4095)&&r.sc===0&&typeof r.running==="boolean"&&typeof r.e==="boolean";
const same=(a:Reg,b:Reg)=>a.ac===b.ac&&a.pc===b.pc&&a.sc===b.sc&&a.running===b.running&&a.e===b.e;
const words=(s:string,max:number,count:number)=>{const a=s.trim().split(/\s+/);return a.length<=count&&a.every(v=>/^[0-9a-f]{1,4}$/i.test(v)&&parseInt(v,16)<=max)?a.map(v=>parseInt(v,16)):null;};
const pair=(a:any)=>a===null||Array.isArray(a)&&a.length===2&&word(a[0],4095)&&word(a[1]);
const values=(a:any,n:number)=>Array.isArray(a)&&a.length===n&&a.every((v:unknown)=>word(v));
function checked(t:any,schedule:string[],count:number,start:number,mode:string,input:number[]|null,watch:number[]):t is Trace{
 if(!t||!Array.isArray(t.frames)||t.frames.length!==schedule.length||!isReg(t.registers)||!values(t.watched,watch.length)||!word(t.remaining,count)||t.complete!==(t.remaining===0)||!Array.isArray(t.output))return false;
 let cursor=0;const out:number[]=[];let prior:Frame|null=null;
 for(let i=0;i<schedule.length;i++){
  const f=t.frames[i];if(!f||f.action!==schedule[i]||!isReg(f.before)||!isReg(f.after)||!values(f.watched,watch.length)||typeof f.idle!=="boolean"||typeof f.completion!=="boolean"||!Array.isArray(f.ticks)||!Array.isArray(f.transfers)||prior&&!same(prior.after,f.before))return false;
  const before=cursor;
  if(f.action==="C"){
   if(f.transfers.length||f.completion||f.idle===f.before.running||f.ticks.length>7||(f.idle?f.ticks.length!==0||!same(f.before,f.after):f.ticks.length<4))return false;
   if(!f.ticks.every((k:any,j:number)=>k&&k.timing===j&&typeof k.rtl==="string"&&k.rtl.length<=256&&pair(k.read)&&pair(k.write)))return false;
  }else{
   const expected=cursor===count?0:mode==="burst"?count-cursor:1;
   if(f.ticks.length||!same(f.before,f.after)||f.transfers.length!==expected||f.idle!==(expected===0))return false;
   for(const x of f.transfers){
    if(!x||x.address!==start+cursor||!word(x.before)||!word(x.value)||!word(x.after)||x.write!==(input!==null))return false;
    if(input!==null){if(x.value!==input[cursor]||x.after!==x.value)return false;}
    else{if(x.before!==x.value||x.after!==x.before)return false;out.push(x.value);}
    cursor++;
   }
   if(f.completion!==(before<count&&cursor===count))return false;
  }
  if(f.remaining!==count-cursor)return false;prior=f;
 }
 return !!prior&&same(prior.after,t.registers)&&JSON.stringify(prior.watched)===JSON.stringify(t.watched)&&t.remaining===count-cursor&&JSON.stringify(t.output)===JSON.stringify(out);
}
export function CpuDmaLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [source,setSource]=useState(initialSource),[start,setStart]=useState("200"),[mode,setMode]=useState("burst"),[direction,setDirection]=useState("to_memory"),[payload,setPayload]=useState("0007 0009"),[schedule,setSchedule]=useState("D C C D C C"),[watch,setWatch]=useState("200 201 202");
 const [result,setResult]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const rev=useRef(0),lock=useRef(false);useEffect(()=>()=>{rev.current++;},[]);
 const address=words(start,4095,1),watchList=words(watch,4095,16),input=direction==="to_memory"?words(payload,65535,64):null;
 const count=direction==="to_memory"?input?.length??0:/^\d{1,2}$/.test(payload.trim())?Number(payload):0;
 const plan=schedule.trim().toUpperCase().split(/\s+/);
 const valid=!!address&&!!watchList&&count>=1&&count<=64&&address[0]+count<=4096&&plan.length<=128&&plan.every(a=>a==="C"||a==="D")&&!!source.trim()&&new TextEncoder().encode(source).length<=16384;
 function reset(){rev.current++;setResult(null);setIndex(0);setError(false);}
 async function run(){if(!invoke||!valid||!address||!watchList||lock.current)return;
  lock.current=true;const id=++rev.current;setBusy(true);setError(false);setResult(null);setIndex(0);
  try{const t=await invoke<unknown>("trace_cpu_dma",{source,start:address[0],mode,direction:direction==="to_memory"?{kind:direction,words:input}:{kind:direction,count},schedule:plan,watch:watchList});
   if(id!==rev.current)return;if(!checked(t,plan,count,address[0],mode,input,watchList))throw Error("Invalid trace");setResult(t);
  }catch{if(id===rev.current)setError(true);}finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 const f=result?.frames[index];
 return <section className="interactiveLesson" data-testid="cpu-dma-lab">
 <h2>{fa?"پردازنده و DMA با حافظه مشترک":"CPU and DMA shared memory"}</h2>
 <p>{fa?"برنامه اسمبلی واقعی اجرا می‌شود؛ C یک دستور کامل پردازنده و D اجازه انتقال به DMA می‌دهد. در حالت درهم‌تنیده هر D یک کلمه و در حالت دسته‌ای همه کلمات باقی‌مانده منتقل می‌شوند. این مدل زمان‌بندی در مرز دستور است، نه سیکل‌دزدی سخت‌افزاری.":"Real assembly executes. C runs a complete CPU instruction; D grants DMA. Interleaved mode transfers one word per D, burst transfers all remaining words. This is instruction-boundary scheduling, not hardware cycle stealing."}</p>
 <label>{fa?"برنامه اسمبلی":"Assembly program"}<textarea data-testid="cpu-dma-source" dir="ltr" rows={10} maxLength={16384} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label>
 <label>{fa?"آدرس آغاز (هگز)":"Start address (hex)"}<input data-testid="cpu-dma-start" dir="ltr" maxLength={4} disabled={busy} value={start} onChange={e=>{reset();setStart(e.target.value);}}/></label>
 <label>{fa?"حالت انتقال":"Transfer mode"}<select data-testid="cpu-dma-mode" disabled={busy} value={mode} onChange={e=>{reset();setMode(e.target.value);}}><option value="burst">{fa?"دسته‌ای":"Burst"}</option><option value="interleaved">{fa?"درهم‌تنیده":"Interleaved"}</option></select></label>
 <label>{fa?"جهت انتقال":"Direction"}<select data-testid="cpu-dma-direction" disabled={busy} value={direction} onChange={e=>{reset();setDirection(e.target.value);setPayload(e.target.value==="to_memory"?"0007 0009":"2");}}><option value="to_memory">{fa?"به حافظه":"To memory"}</option><option value="from_memory">{fa?"از حافظه":"From memory"}</option></select></label>
 <label>{direction==="to_memory"?(fa?"کلمات ورودی (هگز)":"Input words (hex)"):(fa?"تعداد کلمات (ده‌دهی)":"Word count (decimal)")}<input data-testid="cpu-dma-payload" dir="ltr" maxLength={512} disabled={busy} value={payload} onChange={e=>{reset();setPayload(e.target.value);}}/></label>
 <label>{fa?"ترتیب اجرا":"Schedule"}<input data-testid="cpu-dma-schedule" dir="ltr" maxLength={512} disabled={busy} value={schedule} onChange={e=>{reset();setSchedule(e.target.value);}}/></label>
 <label>{fa?"آدرس‌های دیده‌بانی (هگز)":"Watch addresses (hex)"}<input dir="ltr" maxLength={128} disabled={busy} value={watch} onChange={e=>{reset();setWatch(e.target.value);}}/></label>
 <p className="hint">{fa?"DMA می‌تواند حتی کلمات برنامه را تغییر دهد. پایان انتقال یک رویداد آموزشی است و وقفه پردازنده ایجاد نمی‌کند.":"DMA may overwrite program words. Completion is an educational event, not a CPU interrupt."}</p>
 <button className="primary" data-testid="cpu-dma-run" disabled={!invoke||busy||!valid} onClick={()=>void run()}>{fa?"اجرای آزمایش":"Run experiment"}</button>
 {!valid&&<p role="alert">{fa?"ورودی نامعتبر است.":"Invalid input."}</p>}{error&&<p role="alert" data-testid="cpu-dma-error">{fa?"برنامه یا رد اجرا معتبر نیست.":"Program or trace is invalid."}</p>}{!invoke&&<p>{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
 {f&&result&&watchList&&<div className="cpuTraceDebugger">
 <div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="cpu-dma-position" dir="ltr">{index+1} / {result.frames.length}</span><button data-testid="cpu-dma-next" disabled={index===result.frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="cpu-dma-last" disabled={index===result.frames.length-1} onClick={()=>setIndex(result.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <p data-testid="cpu-dma-event" dir="ltr">{f.action==="C"?"CPU":"DMA"} · AC {hex(f.before.ac)} → {hex(f.after.ac)} · PC {hex(f.after.pc,3)} · {f.idle?"IDLE":f.completion?"DMA COMPLETE":f.after.running?"ACTIVE":"HALTED"} · {f.remaining} remaining</p>
 <div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>Address</th><th>Word</th></tr></thead><tbody>{watchList.map((a,i)=><tr key={i}><td>{hex(a,3)}</td><td>{hex(f.watched[i])}</td></tr>)}</tbody></table></div>
 <p data-testid="cpu-dma-watch" dir="ltr">{f.watched.map(v=>hex(v)).join(" ")}</p>
 {f.ticks.length>0&&<div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>T</th><th>RTL</th><th>Read</th><th>Write</th></tr></thead><tbody>{f.ticks.map(t=><tr key={t.timing}><td>{t.timing}</td><td>{t.rtl}</td><td>{t.read?t.read.map(v=>hex(v)).join(":"):"—"}</td><td>{t.write?t.write.map(v=>hex(v)).join(":"):"—"}</td></tr>)}</tbody></table></div>}
 {f.transfers.length>0&&<div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>DMA</th><th>Address</th><th>Before</th><th>Value</th><th>After</th></tr></thead><tbody>{f.transfers.map(t=><tr key={t.address}><td>{t.write?"W":"R"}</td><td>{hex(t.address,3)}</td><td>{hex(t.before)}</td><td>{hex(t.value)}</td><td>{hex(t.after)}</td></tr>)}</tbody></table></div>}
 {index===result.frames.length-1&&<p dir="ltr" data-testid="cpu-dma-final">{result.complete?"DMA COMPLETE":"DMA INCOMPLETE"} · Device: {result.output.map(v=>hex(v)).join(" ")||"—"}</p>}
 </div>}
 </section>;
}
