import {useAsyncButtonFocus,useNativeSaveFocus} from "./useNativeSaveFocus";
import {CancelSourceRead,restoreSourceReadFocus,sourceReadCancelled} from "./CancelSourceRead";
import {useLayoutEffect,useMemo,useRef,useState} from "react";
import type {RefObject} from "react";
import {captureProjectReviewFocus,useSourceReviewPromptFocus,type SourceReadReview} from "./projectReadFocus";
import {ArrowRightLeft,Download,FileText,Play} from "lucide-react";
import {native,saveExportFile} from "./model";
import {readSourceFile,sourceContainerLimitError,SOURCE_LIMIT_BYTES} from "./project";
import type {SavedSourceProject} from "./project";
import {sourceExportName} from "./sourceExportName";
import {useSessionDraft} from "./sessionDraft";
import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import {SourceRecoveryCopy} from "./SourceRecoveryCopy";
import {CopyTranslation} from "./CopyTranslation";
import {TranslationOrigins,selectTextareaRows} from "./TranslationOrigins";
import {WordAuditPanel} from "./WordAuditPanel";
import {reverseTranslate,diagnostic,localizeDiagnostic,sourceFileDiagnostic,roundTripCaveats,reverseOutputOmitsOperands,assemblyDiagnosticColumn,assemblyDiagnosticSpan,focusDiagnosticRow,retainedTranslationMessage} from "./rtl";
import type {ReverseMode,ReverseTranslation,Diagnostic} from "./rtl";
const SOURCE_DIAGNOSTIC_ID="mano-asm-source-diagnostic";
const NUMERIC_INPUT_ID="mano-asm-numeric-input";
const OPERAND_LOSS_ID="mano-reverse-operands-note";
const PROGRAM_LOSS_ID="mano-reverse-data-note";
const INHERITED_NOTICE_ID="mano-reverse-inherited-note";
const assemblyLineFaults=new Set([
 "ASM_ADDRESS","ASM_AFTER_END","ASM_BOM","ASM_DATA","ASM_DIRECTIVE","ASM_DUPLICATE_LABEL","ASM_LABEL",
 "ASM_OPCODE","ASM_OPERAND","ASM_OVERLAP","ASM_RANGE","ASM_UNDEFINED_LABEL","ASM_UNRESOLVED",
]);
const sample="ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, DEC 5\nB, DEC 2\nSUM, DEC 0\nEND";
export function AssemblyRtlPanel({lang,active,onForward,directionButtonRef,onUseRtl,sourceProject,onConsumeSourceProject}:{lang:"en"|"fa";active:boolean;onForward:(trigger:HTMLButtonElement)=>void;directionButtonRef:RefObject<HTMLButtonElement|null>;onUseRtl:(text:string)=>void;sourceProject:SavedSourceProject|null;onConsumeSourceProject:(value:null)=>void}){
 const fa=lang==="fa";
 const rtlOutput=useRef<HTMLTextAreaElement>(null);
 const formatControl=useRef<HTMLSelectElement>(null);
 const {mode,setMode,source,setSource,recoveryProblem,sourceOverLimit,prepareRecoveryReplacement,sourceName:name,setSourceName:setName}=useSessionDraft<ReverseMode>("asm",sample,"compact",["compact","addressed","timed","execution","untimed","program"]);
 const desktopSourceBlocked=native&&sourceOverLimit;
 const [exporting,setExporting]=useState(false),[exportStatus,setExportStatus]=useState("");
 const trackSaveFocus=useNativeSaveFocus(active,exporting);
 const [result,setResult]=useState<ReverseTranslation|null>(null),[conversionError,setConversionError]=useState<Diagnostic|null>(null),[busy,setBusy]=useState(false),[reading,setReading]=useState(false),[pending,setPending]=useState<{name:string;text:string;review?:SourceReadReview}|null>(null);
 // File read failures do not replace the diagnosis attached to the current source.
 const [fileError,setFileError]=useState<Diagnostic|null>(null);
 const faultCode=conversionError?.code??"";
 const instructionFault=assemblyLineFaults.has(faultCode);
 const outputLimit=faultCode==="ASM_RTL_LIMIT";
 const sourceInvalid=instructionFault||faultCode==="ASM_EMPTY"||faultCode==="ASM_LIMIT";
 // A reverse-conversion size limit can identify a useful split point without
 // marking syntactically valid Assembly as an invalid instruction.
 const destinationLine=conversionError&&(instructionFault||(outputLimit&&conversionError.line>1))
  ? conversionError.line
  : null;
 const column=assemblyDiagnosticColumn(faultCode,conversionError?.column);
 const diagnosticAction=destinationLine===null?"":outputLimit
  ? (fa?`تقسیم پیش از خط ${destinationLine}`:`Split before line ${destinationLine}`)
  : `${fa?"خط":"Line"} ${destinationLine}`+(column===undefined?"":`, ${fa?"ستون":"column"} ${column}`);
 const sourceDiagnostic=conversionError
  ? [diagnosticAction,conversionError.code,localizeDiagnostic(conversionError,lang).message].filter(Boolean).join(" · ")
  : "";
 const inherited=useMemo(()=>result?roundTripCaveats(result.rtl,false):null,[result]);
 const losesOperands=useMemo(()=>!!result&&reverseOutputOmitsOperands(result.rtl),[result]);
 const losesProgram=!!result&&(result.data_words>0||result.layout_omitted);
 const hasInheritedNotice=!!(inherited?.operands||inherited?.data||inherited?.layout||inherited?.guided);
 const retainedId=result&&conversionError?.transport?"reverse-retained-output":undefined;
 const outputNotes=[losesOperands?OPERAND_LOSS_ID:"",losesProgram?PROGRAM_LOSS_ID:"",
  hasInheritedNotice?INHERITED_NOTICE_ID:"",retainedId].filter(Boolean).join(" ")||undefined;
 const trackConversionFocus=useAsyncButtonFocus(active,busy);
 const conversionBlocked=busy||reading||!!pending;
 const actionsBlocked=conversionBlocked||exporting;
 const outputFile=useMemo(()=>{if(!result)return null;return new TextEncoder().encode(result.rtl).length<SOURCE_LIMIT_BYTES?result.rtl+"\n":result.rtl;},[result]);
 const fileButton=useRef<HTMLButtonElement>(null),cancelReadButton=useRef<HTMLButtonElement>(null);
 const revision=useRef(0),file=useRef<HTMLInputElement>(null),editor=useRef<HTMLTextAreaElement>(null);
 const keep=useRef<HTMLButtonElement>(null);
 useSourceReviewPromptFocus(keep,active&&pending!==null,pending?.review,pending);
 function invalidate(){revision.current++;setResult(null);setConversionError(null);setFileError(null);setPending(null);setBusy(false);setReading(false);setExportStatus("");}
 function edit(text:string){invalidate();setSource(text);}
 function accept(f:{name:string;text:string}){edit(f.text);setName(f.name);}
 function loadExample(){
  if(reading||busy||source===sample)return;
  const value={name:"",text:sample};
  if(source.length>0)setPending(value);else accept(value);
 }
 function resolveReplacement(replace:boolean){
  if(!pending)return;
  if(replace)accept(pending);else setPending(null);
  editor.current?.focus();
 }
 function offerFile(value:{name:string;text:string;review?:SourceReadReview}):"opened"|"confirmation"{
  if(value.text===source){setName(value.name);return "opened";}
  if(source.length>0){setPending(value);return "confirmation";}
  accept(value);return "opened";
 }
 function startFileRequest(){
  const id=++revision.current;
  setExportStatus("");setFileError(null);setBusy(false);setReading(false);setPending(null);
  return id;
 }
 useLayoutEffect(()=>{
  if(!active||!sourceProject)return;
  startFileRequest();
  if(offerFile(sourceProject)==="opened")directionButtonRef.current?.focus({preventScroll:true});
  onConsumeSourceProject(null);
 },[active,sourceProject,onConsumeSourceProject]);
 function cancelSourceRead(){
  if(!active||!reading)return;
  revision.current++;
  setReading(false);setExportStatus(sourceReadCancelled(lang));
  fileButton.current?.focus();
 }
 async function load(f?:File){
  if(!f)return;
  // Cancel stale work, but keep the completed result until the source changes.
  const id=startFileRequest();
  const limit=sourceContainerLimitError(f.size,f.name);
  if(limit){setFileError(sourceFileDiagnostic(new Error(limit),f.name,"asm"));return;}
  setReading(true);
  let confirmation=false;
  try{
   const bytes=await f.arrayBuffer();
   if(id!==revision.current)return;
   const text=readSourceFile(bytes,f.name,"asm");
   const review=fileButton.current?.closest("section")?.hidden?undefined:
    {ownership:captureProjectReviewFocus(fileButton.current,cancelReadButton.current)};
   // Accepting into an empty draft invalidates this read immediately.
   // Return focus from its disappearing Cancel action before that happens.
   if(!source.length&&text!==source)restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
   confirmation=offerFile({name:f.name,text,review})==="confirmation";
  }catch(cause){if(id===revision.current)setFileError(sourceFileDiagnostic(cause,f.name,"asm"));}
  finally{if(id===revision.current){
   if(!confirmation)restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
   setReading(false);
  }}
 }
 async function convert(target:ReverseMode=mode,button?:HTMLButtonElement){
  const recovering=target!==mode;
  // Save As owns the older snapshot. A normal translation of the current
  // draft stays available; only the result's recovery shortcuts wait for it.
  if(!native||desktopSourceBlocked||conversionBlocked||(recovering&&exporting)||!source.trim())return;
  // A different rendering may fail (for example on a larger formatted
  // listing). Keep the original result and its format until a valid reply.
  if(recovering)formatControl.current?.focus();
  const settleFocus=button?trackConversionFocus(button):null;
  const id=++revision.current;setExportStatus("");setBusy(true);setConversionError(null);setFileError(null);
  try{
   const next=await reverseTranslate(source,target);
   if(id!==revision.current)return;
   if(recovering)setMode(target);
   setResult(next);
  }
  catch(e){if(id===revision.current){const problem=diagnostic(e);if(!recovering&&!problem.transport)setResult(null);setConversionError(problem);}}
  finally{const current=id===revision.current;settleFocus?.(current);if(current)setBusy(false);}
 }
 async function save(button:HTMLButtonElement,sourceOnly=false){
  if(busy||reading||pending||exporting||(sourceOnly?(!source.length||desktopSourceBlocked):!result))return;
  const format=sourceOnly?"asm":"rtl";
  const exportName=sourceExportName(name,format);
  // Preserve the draft exactly; only converted output may receive a final LF.
  const content=sourceOnly?source:outputFile;
  if(content===null)return;
  if(native){
   // The native dialog owns this snapshot, not any later source revision.
   const savedRevision=revision.current;
   const settleFocus=trackSaveFocus(button);
   setExporting(true);setExportStatus(sourceOnly?(fa?"در حال ذخیره ورودی…":"Saving source…"):(fa?"در حال ذخیره…":"Saving…"));
   try{const saved=await saveExportFile(content,exportName,format);if(revision.current===savedRevision)setExportStatus(saved?(sourceOnly?(fa?"ورودی ذخیره شد: ":"Source saved: "):(fa?"ذخیره شد: ":"Saved: "))+saved:(fa?"ذخیره لغو شد":"Save cancelled"));}
   catch(e){if(revision.current===savedRevision)setExportStatus((fa?"خطای ذخیره: ":"Save failed: ")+(e instanceof Error?e.message:String(e)));}
   finally{settleFocus();setExporting(false);}
   return;
  }
  const url=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=exportName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function focusError(){
  if(destinationLine===null)return;
  focusDiagnosticRow(editor.current,destinationLine,row=>column!==undefined
   ? assemblyDiagnosticSpan(row,destinationLine,column,faultCode)
   : {start:0,end:outputLimit?0:row.length});
 }
 return <section className="glass rtlPanel" hidden={!active} data-testid="reverse-panel">
 <div className="rtlHeading"><div className="logo"><ArrowRightLeft size={23}/></div><div><h1>{fa?"تبدیل اسمبلی به RTL":"Assembly to RTL"}</h1><p className="hint">{fa?"نمایش ریزعملیات استاندارد کامپیوتر پایه مانو":"Canonical Mano Basic Computer microoperations"}</p></div></div>
 <div className="rtlDirection"><button type="button" aria-pressed="false" data-testid="direction-forward" onClick={event=>onForward(event.currentTarget)}>{fa?"RTL به اسمبلی":"RTL to assembly"}</button><button type="button" ref={directionButtonRef} aria-pressed="true" data-testid="direction-reverse-active">{fa?"اسمبلی به RTL":"Assembly to RTL"}</button></div>
 <div className="rtlActions"><label><span>{fa?"نوع خروجی":"Output format"}</span><select ref={formatControl} data-testid="reverse-mode" value={mode} onChange={e=>{invalidate();setMode(e.target.value as ReverseMode);}}><option value="compact">{fa?"فشرده، با آدرس دقیق":"Compact, exact operands"}</option><option value="program">{fa?"برنامه کامل؛ حفظ داده و چیدمان":"Full program; preserve data and layout"}</option><option value="addressed">{fa?"زمان‌دار، با حفظ آدرس":"Timed, preserve operands"}</option><option value="timed">{fa?"زمان‌دار، همراه واکشی":"Timed, with fetch"}</option><option value="execution">{fa?"زمان‌دار، فقط اجرا":"Timed execution only"}</option><option value="untimed">{fa?"ریزعملیات بدون زمان":"Untimed microoperations"}</option></select></label>
 <button data-testid="reverse-example" disabled={reading||busy} onClick={loadExample}>{fa?"بارگذاری مثال":"Load example"}</button><button ref={fileButton} type="button" data-testid="reverse-open-source" onClick={()=>file.current?.click()}><FileText size={16}/>{fa?"باز کردن فایل اسمبلی":"Open assembly file"}</button>{reading&&<CancelSourceRead scope="reverse" lang={lang} onCancel={cancelSourceRead} buttonRef={cancelReadButton}/>}<button type="button" data-testid="reverse-save-source" aria-describedby={desktopSourceBlocked?"source-recovery-asm":undefined} disabled={desktopSourceBlocked||!source.length||busy||reading||exporting||!!pending} onClick={event=>void save(event.currentTarget,true)}><Download size={16}/>{fa?"ذخیره ورودی اسمبلی":"Save assembly source"}</button><input data-testid="reverse-file" ref={file} type="file" hidden accept=".asm,.txt,.mano,text/plain" onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/><div className="grow"/>
 <button className="primary" data-testid="reverse-convert" aria-describedby={desktopSourceBlocked?"source-recovery-asm":undefined} disabled={!native||desktopSourceBlocked||conversionBlocked||!source.trim()} onClick={event=>void convert(mode,event.currentTarget)}><Play size={16}/>{fa?"تبدیل":"Translate"}</button></div>
 {!native&&<p className="hint">{fa?"تبدیل واقعی در نسخه دسکتاپ انجام می‌شود.":"Actual translation is available in the desktop app."}</p>}
 {pending&&<div className="rtlReplacePrompt" role="group" aria-label={fa?"جایگزینی متن اسمبلی":"Replace Assembly source"} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();resolveReplacement(false);}
 }}><p>{pending.name?(fa?"متن فعلی با فایل جایگزین شود؟":"Replace the current source with this file?"):(fa?"متن فعلی با مثال جایگزین شود؟":"Replace the current source with this example?")} <bdi>{pending.name}</bdi></p><button ref={keep} data-testid="reverse-file-cancel" onClick={()=>resolveReplacement(false)}>{fa?"حفظ متن":"Keep source"}</button><button data-testid="reverse-file-confirm" className="primary" onClick={()=>resolveReplacement(true)}>{fa?"جایگزینی":"Replace"}</button></div>}
 <p className="hint" id={NUMERIC_INPUT_ID} data-testid="reverse-numeric-input-note">{fa?"رقم‌های فارسی و عربی در داده و آدرس عددی مجازند. برای آدرس شروع‌شونده با حرف، پیشوند 0x را بنویسید؛ نام برچسب‌ها تغییر نمی‌کند.":"Persian and Arabic-Indic digits are supported in numeric data and addresses. Use 0x for letter-led localized addresses; label names are unchanged."} <bdi dir="ltr">{fa?"LDA 0xA۱ · DEC -۱۲":"LDA 0xA۱ · DEC -۱۲"}</bdi></p>
 <div className="rtlEditors"><label><span>{fa?"ورودی اسمبلی":"Assembly source"}</span><textarea ref={editor} data-testid="reverse-source" aria-invalid={sourceInvalid||undefined} aria-describedby={[NUMERIC_INPUT_ID,desktopSourceBlocked?"source-recovery-asm":sourceDiagnostic?SOURCE_DIAGNOSTIC_ID:""].filter(Boolean).join(" ")} dir="ltr" spellCheck={false} value={source} onChange={e=>edit(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();void convert();}}}/></label><label><span>{fa?"خروجی RTL":"RTL output"}</span><textarea ref={rtlOutput} data-testid="reverse-output" aria-describedby={outputNotes} dir="ltr" spellCheck={false} readOnly value={result?.rtl??""}/></label></div>
 {retainedId&&<p id={retainedId} data-testid={retainedId} className="hint" role="status">{retainedTranslationMessage(lang)}</p>}
 {result&&native&&<WordAuditPanel id="reverse" lang={lang} assembly={source} rtl={result.rtl} program={!!result.program} guided={!!inherited?.guided} active={active} disabled={busy||reading||exporting||!!pending}/>}
 {result?.origins&&<TranslationOrigins id="reverse" lang={lang} source={source} output={result.rtl} rows={result.origins} active={active} disabled={busy||reading||exporting||!!pending} guided={!!inherited?.guided} program={!!result.program} onSource={line=>selectTextareaRows(editor.current,line)} onOutput={(first,last)=>selectTextareaRows(rtlOutput.current,first,last)}/>}
 {losesOperands&&<p id={OPERAND_LOSS_ID} className="rtlError" role="status" data-testid="reverse-operands-note">
  {fa?<>آدرس عملوندها فقط در توضیحات آمده است. تبدیل دوباره به اسمبلی به‌جای آدرس، <bdi dir="ltr">X</bdi> می‌دهد.</>:<>Operand addresses are only in comments. Converting back to Assembly produces <bdi dir="ltr">X</bdi> instead of those addresses.</>}
 </p>}
 {result&&losesProgram&&<p className="hint" id={PROGRAM_LOSS_ID} data-testid="reverse-data-note">
  {result.data_words>0&&(fa?`این خروجی ${result.data_words} کلمهٔ داده را بازتولید نمی‌کند. `:`This listing omits ${result.data_words} data word${result.data_words===1?"":"s"}. `)}
  {result.layout_omitted&&(fa?"این خروجی چیدمان اصلی حافظه را بازتولید نمی‌کند. ":"This listing does not preserve the original memory layout. ")}
  {fa?"برای ساخت دوبارهٔ برنامهٔ کامل، فایل اسمبلی اصلی را نگه دارید.":"Keep the original assembly to rebuild the complete program."}
 </p>}
 {(losesOperands||losesProgram)&&<div className="translationCopyActions" role="group" aria-label={fa?"گزینه‌های حفظ اطلاعات":"Options to preserve information"}>
  {losesOperands&&<button type="button" aria-describedby={OPERAND_LOSS_ID} data-testid="reverse-restore-operands" disabled={actionsBlocked} onClick={()=>void convert("addressed")}>{fa?"تبدیل با آدرس‌های دقیق":"Convert with exact operands"}</button>}
  {losesProgram&&<button type="button" aria-describedby={PROGRAM_LOSS_ID} data-testid="reverse-restore-program" disabled={actionsBlocked} onClick={()=>void convert("program")}>{fa?"تبدیل با داده و چیدمان کامل":"Convert the full program"}</button>}
 </div>}
 {result&&outputFile!==null&&<CopyTranslation id="reverse" lang={lang} active={active} content={outputFile} disabled={actionsBlocked} annotated={losesOperands||losesProgram||hasInheritedNotice}/>}
 <SourceRecoveryNotice kind="asm" lang={lang} problem={recoveryProblem} desktopBlocked={desktopSourceBlocked} active={active} replacementBlocked={actionsBlocked} prepareReplacement={prepareRecoveryReplacement} onReplaced={()=>editor.current?.focus()}/>
 <SourceRecoveryCopy<ReverseMode> kind="asm" lang={lang} active={active} disabled={busy||reading||exporting||!!pending} overLimit={sourceOverLimit} draft={{source,mode,sourceName:name}} modes={["compact","addressed","timed","execution","untimed","program"]} onRestore={copy=>{edit(copy.source);setName(copy.sourceName);setMode(copy.mode);}}/>
 <div className="rtlActions"><span data-testid="reverse-status" role="status">{exportStatus||(reading?(fa?"در حال خواندن فایل…":"Reading file…"):busy?(fa?"در حال تبدیل…":"Translating…"):result?(fa?"دستورهای تبدیل‌شده: ":"Translated instructions: ")+result.lines.length:fa?"آماده":"Ready")}</span><div className="grow"/><button data-testid="reverse-transfer" aria-describedby={retainedId} disabled={!result||!!retainedId||conversionBlocked} onClick={()=>{if(result&&!retainedId)onUseRtl(result.rtl);}}>{fa?"انتقال به مبدل RTL":"Send to RTL translator"}</button><button data-testid="reverse-export" data-native={native?"true":"false"} disabled={!result||busy||reading||exporting||!!pending} onClick={event=>void save(event.currentTarget)}><Download size={16}/>{exporting?(fa?"در حال ذخیره…":"Saving…"):(fa?"خروجی فایل RTL":"Export RTL file")}</button></div>
 <span id={SOURCE_DIAGNOSTIC_ID} className="visuallyHidden" role="alert" aria-atomic="true">{sourceDiagnostic}</span>
 {fileError?<p data-testid="reverse-error" className="rtlError" role="alert">{fileError.code} · {localizeDiagnostic(fileError,lang).message}</p>
  :sourceDiagnostic&&(destinationLine===null
    ? <p data-testid="reverse-error" className="rtlError">{sourceDiagnostic}</p>
    : <button data-testid="reverse-error" className="rtlError" onClick={focusError}>{sourceDiagnostic}</button>)}
 {result?.program&&<p className="hint" data-testid="reverse-program-info" dir="auto">{fa?"تصویر کامل برنامه: ":"Complete program image: "}<bdi>ENTRY {result.program.entry.toString(16).toUpperCase().padStart(3,"0")} · {result.program.words} {fa?"کلمه حافظه":"memory words"} · {result.program.data_words} {fa?"داده":"data words"}</bdi></p>}
 {result?.symbolic&&<p className="hint" data-testid="reverse-symbols-note">{fa?"برچسب‌های آدرس در صورت وجود به آدرس عددی تبدیل می‌شوند.":"Named operands, when present, are resolved to numeric addresses."}</p>}
 {inherited&&hasInheritedNotice&&<p className="rtlError" id={INHERITED_NOTICE_ID} role="status" data-testid="reverse-inherited-notice">
  {fa?"فایل اسمبلی ورودی از تبدیل قبلی هشدار داشت. ":"The input already carried a warning from an earlier conversion. "}
  {inherited.operands&&(fa?"آدرس عملوندهای اصلی حفظ نشده‌اند. ":"Original operand addresses were not preserved. ")}
  {inherited.data&&(fa?"کلمه‌های دادهٔ اصلی حفظ نشده‌اند. ":"Original data words were not preserved. ")}
  {inherited.layout&&(fa?"چیدمان اصلی حافظه حفظ نشده است. ":"The original memory layout was not preserved. ")}
  {inherited.guided&&(fa?"این دستورها از یک توالی راهنما آمده‌اند؛ معادل یک ریزعملیات مانو نیستند. ":"These instructions came from a guided sequence, not a single Mano microoperation. ")}
  {(inherited.data||inherited.layout||inherited.operands)&&(fa?"برای اجرای برنامهٔ کامل، از فایل اسمبلی اصلی استفاده کنید.":"Use the original assembly file to run the complete program.")}
 </p>}
 <p className="hint">{mode==="program"?(fa?"قالب MANO-PROGRAM شامل ریزعملیات، آدرس صریح هر کلمه، داده و نقطه شروع است؛ تبدیل خودکار تصویر حافظه را بازسازی می‌کند. نام برچسب‌ها و توضیحات اصلی حفظ نمی‌شوند.":"MANO-PROGRAM includes microoperations, explicit word locations, data and entry. Automatic forward conversion rebuilds the memory image; original label names and comments are not retained."):mode==="compact"?(fa?"در حالت فشرده، آدرس دستورها حفظ می‌شود.":"Compact mode preserves instruction operands."):mode==="addressed"?(fa?"کلمه ماشین در اعلان #@mano-word ثبت می‌شود. در تبدیل مجدد، موتور تطابق دستور و آدرس‌دهی را با ریزعملیات بررسی می‌کند؛ آدرس از اعلان صریح گرفته می‌شود، نه از حدس.":"The #@mano-word declaration preserves the machine word. Forward conversion validates the opcode and addressing mode against the actual microoperations; the operand is explicitly declared, not inferred."):losesOperands?"":(fa?"در ریزعملیات عمومی، آدرس اصلی فقط در توضیح ثبت می‌شود؛ تبدیل دوباره به اسمبلی آدرس X می‌دهد.":"Generic microoperations retain original addresses only in comments; forward translation returns X operands.")} {fa?"خروجی بر اساس ترتیب متن است، نه مسیر واقعی اجرا.":"Output follows source order, not actual execution order."}</p>
 </section>;
}
