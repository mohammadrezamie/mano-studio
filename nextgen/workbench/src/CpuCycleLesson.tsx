import {useState} from "react";
import {ChevronLeft,ChevronRight,Play,RotateCcw,ExternalLink} from "lucide-react";
import {invokeNative,native} from "./model";

type Snapshot={ar:number;dr:number;ir:number;ac:number;pc:number;sc:number;i:boolean;e:boolean;running:boolean;fgi:boolean;fgo:boolean;ien:boolean;input:number;output:number};
type Frame={timing:number;registers:Snapshot;memory_write:[number,number]|null;memory_read:[number,number]|null;rtl:string;source_line:number|null};
type Trace={initial:Snapshot;image:[number,number][];frames:Frame[];stop:string};
const example="ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, HEX FFFF\nB, DEC 2\nSUM, DEC 0\nEND";
const hex=(n:number,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuCycleLesson({lang,onOpenCpu}:{lang:"en"|"fa";onOpenCpu:()=>void}){
 const fa=lang==="fa";
 const [trace,setTrace]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [acAnswer,setAcAnswer]=useState<string|null>(null),[eAnswer,setEAnswer]=useState<string|null>(null),[submitted,setSubmitted]=useState(false);
 async function run(){
  if(!native||busy)return;
  setBusy(true);setError("");setTrace(null);setIndex(0);setAcAnswer(null);setEAnswer(null);setSubmitted(false);
  try{const result=await invokeNative<Trace>("trace_cpu",{source:example,limit:128});setTrace(result);setIndex(result.frames.length?1:0);}
  catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setBusy(false);}
 }
 const frame=trace&&index>0?trace.frames[index-1]:null;
 const registers=frame?.registers??trace?.initial;
 const finalFrame=trace?.frames.length?trace.frames[trace.frames.length-1]:null;
 const finalStore=trace?trace.frames.map(f=>f.memory_write).filter((w):w is [number,number]=>!!w&&w[0]===0x302):[];
 const sum=finalStore.length?finalStore[finalStore.length-1][1]:null;
 const score=(acAnswer==="0001"?1:0)+(eAnswer==="1"?1:0);
 const stop=trace?.stop??"";
 return <section className="cpuCycleLesson" data-testid="cpu-cycle-lesson">
  <header><div><span className="eyebrow">{fa?"فصل ۵ · کامپیوتر پایه":"CHAPTER 5 · BASIC COMPUTER"}</span><h2>{fa?"چرخه واقعی واکشی و اجرا":"A live fetch–execute cycle"}</h2><p>{fa?"رد اجرا از موتور Rust خود برنامه گرفته می‌شود؛ هر گام یک ریزعملیات واقعی و تغییر ثبات‌ها را نشان می‌دهد.":"This trace comes from the same Rust engine as the Computer workspace. Each clock reveals a real microoperation and register update."}</p></div><span className="cpuCycleClock">{trace?stop:"READY"}</span></header>
  <div><strong>{fa?"برنامه نمونه · جمع با سرریز ۱۶ بیتی":"Example program · 16-bit overflow"}</strong><pre className="cpuCycleSource" dir="ltr">{example}</pre></div>
  {!native&&<p className="hint" data-testid="cpu-lesson-preview-only">{fa?"برای اجرای واقعی پردازنده، برنامه دسکتاپ را باز کنید. پیش‌نمایش مرورگر نتیجه ساختگی تولید نمی‌کند.":"Open the installed desktop app to execute the real CPU. Browser preview does not fabricate a trace."}</p>}
  <div className="cpuCycleControls"><button className="primary" data-testid="cpu-lesson-run" disabled={!native||busy} onClick={()=>void run()}><Play size={15}/>{busy?(fa?"در حال اجرا…":"Running…"):(fa?"اجرای واقعی پردازنده":"Run real CPU trace")}</button><button onClick={()=>{setTrace(null);setIndex(0);setError("");setSubmitted(false);}} disabled={!trace&&!error}><RotateCcw size={15}/>{fa?"بازنشانی":"Reset"}</button><button onClick={onOpenCpu}><ExternalLink size={15}/>{fa?"بازکردن شبیه‌ساز کامل":"Open full CPU simulator"}</button></div>
  {error&&<p role="alert" className="cpuCycleResult">{error}</p>}
  {trace&&registers&&<>
   <div className="cpuCycleControls"><button aria-label={fa?"گام قبل":"Previous clock"} data-testid="cpu-lesson-prev" disabled={index===0} onClick={()=>setIndex(v=>Math.max(0,v-1))}><ChevronLeft size={16}/></button><span className="cpuCycleClock" data-testid="cpu-lesson-clock" dir="ltr">{index} / {trace.frames.length} · {frame?"T"+frame.timing:"READY"}</span><button aria-label={fa?"گام بعد":"Next clock"} data-testid="cpu-lesson-next" disabled={index>=trace.frames.length} onClick={()=>setIndex(v=>Math.min(trace.frames.length,v+1))}><ChevronRight size={16}/></button><button onClick={()=>setIndex(trace.frames.length)}>{fa?"آخرین گام":"Last step"}</button></div>
   <input type="range" min={0} max={trace.frames.length} value={index} aria-label={fa?"انتخاب گام":"Choose clock"} onChange={e=>setIndex(Number(e.target.value))}/>
   <div className="cpuCycleRegisters" dir="ltr">{([["PC",registers.pc,3],["AR",registers.ar,3],["IR",registers.ir,4],["DR",registers.dr,4],["AC",registers.ac,4],["E",Number(registers.e),1],["I",Number(registers.i),1],["SC",registers.sc,1]] as const).map(([name,value,width])=><div key={name}><small>{name}</small><strong>{hex(value,width)}</strong></div>)}</div>
   <div className="cpuCycleMicro"><span className="eyebrow">{fa?"ریزعملیات این چرخه":"MICROOPERATION AT THIS CLOCK"}</span><code dir="ltr" data-testid="cpu-lesson-rtl">{frame?.rtl??"—"}</code><div className="cpuCycleEvents" dir="ltr">{frame?.memory_read&&<span>READ M[{hex(frame.memory_read[0],3)}] = {hex(frame.memory_read[1])}</span>}{frame?.memory_write&&<span>WRITE M[{hex(frame.memory_write[0],3)}] = {hex(frame.memory_write[1])}</span>}{frame?.source_line&&<span>ASM LINE {frame.source_line}</span>}</div></div>
   <div className="cpuCycleResult" role="status"><strong>{fa?"نتیجه برنامه":"Program result"}</strong><div dir="ltr">AC = <b data-testid="cpu-lesson-final-ac">{hex(finalFrame?.registers.ac??0)}</b> · E = <b data-testid="cpu-lesson-final-e">{Number(finalFrame?.registers.e??false)}</b> · M[302] = <b data-testid="cpu-lesson-sum">{sum===null?"—":hex(sum)}</b></div><small data-testid="cpu-lesson-stop">{stop}</small></div>
   <div className="cpuCycleQuiz"><strong>{fa?"آزمون کوتاه · پس از ADD":"Quick check · after ADD"}</strong><p>{fa?"پس از جمع FFFF و 0002 در ثبات ۱۶ بیتی، مقدار AC و بیت نقلی E چیست؟":"After adding FFFF and 0002 in a 16-bit AC, what are AC and carry E?"}</p><div className="cpuCycleChoices" dir="ltr">{["0000","0001","0002"].map(v=><button key={v} data-testid={"cpu-lesson-ac-"+v} aria-pressed={acAnswer===v} disabled={submitted} onClick={()=>setAcAnswer(v)}>{v}</button>)}</div><div className="cpuCycleChoices" dir="ltr">{["0","1"].map(v=><button key={v} data-testid={"cpu-lesson-e-"+v} aria-pressed={eAnswer===v} disabled={submitted} onClick={()=>setEAnswer(v)}>{v}</button>)}</div><button className="primary" data-testid="cpu-lesson-submit" disabled={submitted||acAnswer===null||eAnswer===null} onClick={()=>setSubmitted(true)}>{fa?"بررسی پاسخ":"Check answers"}</button>{submitted&&<p data-testid="cpu-lesson-score">{score}/2 · {score===2?(fa?"آفرین؛ سرریز درست تشخیص داده شد.":"Correct — you identified the carry."):(fa?"پاسخ درست AC=0001 و E=1 است.":"Correct result: AC=0001 and E=1.")}</p>}</div>
  </>}
 </section>;
}
