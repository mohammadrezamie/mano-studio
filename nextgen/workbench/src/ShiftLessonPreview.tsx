import {useState,useMemo} from "react";
import {shiftLessonTrace,parseShiftHex} from "./shift-lesson.js";
import type {ShiftLesson,ShiftFrame} from "./shift-lesson.js";
import "./shift-lesson.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");
export function ShiftLessonPreview({lang,lesson}:{lang:"en"|"fa";lesson:ShiftLesson}){
 const fa=lang==="fa",[input,setInput]=useState("A003"),[initialE,setInitialE]=useState(1),[step,setStep]=useState(0);
 const ac=parseShiftHex(input);
 const frames=useMemo(()=>ac===null?null:shiftLessonTrace(ac,initialE,lesson.direction,lesson.count),[ac,initialE,lesson.direction,lesson.count]);
 const last=frames?frames.length-1:0,position=Math.min(step,last);
 const current=frames?.[position],previous=frames?.[Math.max(0,position-1)],final=frames?.[last];
 const arithmetic=lesson.direction==="arithmetic";
 const signed=(n:number)=>n>=32768?n-65536:n;
 const opNote=(op:ShiftFrame["op"])=>op==="SPA"?(current&&!(current.ac&0x8000)?(fa?"علامت صفر است؛ CME اجرا نمی‌شود.":"Sign is zero; CME is skipped."):(fa?"علامت یک است؛ CME اجرا می‌شود.":"Sign is one; CME is executed.")):op==="CME"?(fa?"علامت یک در E قرار می‌گیرد.":"E is complemented to one, copying the sign."):op==="CLE"?(fa?"E صفر می‌شود؛ AC ثابت می‌ماند.":"E is cleared; AC is unchanged."):op==="CIL"?(fa?"چرخش چپ E:AC؛ چون E صفر بود، صفر وارد AC می‌شود.":"Rotate E:AC left; the cleared E inserts zero."):op==="CIR"?(arithmetic?(fa?"چرخش راست؛ علامت از E وارد AC می‌شود.":"Rotate right; E inserts the sign bit."):(fa?"چرخش راست E:AC؛ چون E صفر بود، صفر وارد AC می‌شود.":"Rotate E:AC right; the cleared E inserts zero.")):op==="CMA"?(fa?"هر ۱۶ بیت AC معکوس می‌شوند؛ E ثابت است.":"All 16 AC bits are complemented; E is unchanged."):(fa?"وضعیت اولیه":"Initial state");
 function bitrow(value:ShiftFrame,compare?:ShiftFrame){
  return <div className="shiftBits" dir="ltr">
   <div className="shiftCarry"><small>E</small><code data-changed={compare?value.e!==compare.e:false}>{value.e}</code></div>
   <div className="shiftAcBits">{Array.from({length:16},(_,i)=>15-i).map(bit=><div key={bit}><small>{bit}</small><code data-changed={compare?((value.ac^compare.ac)>>bit&1)!==0:false}>{value.ac>>bit&1}</code></div>)}</div>
  </div>;
 }
 return <section className="shiftLesson" data-testid="shift-lesson">
  <header><h4>{arithmetic?(fa?"آزمایشگاه شیفت حسابی راست":"Arithmetic right shift mini-lab"):(fa?"آزمایشگاه کوچک شیفت منطقی":"Logical shift mini-lab")}</h4><span className="chip" dir="ltr">{arithmetic?"ASR":lesson.direction==="left"?"<<":">>"} {lesson.count}</span></header>
  <p className="hint">{fa?"مدل آموزشی محلیِ وضعیت داده؛ نه اجرای موتور بومی، چرخه ساعت یا زمان‌بندی پردازنده.":"Local data-state teaching model; not native engine execution, clock cycles or CPU timing."}</p>
  <div className="shiftInputs"><label>{fa?"AC اولیه (هگزادسیمال)":"Initial AC (hex)"}<input data-testid="shift-initial-ac" dir="ltr" spellCheck={false} autoComplete="off" maxLength={8} value={input} aria-invalid={ac===null} onChange={e=>{setInput(e.target.value);setStep(0);}}/></label><label className="shiftInitialE"><input type="checkbox" data-testid="shift-initial-e" checked={initialE===1} onChange={e=>{setInitialE(e.target.checked?1:0);setStep(0);}}/>E = {initialE}</label></div>
  {!frames&&<p role="status" className="hint" data-testid="shift-invalid">{fa?"یک تا چهار رقم هگزادسیمال وارد کنید.":"Enter one to four hexadecimal digits."}</p>}
  {current&&previous&&final&&<>
   <div className="shiftSummary"><div><small>{fa?"وضعیت فعلی":"Current state"}</small><strong dir="ltr" data-testid="shift-current">{hex(current.ac)} · E={current.e}</strong></div><div><small>{fa?"نتیجه پس از همه دستورها":"Final result"}</small><strong dir="ltr" data-testid="shift-final">{hex(final.ac)} · E={final.e}</strong></div></div>
   {arithmetic&&<p className="hint" data-testid="shift-signed-values" dir="ltr">{signed(ac!)} → {signed(final.ac)} ({fa?"مکمل دو":"two’s complement"})</p>}
   <div className="shiftBitFrame" data-testid="shift-bit-frame">{bitrow(current,position>0?previous:undefined)}</div>
   <div className="shiftStep" role="status"><code dir="ltr" data-testid="shift-step-label">{position}/{last} · {current.op??"START"}</code><span>{opNote(current.op)}</span></div>
   <input type="range" dir="ltr" data-testid="shift-step-range" aria-label={fa?"گام دستور اجراشده":"Executed instruction step"} min={0} max={last} step={1} value={position} onChange={e=>setStep(Number(e.target.value))}/>
   <div className="shiftActions"><button type="button" disabled={position===0} data-testid="shift-reset" onClick={()=>setStep(0)}>{fa?"ابتدا":"First"}</button><button type="button" disabled={position===0} data-testid="shift-prev" onClick={()=>setStep(position-1)}>{fa?"قبلی":"Previous"}</button><button type="button" disabled={position===last} data-testid="shift-next" onClick={()=>setStep(position+1)}>{fa?"بعدی":"Next"}</button><button type="button" disabled={position===last} data-testid="shift-last" onClick={()=>setStep(last)}>{fa?"نتیجه":"Result"}</button></div>
  </>}
 </section>;
}
