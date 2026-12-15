import {revealTextareaSelection} from "./revealTextareaSelection";
import {useAsyncButtonFocus,useNativeSaveFocus} from "./useNativeSaveFocus";
import {CancelSourceRead,restoreSourceReadFocus,sourceReadCancelled} from "./CancelSourceRead";
import {Component,lazy,Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import type {ReactNode} from "react";
import {captureProjectReviewFocus,useSourceReviewPromptFocus,type SourceReadReview} from "./projectReadFocus";
import {flushSync} from "react-dom";
const MonacoRtl=lazy(()=>import("./MonacoRtl"));
class EditorBoundary extends Component<{children:ReactNode;onFailure:()=>void},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true};}componentDidCatch(){this.props.onFailure();}render(){return this.state.failed?null:this.props.children;}}
import {ArrowRightLeft,FileText,Download,Play} from "lucide-react";
import {native,saveExportFile} from "./model";
import {assemblyExportWithinLimit,buildGuidedAssembly} from "./guided-export.js";
import {readSourceFile,sourceContainerLimitError,SOURCE_LIMIT_BYTES} from "./project";
import type {SavedSourceProject} from "./project";
import {sourceExportName} from "./sourceExportName";
import {useSessionDraft} from "./sessionDraft";
import {readPreference,writePreference} from "./preferences";
import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import {SourceRecoveryCopy} from "./SourceRecoveryCopy";
import {RtlExamples} from "./RtlExamples";
import {RtlSymbolPad} from "./RtlSymbolPad";
import {AssemblyRtlPanel} from "./AssemblyRtlPanel";
import {CopyTranslation} from "./CopyTranslation";
import {TranslationOrigins,selectTextareaRows} from "./TranslationOrigins";
import {WordAuditPanel} from "./WordAuditPanel";
import type {RtlExample} from "./exampleCatalog";
import {translate,diagnostic,localizeDiagnostic,sourceFileDiagnostic,focusDiagnosticRow,rtlDiagnosticSpan,roundTripCaveats,roundTripExportNotes,retainedTranslationMessage} from "./rtl";
import type {Mode,Translation,Diagnostic,RtlEditorSelection,RtlSelectionBridge} from "./rtl";
const compactSample="AC ← M[100]\nAC ← AC + M[101]\nM[102] ← AC\nS ← 0";
const samples:Record<Mode,string>={guided:"AC ← 1",auto:compactSample,untimed:"DR ← M[AR]\nAC ← DR",shorthand:compactSample,timed:"D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0"};
const labels={
 en:{title:"RTL to Assembly",desc:"Translate complete Mano instructions using the native Rust engine.",auto:"Automatic detection",guided:"Guided sequence (non-standard)",guidanceScratch:"Arithmetic wraps modulo 65536. The explicitly reserved memory word is overwritten with the original AC; E may change. Reserve it outside code and live data.",guidanceWrap:"Arithmetic wraps modulo 65536; E is preserved.",guidanceBitwise:"A 16-bit constant mask is applied with standard CIR, CLE and CME instructions. E is preserved and no scratch memory is used. This is an original guided sequence, not a named textbook instruction.",guidanceShift:"The 16-bit result discards overflow and shifts in zeros; E becomes the last bit shifted out.",guidanceRotate:"Rotate the entire 17-bit E:AC ring. E is part of the operand and may change; no bits are discarded. A full 17-step revolution returns both registers to their initial values. This explicit extension is not a new ISA opcode.",guidanceArithmeticShift:"Signed two’s-complement arithmetic right shift preserves the sign. SPA conditionally skips CME; execute this contiguous sequence in order. E receives the final discarded low bit. No timing or interrupt equivalence is implied.",guidanceUnsigned:"AC is interpreted as an unsigned 16-bit integer. The divisor is a positive power of two. Reference: Mano Basic Computer register-reference CLE, CIL and CIR; this lowering is an original guided sequence, not a textbook instruction.",guidancePreserveE:"E is preserved.",guidanceUnsignedShift:"E receives the last low bit shifted out.",guidanceStore:"The destination must be writable data memory. AC is overwritten.",guidanceClearsE:"Warning: this sequence also clears E to zero; its previous value is lost.",guidance:"This is not one named Mano instruction. The sequence reproduces the stated data result using standard instructions; timing, PC, SC and interrupt behavior are not equivalent.",untimed:"Untimed microoperations",short:"Instruction shorthand",timed:"Timed microoperations",sample:"Load example",input:"RTL source",output:"Assembly output",convert:"Translate",download:"Export assembly",ready:"Ready",busy:"Translating…",reading:"Reading file…",noNative:"Translation is available in the installed desktop application. This browser preview does not emulate the engine.",scope:"Automatic mode detects a whole document as timed or untimed (including shorthand). Only complete supported templates; mixed timed/untimed blocks and arbitrary microcode are not supported. X denotes an unknown effective address.",line:"Line",column:"Column",clear:"Clear",open:"Open RTL file"},
 fa:{title:"تبدیل RTL به اسمبلی",desc:"دستورهای کامل مانو را با موتور بومی Rust تبدیل کنید.",auto:"تشخیص خودکار",guided:"تبدیل راهنما (غیراستاندارد)",guidanceScratch:"محاسبه به پیمانه ۶۵۵۳۶ است. خانه حافظه کمکی معرفی‌شده با مقدار اولیه AC بازنویسی می‌شود و E ممکن است تغییر کند. آدرس کمکی نباید با کد یا داده‌های موردنیاز تداخل داشته باشد.",guidanceWrap:"محاسبه به پیمانه ۶۵۵۳۶ انجام می‌شود؛ E بدون تغییر می‌ماند.",guidanceBitwise:"ماسک ثابت ۱۶ بیتی با دستورهای استاندارد CIR، CLE و CME اعمال می‌شود. مقدار E حفظ می‌شود و حافظه کمکی لازم نیست. این توالی راهنمای طراحی‌شده است، نه یک دستور مستقل کتاب.",guidanceShift:"نتیجه ۱۶ بیتی است؛ بیت‌های اضافی حذف و صفر وارد می‌شود. E آخرین بیت خارج‌شده در شیفت را نگه می‌دارد.",guidanceRotate:"تمام حلقه ۱۷ بیتی E:AC می‌چرخد؛ E جزئی از عملوند است و ممکن است تغییر کند. هیچ بیتی حذف نمی‌شود. پس از ۱۷ چرخش، هر دو ثبات به مقدار اولیه بازمی‌گردند. این توسعه راهنما دستور جدید مانو نیست.",guidanceArithmeticShift:"شیفت حسابی راست با نمایش مکمل دو، علامت را حفظ می‌کند. SPA به‌صورت شرطی از CME عبور می‌کند؛ توالی باید پیوسته اجرا شود. E آخرین بیت کم‌ارزش خارج‌شده را می‌گیرد. معادل‌بودن زمان‌بندی یا وقفه تضمین نمی‌شود.",guidanceUnsigned:"مقدار AC عدد صحیح ۱۶ بیتی بدون علامت است و مقسوم‌علیه توان مثبت دو یا یک است. مرجع: دستورهای ثباتی CLE، CIL و CIR کامپیوتر پایه مانو؛ این توالی راهنمای طراحی‌شده است، نه یک دستور مستقل کتاب.",guidancePreserveE:"مقدار E حفظ می‌شود.",guidanceUnsignedShift:"E آخرین بیت کم‌ارزش خارج‌شده را نگه می‌دارد.",guidanceStore:"مقصد باید حافظه داده قابل‌نوشتن باشد. مقدار قبلی AC از بین می‌رود.",guidanceClearsE:"هشدار: این توالی ثبات E را نیز صفر می‌کند و مقدار قبلی آن از بین می‌رود.",guidance:"این ریزعملیات یک دستور مستقل مانو نیست. توالی پیشنهادی با دستورهای استاندارد نتیجه داده‌ای موردنظر را ایجاد می‌کند؛ زمان‌بندی، PC، SC و رفتار وقفه معادل نیستند.",untimed:"ریزعملیات بدون زمان",short:"دستور فشرده",timed:"ریزعملیات زمان‌دار",sample:"بارگذاری مثال",input:"ورودی RTL",output:"خروجی اسمبلی",convert:"تبدیل",download:"خروجی اسمبلی",ready:"آماده",busy:"در حال تبدیل…",reading:"در حال خواندن فایل…",noNative:"تبدیل در برنامه دسکتاپ قابل نصب انجام می‌شود. پیش‌نمایش مرورگر موتور را شبیه‌سازی نمی‌کند.",scope:"حالت خودکار ساختار کل متن را زمان‌دار یا بدون زمان (شامل دستور فشرده) تشخیص می‌دهد. فقط الگوهای کامل پشتیبانی می‌شوند. ترکیب بلوک زمان‌دار و بدون زمان و ریزعملیات دلخواه پشتیبانی نمی‌شوند. X نشان‌دهنده آدرس نامشخص است.",line:"خط",column:"ستون",clear:"پاک کردن",open:"باز کردن فایل RTL"}
};
function RtlReplacePrompt({visible,label,lang,onResolve,children,id,confirmLabel,review}:{
 visible:boolean;label:string;lang:"en"|"fa";onResolve:(confirmed:boolean)=>void;children:ReactNode;id?:string;confirmLabel?:string;review?:SourceReadReview
}){
 const keep=useRef<HTMLButtonElement>(null);
 useSourceReviewPromptFocus(keep,visible,review);
 return <div className="rtlReplacePrompt" role="group" aria-label={label} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onResolve(false);}
 }}>
  <p>{children}</p>
  <button ref={keep} data-testid={id&&id+"-cancel"} onClick={()=>onResolve(false)}>{lang==="fa"?"حفظ متن":"Keep source"}</button>
  <button className="primary" data-testid={id&&id+"-confirm"} onClick={()=>onResolve(true)}>{confirmLabel??(lang==="fa"?"جایگزینی":"Replace")}</button>
 </div>;
}
const BASIC_COMPUTER_WORDS=1<<12;
const RTL_SOURCE_DIAGNOSTIC_ID="mano-rtl-source-diagnostic";
const RTL_EDITOR_PREFERENCE="mano.rtl.editor";
const rtlEnvironmentFaults=new Set(["RTL_INTERNAL","RTL_MODE","NATIVE_REQUIRED"]);
export function RtlPanel({lang,active,theme,onSendAssembly,sourceProject,onConsumeSourceProject}:{lang:"en"|"fa";active:boolean;theme:string;onSendAssembly:(assembly:string)=>void;sourceProject:SavedSourceProject|null;onConsumeSourceProject:(value:null)=>void}){
 const {mode,setMode,source,setSource,recoveryProblem,sourceOverLimit,prepareRecoveryReplacement,sourceName:fileName,setSourceName:setFileName}=useSessionDraft<Mode>("rtl",samples.shorthand,"auto",["auto","shorthand","timed","untimed","guided"]);
 const desktopSourceBlocked=native&&sourceOverLimit;
 const t=labels[lang], [result,setResult]=useState<Translation|null>(null),[conversionError,setConversionError]=useState<Diagnostic|null>(null),[busy,setBusy]=useState(false);
 const [direction,setDirection]=useState<"forward"|"reverse">("forward"),[pendingReverse,setPendingReverse]=useState<string|null>(null);
 const forwardVisible=active&&direction==="forward";
 const forwardDirectionButton=useRef<HTMLButtonElement>(null),reverseDirectionButton=useRef<HTMLButtonElement>(null);
 const focusDirectionAfterSwitch=useRef(false);
 function switchDirection(next:"forward"|"reverse",trigger:HTMLButtonElement){
  focusDirectionAfterSwitch.current=document.activeElement===trigger;
  setDirection(next);
 }
 useLayoutEffect(()=>{
  if(!focusDirectionAfterSwitch.current)return;
  focusDirectionAfterSwitch.current=false;
  if(!active)return;
  const destination=(direction==="forward"?forwardDirectionButton:reverseDirectionButton).current;
  // A pending file replacement focuses its safe action before this effect.
  // Leave that focus in place rather than letting navigation steal it.
  if(destination&&!destination.closest("section")?.contains(document.activeElement))destination.focus({preventScroll:true});
 },[active,direction]);
 const [plain,setPlain]=useState(()=>readPreference(RTL_EDITOR_PREFERENCE)==="plain");
 const [hasOpenedMonaco,setHasOpenedMonaco]=useState(false);
 const wantsMonaco=forwardVisible&&!plain;
 useEffect(()=>{
  if(wantsMonaco)setHasOpenedMonaco(true);
 },[wantsMonaco]);
 // Avoid mounting Monaco on a plain-mode launch; retain its Undo stack once opened.
 const mountMonaco=wantsMonaco||hasOpenedMonaco;
 // An import error may temporarily cover, but must not erase, the active source diagnosis.
 const [fileError,setFileError]=useState<Diagnostic|null>(null);
 const error=fileError??conversionError;
 const displayedError=useMemo(()=>error?localizeDiagnostic(error,lang):null,[error,lang]);
 const editorError=useMemo(()=>conversionError?localizeDiagnostic(conversionError,lang):null,[conversionError,lang]);
 const invalidSource=!!editorError&&!rtlEnvironmentFaults.has(editorError.code);
 const locatedError=editorError&&invalidSource&&editorError.code!=="RTL_LIMIT"?editorError:null;
 const sourceDiagnostic=editorError
  ? (locatedError?`${t.line} ${locatedError.line}, ${t.column} ${locatedError.column} · `:"")+editorError.code+" · "+editorError.message
  : "";
 const roundTrip=useMemo(()=>result?roundTripCaveats(source):null,[result,source]);
 const assemblyClipboard=useMemo(()=>{
  if(!result)return null;
  const notes=result.guidance?[t.guidance,result.guidance==="MANO_SEQUENCE_SCRATCH_WRAP16"?t.guidanceScratch:"",result.guidance==="MANO_SEQUENCE_WRAP16"?t.guidanceWrap:"",result.guidance==="MANO_SEQUENCE_BITWISE_PRESERVES_E"?t.guidanceBitwise:"",result.guidance==="MANO_SEQUENCE_SHIFT_E"?t.guidanceShift:"",result.guidance==="MANO_SEQUENCE_ARITHMETIC_SHIFT_E"?t.guidanceArithmeticShift:"",result.guidance==="MANO_SEQUENCE_ROTATE_E_AC"?t.guidanceRotate:"",result.guidance.startsWith("MANO_SEQUENCE_STORE")?t.guidanceStore:"",result.guidance.endsWith("CLEARS_E")?t.guidanceClearsE:"",result.guidance.startsWith("MANO_SEQUENCE_UNSIGNED_")?t.guidanceUnsigned:"",result.guidance==="MANO_SEQUENCE_UNSIGNED_PRESERVES_E"?t.guidancePreserveE:"",result.guidance==="MANO_SEQUENCE_UNSIGNED_SHIFT_E"?t.guidanceUnsignedShift:""].filter(Boolean):[];
  const assemblyContent=result.guidance?buildGuidedAssembly({language:lang,guidance:result.guidance??"",notes,assembly:result.assembly}):result.assembly+"\n";
  const roundTripNotes=roundTrip?roundTripExportNotes(roundTrip).filter(note=>!result.assembly.split("\n").includes(note)):[];
  const content=roundTripNotes.length?assemblyContent+"\n"+roundTripNotes.join("\n")+"\n":assemblyContent;
  return content;
 },[result,roundTrip,lang,t]);
 const assemblyFile=useMemo(()=>assemblyClipboard===null?null:assemblyExportWithinLimit(assemblyClipboard,SOURCE_LIMIT_BYTES),[assemblyClipboard]);
 const exportTooLarge=!!result&&assemblyFile===null;
 const computerTooLarge=!!result&&!result.guidance&&result.lines.length>BASIC_COMPUTER_WORDS;
 const exportLimitId=exportTooLarge?"rtl-assembly-export-limit":undefined;
 const computerLimitId=computerTooLarge?"rtl-computer-word-limit":undefined;
 const unresolvedOperands=useMemo(()=>{
  if(!result)return null;
  let count=0,first=0;
  // Inspect the native normalized listing, not the input or its comments.
  for(const match of result.assembly.matchAll(/^(?:AND|ADD|LDA|STA|BUN|BSA|ISZ) (?:I )?X$/gm)){
   if(count===0)first=match.index+match[0].length-1;
   count++;
  }
  return count?{count,first}:null;
 },[result]);
 const unresolvedId=unresolvedOperands?"rtl-unresolved-operands":undefined;
 const retainedId=result&&conversionError?.transport?"rtl-retained-output":undefined;
 const assemblyNotes=[unresolvedId,retainedId].filter(Boolean).join(" ")||undefined;
 const assemblyOutput=useRef<HTMLTextAreaElement>(null);
 function selectFirstUnresolvedOperand(){
  const output=assemblyOutput.current;
  if(!output||!unresolvedOperands)return;
  revealTextareaSelection(output,unresolvedOperands.first,unresolvedOperands.first+1);
 }
 const [reading,setReading]=useState(false);
 const [editorFailed,setEditorFailed]=useState(false),[focusRequest,setFocusRequest]=useState(0);
 const [pendingExample,setPendingExample]=useState<Pick<RtlExample,"source"|"mode">|null>(null);
 const [pendingFile,setPendingFile]=useState<{name:string;text:string;review?:SourceReadReview}|null>(null);
 const [exporting,setExporting]=useState(false),[exportStatus,setExportStatus]=useState("");
 const trackSaveFocus=useNativeSaveFocus(forwardVisible,exporting);
 const trackConversionFocus=useAsyncButtonFocus(forwardVisible,busy);
 const [pendingClear,setPendingClear]=useState(false);
 const replacementPending=pendingClear||!!pendingFile||!!pendingExample||pendingReverse!==null;
 // Only complete standard output can be handed to the simulator as a program draft.
 const assemblyForComputer=native&&result&&!retainedId&&!busy&&!reading&&!exporting&&!replacementPending&&
  !result.guidance&&!computerTooLarge&&!unresolvedOperands&&!roundTrip?.operands&&!roundTrip?.data&&!roundTrip?.layout&&!roundTrip?.guided
  ?result.assembly:"";
 const focusEditorRef=useRef<(()=>void)|null>(null);
 const insertRef=useRef<((text:string,focusEditor:boolean)=>void)|null>(null);
 const fileButton=useRef<HTMLButtonElement>(null),cancelReadButton=useRef<HTMLButtonElement>(null);
 const revision=useRef(0),editor=useRef<HTMLTextAreaElement>(null),file=useRef<HTMLInputElement>(null);
 function clearReplacement(){setPendingClear(false);setPendingReverse(null);setPendingFile(null);setPendingExample(null);}
 function invalidate(){clearReplacement();revision.current++;setResult(null);setConversionError(null);setFileError(null);setBusy(false);setReading(false);setExportStatus("");}
 function edit(text:string){invalidate();setSource(text);}
 const editorToggle=useRef<HTMLButtonElement>(null);
 const focusOnReturn=useRef(false);
 const selectionBridge=useRef<RtlSelectionBridge|null>(null);
 const viewSelection=useRef<RtlEditorSelection|null>(null);
 function switchEditorView(){
  const el=editor.current;
  if(plain&&el){
   const {selectionStart:start,selectionEnd:end,selectionDirection}=el;
   viewSelection.current=selectionDirection==="backward"?{anchor:end,head:start}:{anchor:start,head:end};
  }else{
   viewSelection.current=selectionBridge.current?.read()??null;
  }
  const nextPlain=!plain;
  writePreference(RTL_EDITOR_PREFERENCE,nextPlain?"plain":"monaco");
  setPlain(nextPlain);
 }
 function restoreViewSelection(){
  if(!forwardVisible){viewSelection.current=null;return;}
  const selection=viewSelection.current;
  if(!selection)return;
  // A lazy editor should not reclaim focus if the user already moved elsewhere.
  const focus=!replacementPending&&document.activeElement===editorToggle.current;
  if(plain&&editor.current){
   const {anchor,head}=selection;
   viewSelection.current=null;
   if(focus)editor.current.focus();
   editor.current.setSelectionRange(Math.min(anchor,head),Math.max(anchor,head),anchor>head?"backward":"forward");
  }else if(!plain&&selectionBridge.current){
   viewSelection.current=null;
   selectionBridge.current.restore(selection,source,focus);
  }
 }
 useLayoutEffect(restoreViewSelection,[plain,forwardVisible]);

 function focusForwardEditor(){
  if(plain)editor.current?.focus();
  else if(focusEditorRef.current)focusEditorRef.current();
  else editorToggle.current?.focus();
 }
 useLayoutEffect(()=>{
  if(!forwardVisible||!focusOnReturn.current)return;
  focusOnReturn.current=false;
  if(!replacementPending)focusForwardEditor();
 },[forwardVisible,plain,replacementPending]);
 function resolveReplacement(confirmed:boolean){
  if(pendingClear){if(confirmed){setFileName("");edit("");}else setPendingClear(false);}
  else if(pendingReverse!==null){
   if(!confirmed)setPendingReverse(null);
   else if(pendingReverse===source)changeMode("auto");
   else{setFileName("");edit(pendingReverse);setMode("auto");}
  }
  else if(pendingFile){if(confirmed)acceptFile(pendingFile);else setPendingFile(null);}
  else if(pendingExample){if(confirmed)applyExample(pendingExample);else setPendingExample(null);}
  else return;
  focusForwardEditor();
 }
 function requestReverseTransfer(text:string){
  // Identical automatic input is a navigation action, not a document replacement.
  if(source===text&&mode==="auto"){
   // The latest explicit transfer supersedes older replacement choices,
   // but an in-flight translation of these same bytes can still finish.
   if(reading){revision.current++;setReading(false);}
   clearReplacement();
   focusOnReturn.current=true;
   setDirection("forward");
   return;
  }
  // Supersede older pending work without clearing the current draft or result.
  revision.current++;setExportStatus("");
  setReading(false);setBusy(false);clearReplacement();
  setDirection("forward");setPendingReverse(text);
 }
 function insertSymbol(text:string,focusEditor:boolean){
  if(reading||replacementPending)return;
  if(!plain){insertRef.current?.(text,focusEditor);return;}
  const el=editor.current;if(!el)return;
  const start=el.selectionStart,end=el.selectionEnd;
  // Commit before restoring the caret; a delayed animation frame can overwrite a newer selection.
  flushSync(()=>edit(source.slice(0,start)+text+source.slice(end)));
  if(editor.current===el){if(focusEditor)el.focus();el.setSelectionRange(start+text.length,start+text.length);}
 }
 function changeMode(value:Mode){invalidate();setMode(value);}
 function loadExample(example:Pick<RtlExample,"source"|"mode">){
  if(reading||busy||pendingClear)return;
  if(source===example.source){
   if(mode!==example.mode)changeMode(example.mode);
   return;
  }
  if(source.length>0){setPendingReverse(null);setPendingFile(null);setPendingExample(example);return;}
  applyExample(example);
 }
 function applyExample(example:Pick<RtlExample,"source"|"mode">){setFileName("");edit(example.source);setMode(example.mode);setPendingExample(null);}
 async function convert(button?:HTMLButtonElement){
  if(desktopSourceBlocked||reading||busy||replacementPending)return;
  const settleFocus=button?trackConversionFocus(button):null;
  const id=++revision.current;setExportStatus("");setConversionError(null);setFileError(null);setBusy(true);
  try{const response=await translate(source,mode);if(id===revision.current)setResult(response);}
  catch(e){if(id===revision.current){const problem=diagnostic(e);if(!problem.transport)setResult(null);setConversionError(problem);}}
  finally{const current=id===revision.current;settleFocus?.(current);if(current)setBusy(false);}
 }
 async function exportFile(button:HTMLButtonElement,annotated=false,sourceOnly=false){
  if(busy||reading||exporting||replacementPending|| (sourceOnly?(!source.length||desktopSourceBlocked):!result||(!annotated&&result.guidance)))return;
  if(sourceOnly){
   const savedRevision=revision.current;
   const snapshot=source;
   const suggested=sourceExportName(fileName,"rtl");
   if(native){
    const settleFocus=trackSaveFocus(button);
    setExporting(true);setExportStatus(lang==="fa"?"در حال ذخیره ورودی…":"Saving source…");
    try{const saved=await saveExportFile(snapshot,suggested,"rtl");if(revision.current===savedRevision)setExportStatus(saved?(lang==="fa"?"ورودی ذخیره شد: ":"Source saved: ")+saved:(lang==="fa"?"ذخیره لغو شد":"Save cancelled"));}
    catch(e){if(revision.current===savedRevision)setExportStatus((lang==="fa"?"خطای ذخیره: ":"Save failed: ")+(e instanceof Error?e.message:String(e)));}
    finally{settleFocus();setExporting(false);}
   }else{
    const url=URL.createObjectURL(new Blob([snapshot],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download=suggested;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   }
   return;
  }
  if(!result)return;
  if(assemblyFile===null)return;
  const content=assemblyFile;
  const exportName=sourceExportName(fileName,annotated?"guided":"asm");
  if(native){
   // The native dialog owns this snapshot, not any later source revision.
   const savedRevision=revision.current;
   const settleFocus=trackSaveFocus(button);
   setExporting(true);setExportStatus(lang==="fa"?"در حال ذخیره…":"Saving…");
   try{const saved=await saveExportFile(content,exportName,annotated?"guided":"asm");if(revision.current===savedRevision)setExportStatus(saved?(lang==="fa"?"ذخیره شد: ":"Saved: ")+saved:(lang==="fa"?"ذخیره لغو شد":"Save cancelled"));}
   catch(e){if(revision.current===savedRevision)setExportStatus((lang==="fa"?"خطای ذخیره: ":"Save failed: ")+(e instanceof Error?e.message:String(e)));}
   finally{settleFocus();setExporting(false);}
   return;
  }
  const url=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download=exportName;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function acceptFile(value:{name:string;text:string}){edit(value.text);setFileName(value.name);}
 function offerFile(value:{name:string;text:string;review?:SourceReadReview}):"opened"|"confirmation"{
  if(value.text===source){setFileName(value.name);return "opened";}
  if(source.length>0){setPendingFile(value);return "confirmation";}
  acceptFile(value);return "opened";
 }
 function startFileRequest(){
  const id=++revision.current;
  setExportStatus("");setFileError(null);setBusy(false);setReading(false);setPendingReverse(null);setPendingFile(null);setPendingExample(null);setPendingClear(false);
  return id;
 }
 useLayoutEffect(()=>{
  if(!active||!sourceProject)return;
  if(sourceProject.kind==="asm"){setDirection("reverse");return;}
  setDirection("forward");
  startFileRequest();
  if(offerFile(sourceProject)==="opened"){
   // Home disappears on a successful open. Keep focus in the destination
   // without raising the virtual keyboard for a touch user.
   if(forwardVisible)forwardDirectionButton.current?.focus({preventScroll:true});
   else focusDirectionAfterSwitch.current=true;
  }
  onConsumeSourceProject(null);
 },[active,sourceProject,onConsumeSourceProject]);
 function cancelSourceRead(){
  if(!forwardVisible||!reading)return;
  revision.current++;
  setReading(false);setExportStatus(sourceReadCancelled(lang));
  fileButton.current?.focus();
 }
 async function loadFile(f:File|undefined){
  if(!f)return;
  // Cancel stale work, but keep the completed result until the source changes.
  const id=startFileRequest();
  const limit=sourceContainerLimitError(f.size,f.name);
  if(limit){setFileError(sourceFileDiagnostic(new Error(limit),f.name,"rtl"));return;}
  setReading(true);
  let confirmation=false;
  try{
   const bytes=await f.arrayBuffer();
   if(id!==revision.current)return;
   const text=readSourceFile(bytes,f.name,"rtl");
   const review=fileButton.current?.closest("section")?.hidden?undefined:
    {ownership:captureProjectReviewFocus(fileButton.current,cancelReadButton.current)};
   // Accepting into an empty draft invalidates this read immediately.
   // Return focus from its disappearing Cancel action before that happens.
   if(!source.length&&text!==source)restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
   confirmation=offerFile({name:f.name,text,review})==="confirmation";
  }catch(cause){if(id===revision.current)setFileError(sourceFileDiagnostic(cause,f.name,"rtl"));}
  finally{if(id===revision.current){
   if(!confirmation)restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
   setReading(false);
  }}
 }
 function focusError(){
  if(!locatedError||fileError)return;
  if(!plain){setFocusRequest(n=>n+1);return;}
  focusDiagnosticRow(editor.current,locatedError.line,row=>rtlDiagnosticSpan(row,locatedError.line,locatedError.column,locatedError.code));
 }
 return <><section className="glass rtlPanel" hidden={!forwardVisible} data-testid="rtl-panel">
 <div className="rtlHeading"><div className="logo"><ArrowRightLeft size={23}/></div><div><h1>{t.title}</h1><p className="hint">{t.desc}</p></div><span className="grow"/><span className="chip">{native?"RUST":lang==="fa"?"نیازمند نسخه دسکتاپ":"DESKTOP REQUIRED"}</span></div>
 <div className="rtlDirection"><button type="button" ref={forwardDirectionButton} aria-pressed="true" data-testid="direction-forward-active">{lang==="fa"?"RTL به اسمبلی":"RTL to assembly"}</button><button type="button" aria-pressed="false" data-testid="direction-reverse" onClick={event=>switchDirection("reverse",event.currentTarget)}>{lang==="fa"?"اسمبلی به RTL":"Assembly to RTL"}</button></div>
 {pendingReverse!==null&&<RtlReplacePrompt id="reverse-transfer" visible={forwardVisible} lang={lang} label={lang==="fa"?"جایگزینی با خروجی مبدل معکوس":"Replace with reverse translation"} onResolve={resolveReplacement}>
  {lang==="fa"?"متن RTL فعلی با خروجی مبدل معکوس جایگزین شود؟":"Replace the current RTL draft with the reverse translation?"}
 </RtlReplacePrompt>}
 <div className="rtlActions"><label><span className="eyebrow">{lang==="fa"?"حالت":"MODE"}</span><select data-testid="rtl-mode" value={mode} onChange={e=>changeMode(e.target.value as Mode)}><option value="auto">{t.auto}</option><option value="shorthand">{t.short}</option><option value="timed">{t.timed}</option><option value="untimed">{t.untimed}</option><option value="guided">{t.guided}</option></select></label><button data-testid="rtl-example" disabled={reading||busy||pendingClear} onClick={()=>loadExample({source:samples[mode],mode})}>{t.sample}</button><button ref={fileButton} type="button" data-testid="rtl-open-source" onClick={()=>file.current?.click()}><FileText size={16}/>{t.open}</button>{reading&&<CancelSourceRead scope="rtl" lang={lang} onCancel={cancelSourceRead} buttonRef={cancelReadButton}/>}<button type="button" data-testid="rtl-save-source" aria-describedby={desktopSourceBlocked?"source-recovery-rtl":undefined} disabled={desktopSourceBlocked||!source.length||reading||busy||exporting||replacementPending} onClick={event=>void exportFile(event.currentTarget,false,true)}><Download size={16}/>{lang==="fa"?"ذخیره ورودی RTL":"Save RTL source"}</button><input ref={file} data-testid="rtl-file-input" hidden type="file" accept=".rtl,.txt,.mano,text/plain" onChange={e=>{void loadFile(e.target.files?.[0]);e.target.value="";}}/><div className="grow"/><button data-testid="rtl-convert" className="primary" aria-describedby={desktopSourceBlocked?"source-recovery-rtl":undefined} disabled={!native||desktopSourceBlocked||busy||reading||replacementPending||!source.trim()} onClick={event=>void convert(event.currentTarget)}><Play size={16}/>{t.convert}</button></div>
 {!native&&<p className="hint">{t.noNative}</p>}
 <RtlExamples lang={lang} active={forwardVisible} blocked={busy||reading||exporting||replacementPending} onLoad={loadExample} onSendProgram={onSendAssembly}/>
 <RtlSymbolPad lang={lang} onInsert={insertSymbol} disabled={reading||replacementPending}/>
 {fileName&&<p className="hint" data-testid="rtl-file-name">{lang==="fa"?"فایل ورودی:":"Source file:"} <bdi>{fileName}</bdi></p>}
 {pendingFile&&<RtlReplacePrompt id="rtl-file" visible={forwardVisible} review={pendingFile.review} lang={lang} label={lang==="fa"?"جایگزینی با فایل":"Replace with file"} onResolve={resolveReplacement}>
  {lang==="fa"?"متن فعلی با فایل انتخاب‌شده جایگزین شود؟":"Replace the current source with the selected file?"} <bdi>{pendingFile.name}</bdi>
 </RtlReplacePrompt>}
 {pendingExample&&<RtlReplacePrompt id="rtl-example" visible={forwardVisible} lang={lang} label={lang==="fa"?"جایگزینی متن":"Replace source"} onResolve={resolveReplacement}>
  {lang==="fa"?"متن فعلی با مثال جایگزین شود؟":"Replace the current source with this example?"}
 </RtlReplacePrompt>}
 {pendingClear&&<RtlReplacePrompt visible={forwardVisible} lang={lang} label={lang==="fa"?"پاک کردن ورودی RTL":"Clear RTL source"} confirmLabel={lang==="fa"?"پاک کردن متن":"Clear source"} onResolve={resolveReplacement}>
  {lang==="fa"?"متن فعلی RTL و خروجی تبدیل پاک شوند؟ فایل روی دستگاه تغییر نمی‌کند.":"Clear the current RTL draft and translation? The original file is not changed."}
 </RtlReplacePrompt>}
 <div className="rtlEditorChoice"><button ref={editorToggle} data-testid="rtl-editor-toggle" onClick={switchEditorView} disabled={editorFailed}>{plain?(lang==="fa"?"ویرایشگر حرفه‌ای":"Use Monaco editor"):(lang==="fa"?"ویرایشگر ساده":"Use plain text editor")}</button>{editorFailed&&<span className="hint">{lang==="fa"?"ویرایشگر حرفه‌ای بارگذاری نشد؛ حالت ساده فعال است.":"Monaco could not load; plain text editing is available."}</span>}</div>
 <div className="rtlEditors"><label htmlFor={plain?"rtl-plain-input":undefined}><span>{t.input}</span>{mountMonaco&&!editorFailed&&<div hidden={plain}><EditorBoundary onFailure={()=>{setEditorFailed(true);setPlain(true);}}><Suspense fallback={<div className="monacoHost" role="status">{lang==="fa"?"بارگذاری ویرایشگر…":"Loading editor…"}</div>}><MonacoRtl selectionBridge={selectionBridge} onReady={restoreViewSelection} focusEditorRef={focusEditorRef} insertRef={insertRef} value={source} onChange={edit} onConvert={()=>{if(native&&!busy&&!reading&&source.trim())void convert();}} error={locatedError} focusRequest={focusRequest} label={t.input} theme={theme==="light"?"light":"dark"} onFailure={()=>{setEditorFailed(true);setPlain(true);}}/></Suspense></EditorBoundary></div>}{(plain||!mountMonaco)&&<textarea ref={editor} id="rtl-plain-input" data-testid="rtl-source" aria-label={t.input} aria-invalid={invalidSource||undefined} aria-describedby={desktopSourceBlocked?"source-recovery-rtl":sourceDiagnostic?RTL_SOURCE_DIAGNOSTIC_ID:undefined} value={source} onChange={e=>edit(e.target.value)} spellCheck={false} dir="ltr" onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&native&&!busy&&!reading&&source.trim()){e.preventDefault();void convert();}}}/>}</label><label><span>{t.output}</span><textarea ref={assemblyOutput} data-testid="rtl-output" aria-describedby={assemblyNotes} value={result?.assembly??""} readOnly dir="ltr" spellCheck={false}/></label></div>
 {retainedId&&<p id={retainedId} data-testid={retainedId} className="hint" role="status">{retainedTranslationMessage(lang)}</p>}
 {result&&native&&<WordAuditPanel id="rtl" lang={lang} assembly={result.assembly} rtl={null} program={!!result.program} guided={!!result.guidance||!!roundTrip?.guided} active={forwardVisible} disabled={busy||reading||exporting||replacementPending}/>}
 {result?.origins&&<TranslationOrigins id="rtl" lang={lang} source={source} output={result.assembly} rows={result.origins} active={forwardVisible} disabled={busy||reading||exporting||replacementPending} guided={!!result.guidance} program={!!result.program} onSource={line=>plain?selectTextareaRows(editor.current,line):selectionBridge.current?.selectRows(line,line)??false} onOutput={(first,last)=>selectTextareaRows(assemblyOutput.current,first,last)}/>}
 {result&&assemblyClipboard!==null&&<CopyTranslation id="rtl" lang={lang} active={forwardVisible} content={assemblyFile??assemblyClipboard} disabled={busy||reading||exporting||replacementPending} annotated={!!result.guidance||!!(roundTrip?.operands||roundTrip?.data||roundTrip?.layout||roundTrip?.guided)}/>}
 {unresolvedOperands&&<div className="rtlActions">
  <p id="rtl-unresolved-operands" data-testid="rtl-unresolved-operands" className="rtlError" role="status">
   {lang==="fa"?`${unresolvedOperands.count.toLocaleString("fa-IR")} عملوند هنوز آدرس ندارد. `:`${unresolvedOperands.count} ${unresolvedOperands.count===1?"operand has":"operands have"} no address yet. `}
   {lang==="fa"?"قبل از اسمبل یا اجرا، به‌جای ":"Before assembling or running, replace "}<bdi dir="ltr">X</bdi>{lang==="fa"?" آدرس مؤثر واقعی را وارد کنید.":" with the actual effective address."}
  </p>
  <button type="button" data-testid="rtl-unresolved-jump" onClick={selectFirstUnresolvedOperand}>
   {lang==="fa"?"انتخاب اولین آدرس نامشخص":"Select first missing address"}
  </button>
 </div>}
 {exportTooLarge&&<p id={exportLimitId} data-testid={exportLimitId} className="rtlError" role="status">
  {lang==="fa"?"خروجی اسمبلی از سقف یک مِبی‌بایت بیشتر است. نتیجه را می‌توان کپی کرد، اما برای ذخیره در فایل، ورودی RTL را به بخش‌های کامل کوچک‌تر تقسیم کنید.":"Assembly output exceeds the one MiB file limit. You can copy the result; split the RTL into smaller complete sections to export it."}
 </p>}
 {computerTooLarge&&<p id={computerLimitId} data-testid={computerLimitId} className="rtlError" role="status">
  {lang==="fa"?"این فهرست در حافظهٔ ۴۰۹۶ کلمه‌ای کامپیوتر پایه جا نمی‌شود؛ برای اجرا آن را به برنامه‌های کوچک‌تر تقسیم کنید.":"This listing does not fit the Basic Computer's 4096-word memory. Use a smaller program to run it."}
 </p>}
 <SourceRecoveryNotice kind="rtl" lang={lang} problem={recoveryProblem} desktopBlocked={desktopSourceBlocked} active={forwardVisible} replacementBlocked={busy||reading||exporting||replacementPending} prepareReplacement={prepareRecoveryReplacement} onReplaced={focusForwardEditor}/>
 <SourceRecoveryCopy<Mode> kind="rtl" lang={lang} active={forwardVisible} disabled={busy||reading||exporting||replacementPending} overLimit={sourceOverLimit} draft={{source,mode,sourceName:fileName}} modes={["auto","shorthand","timed","untimed","guided"]} onRestore={copy=>{edit(copy.source);setFileName(copy.sourceName);setMode(copy.mode);}}/>
 <span id={RTL_SOURCE_DIAGNOSTIC_ID} className="visuallyHidden" role="alert" aria-atomic="true">{sourceDiagnostic}</span>
 <div className="rtlActions"><span role="status" data-testid="rtl-status" aria-hidden={error?true:undefined}>{exportStatus||(reading?t.reading:busy?t.busy:error?error.code:result?result.lines.length+" · "+t.ready:t.ready)}</span><div className="grow"/><button disabled={!source.length||reading||busy||exporting||replacementPending} onClick={()=>setPendingClear(true)}>{t.clear}</button><button type="button" data-testid="rtl-send-computer" aria-describedby={[unresolvedId,computerLimitId,retainedId].filter(Boolean).join(" ")||undefined} disabled={!assemblyForComputer} onClick={()=>{if(assemblyForComputer)onSendAssembly(assemblyForComputer);}}>
  {lang==="fa"?"انتقال به آزمایش پردازنده":"Send to Basic Computer"}
 </button><button data-testid="rtl-export" aria-describedby={[unresolvedId,exportLimitId].filter(Boolean).join(" ")||undefined} data-native={native?"true":"false"} disabled={!result||busy||reading||exporting||replacementPending||!!result.guidance||exportTooLarge} onClick={event=>void exportFile(event.currentTarget)}><Download size={16}/>{exporting?(lang==="fa"?"در حال ذخیره…":"Saving…"):t.download}</button>{result?.guidance&&<button data-testid="rtl-export-guided" aria-describedby={[unresolvedId,exportLimitId].filter(Boolean).join(" ")||undefined} disabled={busy||reading||exporting||replacementPending||exportTooLarge} onClick={event=>void exportFile(event.currentTarget,true)}><Download size={16}/>{lang==="fa"?"خروجی راهنما همراه هشدار":"Export annotated guided ASM"}</button>}</div>
 {roundTrip&&(roundTrip.operands||roundTrip.data||roundTrip.layout||roundTrip.guided)&&<p className="rtlError" role="status" data-testid="rtl-round-trip-notice">
  {lang==="fa"?"این RTL از تبدیل معکوس هشدار دارد. ":"This RTL carries a reverse-conversion notice. "}
  {roundTrip.operands&&(lang==="fa"?"آدرس عملوند اصلی حفظ نشده است؛ X را پیش از اسمبل تعیین کنید. ":"Original operand addresses were not preserved; resolve X before assembly. ")}
  {roundTrip.data&&(lang==="fa"?"کلمه‌های دادهٔ اصلی بازسازی نمی‌شوند. ":"The original data words are not reproduced. ")}
  {roundTrip.layout&&(lang==="fa"?"چیدمان حافظهٔ اصلی بازسازی نمی‌شود. ":"The original memory layout is not reproduced. ")}
  {roundTrip.guided&&(lang==="fa"?"این دستورها از یک توالی راهنما آمده‌اند؛ معادل یک ریزعملیات مانو نیستند. ":"These instructions came from a guided sequence, not a single Mano microoperation. ")}
  {(roundTrip.data||roundTrip.layout)&&(lang==="fa"?"فایل اسمبلی اصلی را نگه دارید.":"Keep the original assembly file.")}
 </p>}
 {result?.program&&<p className="hint" data-testid="rtl-program-info" dir="auto">{lang==="fa"?"تصویر حافظه بازسازی‌شده: ":"Reconstructed memory image: "}<bdi>ENTRY {result.program.entry.toString(16).toUpperCase().padStart(3,"0")} · {result.program.words} {lang==="fa"?"کلمه حافظه":"memory words"} · {result.program.data_words} {lang==="fa"?"داده":"data words"}</bdi></p>}
 {result&&!result.guidance&&!roundTrip?.guided&&<p className="hint" data-testid="rtl-classification">{lang==="fa"?"دستورهای استاندارد کامپیوتر پایه مانو.":"Standard Mano Basic Computer instructions."}</p>}
 {displayedError?.origin==="file"
  ? <p className="rtlError" data-testid="rtl-error" role="alert" title={error?.message}>{displayedError.code} · {displayedError.message}</p>
  : sourceDiagnostic&&(locatedError
    ? <button className="rtlError" data-testid="rtl-error" onClick={focusError} title={error?.message}>{sourceDiagnostic}</button>
    : <p className="rtlError" data-testid="rtl-error" title={error?.message}>{sourceDiagnostic}</p>)}
 {result?.guidance&&<p role="alert" data-testid="rtl-guidance" className="rtlError">{t.guidance} {result.guidance.startsWith("MANO_SEQUENCE_UNSIGNED_")&&t.guidanceUnsigned} {result.guidance==="MANO_SEQUENCE_UNSIGNED_PRESERVES_E"&&t.guidancePreserveE} {result.guidance==="MANO_SEQUENCE_UNSIGNED_SHIFT_E"&&t.guidanceUnsignedShift} {result.guidance==="MANO_SEQUENCE_UNSIGNED_CLEARS_E"&&t.guidanceClearsE} {(result.guidance==="MANO_SEQUENCE_CLEARS_E"||result.guidance==="MANO_SEQUENCE_STORE_CLEARS_E")&&t.guidanceClearsE} {result.guidance==="MANO_SEQUENCE_WRAP16"&&t.guidanceWrap} {result.guidance==="MANO_SEQUENCE_BITWISE_PRESERVES_E"&&t.guidanceBitwise} {result.guidance==="MANO_SEQUENCE_SCRATCH_WRAP16"&&t.guidanceScratch} {result.guidance==="MANO_SEQUENCE_SHIFT_E"&&t.guidanceShift} {result.guidance==="MANO_SEQUENCE_ARITHMETIC_SHIFT_E"&&t.guidanceArithmeticShift} {result.guidance==="MANO_SEQUENCE_ROTATE_E_AC"&&t.guidanceRotate} {(result.guidance==="MANO_SEQUENCE_STORE_CLOBBERS_AC"||result.guidance==="MANO_SEQUENCE_STORE_CLEARS_E")&&t.guidanceStore} · {result.guidance}</p>}
 <p className="hint">{t.scope}</p></section><AssemblyRtlPanel lang={lang} active={active&&direction==="reverse"} onForward={trigger=>switchDirection("forward",trigger)} directionButtonRef={reverseDirectionButton} onUseRtl={requestReverseTransfer} sourceProject={sourceProject?.kind==="asm"?sourceProject:null} onConsumeSourceProject={onConsumeSourceProject}/></>;
}
