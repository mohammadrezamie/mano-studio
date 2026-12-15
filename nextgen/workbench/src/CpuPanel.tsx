import {ReplayBoundaryButton} from "./ReplayBoundaryButton";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import {captureProjectReviewFocus,useSourceReviewPromptFocus,type SourceReadReview} from "./projectReadFocus";
import {CancelSourceRead,restoreSourceReadFocus,sourceReadCancelled} from "./CancelSourceRead";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {Cpu,Play,Pause,ChevronLeft,ChevronRight,RotateCcw,FileText,Download} from "lucide-react";
import {native,saveExportFile} from "./model";
import {sourceExportName} from "./sourceExportName";
import {localizeDiagnostic,sourceFileDiagnostic,roundTripCaveats,assemblyDiagnosticColumn,assemblyDiagnosticSpan,focusDiagnosticRow} from "./rtl";
import type {Diagnostic} from "./rtl";
import {readSourceFile,sourceContainerLimitError} from "./project";
import {useSessionDraft} from "./sessionDraft";
import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import {SourceRecoveryCopy} from "./SourceRecoveryCopy";
import {CpuDataflow} from "./CpuDataflow";
import {isCpuCapture,isCpuLiveReply} from "./cpu-capture.js";
import type {CpuSnapshot as Snapshot,CpuDeviceEvent as DeviceEvent,CpuLiveTrace as Trace} from "./cpu-capture.js";
import {CpuRegisterDetail} from "./CpuRegisterDetail";
import {CpuTraceDebugger} from "./CpuTraceDebugger";
import {CpuLiveControls} from "./CpuLiveControls";
import {CpuInterruptLesson,interruptExample,interruptConfig} from "./CpuInterruptLesson";
import {CpuPollingLesson,pollingExample,pollingConfig,pollingChallenge,pollingChallengeConfig} from "./CpuPollingLesson";
import {CpuTraceReport} from "./CpuTraceReport";
import {CpuCacheReplay} from "./CpuCacheReplay";
import type {InitialConfig,LiveCursor,LiveWatch,DeviceAction} from "./CpuLiveControls";
import {indexCpuTrace,hasReplayClock,parseTraceAddress,replayClockIndex} from "./trace-navigation.js";
import type {ReplayMarkers} from "./trace-navigation.js";
function snapshotAt(trace:Trace,index:number):Snapshot{
 const events=trace.device_events??[];
 let event:DeviceEvent|undefined;
 for(let i=events.length-1;i>=0;i--){if(events[i].clock===index){event=events[i];break;}}
 return event?.registers??(index===0?trace.initial:trace.frames[index-1].registers);
}
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
type CpuFault={line:number|null;column:number|null;code:string;message:string};
const assemblyLineFaults=new Set([
 "ASM_ADDRESS","ASM_AFTER_END","ASM_BOM","ASM_DATA","ASM_DIRECTIVE","ASM_DUPLICATE_LABEL","ASM_LABEL",
 "ASM_OPCODE","ASM_OPERAND","ASM_OVERLAP","ASM_RANGE","ASM_UNDEFINED_LABEL","ASM_UNRESOLVED"
]);
const cpuMessagesFa:Readonly<Record<string,string>>={
 CPU_INTERNAL:"اجرای برنامه ناموفق بود.",
 CPU_CAPTURE_REPLY:"پاسخ موتور برای رد اجرا نامعتبر است؛ دوباره تلاش کنید.",
 CPU_LIMIT:"سقف رد اجرا باید بین ۱ تا ۵۱۲ چرخه باشد.",
 CPU_LOAD:"بارگذاری تصویر برنامه ممکن نبود.",
 CPU_DEBUG_REPLY:"پاسخ نشست اجرا معتبر نیست؛ نشست جدید بسازید.",
 CPU_DEBUG_ARGUMENT:"مقدار چرخه یا آدرس توقف نامعتبر است.",
 CPU_DEBUG_TERMINAL:"این نشست پایان یافته است؛ نشست جدید بسازید.",
 CPU_DEBUG_STALE:"نشست اجرا دیگر معتبر نیست؛ دوباره شروع کنید.",
 CPU_DEBUG_SESSION:"نشست اجرا در دسترس نیست.",
 CPU_DEVICE_STATE:"فقط در مرز دستور و با وضعیت مناسب پرچم‌ها می‌توانید با دستگاه تعامل کنید.",
 CPU_DEVICE_CAPACITY:"ظرفیت تاریخچه رخدادهای دستگاه پر شده است.",
 ASM_EMPTY:"هیچ دستور اجرایی در برنامه پیدا نشد."
};
function readCpuFault(value:unknown):CpuFault{
 if(typeof value==="object"&&value!==null&&"code" in value&&typeof value.code==="string"
  &&"message" in value&&typeof value.message==="string"){
  const line="line" in value&&typeof value.line==="number"&&Number.isSafeInteger(value.line)&&value.line>=1?value.line:null;
  const column=assemblyDiagnosticColumn(value.code,"column" in value?value.column:undefined)??null;
  return {line:assemblyLineFaults.has(value.code)?line:null,column,code:value.code,message:value.message};
 }
 return {line:null,column:null,code:"CPU_INTERNAL",message:"Program execution failed."};
}

