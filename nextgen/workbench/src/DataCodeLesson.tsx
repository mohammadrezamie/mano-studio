import {useState,useRef,useLayoutEffect} from "react";
import {BcdArithmeticLesson} from "./BcdArithmeticLesson";
import {HammingLesson} from "./HammingLesson";
import {grayEncode,grayDecode,bcdEncode,bcdDecode,popcount,parityFrame,parityValid} from "./data-code-model.js";
const bits=(n:number,width=8)=>n.toString(2).padStart(width,"0");
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(2,"0");
const quiz=[
 {en:"Which Gray code represents binary 0111?",fa:"کد گری متناظر با 0111 چیست؟",choices:["0100","0111","1000"],answer:0,enWhy:"0111 XOR 0011 = 0100.",faWhy:"حاصل XOR عدد 0111 و 0011 برابر 0100 است."},
 {en:"What decimal number does packed BCD 0x42 represent?",fa:"کد BCD فشرده 0x42 چه عدد ده‌دهی را نشان می‌دهد؟",choices:["66","42","24"],answer:1,enWhy:"Each nibble is a decimal digit, not a hexadecimal place value.",faWhy:"هر نیم‌بایت یک رقم ده‌دهی است، نه یک جایگاه شانزده‌شانزدهی."},
 {en:"Which error is guaranteed to escape a single parity check?",fa:"کدام خطا حتماً از بررسی یک بیت توازن عبور می‌کند؟",choices:["1 bit","2 distinct bits","3 distinct bits"],answer:1,enWhy:"An even number of flips preserves parity; odd counts change it.",faWhy:"تغییر تعداد زوج بیت، توازن را ثابت نگه می‌دارد؛ تعداد فرد آن را تغییر می‌دهد."}
] as const;
const progressKey="mano.learn.data-codes.v1";
function loadBest(){try{const n=Number(localStorage.getItem(progressKey));return Number.isInteger(n)&&n>=0&&n<=quiz.length?n:0;}catch{return 0;}}
export function DataCodeLesson({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa";
 const [gray,setGray]=useState(7),[decimal,setDecimal]=useState(42),[packed,setPacked]=useState(0x42),[payload,setPayload]=useState(0xB3),[odd,setOdd]=useState(false),[flips,setFlips]=useState(0);
 const [guess,setGuess]=useState<number|null>(null),[revealed,setRevealed]=useState(false);
 const [answers,setAnswers]=useState<(number|null)[]>(quiz.map(()=>null)),[submitted,setSubmitted]=useState(false),[best,setBest]=useState(loadBest),[saveFailed,setSaveFailed]=useState(false);
 const scoreRef=useRef<HTMLDivElement>(null),firstRef=useRef<HTMLButtonElement>(null),moveFocus=useRef(false);
 useLayoutEffect(()=>{if(moveFocus.current){moveFocus.current=false;(submitted?scoreRef.current:firstRef.current)?.focus();}},[submitted]);
 const currentGray=grayEncode(gray),nextGray=grayEncode((gray+1)%256);
 const frame=parityFrame(payload,odd),received=frame^flips,valid=parityValid(received,odd),errors=popcount(flips);
 const score=answers.reduce<number>((n,a,i)=>n+Number(a===quiz[i].answer),0);
 const resetPrediction=()=>{setGuess(null);setRevealed(false);};
 const setData=(n:number)=>{setPayload(n);setFlips(0);resetPrediction();};
 const changeParity=(value:boolean)=>{setOdd(value);setFlips(0);resetPrediction();};
 function submit(){if(submitted||answers.some(a=>a===null))return;moveFocus.current=true;setSubmitted(true);const n=Math.max(best,score);setBest(n);try{localStorage.setItem(progressKey,String(n));setSaveFailed(false);}catch{setSaveFailed(true);}}
 return <section className="interactiveLesson dataCodeLesson" data-testid="data-code-lesson" aria-label={fa?"آزمایش کدهای داده":"Data codes laboratory"}>
  <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۳ · کدهای داده":"CHAPTER 3 · DATA CODES"}</span><h2>{fa?"کد گری، BCD و توازن":"Gray, BCD and parity"}</h2><p>{fa?"هدف: تفاوت نمایش عدد و کدگذاری را با تغییر بیت‌ها بررسی کنید. پیش‌نیاز: نمایش دودویی.":"Objective: distinguish numeric representation from encoding through live bit experiments. Prerequisite: binary representation."}</p></div><strong dir="ltr" data-testid="codes-best">{best}/3</strong></div>
  <div className="dataCodeGrid">
   <article><h3>{fa?"۱. کد گری":"1. Gray code"}</h3><p>{fa?"دو کد گری متوالی، حتی در بازگشت از ۲۵۵ به صفر، فقط در یک بیت تفاوت دارند.":"Adjacent reflected Gray codes, including the wrap from 255 to zero, differ in exactly one bit."}</p>
   <label>{fa?"عدد بدون علامت":"Unsigned value"}<input type="range" min="0" max="255" value={gray} data-testid="gray-value" onChange={e=>setGray(Number(e.currentTarget.value))}/><bdi>{gray}</bdi></label>
   <div className="seqControls"><button data-testid="gray-prev" onClick={()=>setGray(n=>(n+255)%256)}>{fa?"قبلی":"Previous"}</button><button data-testid="gray-next" onClick={()=>setGray(n=>(n+1)%256)}>{fa?"بعدی":"Next"}</button></div>
   <dl className="codeRows" dir="ltr"><dt>Binary</dt><dd>{bits(gray)}</dd><dt>Gray</dt><dd data-testid="gray-code">{bits(currentGray)}</dd><dt>Next Gray</dt><dd>{bits(nextGray)}</dd><dt>Changed bits</dt><dd data-testid="gray-distance">{popcount(currentGray^nextGray)}</dd><dt>Decoded</dt><dd>{grayDecode(currentGray)}</dd></dl><code dir="ltr">G = B XOR (B &gt;&gt; 1)</code></article>
   <article><h3>{fa?"۲. کد BCD فشرده":"2. Packed BCD"}</h3><p>{fa?"هر رقم ده‌دهی با چهار بیت کد می‌شود. الگوهای A تا F در هر نیم‌بایت نامعتبرند.":"Each decimal digit occupies four bits. Nibble patterns A through F are invalid."}</p>
   <label>{fa?"عدد ده‌دهی":"Decimal value"}<input type="range" min="0" max="99" value={decimal} data-testid="bcd-value" onChange={e=>{const n=Number(e.currentTarget.value);setDecimal(n);setPacked(bcdEncode(n));}}/><bdi>{decimal}</bdi></label>
   <p dir="ltr"><strong data-testid="bcd-encoded">{hex(bcdEncode(decimal))}</strong> · {bits(bcdEncode(decimal))}</p>
   <p>{fa?"بیت‌های کد دریافتی را تغییر دهید.":"Toggle bits of the received code."}</p>
   <div dir="ltr" className="dataCodeBits">{Array.from({length:8},(_,i)=>7-i).map(bit=><button key={bit} aria-label={(fa?"بیت ":"Bit ")+bit} aria-pressed={Boolean(packed&(1<<bit))} data-testid={"bcd-bit-"+bit} onClick={()=>setPacked(n=>n^(1<<bit))}>{Number(Boolean(packed&(1<<bit)))}</button>)}</div>
   <p role="status" data-testid="bcd-decoded"><bdi>{hex(packed)}</bdi> · {bcdDecode(packed)??(fa?"کد نامعتبر":"Invalid code")}</p><button onClick={()=>setPacked(bcdEncode(decimal))}>{fa?"بازیابی کد":"Restore code"}</button></article>
  </div>
  <article className="dataParity"><h3>{fa?"۳. آزمایش خطا با توازن":"3. Parity error laboratory"}</h3><p>{fa?"هشت بیت داده و یک بیت توازن ارسال می‌شوند. یک یا چند بیت دریافتی را تغییر دهید؛ توازن خطای فرد را تشخیص می‌دهد، نه همه خطاها.":"Transmit eight data bits and one parity bit. Flip received bits: parity detects odd numbers of flips, not every error."}</p>
   <label>{fa?"بایت داده":"Data byte"}<input type="range" min="0" max="255" value={payload} data-testid="parity-payload" onChange={e=>setData(Number(e.currentTarget.value))}/><bdi>{hex(payload)}</bdi></label>
   <div className="seqControls"><button data-testid="parity-even" aria-pressed={!odd} onClick={()=>changeParity(false)}>{fa?"زوج":"Even"}</button><button data-testid="parity-odd" aria-pressed={odd} onClick={()=>changeParity(true)}>{fa?"فرد":"Odd"}</button></div>
   <div className="codeRows" dir="ltr"><span>TX</span><strong data-testid="parity-tx">{bits(frame,9)}</strong><span>RX</span><strong data-testid="parity-rx">{bits(received,9)}</strong></div>
   <div dir="ltr" className="dataCodeBits">{Array.from({length:9},(_,i)=>8-i).map(bit=><button key={bit} className={flips&(1<<bit)?"codeFlipped":""} aria-pressed={Boolean(flips&(1<<bit))} aria-label={bit===0?(fa?"تغییر بیت توازن":"Flip parity bit"):(fa?"تغییر بیت داده ":"Flip data bit ")+(bit-1)} data-testid={"parity-flip-"+bit} onClick={()=>{setFlips(n=>n^(1<<bit));resetPrediction();}}>{bit===0?<small>P</small>:<small>D{bit-1}</small>}{Number(Boolean(received&(1<<bit)))}</button>)}</div>
   <button data-testid="parity-reset" onClick={()=>{setFlips(0);resetPrediction();}}>{fa?"حذف خطاها":"Clear flips"}</button>
   <p>{fa?"پیش‌بینی: آیا گیرنده خطا را تشخیص می‌دهد؟":"Predict: will the receiver detect an error?"}</p><div className="seqControls">{[1,0].map(n=><button key={n} data-testid={"parity-guess-"+n} aria-pressed={guess===n} onClick={()=>{setGuess(n);setRevealed(false);}}>{n?(fa?"بله":"Yes"):(fa?"خیر":"No")}</button>)}<button className="primary" data-testid="parity-reveal" disabled={guess===null} onClick={()=>setRevealed(true)}>{fa?"بررسی پیش‌بینی":"Check prediction"}</button></div>
   {revealed&&<div role="status" className="lessonFeedback" data-testid="parity-result" data-detected={String(!valid)}><strong>{guess===Number(!valid)?(fa?"درست":"Correct"):(fa?"نیاز به اصلاح":"Try again")}</strong><p>{!valid?(fa?"خطا تشخیص داده شد.":"Error detected."):errors?(fa?"خطا وجود دارد اما توازن آن را تشخیص نداد.":"An error exists but parity did not detect it."):(fa?"هیچ بیتی تغییر نکرده است.":"No bit was flipped.")}</p><p>{fa?"تعداد بیت‌های تغییرکرده: ":"Flipped bits: "}<bdi>{errors}</bdi></p></div>}
  </article>
  <BcdArithmeticLesson lang={lang}/>
  <HammingLesson lang={lang}/>
  <p className="hint">{fa?"تمرین: تغییر گری از ۷ به ۸ را مشاهده کنید. سپس در BCD یک نیم‌بایت نامعتبر و در توازن خطای تک‌بیتی و دوبیتی بسازید.":"Guided exercise: observe Gray 7 to 8, construct an invalid BCD nibble, then compare one- and two-bit parity errors."}</p>
  <div className="lessonExam"><h3>{fa?"آزمون مستقل":"Independent assessment"}</h3>{quiz.map((q,i)=><fieldset key={i}><legend>{q[lang]}</legend><div className="lessonChoices" dir="ltr">{q.choices.map((choice,j)=><button key={choice} data-testid={"codes-q-"+i+"-"+j} ref={i===0&&j===0?firstRef:undefined} disabled={submitted} aria-pressed={answers[i]===j} onClick={()=>setAnswers(a=>a.map((v,k)=>k===i?j:v))}>{choice}</button>)}</div>{submitted&&<p>{answers[i]===q.answer?(fa?"درست: ":"Correct: "):(fa?"نادرست: ":"Incorrect: ")}{fa?q.faWhy:q.enWhy}</p>}</fieldset>)}<button className="primary" data-testid="codes-submit" disabled={submitted||answers.some(a=>a===null)} onClick={submit}>{fa?"ثبت آزمون":"Submit assessment"}</button>{submitted&&<><div ref={scoreRef} tabIndex={-1} data-testid="codes-score" aria-label={fa?"نمره":"Score"} dir="ltr">{score}/3</div><button onClick={()=>{moveFocus.current=true;setSubmitted(false);setAnswers(quiz.map(()=>null));}}>{fa?"آزمون مجدد":"Retake"}</button></>}{saveFailed&&<p role="status">{fa?"ذخیره پیشرفت ممکن نبود.":"Progress could not be saved."}</p>}</div>
 </section>;
}
