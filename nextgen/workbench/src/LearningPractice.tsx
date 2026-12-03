import {useLayoutEffect,useRef,useState} from "react";
import {CheckCircle2,BookOpen,ArrowRight,RotateCcw} from "lucide-react";
type Lang="en"|"fa";
const questions=[
 {id:"binary",en:"What is 1011 in decimal?",fa:"عدد دودویی 1011 در مبنای ده چه مقداری دارد؟",options:["9","10","11","13"],answer:2,enWhy:"8 + 2 + 1 = 11.",faWhy:"ارزش بیت‌های یک برابر ۸، ۲ و ۱ است؛ مجموع ۱۱."},
 {id:"half",en:"For A=1 and B=1, what is SUM and CARRY?",fa:"در نیم‌جمع‌کننده، اگر A و B هر دو یک باشند، مجموع و نقلی چیست؟",options:["SUM=0, CARRY=0","SUM=0, CARRY=1","SUM=1, CARRY=0","SUM=1, CARRY=1"],answer:1,enWhy:"SUM = A XOR B; CARRY = A AND B.",faWhy:"مجموع از یا انحصاری و نقلی از و منطقی به دست می‌آید."},
 {id:"load",en:"Which Mano instruction represents AC ← M[100]?",fa:"کدام دستور مانو معادل AC ← M[100] است؟",options:["STA 100","ADD 100","LDA 100","AND 100"],answer:2,enWhy:"LDA copies a memory word into AC; STA copies in the opposite direction.",faWhy:"LDA مقدار حافظه را به انباره منتقل می‌کند؛ STA جهت عکس دارد."},
 {id:"carry",en:"AC=FFFF and DR=0001. After ADD, what are AC and E?",fa:"اگر AC=FFFF و DR=0001 باشد، پس از ADD مقدار AC و E چیست؟",options:["AC=0000, E=0","AC=FFFF, E=1","AC=0001, E=0","AC=0000, E=1"],answer:3,enWhy:"The unsigned sum is 10000 hexadecimal. AC keeps 16 low bits; E receives carry.",faWhy:"حاصل بدون علامت 10000 در مبنای شانزده است؛ AC شانزده بیت پایین و E نقلی را می‌گیرد."},
 {id:"edge",en:"A positive-edge D flip-flop has Q=1. CLK stays high while D becomes 0. What is Q?",fa:"فلیپ‌فلاپ D لبه‌بالارونده با Q=1 داریم. CLK یک می‌ماند و D صفر می‌شود. Q چیست؟",options:["0","1","?","2"],answer:1,enWhy:"Without a new rising edge, Q retains its old state.",faWhy:"بدون لبه بالارونده جدید، خروجی وضعیت قبلی را حفظ می‌کند."},
];
const key="mano.learn.foundation.v1";
// Keep an unsaved attempt across workspace changes, but never promise it after reload.
let unsavedProgress:number|null=null;
function loadProgress(){if(unsavedProgress!==null)return unsavedProgress;try{const raw=JSON.parse(localStorage.getItem(key)??"0");return Number.isInteger(raw)?Math.max(0,Math.min(questions.length,raw)):0;}catch{return 0;}}
export function LearningPractice({lang}:{lang:Lang}){
 const fa=lang==="fa";const [progress,setProgress]=useState(loadProgress),[selected,setSelected]=useState<number|null>(null),[checked,setChecked]=useState(false);
 const [saveFailed,setSaveFailed]=useState(()=>unsavedProgress!==null);
 const pendingFocus=useRef<"option"|"action"|null>(null);
 const firstOption=useRef<HTMLButtonElement>(null),action=useRef<HTMLButtonElement>(null);
 const done=progress===questions.length,q=questions[Math.min(progress,questions.length-1)],correct=selected===q.answer;
 useLayoutEffect(()=>{
   const target=pendingFocus.current==="option"?firstOption:pendingFocus.current==="action"?action:null;
   pendingFocus.current=null;
   target?.current?.focus();
 });
 function saveProgress(value:number){
   setProgress(value);
   try{
     localStorage.setItem(key,JSON.stringify(value));
     unsavedProgress=null;
     setSaveFailed(false);
   }catch{
     unsavedProgress=value;
     setSaveFailed(true);
   }
 }
 function retry(){
   pendingFocus.current="option";
   setSelected(null);
   setChecked(false);
 }
 function advance(){
   if(!checked||!correct||done)return;
   const next=progress+1;
   retry();
   if(next===questions.length)pendingFocus.current="action";
   saveProgress(next);
 }
 function reset(){retry();saveProgress(0);}
 return <section className="learningPractice" aria-label={fa?"مسیر تمرین":"Practice path"} data-testid="learn-practice">
 <div className="practiceHeading"><BookOpen size={22}/><div><h2>{fa?"مسیر تمرین · مبانی":"Practice path · Foundations"}</h2><p className="hint">{fa?"پاسخ دهید، توضیح را بخوانید و مرحله بعد را باز کنید.":"Answer, read the explanation, and unlock the next step."}</p></div><span className="grow"/><strong dir="ltr" data-testid="practice-progress">{progress}/{questions.length}</strong></div>
 <progress max={questions.length} value={progress} aria-label={fa?"پیشرفت":"Progress"}/>
 {done?<div className="practiceComplete" role="status"><CheckCircle2 size={26}/><h3>{fa?"تمرین مبانی کامل شد":"Foundations practice completed"}</h3><button ref={action} data-testid="practice-reset" onClick={reset}><RotateCcw size={16}/>{fa?"تمرین دوباره":"Practice again"}</button></div>:<>
 <h3 id="practice-question" data-testid="practice-question">{q[lang]}</h3><div className="practiceOptions" role="group" aria-labelledby="practice-question">{q.options.map((x,i)=><button key={i} ref={i===0?firstOption:undefined} data-testid={"practice-option-"+i} aria-pressed={selected===i} disabled={checked} className={checked&&selected===i?(correct?"practiceCorrect":"practiceWrong"):""} onClick={()=>setSelected(i)} dir="ltr">{x}</button>)}</div>
 {checked&&<div id="practice-feedback" className={"practiceFeedback "+(correct?"practiceCorrect":"practiceWrong")} role="status"><strong>{correct?(fa?"درست است!":"Correct!"):(fa?"این بار درست نبود. دوباره تلاش کنید.":"Not quite. Try again.")}</strong>{correct&&<p>{fa?q.faWhy:q.enWhy}</p>}</div>}
 {!checked?<button className="primary" data-testid="practice-check" disabled={selected===null} onClick={()=>{pendingFocus.current="action";setChecked(true);}}>{fa?"بررسی پاسخ":"Check answer"}</button>:correct?<button className="primary" ref={action} aria-describedby="practice-feedback" data-testid="practice-next" onClick={advance}>{fa?"مرحله بعد":"Next step"}<ArrowRight size={16}/></button>:<button ref={action} aria-describedby="practice-feedback" data-testid="practice-retry" onClick={retry}>{fa?"تلاش دوباره":"Try again"}</button>}
 </>}
 {saveFailed&&<p role="status" data-testid="practice-storage-warning">{fa?"پیشرفت ذخیره نشد. تا وقتی این پنجره باز است، می‌توانید تمرین را ادامه دهید.":"Progress could not be saved. You can keep practicing while this window is open."}</p>}
 <p className="hint">{fa?"این مسیر نمونه‌ای از تمرین مرحله‌ای است، نه دوره کامل کتاب.":"This is a first progressive practice unit, not the full course."}</p></section>;
}
