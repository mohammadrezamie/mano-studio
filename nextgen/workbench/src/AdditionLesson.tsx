import {useEffect,useRef,useState} from "react";
import {native} from "./model";

type Lang="en"|"fa";
type AddFrame={timing:number;source_line:number|null;registers:{ac:number;dr:number;e:boolean}};
type AddTrace={stop:string;frames:AddFrame[]};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const cases=[
 {id:"positive",a:0x7fff,b:1},
 {id:"carry",a:0xffff,b:1},
 {id:"negative",a:0x8000,b:0x8000},
 {id:"ordinary",a:5,b:2},
] as const;
type CaseId=typeof cases[number]["id"];
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");
const signed=(n:number)=>n&0x8000?n-65536:n;
const key="mano.learn.addition.v1";
function loadProgress():CaseId[]{
 try{
  const value:unknown=JSON.parse(localStorage.getItem(key)??"[]");
  return Array.isArray(value)?cases.filter(c=>value.includes(c.id)).map(c=>c.id):[];
 }catch{return [];}
}
export function AdditionLesson({lang,onCpu}:{lang:Lang;onCpu:()=>void}){
 const fa=lang==="fa";
 const [choice,setChoice]=useState(0),[answer,setAnswer]=useState(""),[carry,setCarry]=useState<number|null>(null),[overflow,setOverflow]=useState<number|null>(null);
 const [result,setResult]=useState<{ac:number;e:number;overflow:number;clock:number;correct:boolean}|null>(null);
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[saved,setSaved]=useState(loadProgress),[storageFailed,setStorageFailed]=useState(false);
 const rev=useRef(0);
 useEffect(()=>()=>{rev.current++;},[]);
 const c=cases[choice];
 const source=["ORG 100","LDA A","ADD B","HLT","ORG 300","A, HEX "+hex(c.a),"B, HEX "+hex(c.b),"END"].join("\n");
 const valid=/^[0-9a-f]{1,4}$/i.test(answer.trim());
 function reset(next=choice){
  rev.current++;setChoice(next);setAnswer("");setCarry(null);setOverflow(null);setResult(null);setBusy(false);setFailed(false);
 }
 async function reveal(){
  if(!native||!tauri?.core?.invoke||!valid||carry===null||overflow===null||busy||result)return;
  const id=++rev.current;setBusy(true);setFailed(false);
  try{
   const trace=await tauri.core.invoke<AddTrace>("trace_cpu",{source,limit:32});
   if(id!==rev.current)return;
   const frames=trace.frames.filter(f=>f.timing===5&&f.source_line===3);
   if(trace.stop!=="HALT"||frames.length!==1)throw Error("Expected one completed ADD");
   const f=frames[0],ac=f.registers.ac,e=Number(f.registers.e);
   // Independent arithmetic check: never replace an unexpected native result with a canned answer.
   const sum=c.a+c.b;
   if(ac!==(sum&0xffff)||f.registers.dr!==c.b||e!==Number(sum>0xffff))throw Error("ADD result mismatch");
   const v=Number(((c.a^ac)&(c.b^ac)&0x8000)!==0);
   const correct=parseInt(answer,16)===ac&&carry===e&&overflow===v;
   setResult({ac,e,overflow:v,clock:trace.frames.indexOf(f)+1,correct});
   if(correct){
    const next=cases.filter(x=>x.id===c.id||saved.includes(x.id)).map(x=>x.id);
    setSaved(next);
    try{localStorage.setItem(key,JSON.stringify(next));setStorageFailed(false);}catch{setStorageFailed(true);}
   }
  }catch{if(id===rev.current)setFailed(true);}
  finally{if(id===rev.current)setBusy(false);}
 }
 return <section className="interactiveLesson" data-testid="addition-lesson" aria-label={fa?"درس تعاملی جمع و سرریز":"Interactive addition and overflow lesson"}>
 <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱۰ · محاسبات کامپیوتری":"CHAPTER 10 · COMPUTER ARITHMETIC"}</span><h2>{fa?"نقلی با سرریز علامت‌دار فرق دارد":"Carry is not signed overflow"}</h2><p>{fa?"هدف: نتیجه ۱۶ بیتی، نقلی E و سرریز مکمل دو را از هم تشخیص دهید. پیش‌نیاز: نمایش مکمل دو و دستور ADD.":"Objective: distinguish the 16-bit result, carry E and two's-complement overflow. Prerequisite: two's complement and ADD."}</p></div><strong dir="ltr" data-testid="addition-progress">{saved.length}/{cases.length}</strong></div>
 <div className="lessonLive"><div className="lessonControls">
 <label>{fa?"۱. آزمایش را انتخاب کنید":"1. Select an experiment"}<select data-testid="addition-case" value={choice} onChange={event=>reset(Number(event.target.value))}>{cases.map((x,i)=><option key={x.id} value={i}>{hex(x.a)} + {hex(x.b)}</option>)}</select></label>
 <h3>{fa?"۲. نتیجه را پیش‌بینی کنید":"2. Predict the result"}</h3>
 <label>{fa?"مقدار AC (هگز)":"AC result (hex)"}<input data-testid="addition-ac" dir="ltr" value={answer} maxLength={4} disabled={busy||!!result} spellCheck={false} onChange={event=>setAnswer(event.target.value)}/></label>
 {([[carry,setCarry,"E",fa?"نقلی بدون علامت":"Unsigned carry"],[overflow,setOverflow,"V",fa?"سرریز علامت‌دار (تحلیلی)":"Signed overflow (derived)"]] as const).map(([value,setValue,id,label])=><div key={id}><p>{label}</p><div className="lessonBit"><strong>{id}</strong>{[0,1].map(n=><button key={n} data-testid={"addition-"+id.toLowerCase()+"-"+n} aria-pressed={value===n} disabled={busy||!!result} onClick={()=>setValue(n)}>{n}</button>)}</div></div>)}
 <button className="primary" data-testid="addition-reveal" disabled={!native||!valid||carry===null||overflow===null||busy||!!result} onClick={()=>void reveal()}>{busy?(fa?"در حال اجرا…":"Running…"):(fa?"اجرای واقعی ADD":"Run actual ADD")}</button>
 <button data-testid="addition-retry" onClick={()=>reset()}>{fa?"تلاش دوباره":"Try again"}</button>
 {!native&&<p className="hint">{fa?"برای اجرای واقعی، نسخه دسکتاپ لازم است.":"The desktop application is required for actual execution."}</p>}
 </div><div className="lessonDiagram">
 <svg viewBox="0 0 360 170" role="img" aria-label={fa?"دیاگرام جمع انباره و ثبات داده":"Accumulator and data register addition diagram"} style={{direction:"ltr"}}>
 <g fill="var(--surface2)" stroke="var(--accent)"><rect x="12" y="12" width="148" height="42" rx="8"/><rect x="200" y="12" width="148" height="42" rx="8"/><rect x="128" y="76" width="104" height="35" rx="8"/><rect x="12" y="128" width="148" height="34" rx="8"/><rect x="200" y="128" width="148" height="34" rx="8"/></g>
 <g fill="none" stroke="var(--accent)" strokeWidth="2"><path d="M86 54 V65 H180 V76 M274 54 V65 H180 M180 111 V119 H86 V128 M180 119 H274 V128"/></g>
 <g fill="var(--text)" fontSize="13" textAnchor="middle"><text x="86" y="38">AC: {hex(c.a)}</text><text x="274" y="38">DR: {hex(c.b)}</text><text x="180" y="98">ADD</text><text x="86" y="149">AC: {result?hex(result.ac):"????"}</text><text x="274" y="149">E: {result?result.e:"?"}</text></g>
 </svg>
 <p className="hint" dir="ltr">{signed(c.a)} + {signed(c.b)} (signed operands)</p>
 {result&&<div className="lessonFeedback" role="status" data-testid="addition-result"><strong dir="ltr">AC={hex(result.ac)} · E={result.e} · V={result.overflow}</strong><p>{result.correct?(fa?"هر سه پیش‌بینی درست بود.":"All three predictions are correct."):(fa?"پیش‌بینی را با نتیجه واقعی مقایسه کنید و دوباره تلاش کنید.":"Compare your prediction with the actual result and retry.")} {fa?"E نقلی بیت شانزدهم است؛ V وقتی یک است که دو عدد هم‌علامت نتیجه‌ای با علامت مخالف بدهند.":"E is carry out of bit 15; V is set when two same-sign operands produce an opposite-sign result."}</p><p>{fa?"نتیجه از چرخه واقعی ADD (T5) استخراج شد.":"Result from actual ADD execution (T5)."} <bdi dir="ltr">#{result.clock}</bdi></p></div>}
 {failed&&<p role="alert" data-testid="addition-error">{fa?"رد اجرا معتبر نبود؛ نتیجه ساختگی نمایش داده نمی‌شود. دوباره تلاش کنید.":"A valid execution trace was not obtained; no substitute result is shown. Try again."}</p>}
 </div></div>
 <details className="lessonTruth"><summary>{fa?"روش محاسبه و برنامه آزمایش":"Calculation method and experiment program"}</summary><p>{fa?"AC شانزده بیت کم‌ارزش جمع را نگه می‌دارد. E نقلی خروجی است. V در این درس محاسبه تحلیلی است و ثبات مستقل کامپیوتر پایه نیست.":"AC retains the low 16 bits of the sum. E is the carry out. V is derived for this lesson, not a separate Basic Computer register."}</p><pre dir="ltr">{source}</pre></details>
 {storageFailed&&<p role="status">{fa?"پیشرفت روی دستگاه ذخیره نشد.":"Progress could not be saved locally."}</p>}
 <button onClick={onCpu}>{fa?"باز کردن محیط پردازنده (بدون تغییر برنامه)":"Open Computer workspace (keep current program)"}</button>
 </section>;
}
