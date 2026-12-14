import {useEffect,useMemo,useRef,useState} from "react";
import {native,traceShiftProgram} from "./model";
import {translate} from "./rtl";
import {CopyTranslation} from "./CopyTranslation";
import {parseShiftHex} from "./shift-lesson.js";
import {verifyShiftExecution} from "./shift-experiment.js";
import {maskComparison,maskExperiment,maskPrediction,maskReplay,maskTrace,maskOperations} from "./mask-experiment.js";
import type {MaskLesson,MaskOperation} from "./mask-experiment.js";
import "./shift-lesson.css";
import "./mask-lesson.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");

export function MaskLessonPreview({lang,lesson,active,blocked,onLoadRtl,onSendProgram}:{lang:"en"|"fa";lesson:MaskLesson;active:boolean;blocked:boolean;onLoadRtl:(source:string)=>void;onSendProgram:(program:string)=>void}){
 const fa=lang==="fa",[input,setInput]=useState("A55A"),[maskInput,setMask]=useState(hex(lesson.mask)),[e,setE]=useState(1),[op,setOp]=useState<MaskOperation>(lesson.op),[step,setStep]=useState(0);
 const [predict,setPredict]=useState(false),[graded,setGraded]=useState(false),[guess,setGuess]=useState(""),[guessE,setGuessE]=useState(0);
 const [status,setStatus]=useState<"idle"|"running"|"match"|"mismatch"|"error">("idle"),[busy,setBusy]=useState(false);
 const generation=useRef(0),flight=useRef(false);
 useEffect(()=>()=>{generation.current++;},[]);
 const ac=parseShiftHex(input),mask=parseShiftHex(maskInput);
 const frames=useMemo(()=>ac===null||mask===null?null:maskTrace(ac,e,mask,op),[ac,e,mask,op]);
 const comparison=useMemo(()=>ac===null||mask===null?null:maskComparison(ac,e,mask),[ac,e,mask]);
 const experiment=useMemo(()=>ac===null||mask===null?null:maskExperiment(ac,e,mask,op),[ac,e,mask,op]);
 const replay=useMemo(()=>maskReplay(experiment,lang),[experiment,lang]);
 const position=Math.min(step,(frames?.length??1)-1),current=frames?.[position],last=frames?.at(-1),hidden=predict&&!graded;
 const grade=graded&&ac!==null&&mask!==null?maskPrediction(ac,e,mask,op,guess,guessE):null;
 const disabled=!active||blocked;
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
 function bits(value:number,kind:"input"|"mask"|"output"){
  return <div className="maskBitRow" dir="ltr">{Array.from({length:16},(_,i)=>15-i).map(bit=>{
   const set=(value>>bit&1)===1;
   const content=<><small>{bit}</small><code>{set?1:0}</code></>;
   return kind==="output"?<div key={bit} data-changed={ac!==null&&((ac^value)>>bit&1)!==0}>{content}</div>:<button key={bit} type="button" disabled={disabled} data-testid={"mask-"+kind+"-bit-"+bit} aria-label={(kind==="input"?(fa?"بیت ورودی AC ":"Input AC bit "):(fa?"بیت ماسک ":"Mask bit "))+bit} aria-pressed={set} onClick={()=>{(kind==="input"?setInput:setMask)(hex(value^(1<<bit)));reset();}}>{content}</button>;
  })}</div>;
 }
 const label=(operation:MaskOperation)=>operation.toUpperCase();
 return <section className="shiftLesson maskLesson" data-testid="mask-lesson">
  <header><h4>{fa?"آزمایشگاه ماسک‌های بیتی":"Bitwise mask laboratory"}</h4><span className="chip">{label(op)}</span></header>
  <p className="hint">{fa?"مدل آموزشی محلی؛ E فقط در پایان توالی به مقدار اولیه بازمی‌گردد.":"Local teaching model; E returns to its initial value only at sequence completion."}</p>
  <div className="shiftExplore"><label>{fa?"AC اولیه (هگز)":"Initial AC (hex)"}<input data-testid="mask-ac" value={input} dir="ltr" spellCheck={false} aria-invalid={ac===null} maxLength={8} onChange={event=>{setInput(event.target.value);reset();}}/></label><label>{fa?"ماسک (هگز)":"Mask (hex)"}<input data-testid="mask-value" value={maskInput} dir="ltr" spellCheck={false} aria-invalid={mask===null} maxLength={8} onChange={event=>{setMask(event.target.value);reset();}}/></label><label>{fa?"عملیات":"Operation"}<select data-testid="mask-operation" value={op} onChange={event=>{setOp(event.target.value as MaskOperation);reset();}}>{maskOperations.map(item=><option key={item} value={item}>{label(item)}</option>)}</select></label><label className="maskCarry"><input type="checkbox" checked={e===1} data-testid="mask-e" onChange={event=>{setE(event.target.checked?1:0);reset();}}/>E = {e}</label></div>
  <div className="shiftPresets">{[0,0xffff,0x00ff,0xff00,0xaaaa,0x5555].map(value=><button key={value} type="button" disabled={disabled} data-testid={"mask-preset-"+hex(value)} aria-pressed={mask===value} onClick={()=>{setMask(hex(value));reset();}}><code>{hex(value)}</code></button>)}</div>
  <label className="maskPredictToggle"><input type="checkbox" checked={predict} data-testid="mask-predict" onChange={event=>{setPredict(event.target.checked);reset();}}/>{fa?"پیش‌بینی قبل از مشاهده پاسخ":"Predict before revealing the answer"}</label>
  {!frames&&<p role="status" data-testid="mask-invalid">{fa?"برای هر مقدار یک تا چهار رقم هگزادسیمال وارد کنید.":"Enter one to four hexadecimal digits for each value."}</p>}
  {frames&&current&&last&&experiment&&comparison&&replay&&<>
   <div className="maskBitGrid"><span>AC</span><div className="shiftBitFrame">{bits(ac!,"input")}</div><span>{fa?"ماسک":"Mask"}</span><div className="shiftBitFrame">{bits(mask!,"mask")}</div>
    {!hidden&&<><span>{fa?"نتیجه":"Result"}</span><div className="shiftBitFrame" data-testid="mask-output-bits">{bits(last.ac,"output")}</div></>}</div>
   {predict&&<form className="shiftPrediction" onSubmit={event=>{event.preventDefault();if(parseShiftHex(guess)!==null){setGraded(true);setStep(0);}}}><strong>{fa?"نتیجه AC و E را پیش‌بینی کنید":"Predict final AC and E"}</strong><div className="shiftExplore"><label>AC<input dir="ltr" data-testid="mask-guess" value={guess} disabled={graded} maxLength={8} onChange={event=>setGuess(event.target.value)}/></label><label>E<select data-testid="mask-guess-e" value={guessE} disabled={graded} onChange={event=>setGuessE(Number(event.target.value))}><option value={0}>0</option><option value={1}>1</option></select></label></div><div className="shiftActions"><button type="submit" data-testid="mask-grade" disabled={graded||parseShiftHex(guess)===null}>{fa?"بررسی پاسخ":"Check answer"}</button>{graded&&<button type="button" data-testid="mask-retry" onClick={reset}>{fa?"تلاش دوباره":"Try again"}</button>}</div>{grade&&<p role="status" data-testid="mask-feedback" data-correct={grade.acCorrect&&grade.eCorrect}>{grade.acCorrect&&grade.eCorrect?(fa?"هر دو درست است.":"Both correct."):(fa?"AC و E را جداگانه بررسی کنید.":"Review AC and E independently.")} <b dir="ltr">AC {grade.acCorrect?"✓":"×"} · E {grade.eCorrect?"✓":"×"}</b></p>}</form>}
   {!hidden&&<>
    <div className="shiftSummary"><div><small>{fa?"گام فعلی":"Current step"}</small><strong dir="ltr" data-testid="mask-current">{hex(current.ac)} · E={current.e}</strong></div><div><small>{fa?"نتیجه نهایی":"Final result"}</small><strong dir="ltr" data-testid="mask-final">{hex(last.ac)} · E={last.e}</strong></div></div>
    <div className="maskStep"><code dir="ltr" data-testid="mask-step">{position}/{frames.length-1} · {current.op??"START"}</code><span data-testid="mask-origin">{current.originE===-1?(fa?"E اولیه در جای خود است.":"Original E is in its own position."):(fa?"بیت اولیه AC در E: ":"Original AC bit now in E: ")+current.originE}</span><span>{current.op==="CLE"?(fa?"صفر کردن بیت در E":"Clear the bit in E"):current.op==="CME"?(fa?"متمم بیت در E":"Complement the bit in E"):current.op==="CIR"?(fa?"چرخش راست حلقه ۱۷ بیتی":"Rotate the 17-bit ring right"):""}</span></div>
    <input type="range" dir="ltr" aria-label={fa?"گام اجرا":"Execution step"} data-testid="mask-step-range" min={0} max={frames.length-1} value={position} onChange={event=>setStep(Number(event.target.value))}/>
    <div className="shiftActions"><button type="button" data-testid="mask-first" disabled={position===0} onClick={()=>setStep(0)}>{fa?"ابتدا":"First"}</button><button type="button" data-testid="mask-prev" disabled={position===0} onClick={()=>setStep(position-1)}>{fa?"قبلی":"Previous"}</button><button type="button" data-testid="mask-next" disabled={position===frames.length-1} onClick={()=>setStep(position+1)}>{fa?"بعدی":"Next"}</button><button type="button" data-testid="mask-last" disabled={position===frames.length-1} onClick={()=>setStep(frames.length-1)}>{fa?"نتیجه":"Last"}</button></div>
    <div className="shiftCompare" data-testid="mask-comparison"><strong>{fa?"مقایسه سه عملیات":"Compare three operations"}</strong><table><thead><tr><th>{fa?"عملیات":"Operation"}</th><th dir="ltr">AC</th><th dir="ltr">E</th></tr></thead><tbody>{comparison.map(row=><tr key={row.op} data-selected={row.op===op} data-testid={"mask-compare-"+row.op}><td>{label(row.op)}</td><td dir="ltr">{hex(row.ac)}</td><td dir="ltr">{row.e}</td></tr>)}</tbody></table></div>
    <div className="shiftNative"><button type="button" data-testid="mask-native-verify" disabled={!native||disabled||busy} onClick={()=>void verify()}>{fa?"تطبیق با موتور بومی":"Verify with native engine"}</button><p className="hint">{native?(fa?"تبدیل واقعی و بررسی مستقل مرزهای دستور؛ بدون تغییر پیش‌نویس پردازنده.":"Real translation and independent instruction-boundary checks, without changing your CPU draft."):(fa?"تطبیق در برنامه نصب‌شده در دسترس است.":"Verification is available in the installed app.")}</p><p role="status" data-testid="mask-native-status" data-status={status}>{status==="running"?(fa?"در حال تطبیق…":"Verifying…"):busy?(fa?"در حال پایان بررسی قبلی…":"Finishing previous verification…"):status==="match"?(fa?"مرزهای همه دستورها منطبق‌اند.":"All instruction boundaries match."):status==="mismatch"?(fa?"عدم تطابق؛ انتقال غیرفعال است.":"Mismatch; transfer disabled."):status==="error"?(fa?"اجرای بومی موفق نبود.":"Native execution failed."):""}</p></div>
    <details className="shiftReplay" data-testid="mask-replay"><summary>{fa?"برنامه قابل اجرای آزمایش":"Reproduce in Basic Computer"}</summary><p className="hint" data-testid="mask-clocks">{fa?"چرخه‌های مورد انتظار (سقف ۵۱۲): ":"Expected clocks (limit 512): "}<b dir="ltr">{experiment.boundaries.at(-1)!.clock}</b></p><pre dir="ltr" data-testid="mask-replay-program" tabIndex={0}>{replay}</pre><CopyTranslation id="mask" lang={lang} active={active} content={replay} disabled={blocked||busy} annotated={true}/><div className="shiftActions"><button type="button" data-testid="mask-load-rtl" disabled={disabled||busy} onClick={()=>onLoadRtl(experiment.rtl)}>{fa?"بارگذاری RTL آزمایش":"Load experiment RTL"}</button><button type="button" data-testid="mask-send-cpu" className="primary" disabled={!native||disabled||busy||status!=="match"} onClick={()=>{if(!disabled&&!busy&&native&&status==="match")onSendProgram(replay);}}>{fa?"انتقال برنامه تأییدشده":"Send verified program"}</button></div><p className="hint">{fa?"هشدار راهنما و تأیید جایگزینی پیش‌نویس در مقصد حفظ می‌شوند.":"Guided notice and destination draft confirmation are preserved."}</p></details>
   </>}
  </>}
 </section>;
}
