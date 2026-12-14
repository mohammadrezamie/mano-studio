import {useState} from "react";
import {BookOpen,ChevronDown,Search} from "lucide-react";
import {rtlExamples} from "./exampleCatalog";
import type {RtlExample} from "./exampleCatalog";
import {ShiftLessonPreview} from "./ShiftLessonPreview";
import {shiftLessons} from "./shift-lesson.js";
import {maskLessons} from "./mask-experiment.js";
import {MaskLessonPreview} from "./MaskLessonPreview";
import {divisionLessons} from "./division-experiment.js";
import {DivisionLessonPreview} from "./DivisionLessonPreview";
import {multiplyLessons} from "./multiply-experiment.js";
import {MultiplyLessonPreview} from "./MultiplyLessonPreview";
function searchKey(value:string){
 return value.toLowerCase()
  .replace(/[\u0660-\u0669\u06f0-\u06f9]/g,digit=>{
   const code=digit.charCodeAt(0);
   return String(code-(code>=0x06f0?0x06f0:0x0660));
  })
  .replace(/[₀-₉]/g,digit=>String(digit.charCodeAt(0)-0x2080))
  .replace(/…/g,"...").replace(/\bd0\s*[,،]\s*\.\.\.\s*[,،]\s*d7\b/g,"d0...d7")
  // Search aliases only; the engine independently verifies whole RTL traces.
  .replace(/\bd0\s*[-−–]\s*d7\b/g,"d0...d7")
  .replace(/\bd0\s*[,،]\s*d1\s*[,،]\s*d2\s*[,،]\s*d3\s*[,،]\s*d4\s*[,،]\s*d5\s*[,،]\s*d6\s*[,،]\s*d7\b/g,"d0...d7")
  .replace(/\s*\.\.\.\s*/g,"...")
  .replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\u200c/g," ")
  .replace(/<-|<=|:=|⟵|⇐|⟸|≔/g,"←").replace(/['’′]/g,"′")
  .replace(/،/g,",").replace(/؛/g,";")
  .replace(/[&|^]/g,symbol=>symbol==="&"?"∧":symbol==="|"?"∨":"⊕")
  .replace(/\s*([∨⊕])\s*/g,"$1")
  .replace(/\s*(<<|>>)\s*/g,"$1")
  .replace(/\s*([←′()[\],;:+×÷∧])\s*/g,"$1")
  .replace(/\s+/g," ").trim();
}
const searchIndex=rtlExamples.map(example=>({
 example,
 terms:[example.title.en,example.title.fa,example.source,example.expected].map(searchKey)
}));

export function RtlExamples({lang,active,blocked,onLoad,onSendProgram}:{lang:"en"|"fa";active:boolean;blocked:boolean;onLoad:(example:Pick<RtlExample,"source"|"mode">)=>void;onSendProgram:(program:string)=>void}){
 const fa=lang==="fa";
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[category,setCategory]=useState("all"),[selected,setSelected]=useState("clear");
 const term=searchKey(query);
 const matches=searchIndex.filter(({example,terms})=>
  (category==="all"||(category==="guided"?!!example.guided:String(example.chapter)===category))
  &&terms.some(text=>text.includes(term))
 ).map(({example})=>example);
 const example=matches.find(e=>e.id===selected)??matches[0];
 const shiftLesson=example?shiftLessons[example.id]:undefined;
 const maskLesson=example?maskLessons[example.id]:undefined;
 const divisionLesson=example?divisionLessons[example.id]:undefined;
 const multiplyLesson=example?multiplyLessons[example.id]:undefined;
 return <section className="rtlExamples" aria-label={fa?"کتابخانه مثال‌ها":"Example library"}>
 <button className="rtlExamplesHeading" data-testid="rtl-library-toggle" data-example-count={rtlExamples.length} aria-expanded={open} aria-controls="rtl-example-content" onClick={()=>setOpen(!open)}><BookOpen size={17}/><span><strong>{fa?"کتابخانه مثال‌های مانو":"Mano example library"}</strong><small>{fa?"نمونه‌های استاندارد و توسعه‌یافته":"Standard and guided examples"}</small></span><span className="grow"/><span className="chip">{rtlExamples.length}</span><ChevronDown size={16}/></button>
 {open&&<div id="rtl-example-content" className="rtlExampleContent"><div className="rtlExampleFilters"><label><span>{fa?"جستجو":"Search"}</span><div className="rtlSearch"><Search size={16}/><input data-testid="rtl-example-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={fa?"دستور، موضوع یا RTL":"Instruction, topic or RTL"}/></div></label><label><span>{fa?"دسته‌بندی":"Category"}</span><select data-testid="rtl-example-category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{fa?"همه":"All examples"}</option><option value="3">{fa?"۳ · نمایش داده":"3 · Data representation"}</option><option value="4">{fa?"۴ · ریزعملیات":"4 · Microoperations"}</option><option value="5">{fa?"۵ · کامپیوتر پایه":"5 · Basic Computer"}</option><option value="6">{fa?"۶ · برنامه‌نویسی":"6 · Programming"}</option><option value="10">{fa?"۱۰ · محاسبات":"10 · Arithmetic"}</option><option value="guided">{fa?"تبدیل راهنما":"Guided only"}</option></select></label></div>
 <div className="rtlExampleSplit"><div className="rtlExampleList" role="group" aria-label={fa?"نمونه‌ها":"Examples"}>{matches.map(e=><button key={e.id} data-example={e.id} aria-pressed={example?.id===e.id} onClick={()=>setSelected(e.id)}><span>{e.title[lang]}</span><small>{e.guided?(fa?"توسعه‌یافته":"Guided"):(fa?"استاندارد":"Standard")}</small></button>)}{!matches.length&&<p role="status">{fa?"نمونه‌ای یافت نشد.":"No matching examples."}</p>}</div>
 {example&&<div className="rtlExamplePreview" data-preview-example={example.id} data-preview-mode={example.mode}><h3>{example.title[lang]}</h3><p className="hint">{example.explanation[lang]}</p><div className="rtlExampleCode"><div><small>RTL</small><pre dir="ltr">{example.source}</pre></div><div><small>{fa?"اسمبلی مورد انتظار":"Expected assembly"}</small><pre dir="ltr">{example.expected}</pre></div></div><p className="hint">{fa?"این پیش‌نمایش آموزشی است؛ برای تبدیل واقعی از موتور برنامه استفاده کنید.":"This is a teaching preview; use the engine for actual translation."}</p>{shiftLesson&&<ShiftLessonPreview key={example.id} lang={lang} lesson={shiftLesson} active={active} blocked={blocked} onLoadRtl={source=>onLoad({source,mode:"guided"})} onSendProgram={onSendProgram}/>}{maskLesson&&<MaskLessonPreview key={example.id} lang={lang} lesson={maskLesson} active={active} blocked={blocked} onLoadRtl={source=>onLoad({source,mode:"guided"})} onSendProgram={onSendProgram}/>}{divisionLesson&&<DivisionLessonPreview key={example.id} lang={lang} lesson={divisionLesson} active={active} blocked={blocked} onLoadRtl={source=>onLoad({source,mode:"guided"})} onSendProgram={onSendProgram}/>}{multiplyLesson&&<MultiplyLessonPreview key={example.id} lang={lang} lesson={multiplyLesson} active={active} blocked={blocked} onLoadRtl={source=>onLoad({source,mode:"guided"})} onSendProgram={onSendProgram}/>}<button className="primary" data-testid="rtl-library-load" disabled={!active||blocked} onClick={()=>onLoad(example)}>{fa?"بارگذاری در ویرایشگر":"Load into editor"}</button></div>}</div></div>}
 </section>;
}
