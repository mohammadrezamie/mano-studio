import {Fragment,useCallback,useLayoutEffect,useRef,useState} from "react";
import {ArrowRightLeft,BookOpen,CircuitBoard,Cpu,Activity,Search,ArrowUpRight,GraduationCap,FolderOpen} from "lucide-react";
import {matchesDiscovery} from "./discovery-search.js";
import {restoreSourceReadFocus} from "./CancelSourceRead";
import {captureProjectReviewFocus,focusProjectReview} from "./projectReadFocus";
import {KarnaughPreview} from "./KarnaughPreview";
import {DatabusPreview} from "./DatabusPreview";
import {CpuCheckpointPreview} from "./CpuCheckpointPreview";
import {StateFilePreview} from "./StateFilePreview";
import type {SavedLogicPreview} from "./project";
export type Workspace="home"|"rtl"|"cpu"|"lab"|"sequential"|"learn";
const items=[
 {id:"rtl",icon:ArrowRightLeft,kind:"translate",en:"RTL ↔ Assembly",fa:"تبدیل RTL و اسمبلی",enBody:"Translate in either direction, use the symbol keyboard, import and export text.",faBody:"تبدیل دوطرفه، صفحه‌کلید نمادها، ورود و خروج فایل متنی.",tags:"ADD LDA STA T4 RTL ASM assembly ریزعملیات"},
 {id:"cpu",icon:Cpu,kind:"simulate",en:"Basic Computer",fa:"شبیه‌ساز کامپیوتر پایه",enBody:"Trace fetch, decode, execution, registers and memory clock by clock.",faBody:"واکشی، رمزگشایی، اجرا، ثبات‌ها و حافظه را چرخه‌به‌چرخه ببینید.",tags:"PC AC DR IR AR SC fetch memory حافظه پردازنده"},
 {id:"lab",icon:CircuitBoard,kind:"lab",en:"Digital logic lab",fa:"آزمایشگاه منطق دیجیتال",enBody:"Build gates and circuits, explore adders, multiplexer and decoder.",faBody:"ساخت مدار، گیت‌ها، جمع‌کننده، مالتی‌پلکسر و رمزگشا.",tags:"AND OR XOR gate truth mux decoder گیت جدول درستی"},
 {id:"sequential",icon:Activity,kind:"lab",en:"Sequential lab",fa:"آزمایشگاه ترتیبی",enBody:"Explore flip-flops, registers, counters and timing waveforms.",faBody:"فلیپ‌فلاپ، ثبات، شمارنده و نمودار زمانی را بررسی کنید.",tags:"D JK SR T CLK Q flip flop counter clock شمارنده"},
 {id:"learn",icon:BookOpen,kind:"learn",en:"Learning academy",fa:"آکادمی یادگیری",enBody:"App guide, thirteen chapter introductions and interactive practice.",faBody:"راهنمای برنامه، درسنامه مقدماتی ۱۳ فصل و تمرین تعاملی.",tags:"Mano book chapter course help practice آموزش کتاب مانو"},
] as const;
export type HomeProjectStatus="reading"|"cancelled"|"limit"|"invalid"|"unsupported"|"draft-changed"|"draft-unavailable";
const fileStatus={
 en:{"draft-changed":"The architecture draft changed after this preview. Nothing was replaced. Open the file again to review the current draft.","draft-unavailable":"The architecture draft could not be verified. No draft was changed. Inspect or save the current architecture before trying again.",reading:"Reading project…",cancelled:"Project open cancelled. No draft was changed.",limit:"The project exceeds the supported size or component limit. No draft was changed.",invalid:"This file is not a valid supported Mano project. No draft was changed.",unsupported:"This Qt workspace is not supported here. Open it in the Qt edition; no draft was changed."},
 fa:{"draft-changed":"پیش‌نویس معماری پس از این پیش‌نمایش تغییر کرد. چیزی جایگزین نشد. برای بررسی پیش‌نویس فعلی، فایل را دوباره باز کنید.","draft-unavailable":"پیش‌نویس معماری قابل بررسی نبود. هیچ پیش‌نویسی تغییر نکرد. پیش از تلاش دوباره، معماری فعلی را بررسی یا ذخیره کنید.",reading:"در حال خواندن پروژه…",cancelled:"باز کردن پروژه لغو شد. هیچ پیش‌نویسی تغییر نکرد.",limit:"اندازه یا تعداد قطعات پروژه بیش از حد مجاز است. هیچ پیش‌نویسی تغییر نکرد.",invalid:"این فایل یک پروژهٔ معتبر و پشتیبانی‌شدهٔ مانو نیست. هیچ پیش‌نویسی تغییر نکرد.",unsupported:"این محیط Qt اینجا پشتیبانی نمی‌شود. پروژه را در نسخهٔ Qt باز کنید. هیچ پیش‌نویسی تغییر نکرد."},
};
export function HomePanel({lang,onNavigate,native,onOpenProject,onCancelProjectOpen,projectStatus,logicPreview,previewRevision,onCloseLogicPreview,architectureReplacement,onResolveArchitectureReplacement,onArchitecture}:{lang:"en"|"fa";onNavigate:(r:Workspace)=>void;native:boolean;onOpenProject:(file:File)=>void;onCancelProjectOpen:()=>void;projectStatus:HomeProjectStatus|null;logicPreview:SavedLogicPreview|null;previewRevision:number;onCloseLogicPreview:()=>void;architectureReplacement:string|null;onResolveArchitectureReplacement:(replace:boolean)=>boolean;onArchitecture:()=>void}){
 const fa=lang==="fa",[query,setQuery]=useState("");
 const fileInput=useRef<HTMLInputElement>(null),fileOpener=useRef<HTMLButtonElement>(null);
 const keepArchitecture=useRef<HTMLButtonElement>(null);
 const readStartFocus=useRef<Element|null>(null);
 const focusPreviewHeading=useCallback((heading:HTMLHeadingElement|null)=>{
  if(!heading)return;
  const {activeElement,body}=heading.ownerDocument;
  // Direct opens still receive their preview heading. A completed background
  // read must not interrupt typing or keyboard use in another Home control.
  if(activeElement===body||activeElement===fileOpener.current||activeElement===readStartFocus.current)
   heading.focus();
 },[]);
 const trackCancelReadButton=useCallback((button:HTMLButtonElement|null)=>{
  if(!button)return;
  // Recover focus before React removes Cancel on read completion, but not
  // if the reader chose a different control while the file was being read.
  return ()=>restoreSourceReadFocus(button,fileOpener.current);
 },[]);
 useLayoutEffect(()=>{
  if(architectureReplacement===null)return;
  // Cancel cleanup returns owned focus to the opener before this effect.
  // Leave newer Home tasks alone, while keeping the safe choice reachable.
  focusProjectReview(keepArchitecture.current,captureProjectReviewFocus(fileOpener.current,null,readStartFocus.current));
 },[architectureReplacement]);
 const resolveArchitecture=(replace:boolean)=>{
  if(!onResolveArchitectureReplacement(replace))fileOpener.current?.focus();
 };
 const cancelProjectOpen=()=>{onCancelProjectOpen();fileOpener.current?.focus();};
 const closePreview=()=>{onCloseLogicPreview();fileOpener.current?.focus();};
 const found=items.filter(x=>matchesDiscovery(query,[x.en,x.fa,x.enBody,x.faBody,x.tags]));
 return <section className="glass homePanel" data-testid="home-panel" aria-label={fa?"خانه":"Home"}>
 <div className="homeHero"><div><span className="eyebrow">{fa?"محیط یادگیری و مهندسی":"LEARN · BUILD · EXPERIMENT"}</span><h1 className="brandColorMotion" data-testid="home-motion-title">{fa?"معماری کامپیوتر را تجربه کنید":"Make computer architecture tangible"}</h1><p>{fa?"از نخستین گیت تا اجرای دستور؛ ابزار موردنیاز خود را انتخاب کنید.":"From your first logic gate to instruction execution. Choose a workspace to begin."}</p><div className="homeHeroActions"><button className="primary" data-testid="home-start-rtl" onClick={()=>onNavigate("rtl")}><ArrowRightLeft size={18}/>{fa?"شروع تبدیل":"Start translating"}</button><button data-testid="home-architecture" onClick={onArchitecture}><CircuitBoard size={18}/>{fa?"طراحی معماری":"Design architecture"}</button><button onClick={()=>onNavigate("learn")}><GraduationCap size={18}/>{fa?"شروع یادگیری":"Start learning"}</button>
 <button type="button" data-testid="home-project-open" ref={fileOpener} aria-describedby={projectStatus?"home-project-status":undefined} onClick={()=>fileInput.current?.click()}><FolderOpen size={18}/>{fa?"باز کردن پروژهٔ ذخیره‌شده":"Open saved project"}</button>
 {projectStatus==="reading"&&<button ref={trackCancelReadButton} type="button" data-testid="home-project-cancel" onClick={cancelProjectOpen} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();cancelProjectOpen();}}}>{fa?"لغو باز کردن پروژه":"Cancel project open"}</button>}
 <input type="file" ref={fileInput} hidden data-testid="home-project-input" accept=".mano,.datmano,.json,application/json" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file){readStartFocus.current=event.currentTarget.ownerDocument.activeElement;onOpenProject(file);}}}/>
 </div>{projectStatus&&<p id="home-project-status" data-testid="home-project-status" data-state={projectStatus} role={projectStatus==="reading"||projectStatus==="cancelled"?"status":"alert"}>{fileStatus[lang][projectStatus]}</p>}</div><div className="homeDiagram" aria-hidden="true"><div>MEMORY</div><span>↕</span><div>12-bit address · 16-bit data</div><span>↕</span><div className="homeRegisters"><b>AC</b><b>DR</b><b>IR</b></div></div></div>
 {architectureReplacement!==null&&<div className="rtlReplacePrompt projectReplacePrompt" role="group" aria-labelledby="home-architecture-question" data-testid="home-architecture-replacement" onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();resolveArchitecture(false);}}}>
  <p id="home-architecture-question">{fa?"پیش‌نویس معماری این زبانه با این فایل جایگزین شود؟":"Replace this tab’s architecture draft with this file?"} <bdi>{architectureReplacement}</bdi></p>
  <div className="rtlActions"><button type="button" ref={keepArchitecture} data-testid="home-architecture-keep" onClick={()=>resolveArchitecture(false)}>{fa?"حفظ پیش‌نویس":"Keep draft"}</button><button type="button" data-testid="home-architecture-confirm" onClick={()=>resolveArchitecture(true)}>{fa?"جایگزینی پیش‌نویس":"Replace draft"}</button></div>
 </div>}
 {logicPreview&&<Fragment key={previewRevision}>{logicPreview.kind==="karnaugh"?
  <KarnaughPreview project={logicPreview} lang={lang} native={native} onClose={closePreview} focusHeading={focusPreviewHeading}/>:
  logicPreview.kind==="databus"?<DatabusPreview project={logicPreview} lang={lang} native={native} onClose={closePreview} focusHeading={focusPreviewHeading}/>:
  logicPreview.kind==="cpu-run"?<CpuCheckpointPreview project={logicPreview} lang={lang} onClose={closePreview} focusHeading={focusPreviewHeading}/>:
  <StateFilePreview project={logicPreview} lang={lang} onClose={closePreview} focusHeading={focusPreviewHeading}/>}</Fragment>}
 <div className="homeSectionHead"><div><h2>{fa?"محیط‌های کار":"Workspaces"}</h2><p className="hint">{fa?"پنج محیط در یک برنامه":"Five workspaces, one application"}</p></div><label className="homeSearch"><Search size={17}/><input data-testid="home-search" aria-label={fa?"جستجوی ابزار":"Find a workspace"} placeholder={fa?"جستجوی ابزار یا مفهوم":"Search tools or concepts"} value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
 <div className="homeCards">{found.map(x=><button key={x.id} data-testid={"home-"+x.id} className={"homeTile "+x.kind} onClick={()=>onNavigate(x.id)}><span className="homeTileIcon"><x.icon size={23}/></span><strong>{x[lang]}</strong><span>{fa?x.faBody:x.enBody}</span><span className="homeTileLink">{fa?"باز کردن محیط":"Open workspace"}<ArrowUpRight size={15}/></span></button>)}</div>
 {!found.length&&<p role="status">{fa?"ابزاری پیدا نشد. عبارت دیگری بنویسید.":"No workspace found. Try another term."}</p>}
 <p className="homeStatus"><span className="dot"/>{native?(fa?"موتور محلی Rust · بدون نیاز به اینترنت":"Local Rust engine · offline"):(fa?"پیش‌نمایش مرورگر؛ برخی ابزارها به دسکتاپ نیاز دارند.":"Browser preview; some tools require the desktop app.")}</p>
 </section>;
}
