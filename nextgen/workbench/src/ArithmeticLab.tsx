import {FloatingAluLesson} from "./FloatingAluLesson";
import {useEffect,useRef,useState} from "react";
type Lang="en"|"fa";
type Mode="booth"|"restoring"|"nonrestoring"|"signed_division";
type Width=4|8|12|16;
type Row={cycle:number;operation:string;pair:number|null;before_a:number;before_q:number;before_q_minus_1:number|null;shifted:number|null;trial:number;restored:boolean;a:number;q:number;q_minus_1:number|null};
type Trace={algorithm:Mode;width:Width;operand_a:number;operand_b:number;initial_q:number;steps:Row[];product:number|null;quotient:number|null;remainder:number|null;correction:number;overflow:boolean};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const modes:Record<Mode,[string,string]>={booth:["Booth multiplication","ضرب بوث"],restoring:["Restoring division","تقسیم بازگرداننده"],nonrestoring:["Non-restoring division","تقسیم نابازگرداننده"],signed_division:["Signed division","تقسیم علامت‌دار"]};
const opNames:Record<string,string>={add_m:"A ← A + M",sub_m:"A ← A − M",noop:"A ← A",add_b:"A ← shifted + |B|",sub_b:"A ← shifted − |B|"};
const cases=[{mode:"booth",width:4,left:"8",right:"F",answer:8},{mode:"restoring",width:8,left:"65",right:"7",answer:14,remainder:3},{mode:"nonrestoring",width:8,left:"65",right:"7",answer:14,remainder:3},{mode:"signed_division",width:8,left:"80",right:"FF",answer:128,remainder:0}] as const;
const key="mano.learn.arithmetic.v1";
function saved():number[]{try{const v:unknown=JSON.parse(localStorage.getItem(key)??"[]");return Array.isArray(v)?cases.map((_,i)=>i).filter(i=>v.includes(i)):[];}catch{return [];}}
function parseWord(text:string,width:Width):number|null{
 const s=text.trim();return new RegExp("^[0-9a-f]{1,"+(width/4)+"}$","i").test(s)?Number.parseInt(s,16):null;
}
function signed(n:number,width:Width){return n>=2**(width-1)?n-2**width:n;}
function bits(n:number,width:number){const range=2**width;return ((n%range+range)%range).toString(2).padStart(width,"0");}
function signedPrediction(s:string):number|null{const v=s.trim();if(!/^-?[0-9]{1,10}$/.test(v))return null;const n=Number(v);return Number.isSafeInteger(n)?n:null;}
function validTrace(t:Trace,mode:Mode,width:Width,left:number,right:number){
 const isSigned=mode==="booth"||mode==="signed_division",a=isSigned?signed(left,width):left,b=isSigned?signed(right,width):right;
 if(!t||t.algorithm!==mode||t.width!==width||t.operand_a!==a||t.operand_b!==b||t.initial_q!==(mode==="booth"?right:Math.abs(a))||!Array.isArray(t.steps)||t.steps.length!==width)return false;
 let prevA=0,prevQ=t.initial_q,prev=0;
 for(let i=0;i<width;i++){
  const row=t.steps[i];
  if(!row||row.cycle!==i+1||row.before_a!==prevA||row.before_q!==prevQ||![row.a,row.q,row.trial].every(Number.isSafeInteger)||row.q<0||row.q>=2**width||row.a<-(2**width)||row.a>=2**width||!Object.hasOwn(opNames,row.operation))return false;
  if(mode==="booth"){
   if(row.pair!==(prevQ%2)*2+prev||row.before_q_minus_1!==prev||row.q_minus_1!==prevQ%2||row.shifted!==null||row.restored!==false)return false;
   const bit=prevQ%2,trial=prevA+a*(prev-bit);
   if(row.operation!==(bit===prev?"noop":prev===1?"add_m":"sub_m")||row.trial!==trial||row.a!==Math.floor(trial/2)||row.q!==Math.floor(prevQ/2)+((trial%2+2)%2)*2**(width-1))return false;
   prev=row.q_minus_1;
  }else{
   if(row.pair!==null||row.before_q_minus_1!==null||row.q_minus_1!==null||!Number.isSafeInteger(row.shifted)||typeof row.restored!=="boolean")return false;
   const divisor=Math.abs(b),shifted=2*prevA+Math.floor(prevQ/2**(width-1)),add=mode==="nonrestoring"&&prevA<0;
   const trial=shifted+(add?divisor:-divisor),restore=mode!=="nonrestoring"&&trial<0;
   if(row.shifted!==shifted||row.operation!==(add?"add_b":"sub_b")||row.trial!==trial||row.restored!==restore||row.a!==trial+(restore?divisor:0)||row.q!==(2*prevQ)%2**width+Number(trial>=0))return false;
  }
  prevA=row.a;prevQ=row.q;
 }
 if(mode==="booth")return t.product===a*b&&t.product===prevA*2**width+prevQ&&t.quotient===null&&t.remainder===null&&t.correction===0&&t.overflow===false;
 const quotient=Math.trunc(a/b),remainder=a%b;
 const correction=mode==="nonrestoring"&&prevA<0?Math.abs(b):0;
 return t.product===null&&t.quotient===quotient&&t.remainder===remainder&&prevQ===Math.abs(quotient)&&prevA+correction===Math.abs(remainder)&&t.correction===correction&&t.overflow===(mode==="signed_division"&&(quotient<-(2**(width-1))||quotient>=2**(width-1)));
}
export function ArithmeticLab({lang}:{lang:Lang}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [mode,setMode]=useState<Mode>("booth"),[width,setWidth]=useState<Width>(4),[left,setLeft]=useState("8"),[right,setRight]=useState("F");
 const [result,setResult]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [prediction,setPrediction]=useState(""),[remainder,setRemainder]=useState(""),[checked,setChecked]=useState<boolean|null>(null),[progress,setProgress]=useState(saved),[storageError,setStorageError]=useState(false);
 const revision=useRef(0);const inFlight=useRef(false);
 useEffect(()=>()=>{revision.current++;},[]);
 const a=parseWord(left,width),b=parseWord(right,width),valid=a!==null&&b!==null&&(mode==="booth"||b!==0);
 function reset(){revision.current++;setResult(null);setIndex(0);setChecked(null);setBusy(false);setError(false);setPrediction("");setRemainder("");}
 function load(i:number){const c=cases[i];reset();setMode(c.mode);setWidth(c.width);setLeft(c.left);setRight(c.right);}
 async function run(){
  if(!invoke||!valid||a===null||b===null||busy||inFlight.current)return;
  const id=++revision.current;inFlight.current=true;setBusy(true);setError(false);setResult(null);setIndex(0);setChecked(null);
  try{
   const trace=await invoke<Trace>("trace_arithmetic",{algorithm:mode,width,left:a,right:b});
   if(id!==revision.current)return;
   if(!validTrace(trace,mode,width,a,b))throw Error("Invalid arithmetic trace");
   setResult(trace);
   const p=signedPrediction(prediction),r=signedPrediction(remainder);
   if(p!==null&&(mode==="booth"||r!==null)){
    const correct=p===(mode==="booth"?trace.product:trace.quotient)&&(mode==="booth"||r===trace.remainder);
    setChecked(correct);
    const c=cases.findIndex(c=>c.mode===mode&&c.width===width&&parseWord(c.left,width)===a&&parseWord(c.right,width)===b);
    if(correct&&c>=0){const next=Array.from(new Set([...progress,c])).sort((x,y)=>x-y);setProgress(next);try{localStorage.setItem(key,JSON.stringify(next));setStorageError(false);}catch{setStorageError(true);}}
   }
  }catch{if(id===revision.current)setError(true);}
  finally{inFlight.current=false;if(id===revision.current)setBusy(false);}
 }
 const row=result&&index>0?result.steps[index-1]:null;
 const signedMode=mode==="booth"||mode==="signed_division";
 const final=!!result&&index===width;
 return <><section className="interactiveLesson" data-testid="arithmetic-lab">
  <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱۰ · محاسبات کامپیوتری":"CHAPTER 10 · COMPUTER ARITHMETIC"}</span><h2>{fa?"آزمایشگاه ضرب و تقسیم ثباتی":"Register multiplication & division lab"}</h2><p>{fa?"هدف: ریزمراحل ضرب مکمل دو و تقسیم دودویی، تصمیم هر مرحله، تصحیح باقی‌مانده و سرریز را مشاهده و پیش‌بینی کنید. پیش‌نیاز: مکمل دو و شیفت. این مدل آموزشی مستقل Rust است، نه دستور MUL یا DIV کامپیوتر پایه.":"Objective: inspect and predict two's-complement multiplication, binary division decisions, remainder correction and overflow. Prerequisite: two's complement and shifts. This native Rust teaching model is separate from Basic Computer opcodes."}</p></div><strong dir="ltr" data-testid="arithmetic-progress">{progress.length}/4</strong></div>
  <div className="cpuDebugControls"><label>{fa?"الگوریتم":"Algorithm"}<select data-testid="arithmetic-mode" value={mode} disabled={busy} onChange={e=>{reset();setMode(e.target.value as Mode);}}>{Object.entries(modes).map(([m,title])=><option key={m} value={m}>{title[fa?1:0]}</option>)}</select></label><label>{fa?"عرض کلمه":"Word width"}<select data-testid="arithmetic-width" value={width} disabled={busy} onChange={e=>{reset();setWidth(Number(e.target.value) as Width);}}>{[4,8,12,16].map(n=><option key={n} value={n}>{n} bit</option>)}</select></label>
   <label>{fa?"عملوند اول (هگز)":"First operand (hex)"}<input data-testid="arithmetic-left" dir="ltr" value={left} aria-invalid={a===null} disabled={busy} onChange={e=>{reset();setLeft(e.target.value);}}/></label><label>{fa?"عملوند دوم (هگز)":"Second operand (hex)"}<input data-testid="arithmetic-right" dir="ltr" value={right} aria-invalid={b===null||(mode!=="booth"&&b===0)} disabled={busy} onChange={e=>{reset();setRight(e.target.value);}}/></label>
  </div>
  <p dir="ltr" className="hint" data-testid="arithmetic-interpretation">{a===null?"?":signedMode?signed(a,width):a} {mode==="booth"?"×":"÷"} {b===null?"?":signedMode?signed(b,width):b} · {signedMode?(fa?"علامت‌دار":"signed"):(fa?"بدون علامت":"unsigned")}</p>
  {!valid&&<p role="status">{mode!=="booth"&&b===0?(fa?"تقسیم بر صفر مجاز نیست.":"Division by zero is not allowed."):(fa?"ورودی هگز باید در عرض انتخابی جا شود.":"Hex operands must fit the selected width.")}</p>}
  <p>{mode==="booth"?(fa?"زوج Q₀ و Q₋₁ تعیین می‌کند A با M جمع یا از آن کم شود؛ سپس شیفت حسابی راست انجام می‌شود. A یک بیت اضافی برای کوچک‌ترین عدد علامت‌دار دارد.":"The pair Q₀ and Q₋₁ selects add, subtract or no operation, followed by arithmetic right shift. A has an extra bit for the minimum signed operand."):mode==="nonrestoring"?(fa?"علامت باقی‌مانده قبلی جمع یا تفریق را تعیین می‌کند؛ در پایان، باقی‌مانده منفی یک‌بار تصحیح می‌شود.":"The old remainder sign selects addition or subtraction; correct a negative final remainder once."):(fa?"پس از شیفت، مقسوم‌علیه را کم کنید؛ اگر نتیجه منفی شد، باقی‌مانده را بازگردانید. در تقسیم علامت‌دار ابتدا قدرمطلق‌ها تقسیم می‌شوند.":"Shift, subtract the divisor, and restore if the trial is negative. Signed division first divides the magnitudes.")}</p>
  <div className="seqControls">{cases.map((c,i)=><button key={i} data-testid={"arithmetic-case-"+i} disabled={busy} onClick={()=>load(i)}>{modes[c.mode][fa?1:0]} · {c.left}, {c.right}</button>)}</div>
  <div className="cpuDebugControls"><label>{mode==="booth"?(fa?"پیش‌بینی حاصل ضرب (ده‌دهی)":"Predict product (decimal)"):(fa?"پیش‌بینی خارج قسمت (ده‌دهی)":"Predict quotient (decimal)")}<input data-testid="arithmetic-prediction" dir="ltr" value={prediction} disabled={busy||!!result} onChange={e=>setPrediction(e.target.value)}/></label>{mode!=="booth"&&<label>{fa?"باقی‌مانده (ده‌دهی)":"Remainder (decimal)"}<input data-testid="arithmetic-remainder-prediction" dir="ltr" value={remainder} disabled={busy||!!result} onChange={e=>setRemainder(e.target.value)}/></label>}
  <button className="primary" data-testid="arithmetic-run" disabled={!invoke||!valid||busy||!!result} onClick={()=>void run()}>{busy?(fa?"در حال محاسبه…":"Calculating…"):(fa?"محاسبه با موتور بومی":"Calculate with native engine")}</button><button data-testid="arithmetic-retry" disabled={busy} onClick={reset}>{fa?"تلاش دوباره":"Try again"}</button></div>
  {!invoke&&<p className="hint">{fa?"برای اجرای واقعی، نسخه دسکتاپ لازم است.":"The desktop application is required for native execution."}</p>}
  {error&&<p role="alert" data-testid="arithmetic-error">{fa?"رد محاسبات معتبر دریافت نشد؛ نتیجه جایگزین نمایش داده نمی‌شود.":"No valid arithmetic trace was received; no substitute result is shown."}</p>}
  {result&&<div className="cpuTraceDebugger">
   <div className="seqControls"><button data-testid="arithmetic-first" disabled={index===0} onClick={()=>setIndex(0)}>{fa?"ابتدا":"First"}</button><button data-testid="arithmetic-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبل":"Previous"}</button><span data-testid="arithmetic-clock" dir="ltr">{index} / {width}</span><button data-testid="arithmetic-next" disabled={index===width} onClick={()=>setIndex(i=>i+1)}>{fa?"بعد":"Next"}</button><button data-testid="arithmetic-last" disabled={index===width} onClick={()=>setIndex(width)}>{fa?"پایان":"Last"}</button></div>
   <div className="arithmeticRegisters" dir="ltr"><div><small>A ({width+1} bit)</small><strong data-testid="arithmetic-a-bits">{bits(row?.a??0,width+1)}</strong><small>{row?.a??0}</small></div><div><small>Q ({width} bit)</small><strong data-testid="arithmetic-q-bits">{bits(row?.q??result.initial_q,width)}</strong><small>{row?.q??result.initial_q}</small></div>{mode==="booth"&&<div><small>Q₋₁</small><strong>{row?.q_minus_1??0}</strong></div>}</div>
   {row&&<div className="lessonFeedback" data-testid="arithmetic-step"><strong dir="ltr">{row.pair!==null?bits(row.pair,2)+" · ":""}{opNames[row.operation]}</strong><p dir="ltr">{row.shifted!==null?"shifted = "+row.shifted+" · ":""}{fa?"":"trial = "}{row.trial} · A = {row.a} · Q = {row.q}</p>{row.restored&&<p>{fa?"نتیجه منفی بود؛ باقی‌مانده بازگردانده شد.":"Negative trial: remainder restored."}</p>}</div>}
   <div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"مرحله":"Cycle"}</th><th>{fa?"عملیات":"Operation"}</th><th>A</th><th>Q</th>{mode==="booth"?<th>Q₋₁</th>:<th>{fa?"بازگردانی":"Restore"}</th>}</tr></thead><tbody>{result.steps.map(s=><tr key={s.cycle} data-current={s.cycle===index} data-testid="arithmetic-row"><td><button onClick={()=>setIndex(s.cycle)}>{s.cycle}</button></td><td dir="ltr">{opNames[s.operation]}</td><td dir="ltr">{bits(s.a,width+1)}</td><td dir="ltr">{bits(s.q,width)}</td><td>{mode==="booth"?s.q_minus_1:s.restored?(fa?"بله":"Yes"):"—"}</td></tr>)}</tbody></table></div>
   {final&&<div className="lessonFeedback" role="status" data-testid="arithmetic-result"><strong dir="ltr">{mode==="booth"?"P = "+result.product:"Q = "+result.quotient+" · R = "+result.remainder}</strong>{mode==="booth"&&<p dir="ltr">{bits(result.product!,width*2)}</p>}{result.correction!==0&&<p>{fa?"تصحیح نهایی باقی‌مانده: ":"Final remainder correction: "}<bdi>+{result.correction}</bdi></p>}{mode==="signed_division"&&<p data-testid="arithmetic-overflow">{result.overflow?(fa?"سرریز: خارج قسمت ریاضی در عرض انتخابی جا نمی‌شود؛ مقدار بسته‌بندی نشده است.":"Overflow: mathematical quotient does not fit the selected width; it has not been wrapped."):(fa?"بدون سرریز؛ باقی‌مانده هم‌علامت مقسوم یا صفر است.":"No overflow; remainder has the dividend's sign or is zero.")}</p>}{checked!==null&&<p data-testid="arithmetic-feedback">{checked?(fa?"پیش‌بینی صحیح بود.":"Prediction correct."):(fa?"نتیجه را با پیش‌بینی مقایسه کنید و دوباره تلاش کنید.":"Compare the trace with your prediction and try again.")}</p>}</div>}
  </div>}
  {storageError&&<p role="status">{fa?"پیشرفت ذخیره نشد.":"Progress could not be saved."}</p>}
 </section><FloatingAluLesson lang={lang}/></>;
}
