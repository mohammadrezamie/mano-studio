import {useRef,useState} from "react";
import {Activity,Play,Plus,Trash2,RotateCcw} from "lucide-react";
import {native,problem} from "./model";
import {LabDraftRecoveryNotice} from "./LabDraftRecoveryNotice";
import {RegisterLab} from "./RegisterLab";
import {LabExamplePrompt,sameSampleRows} from "./LabExamplePrompt";
import {readFlipDraft,useRememberSequentialDraft,type FlipKind as Kind,type FlipSample as Sample} from "./sequentialSessionDraft";
type Frame=Sample&{q:boolean|null;rising:boolean;forbidden:boolean};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const sample=():Sample[]=>[
 {clock:false,a:true,b:false},{clock:true,a:true,b:false},{clock:true,a:false,b:true},
 {clock:false,a:false,b:true},{clock:true,a:false,b:true}
];
const bit=(v:boolean|null)=>v===null?"?":Number(v).toString();
function Waveform({frames,initial,kind,fa}:{frames:Frame[];initial:boolean;kind:Kind;fa:boolean}){
 const names=kind==="JK"?["CLK","J","K","Q"]:kind==="SR"?["CLK","S","R","Q"]:["CLK",kind,"Q"];
 const series:(boolean|null)[][]=names.map(n=>[n==="Q"?initial:false,...frames.map(f=>n==="CLK"?f.clock:n==="Q"?f.q:n==="K"||n==="R"?f.b:f.a)]);
 const w=44,h=46,left=45;
 return <div className="seqWaveScroll" tabIndex={0} aria-label={fa?"نمودار زمانی":"Timing waveform"}><svg role="img" aria-label={fa?"موج‌های دیجیتال نمونه‌برداری‌شده؛ مقادیر در جدول نیز نمایش داده شده‌اند":"Sampled digital waveforms; values are also in the table"} viewBox={"0 0 "+(left+w*(frames.length+1)+8)+" "+(h*names.length+22)} style={{width:left+w*(frames.length+1)+8,maxWidth:"none",direction:"ltr"}}>
 {frames.map((f,i)=>f.rising?<line key={i} x1={left+(i+1)*w} x2={left+(i+1)*w} y1={0} y2={h*names.length} className="seqEdge"/>:null)}
 {series.map((values,row)=><g key={names[row]}><text x="8" y={row*h+25} className="seqWaveLabel">{names[row]}</text>{values.map((v,i)=>{
 const x=left+i*w,y=row*h+(v===null?22:v?10:34),prev=values[i-1];
 const oldY=row*h+(prev===null?22:prev?10:34);
 return <g key={i}>{i>0&&prev!==v&&<line x1={x} x2={x} y1={oldY} y2={y} className="seqWaveLine" strokeDasharray={prev===null||v===null?"4 3":undefined}/>}<line x1={x} x2={x+w} y1={y} y2={y} className={v===null?"seqUnknown":"seqWaveLine"} strokeDasharray={v===null?"4 3":undefined}/>{v===null&&<text x={x+16} y={y-5} className="seqWaveLabel">?</text>}</g>;
 })}</g>)}
 {Array.from({length:frames.length+1},(_,i)=><text key={i} x={left+i*w+10} y={h*names.length+13} className="seqWaveLabel">{i===0?"init":i}</text>)}
 </svg></div>;
}
export function SequentialPanel({lang,active}:{lang:"en"|"fa";active:boolean}){
 const fa=lang==="fa";
 const [device,setDevice]=useState<"flip"|"register">("flip");
 const [recoveryRead]=useState(readFlipDraft),stored=recoveryRead.value;
 const [kind,setKind]=useState<Kind>(stored?.kind??"D"),[initial,setInitial]=useState(stored?.initial??false),[samples,setSamples]=useState<Sample[]>(()=>stored?.samples??sample()),[frames,setFrames]=useState<Frame[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const recovery=useRememberSequentialDraft("flip",{kind,initial,samples},recoveryRead);
 const revision=useRef(0);
 const [pendingExample,setPendingExample]=useState(false);
 const exampleButton=useRef<HTMLButtonElement>(null);
 const a=kind==="JK"?"J":kind==="SR"?"S":kind,b=kind==="JK"?"K":"R",two=kind==="JK"||kind==="SR";
 function invalidate(){revision.current++;setFrames(null);setBusy(false);setError("");setPendingExample(false);}
 function update(next:Sample[]){invalidate();setSamples(next);}
 function askExample(){if(!sameSampleRows(samples,sample()))setPendingExample(true);}
 function resolveExample(replace:boolean){
  if(replace)update(sample());else setPendingExample(false);
  exampleButton.current?.focus();
 }
 function toggle(i:number,k:keyof Sample){update(samples.map((s,j)=>i===j?{...s,[k]:!s[k]}:s));}
 async function run(){
 if(!native||busy||pendingExample||!tauri?.core?.invoke||!samples.length)return;
 const id=++revision.current;setBusy(true);setError("");setFrames(null);
 try{const result=await tauri.core.invoke<Frame[]>("trace_flip_flop",{kind,initial,samples});if(id===revision.current)setFrames(result);}
 catch(e){if(id===revision.current)setError(problem(e));}
 finally{if(id===revision.current)setBusy(false);}
 }
 const descriptions:Record<Kind,[string,string]>={D:["Q follows D only at a rising clock edge.","Q فقط در لبه بالارونده ساعت مقدار D را می‌گیرد."],T:["T=1 toggles Q at the rising edge; T=0 holds it.","اگر T یک باشد Q در لبه بالارونده معکوس می‌شود؛ اگر صفر باشد ثابت می‌ماند."],JK:["00 holds, 01 resets, 10 sets, 11 toggles.","۰۰ حفظ، ۰۱ صفر، ۱۰ یک و ۱۱ معکوس می‌کند."],SR:["00 holds, 01 resets, 10 sets, 11 is forbidden. Unknown Q persists until a valid set/reset.","۰۰ حفظ، ۰۱ صفر، ۱۰ یک و ۱۱ ممنوع است. Q نامشخص تا یک لبه معتبر تنظیم یا بازنشانی باقی می‌ماند."]};
 return <section className="glass seqPanel" data-testid="seq-panel" hidden={!active}>
 <div className="rtlHeading"><div className="logo"><Activity size={23}/></div><div><h1>{fa?"آزمایشگاه ترتیبی":"Sequential lab"}</h1><p className="hint">{fa?"فلیپ‌فلاپ لبه‌بالارونده و نمودار زمانی":"Positive-edge flip-flops and timing traces"}</p></div></div>
 {!native&&<p className="hint">{fa?"برای محاسبه واقعی از نسخه دسکتاپ استفاده کنید. در مرورگر فقط ورودی را ویرایش کنید.":"Use the desktop application for actual evaluation. The browser allows input editing only."}</p>}
 <div className="seqDeviceTabs"><button aria-pressed={device==="flip"} onClick={()=>setDevice("flip")}>{fa?"فلیپ‌فلاپ":"Flip-flops"}</button><button data-testid="seq-register-tab" aria-pressed={device==="register"} onClick={()=>setDevice("register")}>{fa?"ثبات و شمارنده":"Registers and counters"}</button></div>
 <div hidden={device!=="flip"} className="seqFlipContent">
 <LabDraftRecoveryNotice lab="flip" lang={lang} unavailable={recovery.problem==="unavailable"} protectedCopy={recovery.problem==="unreadable"?recovery.prepareReplacement:undefined} active={active&&device==="flip"&&!pendingExample} onReplaced={()=>exampleButton.current?.focus()}/>
 <div className="seqControls"><label>{fa?"نوع فلیپ‌فلاپ":"Flip-flop"}<select data-testid="seq-kind" value={kind} onChange={e=>{invalidate();setKind(e.target.value as Kind);}}>{["D","T","JK","SR"].map(k=><option key={k}>{k}</option>)}</select></label><button data-testid="seq-initial" aria-pressed={initial} onClick={()=>{invalidate();setInitial(v=>!v);}}>Q₀ = {bit(initial)}</button><button ref={exampleButton} data-testid="seq-example" onClick={askExample}><RotateCcw size={16}/>{fa?"مثال":"Example"}</button><button className="primary" data-testid="seq-run" disabled={!native||busy||pendingExample||!samples.length} onClick={()=>void run()}><Play size={16}/>{busy?(fa?"در حال محاسبه…":"Evaluating…"):(fa?"محاسبه رد زمانی":"Generate timing trace")}</button></div>
 {pendingExample&&<LabExamplePrompt lang={lang} active={active&&device==="flip"} onResolve={resolveExample}/>}
 <p className="hint">{descriptions[kind][fa?1:0]}</p>
 <div className="seqTableScroll"><table className="seqTable" data-testid="seq-samples" dir="ltr"><thead><tr>{["#", "CLK",a,...(two?[b]:[]),"Q",fa?"لبه":"Edge",fa?"حذف":"Remove"].map((x,i)=><th key={i} scope="col">{x}</th>)}</tr></thead><tbody>
 {samples.map((s,i)=><tr key={i} data-seq-row={i}><th scope="row">{i+1}</th>{(["clock","a",...(two?["b"]:[])] as (keyof Sample)[]).map(k=><td key={k}><button data-testid={"seq-"+k+"-"+i} aria-label={(k==="clock"?"CLK":k==="a"?a:b)+" "+(i+1)} aria-pressed={s[k]} onClick={()=>toggle(i,k)}>{bit(s[k])}</button></td>)}<td data-seq-q={i}>{frames?bit(frames[i].q):"—"}</td><td>{frames?.[i].forbidden?(fa?"ممنوع":"Forbidden"):frames?.[i].rising?"↑":"—"}</td><td><button aria-label={(fa?"حذف نمونه ":"Remove sample ")+(i+1)} onClick={()=>update(samples.filter((_,j)=>i!==j))}><Trash2 size={14}/></button></td></tr>)}
 </tbody></table></div>
 <button className="seqAdd" data-testid="seq-add" disabled={samples.length>=256} onClick={()=>update([...samples,{clock:false,a:false,b:false}])}><Plus size={16}/>{fa?"افزودن نمونه":"Add sample"} · {samples.length}/256</button>
 {error&&<p role="alert" className="rtlError">{error}</p>}
 {frames&&<div className="seqResult"><h2>{fa?"نمودار زمانی محاسبه‌شده":"Calculated timing waveform"}</h2><Waveform frames={frames} initial={initial} kind={kind} fa={fa}/>{frames.some(f=>f.forbidden)&&<p role="status">{fa?"حالت ممنوع SR: خروجی نامشخص است.":"Forbidden SR input: Q is unknown."}</p>}</div>}
 <p className="hint">{fa?"مدل منطقی ایده‌آل و نمونه‌برداری گسسته؛ ساعت اولیه صفر است. تغییر ورودی در سطح ثابت یا لبه پایین‌رونده Q را تغییر نمی‌دهد. این آزمایش فعلاً قطعه قابل سیم‌کشی نیست و تأخیر فیزیکی را مدل نمی‌کند.":"Ideal discrete-sample logic, initial clock low. Steady levels and falling edges do not update Q. This experiment is not yet a wireable component or physical-delay model."}</p>
 </div><div hidden={device!=="register"}><RegisterLab lang={lang} active={active&&device==="register"}/></div>
 </section>;
}
