import {useState,useRef} from "react";
import {units,readProgress,recordPrediction,filterUnits} from "./guided-academy.js";
import type {GuidedUnit} from "./guided-academy.js";
type Lang="en"|"fa";
const key="mano.learn.guided.v1";
let sessionProgress:string[]|null=null;
function load(){if(sessionProgress!==null)return sessionProgress;try{return readProgress(localStorage.getItem(key));}catch{return [];}}
function PredictionUnit({unit,lang,progress,onSave,onLab}:{unit:GuidedUnit;lang:Lang;progress:string[];onSave:(p:string[])=>void;onLab:()=>void}){
 const fa=lang==="fa",tr=(en:string,f:string)=>fa?f:en;
 const [selected,setSelected]=useState<Record<string,number>>({}),[checked,setChecked]=useState<Record<string,boolean>>({});
 return <div className="guidedDetail">
 <header><span className="eyebrow">{tr("CHAPTER","فصل")} <bdi>{unit.chapter}</bdi></span><h3>{unit[lang]}</h3><p className="hint">{tr("Prerequisite: ","پیش‌نیاز: ")}{fa?unit.prereqFa:unit.prereqEn}</p></header>
 <p>{fa?unit.conceptFa:unit.conceptEn}</p>
 <div className="guidedFlow" aria-label={tr("Learning sequence","ترتیب یادگیری")}><span>{tr("Understand","درک")}</span><span aria-hidden="true">{fa?"←":"→"}</span><span>{tr("Predict","پیش‌بینی")}</span><span aria-hidden="true">{fa?"←":"→"}</span><span>{tr("Test in lab","آزمایش")}</span></div>
 {unit.questions.map((q,i)=>{const choice=selected[q.id],revealed=checked[q.id],correct=choice===q.answer;return <article key={q.id} data-testid={"guided-question-"+i}><h4 id={"guided-"+q.id}>{i+1}. {q[lang]}</h4><div className="practiceOptions" role="group" aria-labelledby={"guided-"+q.id}>{q.options.map((o,j)=><button key={j} dir="ltr" data-testid={"guided-option-"+i+"-"+j} aria-pressed={choice===j} disabled={revealed} onClick={()=>setSelected(p=>({...p,[q.id]:j}))}>{o.trim()}</button>)}</div>
 {revealed?<><p role="status" data-testid={"guided-feedback-"+i} className={correct?"practiceCorrect":"practiceWrong"}><strong>{correct?tr("Correct.","درست است."):tr("Not quite.","پاسخ درست نیست.")}</strong> {fa?q.faWhy:q.enWhy}</p><button onClick={()=>{setChecked(p=>({...p,[q.id]:false}));setSelected(p=>{const n={...p};delete n[q.id];return n;});}}>{tr("Try again","تلاش دوباره")}</button></>:<button data-testid={"guided-check-"+i} disabled={choice===undefined} onClick={()=>{const result=recordPrediction(progress,q.id,choice);onSave(result.progress);setChecked(p=>({...p,[q.id]:true}));}}>{tr("Check prediction","بررسی پیش‌بینی")}</button>}
 {progress.includes(q.id)&&<small>{tr("Correct prediction recorded","پیش‌بینی صحیح ثبت شده")}</small>}</article>;})}
 <div className="guidedTask"><h4>{tr("Guided lab exercise","تمرین هدایت‌شده آزمایشگاه")}</h4><p>{fa?unit.taskFa:unit.taskEn}</p><button className="primary" data-testid="guided-open-lab" onClick={onLab}>{tr("Open related workspace","باز کردن محیط مرتبط")}</button><p className="hint">{tr("Enter the example manually. Opening the lab is not proof of completion; existing inputs are not automatically replaced.","مثال را دستی وارد کنید. باز کردن آزمایشگاه به معنای تکمیل تمرین نیست؛ ورودی‌های موجود خودکار جایگزین نمی‌شوند.")}</p></div>
 </div>;
}
export function GuidedAcademy({lang,onRoute}:{lang:Lang;onRoute:(route:string)=>void}){
 const fa=lang==="fa",tr=(en:string,f:string)=>fa?f:en;
 const [progress,setProgress]=useState(load),[query,setQuery]=useState(""),[unfinished,setUnfinished]=useState(false),[chapter,setChapter]=useState(1),[saveFailed,setSaveFailed]=useState(()=>sessionProgress!==null);
 const heading=useRef<HTMLHeadingElement>(null),filtered=filterUnits(query,progress,unfinished),selected=filtered.find(u=>u.chapter===chapter)??filtered[0],count=progress.length;
 function save(p:string[]){setProgress(p);try{localStorage.setItem(key,JSON.stringify(p));sessionProgress=null;setSaveFailed(false);}catch{sessionProgress=p;setSaveFailed(true);}}
 return <section id="academy-guided" tabIndex={-1} className="academyAnchor guidedAcademy" data-testid="guided-academy">
 <header className="guidedHeader"><div><span className="eyebrow">{tr("GUIDED CURRICULUM","مسیر هدایت‌شده")}</span><h2>{tr("Learn by predicting and testing","یادگیری با پیش‌بینی و آزمایش")}</h2><p>{tr("13 original chapter units · 26 predictions · 13 guided lab tasks","۱۳ واحد تألیفی فصل‌ها · ۲۶ پیش‌بینی · ۱۳ تمرین هدایت‌شده")}</p></div><div className="guidedProgress"><strong dir="ltr" data-testid="guided-progress">{count}/26</strong><progress value={count} max={26} aria-label={tr("Correct predictions","پیش‌بینی‌های صحیح")}/><small>{tr("Correct predictions only","فقط پیش‌بینی‌های صحیح")}</small></div></header>
 <div className="guidedFilters"><label>{tr("Find a chapter or topic","جست‌وجوی فصل یا موضوع")}<input data-testid="guided-search" type="search" dir="auto" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="check"><input type="checkbox" checked={unfinished} onChange={e=>setUnfinished(e.target.checked)}/>{tr("Unfinished predictions","پیش‌بینی‌های ناتمام")}</label></div>
 <div className="guidedLayout"><nav aria-label={tr("Guided chapters","فصل‌های هدایت‌شده")} className="guidedNav">{filtered.map(u=><button key={u.chapter} data-testid={"guided-chapter-"+u.chapter} aria-pressed={selected?.chapter===u.chapter} onClick={()=>{setChapter(u.chapter);requestAnimationFrame(()=>heading.current?.focus());}}><bdi>{String(u.chapter).padStart(2,"0")}</bdi><span>{u[lang]}</span><small dir="ltr">{u.questions.filter(q=>progress.includes(q.id)).length}/2</small></button>)}</nav>
 <div className="guidedContent"><h3 ref={heading} tabIndex={-1} className="guidedFocus">{tr("Selected unit","واحد انتخاب‌شده")}</h3>{selected?<PredictionUnit key={selected.chapter} unit={selected} lang={lang} progress={progress} onSave={save} onLab={()=>onRoute(selected.route)}/>:<p role="status">{tr("No matching units.","واحد منطبق پیدا نشد.")}</p>}</div></div>
 {saveFailed&&<p role="status">{tr("Progress remains in this session only.","پیشرفت فقط در این نشست باقی می‌ماند.")}</p>}
 <p className="hint">{tr("This is introductory guided practice, not full textbook coverage or a certified completion record. Native experiments require the desktop application.","این بخش تمرین هدایت‌شده مقدماتی است، نه پوشش کامل کتاب یا گواهی اتمام. آزمایش‌های بومی به نسخه دسکتاپ نیاز دارند.")}</p>
 </section>;
}
