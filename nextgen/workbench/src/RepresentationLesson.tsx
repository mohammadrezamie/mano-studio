import {useLayoutEffect,useRef,useState} from "react";
import {DataCodeLesson} from "./DataCodeLesson";
import {FixedPointLesson} from "./FixedPointLesson";
import {Binary16Inspector} from "./Binary16Inspector";
import "./data-code-lesson.css";
type Width=8|16;
const questions=[
 {hex:"FF",width:8,choices:["255","−1","127"],answer:1,en:"The sign bit is set: 255 − 256 = −1.",fa:"بیت علامت یک است: ۲۵۵ منهای ۲۵۶ برابر منفی یک می‌شود."},
 {hex:"80",width:8,choices:["128","−127","−128"],answer:2,en:"The smallest signed 8-bit value is −128.",fa:"کوچک‌ترین عدد علامت‌دار هشت بیتی منفی ۱۲۸ است."},
 {hex:"7FFF",width:16,choices:["32767","−1","65535"],answer:0,en:"The sign bit is zero, so the signed and unsigned values agree.",fa:"بیت علامت صفر است؛ پس مقدار علامت‌دار و بدون علامت یکسان است."},
] as const;
const key="mano.learn.representation.v1";
function saved(){try{const n=Number(localStorage.getItem(key));return Number.isInteger(n)&&n>=0&&n<=questions.length?n:0;}catch{return 0;}}
export function RepresentationLesson({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",[width,setWidth]=useState<Width>(8),[word,setWord]=useState(0x80),[guess,setGuess]=useState<"negative"|"nonnegative"|null>(null),[reveal,setReveal]=useState(false),[answers,setAnswers]=useState<(number|null)[]>(questions.map(()=>null)),[submitted,setSubmitted]=useState(false),[best,setBest]=useState(saved);
 const firstChoiceRef=useRef<HTMLButtonElement>(null),scoreRef=useRef<HTMLDivElement>(null),pendingFocus=useRef(false);
 useLayoutEffect(()=>{
   if(!pendingFocus.current)return;
   pendingFocus.current=false;
   (submitted?scoreRef.current:firstChoiceRef.current)?.focus();
 },[submitted]);
 const range=2**width,negative=word>=range/2,signed=negative?word-range:word,score=answers.reduce<number>((n,a,i)=>n+(a===questions[i].answer?1:0),0);
 const change=(value:number)=>{setWord(value);setGuess(null);setReveal(false);};
 function resize(next:Width){setWidth(next);change(word%(2**next));}
 function submit(){if(answers.some(a=>a===null)||submitted)return;pendingFocus.current=true;setSubmitted(true);const next=Math.max(best,score);setBest(next);try{localStorage.setItem(key,String(next));}catch{/* Optional local progress. */}}
 return <><section id="representation-lesson" className="interactiveLesson" data-testid="representation-lesson">
 <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۳ · نمایش داده":"CHAPTER 3 · DATA REPRESENTATION"}</span><h2>{fa?"یک کلمه، دو تفسیر":"One word, two interpretations"}</h2><p>{fa?"هدف: تبدیل یک الگوی بیت به مبناهای مختلف و تشخیص مقدار علامت‌دار مکمل دو. پیش‌نیاز: توان‌های دو.":"Goal: convert a bit pattern between radices and interpret its two's-complement value. Prerequisite: powers of two."}</p></div><strong data-testid="repr-best">{best}/3</strong></div>
 <div className="seqControls"><button aria-pressed={width===8} data-testid="repr-8" onClick={()=>resize(8)}>8 bit</button><button aria-pressed={width===16} data-testid="repr-16" onClick={()=>resize(16)}>16 bit</button><button onClick={()=>change(0)}>{fa?"صفر":"Zero"}</button><button data-testid="repr-all" onClick={()=>change(range-1)}>{fa?"همه یک":"All ones"}</button><button onClick={()=>change(range/2)}>{fa?"بیت علامت":"Sign bit"}</button></div>
 <div className="representationBits" dir="ltr">{Array.from({length:width},(_,i)=>width-1-i).map(bit=><button key={bit} aria-label={"Bit "+bit} aria-pressed={!!(word&(2**bit))} data-testid={"repr-bit-"+bit} className={bit===width-1?"signBit":""} onClick={()=>change(word^(2**bit))}><small>{bit===width-1?"MSB":bit}</small><strong>{Number(!!(word&(2**bit)))}</strong></button>)}</div>
 <div className="representationValues" dir="ltr"><div><small>HEX</small><strong data-testid="repr-hex">{word.toString(16).toUpperCase().padStart(width/4,"0")}</strong></div><div><small>OCT</small><strong>{word.toString(8)}</strong></div><div><small>{fa?"بدون علامت":"Unsigned"}</small><strong data-testid="repr-unsigned">{word}</strong></div><div><small>{fa?"مکمل دو":"Signed"}</small><strong data-testid="repr-signed">{reveal?signed:"?"}</strong></div></div>
 <p>{fa?"پیش‌بینی کنید: اگر همین الگو را به صورت مکمل دو بخوانیم، مقدار منفی است یا نامنفی؟":"Predict: if the same pattern is read as two's complement, is it negative or nonnegative?"}</p>
 <div className="seqControls"><button data-testid="repr-negative" aria-pressed={guess==="negative"} onClick={()=>{setGuess("negative");setReveal(false);}}>{fa?"منفی":"Negative"}</button><button data-testid="repr-nonnegative" aria-pressed={guess==="nonnegative"} onClick={()=>{setGuess("nonnegative");setReveal(false);}}>{fa?"نامنفی":"Nonnegative"}</button><button className="primary" data-testid="repr-reveal" disabled={guess===null} onClick={()=>setReveal(true)}>{fa?"بررسی پاسخ":"Check prediction"}</button></div>
 {reveal&&<div className="lessonFeedback" role="status"><strong>{(guess==="negative")===negative?(fa?"درست":"Correct"):(fa?"نیاز به اصلاح":"Try again")}</strong><p dir="ltr">{negative?word+" − "+range+" = "+signed:word+" = "+signed}</p><p>{negative?(fa?"بیت پرارزش یک است؛ به اندازه ۲ به توان تعداد بیت‌ها کم کنید.":"MSB is one; subtract 2 to the power of the word width."):(fa?"بیت پرارزش صفر است؛ مقدار تغییر نمی‌کند.":"MSB is zero; the value is unchanged.")}</p></div>}
 <p className="hint">{fa?"تمرین هدایت‌شده: همه بیت‌ها را یک کنید و مقدار علامت‌دار را پیش‌بینی کنید. سپس فقط بیت علامت را خاموش کنید و تفاوت را ببینید.":"Guided exercise: set all bits, predict the signed value, then clear just the sign bit and compare."}</p>
 <div className="lessonExam"><h3>{fa?"آزمون مستقل":"Independent assessment"}</h3>{questions.map((q,i)=><fieldset key={q.hex}><legend dir="ltr">{q.width} bit · {q.hex}</legend><p>{fa?"مقدار علامت‌دار؟":"Signed value?"}</p><div className="lessonChoices">{q.choices.map((v,k)=><button key={v} data-testid={"repr-q-"+i+"-"+k} ref={i===0&&k===0?firstChoiceRef:undefined} aria-pressed={answers[i]===k} disabled={submitted} onClick={()=>setAnswers(a=>a.map((x,j)=>i===j?k:x))}>{v}</button>)}</div>{submitted&&<p>{answers[i]===q.answer?(fa?"درست: ":"Correct: "):(fa?"نادرست: ":"Incorrect: ")}{q[lang]}</p>}</fieldset>)}<button className="primary" data-testid="repr-submit" disabled={submitted||answers.some(a=>a===null)} onClick={submit}>{fa?"ثبت آزمون":"Submit assessment"}</button>{submitted&&<><div data-testid="repr-score" ref={scoreRef} role="group" tabIndex={-1} aria-label={fa?`نمره: ${score} از ${questions.length}`:`Score: ${score} of ${questions.length}`}><strong>{score}/3</strong></div><button onClick={()=>{pendingFocus.current=true;setAnswers(questions.map(()=>null));setSubmitted(false);}}>{fa?"آزمون مجدد":"Retake"}</button></>}</div>
 </section><FixedPointLesson lang={lang}/><Binary16Inspector lang={lang}/><DataCodeLesson lang={lang}/></>;
}
