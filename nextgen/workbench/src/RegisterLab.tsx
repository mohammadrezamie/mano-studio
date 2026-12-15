import {useRef,useState} from "react";
import {Plus,Play,Trash2} from "lucide-react";
import {native,problem} from "./model";
import {LabDraftRecoveryNotice} from "./LabDraftRecoveryNotice";
import {LabExamplePrompt,sameSampleRows} from "./LabExamplePrompt";
import {readRegisterDraft,useRememberSequentialDraft,type RegisterKind as Kind,type RegisterSample as Sample} from "./sequentialSessionDraft";
type Frame={value:number;rising:boolean;shifted_out:boolean|null};
type Invoke=<T>(cmd:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const newSample=(clock=false):Sample=>({clock,reset:false,load:false,enable:true,data:0,serial:false,down:false});
const defaultSamples=()=>[newSample(false),newSample(true),newSample(false),newSample(true),newSample(false),newSample(true)];
export function RegisterLab({lang,active}:{lang:"en"|"fa";active:boolean}){
 const fa=lang==="fa";
 const [recoveryRead]=useState(readRegisterDraft),stored=recoveryRead.value;
 const [kind,setKind]=useState<Kind>(stored?.kind??"COUNTER"),[width,setWidth]=useState(stored?.width??4),[initial,setInitial]=useState(stored?.initial??14),[samples,setSamples]=useState<Sample[]>(()=>stored?.samples??defaultSamples()),[frames,setFrames]=useState<Frame[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const recovery=useRememberSequentialDraft("register",{kind,width,initial,samples},recoveryRead);
 const revision=useRef(0);const max=2**width-1;
 const [pendingExample,setPendingExample]=useState(false);
 const exampleButton=useRef<HTMLButtonElement>(null);
 const valid=Number.isInteger(initial)&&initial>=0&&initial<=max&&samples.every(s=>Number.isInteger(s.data)&&s.data>=0&&s.data<=max);
 const bin=(v:number)=>v.toString(2).padStart(width,"0");
 const hex=(v:number)=>v.toString(16).toUpperCase().padStart(Math.ceil(width/4),"0");
 function invalidate(){revision.current++;setFrames(null);setBusy(false);setError("");setPendingExample(false);}
 function askExample(){
  if(kind!=="COUNTER"||width!==4||initial!==14||!sameSampleRows(samples,defaultSamples()))setPendingExample(true);
 }
 function resolveExample(replace:boolean){
  if(replace){invalidate();setSamples(defaultSamples());setWidth(4);setInitial(14);setKind("COUNTER");}
  else setPendingExample(false);
  exampleButton.current?.focus();
 }
 function update(i:number,patch:Partial<Sample>){invalidate();setSamples(rows=>rows.map((s,j)=>i===j?{...s,...patch}:s));}
 async function run(){
 if(!native||busy||pendingExample||!valid||!samples.length||!tauri?.core?.invoke)return;
 const id=++revision.current;setBusy(true);setError("");setFrames(null);
 try{const result=await tauri.core.invoke<Frame[]>("trace_register",{kind,width,initial,samples});if(id===revision.current)setFrames(result);}
 catch(e){if(id===revision.current)setError(problem(e));}
 finally{if(id===revision.current)setBusy(false);}
 }
 const controls=["clock","reset","load","enable",kind==="COUNTER"?"down":"serial"] as const;
 const labels={clock:"CLK",reset:"RST",load:"LOAD",enable:"EN",down:"DOWN",serial:"SI"};
 return <section className="regLab" aria-label={fa?"آزمایش ثبات و شمارنده":"Register and counter experiment"}>
 <h2>{fa?"ثبات چندبیتی و شمارنده هم‌زمان":"Multi-bit register and synchronous counter"}</h2>
 <p className="hint">{fa?"در هر لبه بالارونده: ابتدا بازنشانی، سپس بارگذاری، سپس شمارش یا شیفت در صورت فعال بودن EN. در سایر نمونه‌ها مقدار حفظ می‌شود.":"At each rising edge: reset, then load, then count or shift if EN is active. At other samples the state holds."}</p>
 <LabDraftRecoveryNotice lab="register" lang={lang} unavailable={recovery.problem==="unavailable"} protectedCopy={recovery.problem==="unreadable"?recovery.prepareReplacement:undefined} active={active&&!pendingExample} onReplaced={()=>exampleButton.current?.focus()}/>
 <div className="seqControls">
 <label>{fa?"نوع مدار":"Device"}<select data-testid="reg-kind" value={kind} onChange={e=>{invalidate();setKind(e.target.value as Kind);}}><option value="COUNTER">{fa?"شمارنده بالا/پایین":"Up/down counter"}</option><option value="LEFT">{fa?"شیفت چپ":"Left shift"}</option><option value="RIGHT">{fa?"شیفت راست":"Right shift"}</option></select></label>
 <label>{fa?"تعداد بیت":"Bit width"}<select data-testid="reg-width" value={width} onChange={e=>{invalidate();setWidth(Number(e.target.value));}}>{Array.from({length:16},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
 <label>{fa?"مقدار اولیه (ده‌دهی)":"Initial value (decimal)"}<input data-testid="reg-initial" type="number" min={0} max={max} value={Number.isNaN(initial)?"":initial} onChange={e=>{invalidate();setInitial(e.target.valueAsNumber);}}/></label>
 <button ref={exampleButton} data-testid="reg-example" onClick={askExample}>{fa?"مثال":"Example"}</button>
 <button className="primary" data-testid="reg-run" disabled={!native||busy||pendingExample||!valid||!samples.length} onClick={()=>void run()}><Play size={16}/>{busy?(fa?"در حال محاسبه…":"Evaluating…"):(fa?"محاسبه":"Generate trace")}</button>
 </div>
 {pendingExample&&<LabExamplePrompt lang={lang} active={active} onResolve={resolveExample}/>}
 {!valid&&<p role="alert">{fa?"مقادیر اولیه و بارگذاری باید عدد صحیح بین صفر و ":"Initial and load values must be integers between 0 and "}{max}.</p>}
 <div className="seqTableScroll"><table className="seqTable" dir="ltr"><thead><tr>{["#",...controls.map(k=>labels[k]),"DATA (10)","Q (2)","Q (16)","SO",fa?"لبه":"Edge",fa?"حذف":"Remove"].map((x,i)=><th key={i} scope="col">{x}</th>)}</tr></thead><tbody>
 {samples.map((s,i)=><tr key={i} data-reg-row={i}><th scope="row">{i+1}</th>{controls.map(k=><td key={k}><button data-testid={"reg-"+k+"-"+i} aria-label={labels[k]+" "+(i+1)} aria-pressed={s[k]} onClick={()=>update(i,{[k]:!s[k]})}>{Number(s[k])}</button></td>)}<td><input aria-label={"DATA "+(i+1)} type="number" min={0} max={max} value={Number.isNaN(s.data)?"":s.data} onChange={e=>update(i,{data:e.target.valueAsNumber})}/></td><td data-reg-value={i}>{frames?bin(frames[i].value):"—"}</td><td>{frames?hex(frames[i].value):"—"}</td><td>{frames?.[i].shifted_out==null?"—":Number(frames[i].shifted_out)}</td><td>{frames?.[i].rising?"↑":"—"}</td><td><button aria-label={(fa?"حذف نمونه ":"Remove sample ")+(i+1)} onClick={()=>{invalidate();setSamples(s=>s.filter((_,j)=>i!==j));}}><Trash2 size={14}/></button></td></tr>)}
 </tbody></table></div>
 <button className="seqAdd" disabled={samples.length>=256} data-testid="reg-add" onClick={()=>{invalidate();setSamples(s=>[...s,newSample(!s.at(-1)?.clock)]);}}><Plus size={16}/>{fa?"افزودن نمونه":"Add sample"} · {samples.length}/256</button>
 {frames&&<div className="regWave"><h3>{fa?"نمودار زمانی بیت‌ها":"Bit timing diagram"}</h3><div className="seqWaveScroll" tabIndex={0} aria-label={fa?"نمودار بیت‌ها":"Bit waveform"}><svg role="img" aria-label="CLK and Q bit traces" viewBox={"0 0 "+(44+36*(frames.length+1))+" "+(34*(width+1)+16)} style={{width:44+36*(frames.length+1),maxWidth:"none",direction:"ltr"}}>
 {Array.from({length:width+1},(_,row)=>{const bits=[row===0?false:!!(initial&(1<<(width-row))),...frames.map((f,i)=>row===0?samples[i].clock:!!(f.value&(1<<(width-row))) )];return <g key={row}><text className="seqWaveLabel" x="4" y={row*34+19}>{row===0?"CLK":"Q"+(width-row)}</text>{bits.map((v,i)=>{const x=40+36*i,y=row*34+(v?6:26);return <g key={i}>{i>0&&bits[i-1]!==v&&<line className="seqWaveLine" x1={x} x2={x} y1={row*34+(bits[i-1]?6:26)} y2={y}/>}<line className="seqWaveLine" x1={x} x2={x+36} y1={y} y2={y}/></g>})}</g>;})}
 </svg></div></div>}
 {error&&<p role="alert" className="rtlError">{error}</p>}
 <p className="hint">{fa?"مدل هم‌زمان ایده‌آل؛ سرریز شمارنده به پیمانه ۲ به توان تعداد بیت است. SO فقط هنگام شیفت فعال ثبت می‌شود. تأخیر فیزیکی و شمارنده ریپل هنوز مدل نشده‌اند.":"Ideal synchronous model. Counter wraps modulo 2^width. SO is recorded only on an enabled shift. Physical delays and ripple counters are not modeled."}</p>
 </section>;
}
