import {useState,useMemo,useRef,useEffect} from "react";
import {native,traceShiftProgram} from "./model";
import {translate} from "./rtl";
import {CopyTranslation} from "./CopyTranslation";
import {shiftComparison,shiftPrediction,shiftExperiment,verifyShiftExecution,shiftDirections,shiftReplayProgram} from "./shift-experiment.js";
import {shiftLessonTrace,parseShiftHex,isCarryRotation} from "./shift-lesson.js";
import type {ShiftLesson,ShiftFrame,ShiftDirection} from "./shift-lesson.js";
import "./shift-lesson.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(4,"0");
export function ShiftLessonPreview({lang,lesson,active,blocked,onLoadRtl,onSendProgram}:{lang:"en"|"fa";lesson:ShiftLesson;active:boolean;blocked:boolean;onLoadRtl:(source:string)=>void;onSendProgram:(program:string)=>void}){
 const fa=lang==="fa",[input,setInput]=useState("A003"),[initialE,setInitialE]=useState(1),[step,setStep]=useState(0);
 const [direction,setDirection]=useState<ShiftDirection>(lesson.direction),[count,setCount]=useState(lesson.count);
 const [explore,setExplore]=useState(false),[predict,setPredict]=useState(false),[guess,setGuess]=useState(""),[guessE,setGuessE]=useState(0),[graded,setGraded]=useState(false);
 const [nativeStatus,setNativeStatus]=useState<"idle"|"running"|"match"|"mismatch"|"error">("idle"),[verified,setVerified]=useState<{clocks:number;executed:number;ac:number;e:number}|null>(null);
 const generation=useRef(0),flight=useRef(false);
 const [nativeBusy,setNativeBusy]=useState(false);
 useEffect(()=>()=>{generation.current++;},[]);
 const activeDirection=explore?direction:lesson.direction,activeCount=explore?count:lesson.count;
 const ac=parseShiftHex(input);
 const frames=useMemo(()=>ac===null?null:shiftLessonTrace(ac,initialE,activeDirection,activeCount),[ac,initialE,activeDirection,activeCount]);
 const comparison=useMemo(()=>ac===null?null:shiftComparison(ac,initialE,activeCount),[ac,initialE,activeCount]);
 const experiment=useMemo(()=>ac===null?null:shiftExperiment(ac,initialE,activeDirection,activeCount),[ac,initialE,activeDirection,activeCount]);
 const replay=useMemo(()=>shiftReplayProgram(experiment,lang),[experiment,lang]);
 const grade=graded&&ac!==null?shiftPrediction(ac,initialE,activeDirection,activeCount,guess,guessE):null;
 const hidden=predict&&!graded;
 function invalidate(){generation.current++;setNativeStatus("idle");setVerified(null);setGraded(false);setGuess("");setGuessE(0);setStep(0);}
 async function verifyNative(){
  if(!native||!experiment||hidden||flight.current||!active||blocked)return;
  flight.current=true;setNativeBusy(true);const ticket=++generation.current;setNativeStatus("running");setVerified(null);
  try{
   const translation=await translate(experiment.rtl,"guided");
   if(ticket!==generation.current)return;
   // Do not execute arbitrary or altered translator output. The known
   // generated program must match the validated translated block bytewise.
   if(translation.assembly!==experiment.assembly||translation.guidance!==experiment.guidance){setNativeStatus("mismatch");return;}
   const trace=await traceShiftProgram(experiment.program);
   if(ticket!==generation.current)return;
   const result=verifyShiftExecution(experiment,translation,trace);
   setVerified(result);setNativeStatus(result?"match":"mismatch");
  }catch{if(ticket===generation.current)setNativeStatus("error");}
  finally{flight.current=false;setNativeBusy(false);}
 }
 const directionLabel=(d:ShiftDirection)=>d==="left"?(fa?"منطقی چپ":"Logical left"):d==="right"?(fa?"منطقی راست":"Logical right"):d==="arithmetic"?(fa?"حسابی راست":"Arithmetic right"):d==="rotate-left"?(fa?"چرخش چپ همراه E":"Rotate left through E"):(fa?"چرخش راست همراه E":"Rotate right through E");
 const last=frames?frames.length-1:0,position=Math.min(step,last);
 const current=frames?.[position],previous=frames?.[Math.max(0,position-1)],final=frames?.[last];
 const arithmetic=activeDirection==="arithmetic",rotation=isCarryRotation(activeDirection);
 const signed=(n:number)=>n>=32768?n-65536:n;
 const opNote=(op:ShiftFrame["op"])=>op==="SPA"?(current&&!(current.ac&0x8000)?(fa?"علامت صفر است؛ CME اجرا نمی‌شود.":"Sign is zero; CME is skipped."):(fa?"علامت یک است؛ CME اجرا می‌شود.":"Sign is one; CME is executed.")):op==="CME"?(fa?"علامت یک در E قرار می‌گیرد.":"E is complemented to one, copying the sign."):op==="CLE"?(fa?"E صفر می‌شود؛ AC ثابت می‌ماند.":"E is cleared; AC is unchanged."):(op==="CIL"||op==="CIR")&&rotation?(fa?"حلقه ۱۷ بیتی E:AC می‌چرخد؛ بیت قبلی E دوباره وارد AC می‌شود.":"Rotate the full 17-bit E:AC ring; the old E re-enters AC."):op==="CIL"?(fa?"چرخش چپ E:AC؛ چون E صفر بود، صفر وارد AC می‌شود.":"Rotate E:AC left; the cleared E inserts zero."):op==="CIR"?(arithmetic?(fa?"چرخش راست؛ علامت از E وارد AC می‌شود.":"Rotate right; E inserts the sign bit."):(fa?"چرخش راست E:AC؛ چون E صفر بود، صفر وارد AC می‌شود.":"Rotate E:AC right; the cleared E inserts zero.")):op==="CMA"?(fa?"هر ۱۶ بیت AC معکوس می‌شوند؛ E ثابت است.":"All 16 AC bits are complemented; E is unchanged."):(fa?"وضعیت اولیه":"Initial state");
 function applyInitial(word:number,carry:number){setInput(hex(word));setInitialE(carry);invalidate();}
 const editable=active&&!blocked&&position===0;
 function bitrow(value:ShiftFrame,compare?:ShiftFrame){
  return <div className="shiftBits" dir="ltr">
   <div className="shiftCarry"><small>E</small>{editable?<button type="button" className="shiftBitButton" data-testid="shift-toggle-e" aria-label={fa?"تغییر بیت E":"Toggle bit E"} aria-pressed={value.e===1} onClick={()=>applyInitial(value.ac,value.e^1)}><code data-changed={false}>{value.e}</code></button>:<code data-changed={compare?value.e!==compare.e:false}>{value.e}</code>}</div>
   <div className="shiftAcBits">{Array.from({length:16},(_,i)=>15-i).map(bit=><div key={bit}><small>{bit}</small>{editable?<button type="button" className="shiftBitButton" data-testid={"shift-toggle-bit-"+bit} aria-label={(fa?"تغییر بیت AC ":"Toggle AC bit ")+bit} aria-pressed={(value.ac>>bit&1)===1} onClick={()=>applyInitial(value.ac^(1<<bit),value.e)}><code data-changed={false}>{value.ac>>bit&1}</code></button>:<code data-changed={compare?((value.ac^compare.ac)>>bit&1)!==0:false}>{value.ac>>bit&1}</code>}</div>)}</div>
  </div>;
 }
 return <section className="shiftLesson" data-testid="shift-lesson">
  <header><h4>{rotation?(fa?"آزمایشگاه چرخش ۱۷ بیتی":"17-bit carry rotation lab"):arithmetic?(fa?"آزمایشگاه شیفت حسابی راست":"Arithmetic right shift mini-lab"):(fa?"آزمایشگاه کوچک شیفت منطقی":"Logical shift mini-lab")}</h4><span className="chip" dir="ltr">{activeDirection==="rotate-left"?"RCL":activeDirection==="rotate-right"?"RCR":arithmetic?"ASR":activeDirection==="left"?"<<":">>"} {activeCount}</span></header>
  <p className="hint">{fa?"مدل آموزشی محلیِ وضعیت داده؛ نه اجرای موتور بومی، چرخه ساعت یا زمان‌بندی پردازنده.":"Local data-state teaching model; not native engine execution, clock cycles or CPU timing."}</p>
  <div className="shiftInputs"><label>{fa?"AC اولیه (هگزادسیمال)":"Initial AC (hex)"}<input data-testid="shift-initial-ac" dir="ltr" spellCheck={false} autoComplete="off" maxLength={8} value={input} aria-invalid={ac===null} onChange={e=>{setInput(e.target.value);invalidate();}}/></label><label className="shiftInitialE"><input type="checkbox" data-testid="shift-initial-e" checked={initialE===1} onChange={e=>{setInitialE(e.target.checked?1:0);invalidate();}}/>E = {initialE}</label></div>
  <div className="shiftPresets" role="group" aria-label={fa?"ورودی‌های نمونه":"Input presets"}>
   {([{word:0,carry:0,en:"Zero",fa:"صفر"},{word:0x7fff,carry:0,en:"Max signed",fa:"بیشینه مثبت"},{word:0x8000,carry:0,en:"Min signed",fa:"کمینه منفی"},{word:0xffff,carry:1,en:"All ones",fa:"همه یک"},{word:0xa003,carry:1,en:"Reset example",fa:"ورودی مثال"}]).map(p=><button type="button" key={p.word} data-testid={"shift-preset-"+hex(p.word)} aria-pressed={ac===p.word&&initialE===p.carry} disabled={!active||blocked} onClick={()=>applyInitial(p.word,p.carry)}>{p[lang]} <code dir="ltr">{hex(p.word)}</code></button>)}
  </div>
  <div className="shiftOptions">
   <label><input type="checkbox" checked={explore} data-testid="shift-explore" onChange={e=>{setExplore(e.target.checked);setDirection(lesson.direction);setCount(lesson.count);invalidate();}}/>{fa?"آزمایش آزاد":"Explore other shifts"}</label>
   <label><input type="checkbox" checked={predict} data-testid="shift-predict" onChange={e=>{setPredict(e.target.checked);invalidate();}}/>{fa?"پیش‌بینی قبل از پاسخ":"Predict before reveal"}</label>
  </div>
  {explore&&<div className="shiftExplore"><label>{fa?"نوع شیفت":"Shift type"}<select data-testid="shift-direction" value={direction} onChange={e=>{const next=e.target.value as ShiftDirection;setDirection(next);if(!isCarryRotation(next)&&count===17)setCount(16);invalidate();}}>{shiftDirections.map(d=><option key={d} value={d}>{directionLabel(d)}</option>)}</select></label><label>{fa?"تعداد شیفت":"Shift count"}<select data-testid="shift-count" dir="ltr" value={count} onChange={e=>{setCount(Number(e.target.value));invalidate();}}>{Array.from({length:isCarryRotation(direction)?18:17},(_,n)=><option key={n}>{n}</option>)}</select></label><code dir="ltr" data-testid="shift-explore-rtl">{experiment?.rtl??"—"}</code><p className="hint">{fa?"این آزمایش مستقل از مثال ثابت بالا است و متن ویرایشگر را تغییر نمی‌دهد.":"This experiment is independent of the fixed example above and does not change the editor."}</p></div>}
  {predict&&frames&&<form className="shiftPrediction" onSubmit={e=>{e.preventDefault();if(parseShiftHex(guess)!==null){setGraded(true);setStep(0);}}}><strong>{fa?"AC و E نهایی را پیش‌بینی کنید":"Predict final AC and E"}</strong><div className="shiftExplore"><label>{fa?"AC نهایی (هگز)":"Final AC (hex)"}<input dir="ltr" data-testid="shift-guess-ac" value={guess} maxLength={8} disabled={graded} onChange={e=>setGuess(e.target.value)}/></label><label>E<select dir="ltr" data-testid="shift-guess-e" value={guessE} disabled={graded} onChange={e=>setGuessE(Number(e.target.value))}><option value={0}>0</option><option value={1}>1</option></select></label></div><div className="shiftActions"><button type="submit" data-testid="shift-grade" disabled={graded||parseShiftHex(guess)===null}>{fa?"بررسی پاسخ":"Check prediction"}</button>{graded&&<button type="button" data-testid="shift-retry" onClick={invalidate}>{fa?"تلاش دوباره":"Try again"}</button>}</div>{grade&&<p role="status" data-testid="shift-feedback" data-correct={grade.acCorrect&&grade.eCorrect}>{grade.acCorrect&&grade.eCorrect?(fa?"هر دو پاسخ درست است.":"Both values are correct."):(fa?"پاسخ کامل نیست؛ نتیجه AC و مقدار E را جداگانه بررسی کنید.":"Not quite: check the resulting word and E separately.")} <span dir="ltr">AC {grade.acCorrect?"✓":"×"} · E {grade.eCorrect?"✓":"×"}</span></p>}</form>}
  {!frames&&<p role="status" className="hint" data-testid="shift-invalid">{fa?"یک تا چهار رقم هگزادسیمال وارد کنید.":"Enter one to four hexadecimal digits."}</p>}
  {current&&previous&&final&&<>
   <div className="shiftSummary"><div><small>{fa?"وضعیت فعلی":"Current state"}</small><strong dir="ltr" data-testid="shift-current">{hex(current.ac)} · E={current.e}</strong></div><div><small>{fa?"نتیجه پس از همه دستورها":"Final result"}</small>{hidden?<strong data-testid="shift-hidden">{fa?"پس از پیش‌بینی":"After prediction"}</strong>:<strong dir="ltr" data-testid="shift-final">{hex(final.ac)} · E={final.e}</strong>}</div></div>
   {!hidden&&arithmetic&&<p className="hint" data-testid="shift-signed-values" dir="ltr">{signed(ac!)} → {signed(final.ac)} ({fa?"مکمل دو":"two’s complement"})</p>}
   <p className="hint" data-testid="shift-bit-edit-hint">{editable?(fa?"برای تغییر ورودی، روی هر بیت کلیک کنید یا با Tab و Space آن را تغییر دهید.":"Click any bit, or use Tab and Space, to edit the input."):(fa?"نمایش فقط‌خواندنیِ گام اجرا؛ برای تغییر بیت‌ها به ابتدا بروید.":"Read-only execution step; return to First to edit bits.")}</p>
   <div className="shiftBitFrame" data-testid="shift-bit-frame">{bitrow(current,position>0?previous:undefined)}</div>
   {!hidden&&<><div className="shiftStep" role="status"><code dir="ltr" data-testid="shift-step-label">{position}/{last} · {current.op??"START"}</code><span>{opNote(current.op)}</span></div>
   <input type="range" dir="ltr" data-testid="shift-step-range" aria-label={fa?"گام دستور اجراشده":"Executed instruction step"} min={0} max={last} step={1} value={position} onChange={e=>setStep(Number(e.target.value))}/>
   <div className="shiftActions"><button type="button" disabled={position===0} data-testid="shift-reset" onClick={()=>setStep(0)}>{fa?"ابتدا":"First"}</button><button type="button" disabled={position===0} data-testid="shift-prev" onClick={()=>setStep(position-1)}>{fa?"قبلی":"Previous"}</button><button type="button" disabled={position===last} data-testid="shift-next" onClick={()=>setStep(position+1)}>{fa?"بعدی":"Next"}</button><button type="button" disabled={position===last} data-testid="shift-last" onClick={()=>setStep(last)}>{fa?"نتیجه":"Result"}</button></div>
   {comparison&&<div className="shiftCompare" data-testid="shift-comparison"><strong>{fa?"مقایسه شیفت و چرخش با ورودی یکسان":"Compare shifts and rotations on the same input"}</strong><table><thead><tr><th>{fa?"عملیات":"Operation"}</th><th dir="ltr">AC</th><th dir="ltr">E</th></tr></thead><tbody>{comparison.map(row=><tr key={row.direction} data-selected={row.direction===activeDirection} data-testid={"shift-compare-"+row.direction}><td>{directionLabel(row.direction)}</td><td dir="ltr">{hex(row.ac)}</td><td dir="ltr">{row.e}</td></tr>)}</tbody></table><p className="hint">{fa?"شیفت حسابی علامت را حفظ می‌کند؛ شیفت منطقی صفر وارد می‌کند؛ چرخش همه بیت‌های AC و E را حفظ می‌کند. تعداد ۱۷ فقط برای چرخش مجاز است.":"Arithmetic right preserves sign; logical shifts insert zero; rotations retain every AC/E bit. Count 17 is only valid for rotations."}</p></div>}
   <div className="shiftNative"><button type="button" data-testid="shift-native-verify" disabled={!native||nativeBusy||!experiment||!active||blocked} onClick={verifyNative}>{fa?"تطبیق با موتور بومی":"Verify with native engine"}</button><p className="hint">{native?(fa?"تبدیل واقعی RTL و رد اجرای مستقل پردازنده، بدون تغییر پروژه یا نشست اشکال‌زدایی.":"Actual RTL translation and a separate CPU trace, without changing your project or debug session."):(fa?"تطبیق بومی در برنامه نصب‌شده در دسترس است.":"Native verification is available in the installed app.")}</p><p role="status" data-testid="shift-native-status" data-status={nativeStatus}>{nativeStatus==="running"?(fa?"در حال تطبیق…":"Verifying…"):nativeBusy?(fa?"در حال پایان دادن به بررسی قبلی…":"Finishing previous verification…"):nativeStatus==="match"&&verified?(fa?"همه مرزهای دستور منطبق‌اند.":"All instruction boundaries match.")+" "+verified.executed+" "+(fa?"دستور شیفت؛ ":"shift instructions; ")+verified.clocks+" "+(fa?"چرخه شامل آماده‌سازی و توقف":"clocks including setup and halt"):nativeStatus==="mismatch"?(fa?"عدم تطابق؛ نتیجه بومی تأیید نشد.":"Mismatch; native result not verified."):nativeStatus==="error"?(fa?"اجرای بومی موفق نبود.":"Native execution failed."):""}</p></div>
   {experiment&&replay&&<details className="shiftReplay" data-testid="shift-replay">
    <summary>{fa?"برنامه قابل اجرای آزمایش":"Reproduce in Basic Computer"}</summary>
    <p className="hint">{fa?"این برنامه مستقل است؛ مقدار اولیه را از حافظه می‌خواند، E را آماده می‌کند و پس از شیفت متوقف می‌شود. برای اجرای کامل سقف چرخه را ۵۱۲ بگذارید.":"This standalone program loads the initial word, prepares E, performs the shift and halts. Set the trace limit to 512 for complete replay."}</p>
    <div className="shiftReplayMeta"><span data-testid="shift-expected-clocks">{fa?"چرخه‌های مورد انتظار":"Expected clocks"}: <b dir="ltr">{experiment.boundaries.at(-1)!.clock}</b></span><span data-testid="shift-replay-provenance">{nativeStatus==="match"?(fa?"بدنه با اجرای بومی تطبیق داده شد.":"Body matched native execution."):(fa?"بدنه تولیدشده؛ هنوز تطبیق بومی نشده است.":"Generated body; native match not established.")}</span></div>
    <pre dir="ltr" data-testid="shift-replay-program" tabIndex={0}>{replay}</pre>
    <CopyTranslation id="shift" lang={lang} active={active} content={replay} disabled={blocked||nativeBusy} annotated={true}/>
    <div className="shiftActions">
     <button type="button" data-testid="shift-load-rtl" disabled={!active||blocked||nativeBusy} onClick={()=>{if(active&&!blocked&&!nativeBusy)onLoadRtl(experiment.rtl);}}>{fa?"بارگذاری RTL آزمایش":"Load experiment RTL"}</button>
     <button type="button" className="primary" data-testid="shift-send-cpu" disabled={!active||blocked||nativeBusy||!native||nativeStatus!=="match"} onClick={()=>{if(active&&!blocked&&!nativeBusy&&native&&nativeStatus==="match")onSendProgram(replay);}}>{fa?"انتقال برنامه تأییدشده به پردازنده":"Send verified program to CPU"}</button>
    </div>
    <p className="hint">{fa?"انتقال فقط پس از تطبیق بومی فعال است. جایگزینی پیش‌نویس در مقصد نیاز به تأیید شما دارد؛ هشدار راهنما نیز همراه برنامه منتقل می‌شود.":"Transfer requires a native match. The destination asks before replacing your draft; guided-sequence notices travel with the program."}</p>
   </details>}
   </>}
  </>}
 </section>;
}
