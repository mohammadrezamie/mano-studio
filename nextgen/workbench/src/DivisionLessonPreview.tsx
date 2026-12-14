import {useEffect,useMemo,useRef,useState} from "react";
import {native,traceShiftProgram} from "./model";
import {translate} from "./rtl";
import {CopyTranslation} from "./CopyTranslation";
import {parseShiftHex} from "./shift-lesson.js";
import {verifyShiftExecution} from "./shift-experiment.js";
import {divisionComparison,divisionExperiment,divisionPrediction,divisionReplay,divisionTrace,divisionOperations} from "./division-experiment.js";
import type {DivisionLesson,DivisionOperation} from "./division-experiment.js";
import "./shift-lesson.css";
import "./division-lesson.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");
export function DivisionLessonPreview({lang,lesson,active,blocked,onLoadRtl,onSendProgram}:{lang:"en"|"fa";lesson:DivisionLesson;active:boolean;blocked:boolean;onLoadRtl:(source:string)=>void;onSendProgram:(program:string)=>void}){
 const fa=lang==="fa",[input,setInput]=useState("A55B"),[e,setE]=useState(1),[power,setPower]=useState(lesson.power),[op,setOp]=useState<DivisionOperation>(lesson.op),[step,setStep]=useState(0);
 const [predict,setPredict]=useState(false),[graded,setGraded]=useState(false),[guess,setGuess]=useState(""),[guessE,setGuessE]=useState(0);
 const [status,setStatus]=useState<"idle"|"running"|"match"|"mismatch"|"error">("idle"),[busy,setBusy]=useState(false);
 const generation=useRef(0),flight=useRef(false);
 useEffect(()=>()=>{generation.current++;},[]);
 const ac=parseShiftHex(input),disabled=!active||blocked,hidden=predict&&!graded;
 const result=useMemo(()=>ac===null?null:divisionComparison(ac,e,power),[ac,e,power]);
 const frames=useMemo(()=>ac===null?null:divisionTrace(ac,e,power,op),[ac,e,power,op]);
 const experiment=useMemo(()=>ac===null?null:divisionExperiment(ac,e,power,op),[ac,e,power,op]);
 const replay=useMemo(()=>divisionReplay(experiment,lang),[experiment,lang]);
 const position=Math.min(step,(frames?.length??1)-1),current=frames?.[position],last=frames?.at(-1);
 const grade=graded&&ac!==null?divisionPrediction(ac,e,power,op,guess,guessE):null;
 const label=(operation:DivisionOperation)=>operation==="quotient"?(fa?"خارج‌قسمت":"Quotient"):(fa?"باقیمانده":"Remainder");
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
   setStatus(verifyShiftExecution(experiment,translated,trace)?"match":"mismatch");
  }catch{if(ticket===generation.current)setStatus("error");}
  finally{flight.current=false;setBusy(false);}
 }
 return <section className="shiftLesson divisionLesson" data-testid="division-lesson">
  <header><h4>{fa?"آزمایشگاه تقسیم بدون علامت":"Unsigned division laboratory"}</h4><span className="chip" dir="ltr">2^{power} = {2**power}</span></header>
  <p className="hint">{fa?"این مدل آموزشی فقط مقسوم‌علیه‌های توان دو از ۱ تا ۳۲۷۶۸ را پشتیبانی می‌کند. E باقیمانده کامل نیست.":"This teaching model supports only power-of-two divisors from 1 to 32768. E is not the entire remainder."}</p>
  <div className="shiftExplore"><label>{fa?"AC اولیه (هگز)":"Initial AC (hex)"}<input data-testid="division-ac" dir="ltr" spellCheck={false} aria-invalid={ac===null} value={input} maxLength={8} disabled={disabled} onChange={event=>{setInput(event.target.value);reset();}}/></label><label>{fa?"مقسوم‌علیه":"Divisor"}<select data-testid="division-power" dir="ltr" disabled={disabled} value={power} onChange={event=>{setPower(Number(event.target.value));reset();}}>{Array.from({length:16},(_,n)=><option key={n} value={n}>{2**n} (2^{n})</option>)}</select></label><label>{fa?"عملیات":"Operation"}<select data-testid="division-operation" disabled={disabled} value={op} onChange={event=>{setOp(event.target.value as DivisionOperation);reset();}}>{divisionOperations.map(item=><option key={item} value={item}>{label(item)}</option>)}</select></label><label className="divisionCarry"><input type="checkbox" checked={e===1} data-testid="division-e" disabled={disabled} onChange={event=>{setE(event.target.checked?1:0);reset();}}/>E = {e}</label></div>
  <div className="shiftPresets">{[0,1,0x7fff,0x8000,0xffff,0xa55b].map(value=><button key={value} type="button" disabled={disabled} data-testid={"division-preset-"+hex(value)} aria-pressed={ac===value} onClick={()=>{setInput(hex(value));reset();}}><code>{hex(value)}</code></button>)}</div>
  <label className="divisionPredictToggle"><input type="checkbox" checked={predict} data-testid="division-predict" disabled={disabled} onChange={event=>{setPredict(event.target.checked);reset();}}/>{fa?"پیش‌بینی قبل از مشاهده پاسخ":"Predict before revealing the answer"}</label>
  {!frames&&<p role="status" data-testid="division-invalid">{fa?"یک تا چهار رقم هگزادسیمال وارد کنید.":"Enter one to four hexadecimal digits."}</p>}
  {frames&&current&&last&&result&&experiment&&replay&&<>
   <div className="divisionBits" data-testid="division-input-bits" dir="ltr">{Array.from({length:16},(_,i)=>15-i).map(bit=><button key={bit} type="button" disabled={disabled} data-testid={"division-bit-"+bit} data-part={bit<power?"remainder":"quotient"} aria-label={(fa?"تغییر بیت AC ":"Toggle AC bit ")+bit} aria-pressed={(ac!>>bit&1)===1} onClick={()=>{setInput(hex(ac!^(1<<bit)));reset();}}><small>{bit}</small><code>{ac!>>bit&1}</code></button>)}</div>
   <div className="divisionLegend"><span>{fa?"بیت‌های خارج‌قسمت":"Quotient bits"}</span><span>{fa?"بیت‌های باقیمانده":"Remainder bits"}</span></div>
   {predict&&<form className="shiftPrediction" onSubmit={event=>{event.preventDefault();if(!disabled&&parseShiftHex(guess)!==null){setGraded(true);setStep(0);}}}><strong>{fa?"نتیجه AC و E را پیش‌بینی کنید":"Predict final AC and E"}</strong><div className="shiftExplore"><label>AC<input dir="ltr" data-testid="division-guess" value={guess} disabled={graded||disabled} maxLength={8} onChange={event=>setGuess(event.target.value)}/></label><label>E<select data-testid="division-guess-e" value={guessE} disabled={graded||disabled} onChange={event=>setGuessE(Number(event.target.value))}><option value={0}>0</option><option value={1}>1</option></select></label></div><div className="shiftActions"><button type="submit" data-testid="division-grade" disabled={graded||disabled||parseShiftHex(guess)===null}>{fa?"بررسی پاسخ":"Check answer"}</button>{graded&&<button type="button" data-testid="division-retry" disabled={disabled} onClick={reset}>{fa?"تلاش دوباره":"Try again"}</button>}</div>{grade&&<p role="status" data-testid="division-feedback" data-correct={grade.acCorrect&&grade.eCorrect}>{grade.acCorrect&&grade.eCorrect?(fa?"هر دو درست است.":"Both correct."):(fa?"AC و E را جداگانه بررسی کنید.":"Review AC and E separately.")} <b dir="ltr">AC {grade.acCorrect?"✓":"×"} · E {grade.eCorrect?"✓":"×"}</b></p>}</form>}
   {!hidden&&<>
    <div className="divisionEquation" data-testid="division-equation" dir="ltr">{ac} = {result.divisor} × {result.quotient} + {result.remainder}</div>
    <div className="shiftCompare" data-testid="division-comparison"><table><thead><tr><th>{fa?"عملیات":"Operation"}</th><th dir="ltr">AC (Hex)</th><th dir="ltr">AC (Dec)</th><th dir="ltr">E</th></tr></thead><tbody>{divisionOperations.map(item=><tr key={item} data-selected={item===op} data-testid={"division-compare-"+item}><td>{label(item)}</td><td dir="ltr">{hex(result[item])}</td><td dir="ltr">{result[item]}</td><td dir="ltr">{item==="quotient"?result.quotientE:result.remainderE}</td></tr>)}</tbody></table><p className="hint" data-testid="division-e-note">{power===0?(fa?"تقسیم بر یک AC را حفظ می‌کند؛ باقیمانده صفر است؛ E در هر دو توالی حفظ می‌شود.":"Division by one preserves AC; remainder is zero; both sequences preserve E."):(fa?"در تقسیم، E آخرین بیت کم‌ارزش خارج‌شده است؛ در باقیمانده، E صفر می‌شود.":"For quotient, E receives the final discarded low bit; for remainder, E is cleared.")}</p></div>
    <div className="shiftSummary"><div><small>{fa?"گام فعلی":"Current step"}</small><strong data-testid="division-current" dir="ltr">{hex(current.ac)} · E={current.e}</strong></div><div><small>{fa?"نتیجه نهایی":"Final result"}</small><strong data-testid="division-final" dir="ltr">{hex(last.ac)} · E={last.e}</strong></div></div>
    <div className="divisionStep"><code data-testid="division-step" dir="ltr">{position}/{frames.length-1} · {current.op??"START"}</code><span>{current.op==="CLE"?(fa?"صفر کردن E":"Clear E"):current.op==="CIL"?(fa?"حذف بیت‌های بالا با چرخش چپ پس از CLE":"Discard high bits by left rotation after CLE"):current.op==="CIR"?(fa?"چرخش راست پس از CLE":"Right rotation after CLE"):current.op==="CLA"?(fa?"صفر کردن AC بدون تغییر E":"Clear AC without changing E"):current.op==="CMA"?(fa?"متمم AC؛ دو بار متمم همانی است.":"Complement AC; twice is identity."):""}</span></div>
    <input type="range" dir="ltr" aria-label={fa?"گام اجرا":"Execution step"} data-testid="division-step-range" min={0} max={frames.length-1} value={position} onChange={event=>setStep(Number(event.target.value))}/>
    <div className="shiftActions"><button type="button" data-testid="division-first" disabled={position===0} onClick={()=>setStep(0)}>{fa?"ابتدا":"First"}</button><button type="button" data-testid="division-prev" disabled={position===0} onClick={()=>setStep(position-1)}>{fa?"قبلی":"Previous"}</button><button type="button" data-testid="division-next" disabled={position===frames.length-1} onClick={()=>setStep(position+1)}>{fa?"بعدی":"Next"}</button><button type="button" data-testid="division-last" disabled={position===frames.length-1} onClick={()=>setStep(frames.length-1)}>{fa?"نتیجه":"Last"}</button></div>
    <div className="shiftNative"><button type="button" data-testid="division-native-verify" disabled={!native||disabled||busy} onClick={()=>void verify()}>{fa?"تطبیق با موتور بومی":"Verify with native engine"}</button><p className="hint">{native?(fa?"تبدیل واقعی و بررسی مرزهای دستور بدون تغییر پیش‌نویس پردازنده.":"Real translation and independent instruction-boundary checks, without changing your CPU draft."):(fa?"تطبیق در برنامه نصب‌شده در دسترس است.":"Verification is available in the installed app.")}</p><p role="status" data-testid="division-native-status" data-status={status}>{status==="running"?(fa?"در حال تطبیق…":"Verifying…"):busy?(fa?"در حال پایان بررسی قبلی…":"Finishing previous verification…"):status==="match"?(fa?"همه مرزهای دستور منطبق‌اند.":"All instruction boundaries match."):status==="mismatch"?(fa?"عدم تطابق؛ انتقال غیرفعال است.":"Mismatch; transfer disabled."):status==="error"?(fa?"اجرای بومی موفق نبود.":"Native execution failed."):""}</p></div>
    <details className="shiftReplay" data-testid="division-replay"><summary>{fa?"برنامه قابل اجرای آزمایش":"Reproduce in Basic Computer"}</summary><p className="hint">{fa?"چرخه‌های مورد انتظار (سقف ۵۱۲): ":"Expected clocks (limit 512): "}<b dir="ltr" data-testid="division-clocks">{experiment.boundaries.at(-1)!.clock}</b></p><pre dir="ltr" data-testid="division-replay-program" tabIndex={0}>{replay}</pre><CopyTranslation id="division" lang={lang} active={active} content={replay} disabled={blocked||busy} annotated={true}/><div className="shiftActions"><button type="button" data-testid="division-load-rtl" disabled={disabled||busy} onClick={()=>onLoadRtl(experiment.rtl)}>{fa?"بارگذاری RTL آزمایش":"Load experiment RTL"}</button><button type="button" className="primary" data-testid="division-send-cpu" disabled={!native||disabled||busy||status!=="match"} onClick={()=>{if(!disabled&&!busy&&native&&status==="match")onSendProgram(replay);}}>{fa?"انتقال برنامه تأییدشده":"Send verified program"}</button></div><p className="hint">{fa?"تأیید جایگزینی پیش‌نویس و هشدار راهنما حفظ می‌شوند.":"Destination draft confirmation and guided notice are preserved."}</p></details>
   </>}
  </>}
 </section>;
}
