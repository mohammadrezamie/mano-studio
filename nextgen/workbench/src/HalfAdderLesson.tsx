import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {GateGraphic} from "./GateGraphic";
import {evaluate,initial,makeTruthTable} from "./model";
import type {Values,TruthTable} from "./model";
type Lang="en"|"fa";
const storage="mano.learn.half-adder.v1";
const questions=[
 {a:0,b:1,answer:2,en:"Exactly one input is high, so XOR is high and AND is low.",fa:"فقط یکی از ورودی‌ها یک است؛ بنابراین XOR یک و AND صفر است."},
 {a:1,b:1,answer:1,en:"Both inputs are high: XOR is low, AND is high. Binary 1 + 1 = 10.",fa:"هر دو ورودی یک‌اند؛ XOR صفر و AND یک است. جمع دودویی ۱ و ۱ برابر ۱۰ است."},
 {a:0,b:0,answer:0,en:"Neither input is high, so both outputs are low.",fa:"هیچ ورودی یک نیست؛ پس هر دو خروجی صفر هستند."},
] as const;
function readBest(){try{const n=Number(localStorage.getItem(storage));return Number.isInteger(n)&&n>=0&&n<=questions.length?n:0;}catch{return 0;}}
function signal(v:number|null|undefined){return v===1?"var(--high)":v===0?"var(--low)":"var(--unknown)";}
export function HalfAdderLesson({lang}:{lang:Lang}){
 const fa=lang==="fa",[a,setA]=useState(0),[b,setB]=useState(0),[prediction,setPrediction]=useState<number|null>(null),[reveal,setReveal]=useState(false);
 const [values,setValues]=useState<{a:number;b:number;v:Values}|null>(null),[failure,setFailure]=useState(false);
 const [table,setTable]=useState<TruthTable|null>(null),[tableError,setTableError]=useState(false);
 const [answers,setAnswers]=useState<(number|null)[]>(questions.map(()=>null)),[submitted,setSubmitted]=useState(false),[best,setBest]=useState(readBest);
 const firstChoice=useRef<HTMLButtonElement>(null),scoreElement=useRef<HTMLElement>(null),pendingFocus=useRef(false);
 useLayoutEffect(()=>{
  if(!pendingFocus.current)return;
  pendingFocus.current=false;
  (submitted?scoreElement.current:firstChoice.current)?.focus();
 },[submitted]);
 useEffect(()=>{let active=true;setFailure(false);const doc=initial();doc.nodes=doc.nodes.map(n=>n.id==="A"?{...n,value:a}:n.id==="B"?{...n,value:b}:n);
  evaluate(doc).then(v=>{if(active)setValues({a,b,v});}).catch(()=>{if(active){setValues(null);setFailure(true);}});return()=>{active=false;};
 },[a,b]);
 useEffect(()=>{
  let active=true;
  makeTruthTable(initial()).then(v=>{
   if(!active)return;
   // An incomplete IPC payload must not crash the other Academy lessons.
   if(!v||!Array.isArray(v.inputs)||!Array.isArray(v.probes)||!Array.isArray(v.rows)||
      v.inputs.length!==2||v.probes.length!==2||v.rows.length!==4||
      !v.inputs.includes("A")||!v.inputs.includes("B")||!v.probes.includes("SUM")||!v.probes.includes("CARRY")||
      v.rows.some(row=>!row||!Array.isArray(row.inputs)||!Array.isArray(row.outputs)||
       row.inputs.length!==2||row.outputs.length!==2||
       row.inputs.some(bit=>bit!==0&&bit!==1)||row.outputs.some(bit=>bit!==0&&bit!==1&&bit!==null))){
    setTable(null);setTableError(true);return;
   }
   setTable(v);
  }).catch(()=>{if(active){setTable(null);setTableError(true);}});
  return()=>{active=false;};
 },[]);
 const current=values?.a===a&&values.b===b?values.v:null;
 const sum=current?.SUM,carry=current?.CARRY;
 const ready=current!==null&&(sum===0||sum===1)&&(carry===0||carry===1);
 const score=answers.reduce<number>((total,v,i)=>total+(v===questions[i].answer?1:0),0);
 const choose=(input:"a"|"b",v:number)=>{setReveal(false);setPrediction(null);if(input==="a")setA(v);else setB(v);};
 function submit(){if(answers.some(v=>v===null)||submitted)return;pendingFocus.current=true;setSubmitted(true);const next=Math.max(best,score);setBest(next);try{localStorage.setItem(storage,String(next));}catch{/* Local progress may be unavailable. */}}
 const options=["SUM=0 · CARRY=0","SUM=0 · CARRY=1","SUM=1 · CARRY=0","SUM=1 · CARRY=1"];
 return <section className="interactiveLesson" data-testid="half-lesson" aria-label={fa?"درس تعاملی نیم‌جمع‌کننده":"Interactive half-adder lesson"}>
 <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱ · آزمایش تعاملی":"CHAPTER 1 · LIVE EXPERIMENT"}</span><h2>{fa?"نیم‌جمع‌کننده را کشف کنید":"Discover the half adder"}</h2><p>{fa?"هدف: تفاوت XOR و AND را بفهمید و مجموع و نقلی جمع دو بیت را پیش‌بینی کنید. پیش‌نیاز: صفر و یک.":"Objective: distinguish XOR from AND and predict the sum and carry of two bits. Prerequisite: binary 0 and 1."}</p></div><strong dir="ltr" data-testid="half-best">{best}/{questions.length}</strong></div>
 <div className="lessonLive"><div className="lessonControls"><h3>{fa?"۱. ورودی‌ها را تنظیم کنید":"1. Set the inputs"}</h3>{(["a","b"] as const).map(input=><div className="lessonBit" key={input}><strong>{input.toUpperCase()}</strong>{[0,1].map(v=><button key={v} data-testid={"half-"+input+"-"+v} aria-pressed={(input==="a"?a:b)===v} onClick={()=>choose(input,v)}>{v}</button>)}</div>)}
 <h3>{fa?"۲. خروجی را پیش‌بینی کنید":"2. Predict the output"}</h3><div className="lessonChoices">{options.map((option,i)=><button key={i} dir="ltr" data-testid={"half-predict-"+i} aria-pressed={prediction===i} disabled={reveal} onClick={()=>setPrediction(i)}>{option}</button>)}</div>
 <button className="primary" data-testid="half-reveal" disabled={prediction===null||!ready||reveal} onClick={()=>setReveal(true)}>{fa?"نمایش نتیجه واقعی":"Reveal actual result"}</button><button onClick={()=>{setA(0);setB(0);setReveal(false);setPrediction(null);}}>{fa?"بازنشانی آزمایش":"Reset experiment"}</button>
 </div><div className="lessonDiagram"><svg viewBox="0 0 360 200" role="img" aria-label={fa?"مدار نیم‌جمع‌کننده، دو گیت XOR و AND":"Half adder circuit, XOR and AND gates"} style={{direction:"ltr"}}>
 <g fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path stroke={signal(a)} d="M56 36 H82 V58.667 H142 M82 58.667 V138.667 H142"/><path stroke={signal(b)} d="M56 164 H112 V77.333 H142 M112 157.333 H142"/><path stroke={signal(reveal?sum:null)} d="M242 68 H270"/><path stroke={signal(reveal?carry:null)} d="M242 148 H270"/></g>
 <g fill={signal(a)}><circle cx="82" cy="58.667" r="3.5"/></g><g fill={signal(b)}><circle cx="112" cy="157.333" r="3.5"/></g>
 <g transform="translate(142 40)"><GateGraphic kind="XOR" selected={false}/></g><g transform="translate(142 120)"><GateGraphic kind="AND" selected={false}/></g>
 <g className="lessonSvgText"><rect x="8" y="23" width="48" height="26" rx="6"/><rect x="8" y="151" width="48" height="26" rx="6"/><rect x="270" y="52" width="82" height="32" rx="6"/><rect x="270" y="132" width="82" height="32" rx="6"/><text x="32" y="40">A={a}</text><text x="32" y="168">B={b}</text><text x="311" y="72">SUM={reveal&&ready?sum:"?"}</text><text x="311" y="152">CARRY={reveal&&ready?carry:"?"}</text><text x="192" y="32">XOR</text><text x="192" y="112">AND</text></g></svg>
 <p className="hint">{fa?"سیگنال‌ها با موتور مدار محاسبه می‌شوند؛ خروجی تا ثبت پیش‌بینی پنهان است.":"Signals are computed by the circuit engine; outputs remain hidden until prediction is recorded."}</p>
 {failure?<p role="alert">{fa?"محاسبه مدار ناموفق بود. ورودی را تغییر دهید و دوباره تلاش کنید.":"Circuit evaluation failed. Change an input and retry."}</p>:reveal&&ready?<div role="status" data-testid="half-feedback" className="lessonFeedback"><strong dir="ltr" data-testid="half-result">SUM={sum} · CARRY={carry}</strong><p>{prediction===Number(sum)*2+Number(carry)?(fa?"پیش‌بینی درست بود.":"Correct prediction."):(fa?"پیش‌بینی را با خروجی واقعی مقایسه کنید.":"Compare your prediction with the actual output.")} {fa?"XOR فقط برای ورودی‌های متفاوت یک است؛ AND فقط وقتی هر دو ورودی یک‌اند.":"XOR is high only for different inputs; AND is high only when both are high."}</p></div>:null}</div></div>
 <details className="lessonTruth"><summary>{fa?"مثال حل‌شده و جدول درستی":"Worked example and truth table"}</summary><p>{fa?"در جمع دودویی ۱+۱، حاصل ۱۰ است: بیت مجموع صفر و بیت نقلی یک.":"Binary 1+1 is 10: the sum bit is zero and the carry bit is one."}</p>{table?<table dir="ltr"><thead><tr>{[...table.inputs,...table.probes].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{table.rows.map((row,i)=><tr key={i}>{[...row.inputs,...row.outputs].map((v,j)=><td key={j}>{v??"?"}</td>)}</tr>)}</tbody></table>:<p>{tableError?(fa?"جدول درستی محاسبه نشد.":"Truth table unavailable."):(fa?"در حال محاسبه…":"Calculating…")}</p>}</details>
 <div className="lessonExam"><h3>{fa?"آزمون مستقل درس":"Lesson assessment"}</h3><p className="hint">{fa?"هر سه سؤال را پاسخ دهید؛ نتیجه و توضیح پس از ارسال نمایش داده می‌شود.":"Answer all three questions; results and explanations appear after submission."}</p>{questions.map((q,i)=><fieldset key={i}><legend dir="ltr">{i+1}. A={q.a}, B={q.b} → SUM, CARRY?</legend><div className="lessonChoices">{options.map((option,k)=><button key={k} dir="ltr" data-testid={"half-q-"+i+"-"+k} ref={i===0&&k===0?firstChoice:undefined} aria-pressed={answers[i]===k} disabled={submitted} onClick={()=>setAnswers(prev=>prev.map((v,j)=>j===i?k:v))}>{option}</button>)}</div>{submitted&&<p>{answers[i]===q.answer?(fa?"درست: ":"Correct: "):(fa?"نادرست: ":"Incorrect: ")}{fa?q.fa:q.en}</p>}</fieldset>)}
 {submitted?<><strong role="status" data-testid="half-score" ref={scoreElement} tabIndex={-1} aria-label={fa?`نمره: ${score} از ${questions.length}`:`Score: ${score} of ${questions.length}`} dir="ltr">{score}/{questions.length}</strong><button onClick={()=>{pendingFocus.current=true;setSubmitted(false);setAnswers(questions.map(()=>null));}}>{fa?"آزمون دوباره":"Try again"}</button></>:<button className="primary" data-testid="half-submit" disabled={answers.some(v=>v===null)} onClick={submit}>{fa?"ارسال آزمون":"Submit assessment"}</button>}</div>
 </section>;
}