const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const example="ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, HEX FFFF\nB, DEC 2\nSUM, DEC 0\nEND";
const clockLimits=[32,128,256,512] as const;
const replayClockFa=new Intl.NumberFormat("fa-IR");
const hex=(n:number,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuPanel({lang,active,assemblyHandoff,onConsumeAssembly,pollingTarget,onConsumePolling}:{lang:"en"|"fa";active:boolean;assemblyHandoff:string|null;onConsumeAssembly:(value:null)=>void;pollingTarget:"guided"|"challenge"|null;onConsumePolling:(value:null)=>void}){
 const fa=lang==="fa";
 const {source,setSource,mode:limit,setMode:setLimit,recoveryProblem,sourceOverLimit,prepareRecoveryReplacement,sourceName,setSourceName}=useSessionDraft<number>("cpu",example,128,clockLimits);
 const desktopSourceBlocked=native&&sourceOverLimit;
 const [trace,setTrace]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState<CpuFault|null>(null);
 const [captureLimit,setCaptureLimit]=useState<number|null>(null);
 const [pending,setPending]=useState<{text:string;fileName?:string;fromRtl?:boolean;review?:SourceReadReview}|null>(null);
 const [reading,setReading]=useState(false),[fileError,setFileError]=useState<Diagnostic|null>(null);
 const [reviewedIncomplete,setReviewedIncomplete]=useState(false);
 const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(500);
 const [live,setLive]=useState<LiveCursor|null>(null);
 const [guidedInterrupt,setGuidedInterrupt]=useState(false),[guidedPolling,setGuidedPolling]=useState(false);
 const liveRequest=useRef(false);
 const [markers,setMarkers]=useState<ReplayMarkers>({fetch:"",watch:"",mode:"both"});
 const indexedTrace=useMemo(()=>trace?indexCpuTrace(trace):null,[trace]);
 const activeMarkers=useMemo(()=>({fetch:parseTraceAddress(markers.fetch),watch:parseTraceAddress(markers.watch),mode:markers.mode}),[markers]);
 const replayClocks=useMemo(()=>replayClockIndex(indexedTrace?.events??[],activeMarkers),[indexedTrace,activeMarkers]);
 const [saving,setSaving]=useState(false),[saveStatus,setSaveStatus]=useState("");
 const trackSaveFocus=useNativeSaveFocus(active,saving);
 const savingRef=useRef(false);
 const caveats=useMemo(()=>roundTripCaveats(source,false),[source]);
 const incomplete=caveats.operands||caveats.data||caveats.layout;
 const needsReview=incomplete||caveats.guided;
 const traceBlocked=needsReview&&!reviewedIncomplete;
 const revision=useRef(0);
 const captureRequest=useRef<number|null>(null);
 const exampleButton=useRef<HTMLButtonElement>(null);
 const fileButton=useRef<HTMLButtonElement>(null),cancelReadButton=useRef<HTMLButtonElement>(null);
 const fileInput=useRef<HTMLInputElement>(null);
 const keepButton=useRef<HTMLButtonElement>(null);
 const editor=useRef<HTMLTextAreaElement>(null);
 const pollingLesson=useRef<HTMLDetailsElement>(null);
 const exampleOrigin=useRef<HTMLElement|null>(null);
 const focusAfterKeep=useRef<HTMLElement|null>(null);
 useSourceReviewPromptFocus(keepButton,active&&pending!==null,pending?.review,pending);
 useLayoutEffect(()=>{
  if(!active||assemblyHandoff===null)return;
  // A newer handoff supersedes an unfinished file read, not the current program or trace.
  if(liveRequest.current)setLive(null);
  revision.current++;setSaveStatus("");setBusy(false);setReading(false);setFileError(null);
  setPending({text:assemblyHandoff,fromRtl:true});
  onConsumeAssembly(null);
 },[active,assemblyHandoff,onConsumeAssembly]);
 useLayoutEffect(()=>{
  if(!active||pending)return;
  const origin=focusAfterKeep.current;focusAfterKeep.current=null;
  if(origin?.isConnected){origin.focus();if(document.activeElement!==origin)editor.current?.focus();}
 },[active,pending]);
 useLayoutEffect(()=>{
  if(!active||!pollingTarget)return;
  const details=pollingLesson.current;
  if(details){details.open=true;
   // Navigation is presentation-only; never bypass an existing replacement prompt.
   if(!pending&&assemblyHandoff===null){
    const target=details.querySelector<HTMLElement>(pollingTarget==="challenge"?'[data-testid="cpu-polling-challenge-heading"]':"summary");
    target?.focus({preventScroll:true});target?.scrollIntoView({block:"start",behavior:"auto"});
   }
  }
  onConsumePolling(null);
 },[active,pollingTarget,pending,assemblyHandoff,onConsumePolling]);
 function jumpToSource(line:number,column?:number,code?:string){
  focusDiagnosticRow(editor.current,line,row=>column===undefined||code===undefined
   ? {start:0,end:row.length}
   : assemblyDiagnosticSpan(row,line,column,code));
 }

 function invalidate(){
  setGuidedInterrupt(false);setGuidedPolling(false);setLive(null);setPlaying(false);revision.current++;setSaveStatus("");setTrace(null);setCaptureLimit(null);setIndex(0);setBusy(false);setError(null);
  setReading(false);setFileError(null);setPending(null);
 }
 function editSource(text:string){invalidate();setReviewedIncomplete(false);setSource(text);}
 function replaceSource(text:string,name=""){editSource(text);setSourceName(name);editor.current?.focus();}
 function requestExample(text=example){
  if(busy||reading||pending||savingRef.current||source===text)return;
  if(source.length>0){exampleOrigin.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setPending({text});return;}
  replaceSource(text);
 }
 function keepDraft(){
  focusAfterKeep.current=pending?.fromRtl?editor.current:pending?.fileName?fileButton.current:exampleOrigin.current??exampleButton.current;
  exampleOrigin.current=null;setPending(null);
 }
 function cancelSourceRead(){
  if(!active||!reading)return;
  revision.current++;
  setReading(false);setSaveStatus(sourceReadCancelled(lang));
  fileButton.current?.focus();
 }
 async function loadFile(file?:File){
  if(!file||savingRef.current)return;
  // Do not discard existing evidence until the user accepts different source.
  if(liveRequest.current)setLive(null);
  const id=++revision.current;
  setPending(null);setSaveStatus("");setFileError(null);setBusy(false);setReading(false);
  const limitError=sourceContainerLimitError(file.size,file.name);
  if(limitError){setFileError(sourceFileDiagnostic(new Error(limitError),file.name,"asm"));return;}
  // Some file pickers leave the previously focused control active.
  const focusAtOpen=fileButton.current?.ownerDocument.activeElement;
  setReading(true);
  let confirmation=false;
  try{
   const bytes=await file.arrayBuffer();
   if(id!==revision.current)return;
   const text=readSourceFile(bytes,file.name,"asm");
   if(text===source){setSourceName(file.name);return;}
   if(source.length>0){
    const review=fileButton.current?.closest("section")?.hidden?undefined:
     {ownership:captureProjectReviewFocus(fileButton.current,cancelReadButton.current,focusAtOpen)};
    setPending({text,fileName:file.name,review});
    confirmation=true;
   }else{
    restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
    editSource(text);setSourceName(file.name);
   }
  }catch(cause){
   if(id===revision.current)setFileError(sourceFileDiagnostic(cause,file.name,"asm"));
  }finally{if(id===revision.current){
   if(!confirmation)restoreSourceReadFocus(cancelReadButton.current,fileButton.current);
   setReading(false);
  }}
 }
 async function saveProgram(button:HTMLButtonElement){
  if(!source.length||desktopSourceBlocked||busy||reading||pending||savingRef.current)return;
  const snapshot=source,savedRevision=revision.current,suggested=sourceExportName(sourceName,"asm");
  setPlaying(false);setSaveStatus("");
  if(!native){
   const url=URL.createObjectURL(new Blob([snapshot],{type:"text/plain;charset=utf-8"}));
   const link=document.createElement("a");link.href=url;link.download=suggested;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   return;
  }
  const settleFocus=trackSaveFocus(button);
  savingRef.current=true;setSaving(true);setSaveStatus(fa?"در حال ذخیره برنامه…":"Saving program…");
  try{
   const saved=await saveExportFile(snapshot,suggested,"asm");
   if(savedRevision===revision.current)setSaveStatus(saved?(fa?"برنامه ذخیره شد: ":"Program saved: ")+saved:(fa?"ذخیره لغو شد":"Save cancelled"));
  }catch(error){
   if(savedRevision===revision.current)setSaveStatus((fa?"خطای ذخیره: ":"Save failed: ")+(error instanceof Error?error.message:String(error)));
  }finally{settleFocus();savingRef.current=false;setSaving(false);}
 }
 function changeClockLimit(next:number){
  if(next===limit||busy||reading||pending||savingRef.current)return;
  // A new one-shot request budget does not change the recorded source or trace.
  if(captureLimit===null)invalidate();
  else setPlaying(false);
  setLimit(next);
 }
 async function run(){
  if(!native||desktopSourceBlocked||busy||reading||pending||savingRef.current||traceBlocked||!source.trim()||!tauri?.core?.invoke)return;
  if(liveRequest.current||captureRequest.current===revision.current)return;
  const id=++revision.current;captureRequest.current=id;setGuidedInterrupt(false);setGuidedPolling(false);setLive(null);setPlaying(false);setBusy(true);setError(null);
  if(captureLimit===null){setTrace(null);setIndex(0);}
  try{
   const t=await tauri.core.invoke<unknown>("trace_cpu",{source,limit});
   if(id!==revision.current)return;
   if(!isCpuCapture(t,limit)){
    setError({line:null,column:null,code:"CPU_CAPTURE_REPLY",message:"The engine returned an invalid capture. Retry the request."});
    return;
   }
   setTrace(t);setCaptureLimit(limit);setIndex(0);
  }
  catch(e){if(id===revision.current)setError(readCpuFault(e));}
  finally{
   if(captureRequest.current===id)captureRequest.current=null;
   if(id===revision.current)setBusy(false);
  }
 }
 // Live execution is a native session; replay never sends execution requests.
 const invalidLiveReply={code:"CPU_DEBUG_REPLY",message:"The debugger returned an invalid session reply. Start a new session."};
 const liveBlocked=!active||!native||busy||reading||saving||!!pending||traceBlocked||sourceOverLimit||!source.trim();
 async function startLive(config:InitialConfig,guided:"interrupt"|"polling"|false=false){
  if(liveBlocked||liveRequest.current||captureRequest.current===revision.current||!tauri?.core?.invoke)return;
  const id=++revision.current;liveRequest.current=true;
  setGuidedInterrupt(false);setGuidedPolling(false);setPlaying(false);setBusy(true);setError(null);setLive(null);
  try{
   const result=await tauri.core.invoke<unknown>("cpu_debug_start",{source,config});
   if(id!==revision.current)return;
   if(!isCpuLiveReply(result,{kind:"start"}))throw invalidLiveReply;
   setGuidedInterrupt(guided==="interrupt");setGuidedPolling(guided==="polling");
   setCaptureLimit(null);setLive({session:result.session,revision:result.revision});setTrace(result.trace);setIndex(0);
  }catch(e){if(id===revision.current)setError(readCpuFault(e));}
  finally{liveRequest.current=false;if(id===revision.current)setBusy(false);}
 }
 async function advanceLive(budget:number,breakpoint:number|null,untilBoundary:boolean,watch:LiveWatch|null=null){
  if(liveBlocked||liveRequest.current||!live||!trace||index!==trace.frames.length||!tauri?.core?.invoke)return;
  if(!["READY","PAUSED","INSTRUCTION","BREAKPOINT","WATCHPOINT","INTERRUPT_COMPLETE"].includes(trace.stop))return;
  const id=++revision.current;liveRequest.current=true;
  setPlaying(false);setBusy(true);setError(null);
  try{
   const args={session:live.session,expectedRevision:live.revision,expectedClocks:trace.frames.length,budget,breakpoint};
   const result=watch?await tauri.core.invoke<unknown>("cpu_debug_watch",{...args,watch}):await tauri.core.invoke<unknown>("cpu_debug_advance",{...args,untilBoundary});
   if(id!==revision.current)return;
   if(!isCpuLiveReply(result,{...live,kind:"advance",clocks:trace.frames.length,events:trace.device_events?.length??0,budget}))throw invalidLiveReply;
   setLive({session:result.session,revision:result.revision});setTrace(result.trace);setIndex(result.trace.frames.length);
  }catch(e){
   // A lost/stale response may have advanced the native state. Do not retry
   // against old client state; retain recorded evidence and require restart.
   if(id===revision.current){setLive(null);setError(readCpuFault(e));}
  }finally{liveRequest.current=false;if(id===revision.current)setBusy(false);}
 }
 async function deviceLive(action:DeviceAction){
  if(liveBlocked||liveRequest.current||!live||!trace||index!==trace.frames.length||!tauri?.core?.invoke)return;
  if(!["READY","PAUSED","INSTRUCTION","BREAKPOINT","WATCHPOINT","INTERRUPT_COMPLETE"].includes(trace.stop)||snapshotAt(trace,index).sc!==0)return;
  const id=++revision.current;liveRequest.current=true;
  setPlaying(false);setBusy(true);setError(null);
  try{
   const result=await tauri.core.invoke<unknown>("cpu_debug_device",{session:live.session,expectedRevision:live.revision,expectedClocks:trace.frames.length,action});
   if(id!==revision.current)return;
   if(!isCpuLiveReply(result,{...live,kind:"device",clocks:trace.frames.length,events:trace.device_events?.length??0,stop:trace.stop,action}))throw invalidLiveReply;
   setGuidedInterrupt(false);setLive({session:result.session,revision:result.revision});setTrace(result.trace);setIndex(result.trace.frames.length);
  }catch(e){
   if(id===revision.current){
    const failure=readCpuFault(e);
    // These native refusals are atomic. Unknown or stale responses detach.
    if(!["CPU_DEVICE_STATE","CPU_DEVICE_CAPACITY"].includes(failure.code))setLive(null);
    setError(failure);
   }
  }finally{liveRequest.current=false;if(id===revision.current)setBusy(false);}
 }
 // Playback is a view of immutable native trace frames, not a second CPU.
 const frameCount=trace?.frames.length??0;
 const playbackBlocked=!active||busy||reading||saving||!!pending||!frameCount;
 useEffect(()=>{
  if(!playing)return;
  if(playbackBlocked||index>=frameCount){setPlaying(false);return;}
  const timer=window.setTimeout(()=>{
   const next=Math.min(frameCount,index+1);setIndex(next);
   if(hasReplayClock(replayClocks,next))setPlaying(false);
  },speed);
  return ()=>window.clearTimeout(timer);
 },[playing,playbackBlocked,index,frameCount,speed,replayClocks]);
 useEffect(()=>{
  const pauseWhenHidden=()=>{if(document.hidden)setPlaying(false);};
  document.addEventListener("visibilitychange",pauseWhenHidden);
  return ()=>document.removeEventListener("visibilitychange",pauseWhenHidden);
 },[]);
 function togglePlayback(){
  if(playbackBlocked)return;
  if(playing){setPlaying(false);return;}
  if(index>=frameCount)setIndex(0);
  setPlaying(true);
 }
 function seekClock(value:number){
  setPlaying(false);setIndex(Math.max(0,Math.min(frameCount,value)));
 }
 // React can batch several control activations before a button becomes disabled.
 function moveClock(delta:number){
  setPlaying(false);if(trace)setIndex(i=>Math.max(0,Math.min(trace.frames.length,i+delta)));
 }
 const frame=trace&&index>0?trace.frames[index-1]:null;
 const regs=trace?snapshotAt(trace,index):undefined;
 const prev=trace&&index>0?snapshotAt(trace,index-1):null;
 const deviceEvents=trace?.device_events??[];
 const selectedDeviceEvents=deviceEvents.filter(event=>event.clock===index);
 const registers=regs?[["PC",hex(regs.pc,3),prev?.pc!==regs.pc],["AR",hex(regs.ar,3),prev?.ar!==regs.ar],["IR",hex(regs.ir),prev?.ir!==regs.ir],["DR",hex(regs.dr),prev?.dr!==regs.dr],["AC",hex(regs.ac),prev?.ac!==regs.ac],["E",String(Number(regs.e)),prev?.e!==regs.e],["I",String(Number(regs.i)),prev?.i!==regs.i],["SC",String(regs.sc),prev?.sc!==regs.sc]] as const:[];
 const stopLabels:Record<string,string>={INTERRUPT_COMPLETE:fa?"پایان چرخه وقفه":"Interrupt cycle complete",WATCHPOINT:fa?"توقف پس از دسترسی حافظه":"Stopped after memory access",READY:fa?"آماده اجرا":"Ready",PAUSED:fa?"مکث اجرای زنده":"Live execution paused",INSTRUCTION:fa?"مرز دستور":"Instruction boundary",BREAKPOINT:fa?"توقف پیش از واکشی":"Stopped before fetch",CAPACITY:fa?"سقف نشست؛ اجرا کامل نشده":"Session capacity reached; execution incomplete",HALT:fa?"توقف HLT":"Halted",LIMIT:fa?"سقف چرخه؛ اجرا کامل نشده":"Clock limit reached; execution incomplete",INTERRUPT_PENDING:fa?"وقفه در انتظار؛ حالت سرویس وقفه فعال نیست":"Pending interrupt; service mode is disabled",UNSUPPORTED_WORD:fa?"کلمه دستور پشتیبانی نشده":"Unsupported instruction word",INVALID_PC:fa?"آدرس PC نامعتبر":"Invalid PC"};
 const stopLabel=trace?(stopLabels[trace.stop]??trace.stop):"";
 const tracePhase=frame?(frame.interrupt?"RT":"T")+frame.timing:"READY";
 const readableClock=fa
  ?"چرخهٔ "+replayClockFa.format(index)+" از "+replayClockFa.format(frameCount)+"، "+(frame?tracePhase:"آماده")
  :"Clock "+index+" of "+frameCount+", "+(frame?tracePhase:"Ready");

 const captureState=captureLimit===null?null:busy?"pending":error?"failed":captureLimit===limit?"current":"earlier";
 const captureBudgetText=captureLimit===null?"":fa
  ?"سقف رد ثبت‌شده: "+replayClockFa.format(captureLimit)+" چرخه."
  :"Recorded clock limit: "+captureLimit+".";
 const captureStateText=captureState==="pending"?(fa?"تا آماده‌شدن رد جدید، رد قبلی نمایش داده می‌شود.":"Showing the previous capture while the new trace runs.")
  :captureState==="failed"?(fa?"ساخت رد جدید ناموفق بود. رد قبلی همچنان قابل بررسی است.":"The new capture failed. You can still inspect the previous trace.")
  :captureState==="earlier"?(fa?"سقف انتخاب‌شده فقط برای اجرای بعدی است.":"The selected limit applies to the next capture only."):"";

 const errorLine=error?.line&&error.line<=source.split("\n").length?error.line:null;
 const errorPosition=errorLine?(fa?"خط ":"Line ")+errorLine+(error?.column
  ?`, ${fa?"ستون":"column"} ${error.column}`:""):"";
 const errorMessage=error?(fa&&Object.prototype.hasOwnProperty.call(cpuMessagesFa,error.code)
  ?cpuMessagesFa[error.code]:localizeDiagnostic({...error,line:error.line??1,column:1},lang).message):"";

 return <section className="glass cpuPanel" data-testid="cpu-panel" hidden={!active}>
 <div className="rtlHeading"><div className="logo"><Cpu size={23}/></div><div><h1>{fa?"پردازنده کامپیوتر پایه":"Basic Computer"}</h1><p className="hint">{fa?"ردیابی واقعی چرخه‌های ساعت از موتور Rust":"Actual clock traces from the native Rust engine"}</p></div></div>
 {!native&&<p className="hint">{fa?"برای اجرا نسخه دسکتاپ را باز کنید؛ پیش‌نمایش مرورگر اجرا نمی‌کند.":"Open the installed desktop application to execute. The browser does not emulate CPU execution."}</p>}
 <div className="cpuWorkspace">
 <div className="cpuSource"><label><span>{fa?"برنامه اسمبلی":"Assembly program"}</span><textarea ref={editor} data-testid="cpu-source" aria-describedby={desktopSourceBlocked?"source-recovery-cpu":undefined} dir="ltr" spellCheck={false} value={source} onChange={e=>editSource(e.target.value)}/></label><div className="rtlActions"><label><span>{fa?"سقف چرخه":"Clock limit"}</span><select data-testid="cpu-limit" value={limit} disabled={busy||reading||saving||!!pending} onChange={e=>changeClockLimit(Number(e.target.value))}>{clockLimits.map(n=><option key={n}>{n}</option>)}</select></label><button ref={exampleButton} disabled={reading||saving} onClick={()=>requestExample()}><RotateCcw size={15}/>{fa?"مثال":"Example"}</button><button ref={fileButton} type="button" data-testid="cpu-open-source" disabled={saving} onClick={()=>fileInput.current?.click()}><FileText size={15}/>{fa?"باز کردن فایل اسمبلی":"Open assembly file"}</button>{reading&&<CancelSourceRead scope="cpu" lang={lang} onCancel={cancelSourceRead} buttonRef={cancelReadButton}/>}<button type="button" data-testid="cpu-save-source" aria-describedby={desktopSourceBlocked?"source-recovery-cpu":undefined} disabled={desktopSourceBlocked||!source.length||busy||reading||saving||!!pending} onClick={event=>void saveProgram(event.currentTarget)}><Download size={15}/>{fa?"ذخیره برنامه اسمبلی":"Save assembly program"}</button><input ref={fileInput} data-testid="cpu-file" type="file" hidden accept=".asm,.txt,.mano,text/plain" onChange={event=>{void loadFile(event.target.files?.[0]);event.target.value="";}}/><button className="primary" data-testid="cpu-run" aria-describedby={[desktopSourceBlocked?"source-recovery-cpu":"",needsReview?"cpu-incomplete-notice":""].filter(Boolean).join(" ")||undefined} disabled={!native||desktopSourceBlocked||reading||saving||!!pending||traceBlocked||!source.trim()} aria-disabled={busy} onClick={()=>void run()}><Play size={16}/>{busy?(fa?"در حال اجرا…":"Running…"):(fa?"ساخت رد اجرا":"Generate trace")}</button></div><p className="hint">{fa?"برنامه از اولین دستور شروع می‌شود. از ORG، DEC، HEX، END و برچسب‌ها استفاده کنید.":"Starts at the first instruction. Supports ORG, DEC, HEX, END and labels."}</p>
 {needsReview&&<div className="rtlError">
  <p id="cpu-incomplete-notice" data-testid="cpu-incomplete-notice" role="status">
   {incomplete&&(fa?"این فایل هشدارِ ناقص‌بودن برنامه را از تبدیل قبلی دارد. ":"This file carries a warning that the original program was not fully reproduced. ")}
   {caveats.operands&&(fa?"آدرس عملوندهای اصلی حفظ نشده‌اند. ":"Original operand addresses were not preserved. ")}
   {caveats.data&&(fa?"کلمه‌های دادهٔ اصلی حفظ نشده‌اند. ":"Original data words were not preserved. ")}
   {caveats.layout&&(fa?"چیدمان اصلی حافظه حفظ نشده است. ":"The original memory layout was not preserved. ")}
   {caveats.guided&&(fa?"این دستورها از یک توالی راهنما آمده‌اند؛ معادل یک ریزعملیات مانو نیستند. ":"These instructions came from a guided sequence, not a single Mano microoperation. ")}
   {incomplete&&(fa?"برای اجرای برنامهٔ کامل، فایل اسمبلی اصلی را باز کنید.":"Open the original Assembly file to run the complete program.")}
  </p>
  {native&&<label><input type="checkbox" data-testid="cpu-incomplete-choice" checked={reviewedIncomplete} disabled={busy||reading||!!pending}
    onChange={event=>setReviewedIncomplete(event.target.checked)}/> {incomplete?(fa?"این فهرست ناقص را فقط برای تمرین بررسی می‌کنم.":"I want to trace this incomplete listing for practice."):(fa?"این توالی راهنما را فقط برای تمرین بررسی می‌کنم.":"I want to trace this guided sequence for practice.")}</label>}
 </div>}
 {sourceName&&<p className="hint" data-testid="cpu-source-name">{fa?"فایل ورودی:":"Source file:"} <bdi>{sourceName}</bdi></p>}
 {saveStatus&&<p role="status" data-testid="cpu-save-status" dir="auto">{saveStatus}</p>}
 <SourceRecoveryNotice kind="cpu" lang={lang} problem={recoveryProblem} desktopBlocked={desktopSourceBlocked} active={active} replacementBlocked={busy||reading||saving||!!pending||!!live} prepareReplacement={prepareRecoveryReplacement} onReplaced={()=>editor.current?.focus()}/>
 <SourceRecoveryCopy<number> kind="cpu" lang={lang} active={active} disabled={busy||reading||saving||!!pending||!!live} overLimit={sourceOverLimit} draft={{source,mode:limit,sourceName}} modes={clockLimits} onRestore={copy=>{editSource(copy.source);setSourceName(copy.sourceName);setLimit(copy.mode);}}/>
 {reading&&<p role="status">{fa?"در حال خواندن فایل…":"Reading file…"}</p>}
 {fileError&&<p data-testid="cpu-file-error" className="rtlError" role="alert"><bdi>{fileError.code}</bdi> · {localizeDiagnostic(fileError,lang).message}</p>}
 {pending&&<div className="rtlReplacePrompt" role="group" aria-label={pending.fromRtl?(fa?"جایگزینی با خروجی مبدل":"Replace with translated Assembly"):pending.fileName?(fa?"جایگزینی با فایل":"Replace with file"):(fa?"جایگزینی با مثال":"Replace with example")} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();keepDraft();}
 }}>
 <p>{pending.fromRtl?(fa?"خروجی مبدل جایگزین برنامه فعلی شود؟ برنامه اجرا نمی‌شود. رد اجرای قبلی فقط در صورت تغییر متن پاک می‌شود.":"Use the translated Assembly as the current program? It will not run automatically. A different program clears the previous trace."):pending.fileName?(fa?"برنامه اسمبلی فعلی و رد اجرای آن با این فایل جایگزین شود؟":"Replace the current Assembly draft with this file and discard its trace?"):(fa?"برنامه اسمبلی فعلی و رد اجرای آن با مثال جایگزین شود؟":"Replace the current Assembly draft and discard its trace?")} <bdi>{pending.fileName}</bdi></p>
 <button ref={keepButton} data-testid={pending.fromRtl?"cpu-rtl-cancel":pending.fileName?"cpu-file-cancel":"cpu-example-cancel"} onClick={keepDraft}>{fa?"حفظ متن":"Keep draft"}</button>
 <button data-testid={pending.fromRtl?"cpu-rtl-confirm":pending.fileName?"cpu-file-confirm":"cpu-example-confirm"} className="primary" onClick={()=>{if(pending.fromRtl&&pending.text===source)keepDraft();else replaceSource(pending.text,pending.fileName);}}>{fa?"جایگزینی":"Replace"}</button>
 </div>}</div>
 <div className="cpuInspect"><h2>{fa?"ثبات‌ها و چرخه‌ها":"Registers and clocks"}</h2>
 {captureState!==null&&<p className="hint" role="status" data-testid="cpu-capture-evidence" data-capture-state={captureState} data-recorded-limit={captureLimit} data-requested-limit={limit}>
  {captureStateText&&captureStateText+" "}{captureBudgetText}
 </p>}
 {regs?<><div className="cpuTraceControls"><ReplayBoundaryButton aria-label={fa?"چرخه قبل":"Previous clock"} data-testid="cpu-prev" unavailable={index===0} onClick={()=>moveClock(-1)}>{fa?<ChevronRight size={17} aria-hidden="true"/>:<ChevronLeft size={17} aria-hidden="true"/>}</ReplayBoundaryButton><span data-testid="cpu-clock" dir="ltr">{index} / {trace!.frames.length} · {tracePhase}</span><ReplayBoundaryButton aria-label={fa?"چرخه بعد":"Next clock"} data-testid="cpu-next" unavailable={index===trace!.frames.length} onClick={()=>moveClock(1)}>{fa?<ChevronLeft size={17} aria-hidden="true"/>:<ChevronRight size={17} aria-hidden="true"/>}</ReplayBoundaryButton><button data-testid="cpu-last" onClick={()=>seekClock(frameCount)}>{fa?"پایان رد":"Last frame"}</button></div>
 <div className="rtlActions"><button type="button" data-testid="cpu-playback" disabled={playbackBlocked} onClick={togglePlayback}>{playing?<Pause size={16}/>:<Play size={16}/>} {playing?(fa?"مکث":"Pause"):index>=frameCount?(fa?"پخش دوباره":"Replay"):(fa?"پخش چرخه‌ها":"Play clocks")}</button><ReplayBoundaryButton data-testid="cpu-first" onClick={()=>seekClock(0)} unavailable={index===0}>{fa?"ابتدای رد":"First frame"}</ReplayBoundaryButton><label><span>{fa?"سرعت نمایش":"Playback speed"}</span><select data-testid="cpu-speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={1000}>0.5×</option><option value={500}>1×</option><option value={250}>2×</option><option value={125}>4×</option></select></label></div>
 <input type="range" min={0} max={trace!.frames.length} value={index} aria-label={fa?"انتخاب چرخه":"Choose clock"} aria-valuetext={readableClock} onChange={e=>seekClock(Number(e.target.value))}/>
 <div className="cpuRegisters" dir="ltr">{registers.map(([name,value,changed])=><div key={name} data-register={name} className={prev&&changed?"cpuChanged":""}><small>{name}</small><strong>{value}</strong>{prev&&changed&&<span aria-label={fa?"تغییر کرده":"Changed"}>•</span>}</div>)}</div>
 <CpuRegisterDetail lang={lang} current={regs} previous={prev}/>
 {typeof regs.r==="boolean"&&typeof regs.tr==="number"&&<div className="cpuFlags" dir="ltr" data-testid="cpu-interrupt-registers"><span>R = {Number(regs.r)}</span><span>TR = {hex(regs.tr)}</span></div>}
 {selectedDeviceEvents.length>0&&<p className="hint" data-testid="cpu-device-snapshot">{fa?"وضعیت ثبات‌ها پس از رخدادهای دستگاه در این مرز است؛ این رخدادها سیکل ساعت نیستند.":"Registers include device events at this boundary; these events are not CPU clocks."}</p>}
 <div className="cpuFlags" dir="ltr"><span data-testid="cpu-run-flag" title={fa?"پرچم اجرا در چرخهٔ انتخاب‌شده":"Run flag at the selected clock"}>S = {Number(regs.running)}</span>{(["fgi","fgo","ien"] as const).map(f=><span key={f}>{f.toUpperCase()} = {Number(regs[f])}</span>)}<span>INPR = {hex(regs.input,2)}</span><span>OUTR = {hex(regs.output,2)}</span></div>
 <p data-testid="cpu-write" dir="ltr" className="cpuWrite">{frame?.memory_write?"M["+hex(frame.memory_write[0],3)+"] ← "+hex(frame.memory_write[1]):"—"}</p>
 <p role="status" data-testid="cpu-trace-endpoint" dir={fa?"rtl":"ltr"}>{fa?"نتیجهٔ رد اجرا: ":"Trace outcome: "}<span data-testid="cpu-stop">{stopLabel}</span></p></>:<p className="hint">{fa?"ابتدا رد اجرا را بسازید، سپس چرخه‌ها را جلو و عقب ببرید.":"Generate a trace, then inspect each recorded clock forward or backward."}</p>}
 {error&&<div className="rtlError">
  <p role="alert" data-testid="cpu-error" title={error.message}>{errorPosition?errorPosition+" · ":""}<bdi dir="ltr">{error.code}</bdi> · {errorMessage}</p>
  {errorLine&&<button data-testid="cpu-jump-error" onClick={()=>jumpToSource(errorLine,error.column??undefined,error.code)}>{fa?"رفتن به خط ":"Go to source line "}{errorLine}</button>}
 </div>}
 </div></div>
 <CpuInterruptLesson lang={lang} sourceLoaded={source===interruptExample} disabled={busy||reading||saving||!!pending} canStart={!liveBlocked&&source===interruptExample} trace={guidedInterrupt?trace:null} index={index} onLoad={()=>requestExample(interruptExample)} onStart={()=>void startLive(interruptConfig,"interrupt")} onSeek={seekClock}/>
 <CpuPollingLesson lessonRef={pollingLesson} session={guidedPolling?live?.session??null:null} lang={lang} sourceLoaded={source===pollingExample} disabled={busy||reading||saving||!!pending} canStart={!liveBlocked&&source===pollingExample} canAct={!liveBlocked&&!!live&&!!trace&&index===frameCount&&["READY","PAUSED","INSTRUCTION","BREAKPOINT","WATCHPOINT","INTERRUPT_COMPLETE"].includes(trace.stop)} trace={guidedPolling&&source===pollingExample?trace:null} index={index} onLoad={()=>requestExample(pollingExample)} onStart={()=>void startLive(pollingConfig,"polling")} onNext={s=>{if(s.kind==="step")void advanceLive(7,null,true);else if(s.kind==="input"&&s.byte!==null)void deviceLive({kind:"input",byte:s.byte});else if(s.kind==="output_ack")void deviceLive({kind:"acknowledge_output"});}} canReturnLive={!!live&&!!trace&&index!==frameCount&&!busy&&!reading&&!saving&&!pending} onReturnLive={()=>seekClock(frameCount)} challengeLoaded={source===pollingChallenge} canStartChallenge={!liveBlocked&&source===pollingChallenge} onLoadChallenge={()=>requestExample(pollingChallenge)} onStartChallenge={()=>void startLive(pollingChallengeConfig)} onSeek={seekClock}/>
 {native&&<CpuLiveControls lang={lang} blocked={liveBlocked} cursor={live} stop={trace?.stop??null} index={index} count={frameCount} budget={limit} onStart={config=>void startLive(config)} registers={regs??null} onAdvance={(budget,breakpoint,boundary,watch)=>void advanceLive(budget,breakpoint,boundary,watch)} onDevice={action=>void deviceLive(action)} onEnd={()=>{setPlaying(false);setLive(null);}} onLatest={()=>seekClock(frameCount)}/>}
 {deviceEvents.length>0&&<details className="cpuTraceDebugger" data-testid="cpu-device-history"><summary>{fa?"تاریخچه رخدادهای دستگاه":"Device event history"} ({deviceEvents.length})</summary><p className="hint">{fa?"رخدادها پس از سیکل شماره‌دار و پیش از سیکل بعدی اعمال می‌شوند؛ در یک مرز، آخرین وضعیت نمایش داده می‌شود.":"Events occur after the numbered clock and before the next clock; the last state at a boundary is displayed."}</p><div className="cpuTraceTable" tabIndex={0}><table><thead><tr><th>{fa?"مرز سیکل":"Clock boundary"}</th><th>{fa?"رخداد":"Event"}</th><th>{fa?"بایت":"Byte"}</th></tr></thead><tbody>{deviceEvents.map((event,i)=><tr key={i} data-current={event.clock===index}><td><button onClick={()=>seekClock(event.clock)}>{event.clock}</button></td><td>{event.kind==="input"?(fa?"ورودی دستگاه":"Device input"):(fa?"تأیید خروجی":"Output acknowledged")}</td><td dir="ltr">{hex(event.byte,2)}</td></tr>)}</tbody></table></div></details>}
 {trace&&indexedTrace&&<CpuTraceDebugger lang={lang} index={index} trace={indexedTrace} markers={markers} replayClocks={replayClocks} onMarkers={value=>{setPlaying(false);setMarkers(value);}} onSeek={seekClock}/>}
 {trace&&indexedTrace&&<CpuCacheReplay lang={lang} image={trace.image} trace={indexedTrace} index={index} onSeek={seekClock}/>}
 {trace&&<CpuTraceReport lang={lang} trace={trace} source={source} index={index} active={active} blocked={busy||reading||saving||!!pending} onSave={async(content,name,format)=>{
  if(savingRef.current||busy||reading||pending)return null;
  savingRef.current=true;setSaving(true);setPlaying(false);
  try{return await saveExportFile(content,name,format);}finally{savingRef.current=false;setSaving(false);}
 }}/>}
 {trace&&<CpuDataflow lang={lang} trace={trace} index={index} source={source} onSourceLine={jumpToSource}/>}
 <p className="hint">{fa?"بازپخش فقط نمایش را تغییر می‌دهد؛ نشست اجرای زنده جداگانه و محدود است. تعامل دستگاه فقط در مرز دستور انجام می‌شود؛ سرویس وقفه در نشست زنده به‌صورت اختیاری فعال می‌شود.":"Replay changes the displayed snapshot only; the live execution session is separate and bounded. Device interaction is restricted to instruction boundaries; interrupt service is optional in live sessions."}</p>
 </section>;
}
