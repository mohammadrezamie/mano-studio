import {useEffect,useMemo,useRef,useState} from "react";
import {native,traceShiftProgram} from "./model";
import {translate} from "./rtl";
import {CopyTranslation} from "./CopyTranslation";
import {parseShiftHex} from "./shift-lesson.js";
import {multiplyExperiment,multiplyPrediction,multiplyReplay,multiplyResult,multiplyTrace,verifyMultiplyExecution} from "./multiply-experiment.js";
import type {MultiplyLesson} from "./multiply-experiment.js";
import "./shift-lesson.css";
import "./multiply-lesson.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");
export function MultiplyLessonPreview({lang,lesson,active,blocked,onLoadRtl,onSendProgram}:{lang:"en"|"fa";lesson:MultiplyLesson;active:boolean;blocked:boolean;onLoadRtl:(source:string)=>void;onSendProgram:(program:string)=>void}){
 const fa=lang==="fa",[input,setInput]=useState("A55B"),[factorInput,setFactor]=useState(hex(lesson.factor)),[e,setE]=useState(1),[step,setStep]=useState(0);
 const [predict,setPredict]=useState(false),[graded,setGraded]=useState(false),[guess,setGuess]=useState(""),[guessE,setGuessE]=useState(0);
 const [status,setStatus]=useState<"idle"|"running"|"match"|"mismatch"|"error">("idle"),[busy,setBusy]=useState(false);
 const generation=useRef(0),flight=useRef(false);
 useEffect(()=>()=>{generation.current++;},[]);
 const ac=parseShiftHex(input),factor=parseShiftHex(factorInput),disabled=!active||blocked,hidden=predict&&!graded;
 const result=useMemo(()=>ac===null||factor===null?null:multiplyResult(ac,e,factor),[ac,e,factor]);
 const frames=useMemo(()=>ac===null||factor===null?null:multiplyTrace(ac,e,factor),[ac,e,factor]);
 const experiment=useMemo(()=>ac===null||factor===null?null:multiplyExperiment(ac,e,factor),[ac,e,factor]);
 const replay=useMemo(()=>multiplyReplay(experiment,lang),[experiment,lang]);
 const position=Math.min(step,(frames?.length??1)-1),current=frames?.[position],last=frames?.at(-1);
 const grade=graded&&ac!==null&&factor!==null?multiplyPrediction(ac,e,factor,guess,guessE):null;
 function reset(){generation.current++;setStatus("idle");setStep(0);setGraded(false);setGuess("");setGuessE(0);}
 async function verify(){
  if(!native||disabled||hidden||flight.current||!experiment)return;
  flight.current=true;setBusy(true);setStatus("running");const ticket=++generation.current;
  try{
   const translated=await translate(experiment.rtl,"guided");
   if(ticket!==generation.current)return;
   if(translated.assembly!==experiment.assembly||translated.guidance!==experiment.guidance){setStatus("mismatch");return;}
   const trace=await traceShiftProgram(experiment.program);
   if(ticket!==generation.current)return;
   setStatus(verifyMultiplyExecution(experiment,translated,trace)?"match":"mismatch");
  }catch{if(ticket===generation.current)setStatus("error");}
  finally{flight.current=false;setBusy(false);}
 }
 return <section className="shiftLesson multiplyLesson" data-testid="multiply-lesson">
  <header><h4>{fa?"آزمایشگاه ضرب با حافظه کمکی":"Scratch multiplication laboratory"}</h4><span className="chip" dir="ltr">M[300]</span></header>
  <p className="hint">{fa?"محاسبه به پیمانه ۶۵۵۳۶؛ در این برنامه مستقل خانه ۳۰۰ عمداً بازنویسی می‌شود. E پرچم سرریز کل حاصل‌ضرب نیست.":"Modulo 65536; in this standalone program word 300 is deliberately overwritten. E is not the overflow flag for the full product."}</p>
  <div className="shiftExplore"><label>{fa?"AC اولیه (هگز)":"Initial AC (hex)"}<input data-testid="multiply-ac" value={input} dir="ltr" spellCheck={false} aria-invalid={ac===null} maxLength={8} disabled={disabled} onChange={event=>{setInput(event.target.value);reset();}}/></label><label>{fa?"ضریب (هگز)":"Factor (hex)"}<input data-testid="multiply-factor" value={factorInput} dir="ltr" spellCheck={false} aria-invalid={factor===null} maxLength={8} disabled={disabled} onChange={event=>{setFactor(event.target.value);reset();}}/></label><label className="multiplyCarry"><input type="checkbox" checked={e===1} data-testid="multiply-e" disabled={disabled} onChange={event=>{setE(event.target.checked?1:0);reset();}}/>E = {e}</label></div>
  <div className="shiftPresets">{[0,1,3,5,0x8000,0xffff].map(value=><button key={value} type="button" disabled={disabled} data-testid={"multiply-preset-"+hex(value)} aria-pressed={factor===value} onClick={()=>{setFactor(hex(value));reset();}}><code>{hex(value)}</code></button>)}</div>
  <label className="multiplyPredictToggle"><input type="checkbox" checked={predict} data-testid="multiply-predict" disabled={disabled} onChange={event=>{setPredict(event.target.checked);reset();}}/>{fa?"پیش‌بینی پیش از پاسخ":"Predict before revealing the answer"}</label>
  {!frames&&<p role="status" data-testid="multiply-invalid">{fa?"برای هر مقدار یک تا چهار رقم هگزادسیمال وارد کنید.":"Enter one to four hexadecimal digits for each value."}</p>}
  {frames&&current&&last&&result&&experiment&&replay&&<>
   <div className="multiplyBits" dir="ltr">{Array.from({length:16},(_,i)=>15-i).map(bit=><button key={bit} type="button" disabled={disabled} data-testid={"multiply-factor-bit-"+bit} aria-label={(fa?"تغییر بیت ضریب ":"Toggle factor bit ")+bit} aria-pressed={(factor!>>bit&1)===1} onClick={()=>{setFactor(hex(factor!^(1<<bit)));reset();}}><small>{bit}</small><code>{factor!>>bit&1}</code></button>)}</div>
   {predict&&<form className="shiftPrediction" onSubmit={event=>{event.preventDefault();if(!disabled&&parseShiftHex(guess)!==null){setGraded(true);setStep(0);}}}><strong>{fa?"AC و E نهایی را پیش‌بینی کنید":"Predict final AC and E"}</strong><div className="shiftExplore"><label>AC<input dir="ltr" data-testid="multiply-guess" value={guess} disabled={graded||disabled} maxLength={8} onChange={event=>setGuess(event.target.value)}/></label><label>E<select data-testid="multiply-guess-e" value={guessE} disabled={graded||disabled} onChange={event=>setGuessE(Number(event.target.value))}><option value={0}>0</option><option value={1}>1</option></select></label></div><div className="shiftActions"><button type="submit" data-testid="multiply-grade" disabled={graded||disabled||parseShiftHex(guess)===null}>{fa?"بررسی پاسخ":"Check answer"}</button>{graded&&<button type="button" data-testid="multiply-retry" disabled={disabled} onClick={reset}>{fa?"تلاش دوباره":"Try again"}</button>}</div>{grade&&<p role="status" data-testid="multiply-feedback" data-correct={grade.acCorrect&&grade.eCorrect}>{grade.acCorrect&&grade.eCorrect?(fa?"هر دو درست است.":"Both correct."):(fa?"AC و E را جداگانه بررسی کنید.":"Review AC and E separately.")} <b dir="ltr">AC {grade.acCorrect?"✓":"×"} · E {grade.eCorrect?"✓":"×"}</b></p>}</form>}
   {!hidden&&<>
    <div className="multiplyWide"><span>{fa?"حاصل کامل ۳۲ بیتی":"Full 32-bit product"}</span><strong dir="ltr" data-testid="multiply-wide">{hex(result.high)} {hex(result.low)}</strong><small>{result.overflow?(fa?"بیت‌های بالایی در AC جا نمی‌شوند.":"High bits do not fit in AC."):(fa?"حاصل در AC جا می‌شود.":"Product fits in AC.")}</small></div>
    <div className="shiftSummary"><div><small>{fa?"گام فعلی":"Current step"}</small><strong dir="ltr" data-testid="multiply-current">{hex(current.ac)} · E={current.e}</strong></div><div><small>{fa?"نتیجه نهایی":"Final result"}</small><strong dir="ltr" data-testid="multiply-final">{hex(last.ac)} · E={last.e}</strong></div></div>
    <div className="multiplyMemory"><code>M[300]</code><strong dir="ltr" data-testid="multiply-scratch">{hex(current.scratch)}</strong><span>{current.op==="STA 300"?(fa?"نوشتن AC اولیه":"Write original AC"):current.op==="ADD 300"?(fa?"خواندن عملوند ذخیره‌شده":"Read saved operand"):(fa?"بدون دسترسی به خانه کمکی":"No scratch access")}</span></div>
    <div className="multiplyStep"><code dir="ltr" data-testid="multiply-step">{position}/{frames.length-1} · {current.op??"START"}</code>{current.processed!==null&&<span dir="ltr" data-testid="multiply-partial">× {current.processed}</span>}</div>
    <input type="range" dir="ltr" aria-label={fa?"گام اجرا":"Execution step"} data-testid="multiply-step-range" min={0} max={frames.length-1} value={position} onChange={event=>setStep(Number(event.target.value))}/>
    <div className="shiftActions"><button type="button" data-testid="multiply-first" disabled={position===0} onClick={()=>setStep(0)}>{fa?"ابتدا":"First"}</button><button type="button" data-testid="multiply-prev" disabled={position===0} onClick={()=>setStep(position-1)}>{fa?"قبلی":"Previous"}</button><button type="button" data-testid="multiply-next" disabled={position===frames.length-1} onClick={()=>setStep(position+1)}>{fa?"بعدی":"Next"}</button><button type="button" data-testid="multiply-last" disabled={position===frames.length-1} onClick={()=>setStep(frames.length-1)}>{fa?"نتیجه":"Last"}</button></div>
    <div className="shiftNative"><button type="button" data-testid="multiply-native-verify" disabled={!native||disabled||busy} onClick={()=>void verify()}>{fa?"تطبیق با موتور بومی":"Verify with native engine"}</button><p className="hint">{fa?"بررسی همه چرخه‌ها و خواندن و نوشتن حافظه؛ بدون تغییر نشست پردازنده.":"Verify every clock and memory access; no change to the live CPU session."}</p><p role="status" data-testid="multiply-native-status" data-status={status}>{status==="running"?(fa?"در حال تطبیق…":"Verifying…"):busy?(fa?"در حال پایان بررسی قبلی…":"Finishing previous verification…"):status==="match"?(fa?"همه چرخه‌ها و دسترسی‌ها منطبق‌اند.":"All clocks and memory accesses match."):status==="mismatch"?(fa?"عدم تطابق؛ انتقال غیرفعال است.":"Mismatch; transfer disabled."):status==="error"?(fa?"اجرای بومی موفق نبود.":"Native execution failed."):""}</p></div>
    <details className="shiftReplay" data-testid="multiply-replay"><summary>{fa?"برنامه قابل اجرای آزمایش":"Reproduce in Basic Computer"}</summary><p className="hint">{fa?"چرخه‌های مورد انتظار (سقف ۵۱۲): ":"Expected clocks (limit 512): "}<b dir="ltr" data-testid="multiply-clocks">{experiment.clocks.length}</b></p><pre dir="ltr" data-testid="multiply-replay-program" tabIndex={0}>{replay}</pre><CopyTranslation id="multiply" lang={lang} active={active} content={replay} disabled={blocked||busy} annotated={true}/><div className="shiftActions"><button type="button" data-testid="multiply-load-rtl" disabled={disabled||busy} onClick={()=>onLoadRtl(experiment.rtl)}>{fa?"بارگذاری RTL آزمایش":"Load experiment RTL"}</button><button type="button" className="primary" data-testid="multiply-send-cpu" disabled={!native||disabled||busy||status!=="match"} onClick={()=>{if(!disabled&&!busy&&native&&status==="match")onSendProgram(replay);}}>{fa?"انتقال برنامه تأییدشده":"Send verified program"}</button></div><p className="hint">{fa?"تأیید جایگزینی و هشدار بازنویسی حافظه حفظ می‌شوند.":"Destination confirmation and scratch overwrite warning are preserved."}</p></details>
   </>}
  </>}
 </section>;
}
