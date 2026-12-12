import {useRef,useState} from "react";
import {curriculum} from "./curriculum";
import {grade,readBest,selectQuestions} from "./chapter-assessment.js";
type Lang="en"|"fa";
const key="mano.learn.chapter-assessment.v1";
let volatileBest:Record<number,number>|null=null;
function loadBest(){if(volatileBest)return volatileBest;try{return readBest(localStorage.getItem(key));}catch{return {};}}
export function ChapterAssessment({lang}:{lang:Lang}){
 const fa=lang==="fa";
 const [chapter,setChapter]=useState(1),[started,setStarted]=useState(false),[cursor,setCursor]=useState(0);
 const [answers,setAnswers]=useState<number[]>([]),[submitted,setSubmitted]=useState(false);
 const [best,setBest]=useState(loadBest),[saveFailed,setSaveFailed]=useState(()=>volatileBest!==null);
 const [confirmExit,setConfirmExit]=useState(false),[onlyMistakes,setOnlyMistakes]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null),questionHeading=useRef<HTMLHeadingElement>(null);
 const items=selectQuestions(chapter),q=items[cursor],answered=answers.filter(x=>x>=0).length;
 const focus=()=>requestAnimationFrame(()=>heading.current?.focus());
 function moveQuestion(delta:number){setCursor(c=>c+delta);requestAnimationFrame(()=>questionHeading.current?.focus());}
 function start(){setAnswers(Array(items.length).fill(-1));setCursor(0);setStarted(true);setSubmitted(false);setConfirmExit(false);setOnlyMistakes(false);focus();}
 function leave(){setStarted(false);setSubmitted(false);setConfirmExit(false);setCursor(0);setAnswers([]);focus();}
 function submit(){if(submitted||answered!==items.length)return;const score=grade(items,answers);const next={...best,[chapter]:Math.max(best[chapter]??0,score)};setBest(next);try{localStorage.setItem(key,JSON.stringify(next));volatileBest=null;setSaveFailed(false);}catch{volatileBest=next;setSaveFailed(true);}setSubmitted(true);focus();}
 const score=submitted?grade(items,answers):null;
 return <section className="learningPractice chapterAssessment" data-testid="chapter-assessment" aria-label={fa?"آزمون فصل‌ها":"Chapter assessment"}>
 <h2 tabIndex={-1} ref={heading}>{fa?"آزمون فصل‌های مانو":"Mano chapter assessments"}</h2>
 <p className="hint">{fa?"بانک مقدماتی ۳۹ سؤال؛ آزمون هر فصل یا مرور جامع. پاسخ صحیح و توضیح پس از ارسال نمایش داده می‌شود.":"39 introductory questions; chapter quizzes or cumulative review. Answers and explanations appear after submission."}</p>
 {!started?<><label>{fa?"محدوده آزمون":"Assessment scope"}<select data-testid="assessment-chapter" value={chapter} onChange={e=>setChapter(Number(e.target.value))}><option value={0}>{fa?"مرور جامع · ۳۹ سؤال":"Cumulative review · 39 questions"}</option>{curriculum.map((c,i)=><option key={i} value={i+1}>{i+1} · {c[fa?1:0]}</option>)}</select></label>
 <p data-testid="assessment-best">{fa?"بهترین نتیجه ثبت‌شده: ":"Best recorded result: "}<span dir="ltr">{best[chapter]===undefined?"—":best[chapter]+"/"+items.length}</span></p>
 <button className="primary" data-testid="assessment-start" onClick={start}>{fa?"شروع آزمون":"Start assessment"}</button></>:submitted?<>
 <h3 data-testid="assessment-score" role="status">{fa?"امتیاز":"Score"}: <span dir="ltr">{score}/{items.length}</span></h3>
 <label className="check"><input type="checkbox" checked={onlyMistakes} onChange={e=>setOnlyMistakes(e.target.checked)}/>{fa?"فقط پاسخ‌های نادرست":"Only incorrect answers"}</label>
 <div className="assessmentReview">{items.map((item,i)=>({item,i})).filter(({item,i})=>!onlyMistakes||answers[i]!==item.answer).map(({item,i})=><article key={item.id}><strong>{i+1}. {item[lang]}</strong><p>{fa?"پاسخ شما: ":"Your answer: "}{(fa?item.faOptions:item.options)[answers[i]]}</p><p>{fa?"پاسخ صحیح: ":"Correct answer: "}{(fa?item.faOptions:item.options)[item.answer]}</p><p>{fa?item.faWhy:item.enWhy}</p></article>)}</div>
 {onlyMistakes&&score===items.length&&<p>{fa?"همه پاسخ‌ها درست بودند.":"All answers were correct."}</p>}
 <button data-testid="assessment-done" onClick={leave}>{fa?"بازگشت به انتخاب فصل":"Return to scope selection"}</button></>:<>
 <p dir="ltr" data-testid="assessment-progress">{answered}/{items.length}</p><progress max={items.length} value={answered} aria-label={fa?"پاسخ داده‌شده":"Answered"}/>
 <h3 id="chapter-assessment-question" tabIndex={-1} ref={questionHeading}>{cursor+1}. {q[lang]}</h3>
 <div className="practiceOptions" role="group" aria-labelledby="chapter-assessment-question">{(fa?q.faOptions:q.options).map((option,i)=><button key={i} data-testid={"assessment-option-"+i} aria-pressed={answers[cursor]===i} onClick={()=>setAnswers(prev=>prev.map((a,n)=>n===cursor?i:a))} dir="auto">{option}</button>)}</div>
 <div className="assessmentActions"><button disabled={cursor===0} data-testid="assessment-prev" onClick={()=>moveQuestion(-1)}>{fa?"قبلی":"Previous"}</button><button disabled={cursor===items.length-1} data-testid="assessment-next" onClick={()=>moveQuestion(1)}>{fa?"بعدی":"Next"}</button><button className="primary" disabled={answered!==items.length} data-testid="assessment-submit" onClick={submit}>{fa?"ثبت پاسخ‌ها":"Submit answers"}</button><button onClick={()=>setConfirmExit(true)}>{fa?"ترک آزمون":"Leave assessment"}</button></div>
 {confirmExit&&<div role="group" aria-label={fa?"تأیید خروج":"Confirm leaving"}><p>{fa?"پاسخ‌های ثبت‌نشده از بین می‌روند.":"Unsubmitted answers will be lost."}</p><button autoFocus onClick={()=>setConfirmExit(false)}>{fa?"ادامه آزمون":"Keep attempting"}</button><button onClick={leave}>{fa?"خروج":"Leave"}</button></div>}
 </>}
 {saveFailed&&<p role="status">{fa?"نتیجه فقط در حافظه این نشست باقی می‌ماند.":"Result remains in this session only."}</p>}
 <p className="hint">{fa?"این مجموعه نمونه مقدماتی است؛ دوره کامل، آزمون رسمی یا پوشش تمام مباحث کتاب نیست. با خروج از محیط آموزش، تلاش ثبت‌نشده حفظ نمی‌شود.":"Introductory practice, not a complete course, official exam or full topic coverage. Leaving the Academy discards an unsubmitted attempt."}</p>
 </section>;
}
