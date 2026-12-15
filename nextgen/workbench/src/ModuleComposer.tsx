import {useEffect,useId,useMemo,useRef,useState} from "react";
import {moduleLessons,loadModuleLesson} from "./module-lessons.js";
import {emptyModuleDraft,restoreModuleDraft,encodeModuleDraft,readModuleDraftFile,MODULE_DRAFT_LIMIT,MODULE_DRAFT_KEY} from "./module-draft.js";
import {beginHistory,commitHistory,undoHistory,redoHistory} from "./architecture-history.js";
import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import {captureProjectReviewFocus,focusProjectReview,type ProjectReviewFocus} from "./projectReadFocus";
import {useLabDraftCheckpoint,type LabDraftRead} from "./draftCheckpoint";
import {ModuleTopology} from "./ModuleTopology";
import {accumulatorMemoryRecipe,addModuleInstance,availableModuleLinks,compileModules,connectModulePorts,describeModule,moduleKinds,removeModuleInstance,renameModuleInstance,duplicateModuleInstance,moduleDraftDiagnostics,validatedModuleRecipe,type ModuleRecipe,type ModuleInstance} from "./module-composition.js";
import {diagnoseGraph} from "./architectureDiagnostics";
import {syncLayout,type ArchitectureProject} from "./architectureProject";

const labels:Record<string,[string,string]>={constant:["Constant","ثابت"],accumulator:["Accumulator","انباشتگر"],address_counter:["Address counter","شمارنده آدرس"],memory_bank:["Memory bank","بانک حافظه"],probe:["Probe","نمایشگر"],register:["Register","ثبات"],add:["Adder","جمع‌کننده"],and:["AND","AND"],xor:["XOR","XOR"],not:["NOT","NOT"],mux:["Multiplexer","مالتی‌پلکسر"],zero:["Zero detector","تشخیص صفر"],alu:["ALU","واحد حساب و منطق"],counter:["Counter","شمارنده"],shift_register:["Shift register","شیفت رجیستر"],decoder:["4-to-16 decoder","دیکدر ۴ به ۱۶"],ram:["RAM","حافظه RAM"],width:["Width (bits)","عرض (بیت)"],initial:["Initial value","مقدار اولیه"],value:["Value","مقدار"]};
const errors:Record<string,[string,string]>={MODULE_FORMAT:["Check numeric ranges, width and edge count.","محدوده اعداد، عرض و تعداد لبه‌ها را بررسی کنید."],MODULE_UNCONNECTED:["Connect every required input.","تمام ورودی‌های ضروری را متصل کنید."],MODULE_WIDTH:["A connection has mismatched widths.","عرض دو سر یک اتصال برابر نیست."],MODULE_DRIVER:["An input has multiple drivers.","یک ورودی چند منبع دارد."],MODULE_PORT:["An endpoint is no longer valid.","یکی از درگاه‌های اتصال معتبر نیست."],MODULE_LIMIT:["Expanded circuit exceeds its limits.","مدار از محدودیت تعداد قطعات یا سیم‌ها عبور کرده است."],ARCH_CYCLE:["Resolve the combinational cycle before applying.","قبل از اعمال، چرخه ترکیبی را برطرف کنید."]};
const emptyRecipe=emptyModuleDraft;
const defaultSteps=emptyRecipe().steps;
type DraftReplacement={name:string;recipe:ModuleRecipe;kind:"file"|"lesson"|"example"|"active"|"clear";reviewFocus?:ProjectReviewFocus};
function analyzeDraft(draft:ModuleRecipe){
 const diagnostics=moduleDraftDiagnostics(draft);
 const choices=availableModuleLinks(draft);
 try{
  const graph=compileModules(draft);
  const issues=diagnoseGraph(graph);
  if(issues.length)throw Error(issues[0].code);
  const project:ArchitectureProject={...graph,layout:syncLayout(graph.parts),recipe:validatedModuleRecipe(draft,graph)};
  return {diagnostics,choices,project,error:""};
 }catch(e){return {diagnostics,choices,project:null,error:e instanceof Error?e.message:"MODULE_FORMAT"};}
}
function initialDraft():LabDraftRead<ModuleRecipe>{
 try{return restoreModuleDraft(window.sessionStorage);}catch{return {value:null,problem:"unavailable",protectedRaw:undefined};}
}
export function ModuleComposer({lang,active,steps,blocked:parentBlocked,onApply,onSaveDraft}:{lang:"en"|"fa";active?:ModuleRecipe;steps:string;blocked:boolean;onApply:(project:ArchitectureProject)=>void;onSaveDraft:(content:string)=>Promise<"saved"|"cancelled"|"downloaded">}){
 const fa=lang==="fa",tr=(en:string,faText:string)=>fa?faText:en;
 const label=(key:string)=>labels[key]?.[fa?1:0]??key;
 const [recovery]=useState(initialDraft),[expanded,setExpanded]=useState(false);
 const [history,setHistory]=useState(()=>beginHistory(recovery.value??emptyRecipe())),[kind,setKind]=useState("constant"),[target,setTarget]=useState(""),[source,setSource]=useState(""),[rename,setRename]=useState<{id:string;value:string}|null>(null);
 const [lessonId,setLessonId]=useState(moduleLessons[0].id),[reveal,setReveal]=useState(false);
 const lesson=moduleLessons.find(l=>l.id===lessonId)!;
 const [fileBusy,setFileBusy]=useState(false),[fileStatus,setFileStatus]=useState(""),[incoming,setIncoming]=useState<DraftReplacement|null>(null);
 const fileLock=useRef(false),mounted=useRef(true);
 const [reading,setReading]=useState(false);
 const readSequence=useRef(0),activeRead=useRef<number|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;activeRead.current=null;};},[]);
 const blocked=parentBlocked||fileBusy||!!incoming;
 const draft=history.present,panel=useRef<HTMLDetailsElement>(null),saveDraftButton=useRef<HTMLButtonElement>(null);
 const checkpoint=useLabDraftCheckpoint(MODULE_DRAFT_KEY,draft,encodeModuleDraft,recovery,
  {immediate:true,checkpointOnMount:recovery.value===null&&recovery.problem===null});
 const stored=checkpoint.problem===null,restored=recovery.value!==null;
 const {diagnostics:diag,choices,project,error}=useMemo(()=>analyzeDraft(draft),[draft]);
 const draftFile=useRef<HTMLInputElement>(null),cancelRead=useRef<HTMLButtonElement>(null),keepDraft=useRef<HTMLButtonElement>(null),restoreFocus=useRef<HTMLElement|null>(null);
 const replacementLabel=useId();
 useEffect(()=>{
  if(!panel.current?.open){restoreFocus.current=null;return;}
  if(incoming){focusProjectReview(keepDraft.current,incoming.reviewFocus);return;}
  if(restoreFocus.current&&!fileBusy&&!parentBlocked){
   const trigger=restoreFocus.current;
   restoreFocus.current=null;
   trigger.focus({preventScroll:true});
  }
 },[incoming,fileBusy,parentBlocked]);
 const dest=choices.find(p=>p.to+":"+p.input===target);
 const src=dest?.sources.find(p=>p.from+":"+p.output===source);
 function resetSelection(){setTarget("");setSource("");setRename(null);}
 function change(next:ModuleRecipe){setHistory(h=>commitHistory(h,next,(a,b)=>JSON.stringify(a)===JSON.stringify(b)));resetSelection();}
 function undo(){setHistory(undoHistory);resetSelection();}
 function redo(){setHistory(redoHistory);resetSelection();}
 function inspect(id:string){const element=panel.current?.querySelector<HTMLElement>('[data-testid="module-instance-'+id+'"]');element?.focus({preventScroll:true});element?.scrollIntoView({block:"nearest"});}

 function setParam(instance:ModuleInstance,key:string,value:number){
  change({...draft,instances:draft.instances.map(i=>i.id===instance.id?{...i,params:{...i.params,[key]:value}}:i)});
 }
 async function openDraft(file:File|undefined){
  if(!file||blocked||fileLock.current)return;
  if(file.size>MODULE_DRAFT_LIMIT||!/\.mano$/i.test(file.name)){setFileStatus("invalid");return;}
  const request=++readSequence.current;
  const focusAtOpen=document.activeElement;
  activeRead.current=request;fileLock.current=true;setFileBusy(true);setReading(true);setFileStatus("reading");
  const ownsRead=()=>mounted.current&&activeRead.current===request;
  try{
   const bytes=await file.arrayBuffer();
   if(!ownsRead())return;
   const recipe=readModuleDraftFile(bytes,file.name);
   const reviewFocus=captureProjectReviewFocus(draftFile.current,cancelRead.current,focusAtOpen);
   restoreFocus.current=draftFile.current;setFileStatus("");setIncoming({name:file.name,recipe,kind:"file",reviewFocus});
  }catch{
   if(ownsRead()){
    const currentFocus=document.activeElement;
    // Keep the existing picker retry path unless the user moved elsewhere.
    // Disabling the current module control may leave the body as a fallback.
    if(currentFocus===cancelRead.current||currentFocus===focusAtOpen||currentFocus===document.body)
     restoreFocus.current=draftFile.current;
    setFileStatus("invalid");
   }
  }finally{
   // A canceled operating-system read can finish after another read or save.
   if(ownsRead()){activeRead.current=null;fileLock.current=false;setReading(false);setFileBusy(false);}
  }
 }
 function cancelDraftRead(){
  if(activeRead.current===null)return;
  activeRead.current=null;fileLock.current=false;restoreFocus.current=draftFile.current;
  setReading(false);setFileBusy(false);setFileStatus("read-cancelled");
 }
 function installDraft(next:DraftReplacement){
  change(next.recipe);
  if(next.kind==="lesson")setReveal(false);
  if(next.kind==="file")setFileStatus("loaded");
  else setFileStatus("");
 }
 function reviewDraft(next:DraftReplacement,trigger:HTMLButtonElement){
  if(blocked||fileLock.current)return;
  if(!draft.instances.length&&!draft.links.length&&draft.steps===defaultSteps){installDraft(next);return;}
  if(JSON.stringify(draft)===JSON.stringify(next.recipe)){if(next.kind==="lesson")setReveal(false);return;}
  restoreFocus.current=trigger;setIncoming(next);
 }
 function resolveDraft(replace:boolean){
  if(!incoming||replace&&(parentBlocked||fileBusy))return;
  if(replace)installDraft(incoming);
  else if(incoming.kind==="file")setFileStatus("cancelled");
  setIncoming(null);
 }
 async function saveDraft(){
  if(blocked||fileLock.current)return;
  fileLock.current=true;setFileBusy(true);setFileStatus("");
  try{const status=await onSaveDraft(encodeModuleDraft(draft));if(mounted.current)setFileStatus(status);}
  catch{if(mounted.current)setFileStatus("error");}
  finally{fileLock.current=false;if(mounted.current)setFileBusy(false);}
 }
 function addLink(){if(!dest||!src||blocked)return;change(connectModulePorts(draft,{from:src.from,output:src.output,to:dest.to,input:dest.input}));}
 return <details className="architectureHelp moduleComposer" data-testid="module-designer" ref={panel} onToggle={event=>setExpanded(event.currentTarget.open)} onKeyDown={e=>{if(blocked||e.defaultPrevented||!(e.ctrlKey||e.metaKey)||e.altKey||e.key.toLowerCase()!=="z"&&e.key.toLowerCase()!=="y"||(e.target as HTMLElement).closest("input,textarea,select,[contenteditable=true]"))return;e.preventDefault();e.stopPropagation();if(e.shiftKey||e.key.toLowerCase()==="y")redo();else undo();}}>
  <summary>{tr("Design your own module project","طراحی پروژه ماژولی دلخواه")}</summary>
  <p>{tr("Build a local recipe, connect equal-width ports, then review and apply the expanded circuit. The active project remains unchanged until confirmation.","ابتدا ساختار محلی را بسازید، درگاه‌های هم‌عرض را متصل کنید و سپس مدار بازشده را تأیید کنید. تا زمان تأیید، پروژه فعال تغییر نمی‌کند.")}</p>
  <p role="status" data-testid="module-draft-recovery" data-stored={stored} data-restored={restored}>{checkpoint.problem==="unreadable"?tr("The previous authoring copy is unchanged. Saving a draft file is independent of tab recovery.","نسخهٔ طراحی قبلی دست‌نخورده است. ذخیرهٔ فایل پیش‌نویس از بازیابی زبانه جداست."):!stored?tr("Session recovery unavailable. Apply or copy your work before leaving.","بازیابی نشست در دسترس نیست. پیش از خروج، کار خود را اعمال یا کپی کنید."):restored?tr("Local draft restored for this session. Undo history is not persisted.","پیش‌نویس محلی این نشست بازیابی شد. تاریخچه واگرد ذخیره نمی‌شود."):tr("Local draft is saved for this session only.","پیش‌نویس محلی فقط برای این نشست ذخیره می‌شود.")}</p>
  {checkpoint.problem==="unreadable"&&<SourceRecoveryNotice kind="module-authoring" lang={lang}
   problem="unreadable" active={expanded&&!blocked} replacementBlocked={false}
   prepareReplacement={checkpoint.prepareReplacement} onReplaced={()=>saveDraftButton.current?.focus()}/>}
  <div className="seqControls"><button ref={saveDraftButton} data-testid="module-draft-save" disabled={blocked} onClick={saveDraft}>{tr("Save authoring draft","ذخیره پیش‌نویس طراحی")}</button><label>{tr("Open authoring draft (.mano)","بازکردن پیش‌نویس طراحی (.mano)")}<input type="file" accept=".mano" ref={draftFile} data-testid="module-draft-open" disabled={blocked} onChange={e=>{const file=e.target.files?.[0];e.target.value="";void openDraft(file);}}/></label>{reading&&<button type="button" ref={cancelRead} data-testid="module-draft-cancel-read" onClick={cancelDraftRead} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();cancelDraftRead();}}}>{tr("Cancel reading draft","لغو خواندن پیش‌نویس")}</button>}</div>
  {incoming&&<div role="group" aria-labelledby={replacementLabel} aria-describedby={incoming.kind==="file"?undefined:replacementLabel+"-detail"} className="rtlReplacePrompt" data-testid="module-draft-confirm" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();resolveDraft(false);}}}>
   <p>
    <strong id={replacementLabel}>{incoming.kind==="clear"?tr("Clear only this authoring draft?","فقط این پیش‌نویس طراحی پاک شود؟"):<>{tr("Replace only this authoring draft with:","فقط پیش‌نویس طراحی جایگزین شود با:")} <bdi>{incoming.name}</bdi></>}</strong>
    {incoming.kind!=="clear"&&<><br/>{tr("Modules: ","ماژول‌ها: ")}<bdi>{incoming.recipe.instances.length}</bdi> · {tr("Connections: ","اتصال‌ها: ")}<bdi>{incoming.recipe.links.length}</bdi></>}
    {incoming.kind!=="file"&&<><br/><span id={replacementLabel+"-detail"}>{tr("The active circuit stays unchanged. You can undo this draft edit in this session.","مدار فعال بدون تغییر می‌ماند. این تغییرِ پیش‌نویس را می‌توانید در همین نشست واگرد کنید.")}</span></>}
   </p>
   <div className="seqControls"><button type="button" data-testid="module-draft-keep" ref={keepDraft} onClick={()=>resolveDraft(false)}>{tr("Keep current draft","حفظ پیش‌نویس فعلی")}</button><button type="button" data-testid="module-draft-replace" disabled={parentBlocked||fileBusy} onClick={()=>resolveDraft(true)}>{incoming.kind==="clear"?tr("Clear draft only","فقط پاک‌کردن پیش‌نویس"):tr("Replace draft only","فقط جایگزینی پیش‌نویس")}</button></div>
  </div>}
  {fileStatus&&<p role="status" data-testid="module-draft-file-status" data-status={fileStatus}>{{reading:tr("Reading authoring draft…","در حال خواندن پیش‌نویس طراحی…"),"read-cancelled":tr("Read cancelled; draft and active circuit unchanged.","خواندن لغو شد؛ پیش‌نویس و مدار فعال تغییر نکردند."),saved:tr("Draft saved.","پیش‌نویس ذخیره شد."),downloaded:tr("Draft downloaded.","پیش‌نویس دانلود شد."),loaded:tr("Draft loaded; active circuit unchanged.","پیش‌نویس باز شد؛ مدار فعال تغییر نکرد."),cancelled:tr("Cancelled; draft unchanged.","لغو شد؛ پیش‌نویس تغییر نکرد."),invalid:tr("Invalid or incompatible authoring draft.","پیش‌نویس نامعتبر یا ناسازگار است."),error:tr("Draft could not be saved.","ذخیره پیش‌نویس انجام نشد.")}[fileStatus as "reading"|"read-cancelled"|"saved"|"downloaded"|"loaded"|"cancelled"|"invalid"|"error"]}</p>}
  <div className="seqControls">
   <button data-testid="module-load-active" disabled={blocked||!active||!/^\d{1,3}$/.test(steps)||Number(steps)>128} onClick={e=>active&&reviewDraft({kind:"active",name:tr("Active recipe","ساختار فعال"),recipe:{...active,steps:Number(steps)}},e.currentTarget)}>{tr("Copy active recipe","کپی ساختار فعال")}</button>
   <button data-testid="module-load-example" disabled={blocked} onClick={e=>reviewDraft({kind:"example",name:tr("Accumulator and memory example","نمونهٔ انباشتگر و حافظه"),recipe:accumulatorMemoryRecipe()},e.currentTarget)}>{tr("Load example","بارگذاری نمونه")}</button>
   <button data-testid="module-clear" disabled={blocked} onClick={e=>reviewDraft({kind:"clear",name:"",recipe:emptyRecipe()},e.currentTarget)}>{tr("Clear editor only","پاک‌کردن فقط ویرایشگر")}</button>
   <label>{tr("Clock edges","لبه‌های ساعت")}<input type="number" min={0} max={128} data-testid="module-edges" disabled={blocked} value={Number.isNaN(draft.steps)?"":draft.steps} onChange={e=>change({...draft,steps:e.target.valueAsNumber})}/></label>
  </div>
  <section className="moduleInstance" data-testid="module-lesson-library"><h3>{tr("Guided circuit library","کتابخانه مدارهای آموزشی")}</h3><div className="seqControls"><label>{tr("Lesson","درس")}<select data-testid="module-lesson-select" disabled={blocked} value={lessonId} onChange={e=>{setLessonId(e.target.value);setReveal(false);}}>{moduleLessons.map(l=><option key={l.id} value={l.id}>{l.title[fa?1:0]}</option>)}</select></label><button data-testid="module-lesson-load" disabled={blocked} onClick={e=>reviewDraft({kind:"lesson",name:lesson.title[fa?1:0],recipe:loadModuleLesson(lessonId)},e.currentTarget)}>{tr("Load into local draft","بارگذاری در پیش‌نویس محلی")}</button></div><p>{lesson.question[fa?1:0]}</p><button data-testid="module-lesson-reveal" onClick={()=>setReveal(v=>!v)}>{reveal?tr("Hide reference answer","پنهان‌کردن پاسخ مرجع"):tr("Reveal reference answer","نمایش پاسخ مرجع")}</button>{reveal&&<p data-testid="module-lesson-answer">{lesson.answer[fa?1:0]}</p>}<p>{tr("Prediction refers to the original lesson values. Edit and apply the recipe, then run the native trace to test your reasoning.","پیش‌بینی مربوط به مقادیر اولیه درس است. ساختار را ویرایش و اعمال کنید و سپس ردگیری واقعی را اجرا کنید.")}</p></section>
  <div className="seqControls"><label>{tr("Module type","نوع ماژول")}<select data-testid="module-kind" disabled={blocked} value={kind} onChange={e=>setKind(e.target.value)}>{moduleKinds.map(k=><option key={k} value={k}>{label(k)}</option>)}</select></label><button data-testid="module-add" disabled={blocked||draft.instances.length>=32} onClick={()=>change(addModuleInstance(draft,kind))}>{tr("Add module","افزودن ماژول")}</button></div>
  <div className="seqControls"><button data-testid="module-undo" disabled={blocked||!history.past.length} onClick={undo}>{tr("Undo module edit","واگرد تغییر ماژول")}</button><button data-testid="module-redo" disabled={blocked||!history.future.length} onClick={redo}>{tr("Redo module edit","انجام دوباره تغییر ماژول")}</button></div>
  <ModuleTopology recipe={draft} lang={lang} label={label} onInspect={inspect}/>
  <div className="moduleInstanceGrid">{draft.instances.map(i=>{
   let ports:ReturnType<typeof describeModule>|null=null;try{ports=describeModule(i);}catch{/* Incomplete local values. */}
   return <article className="moduleInstance" key={i.id} tabIndex={-1} data-testid={"module-instance-"+i.id}>
    <h3><bdi>{i.id}</bdi> · {label(i.kind)}</h3>
    <div className="seqControls">
     <button data-testid={"module-rename-"+i.id} disabled={blocked} onClick={()=>setRename({id:i.id,value:i.id})}>{tr("Rename","تغییر نام")}</button>
     <button data-testid={"module-duplicate-"+i.id} disabled={blocked||draft.instances.length>=32} onClick={()=>change(duplicateModuleInstance(draft,i.id))}>{tr("Duplicate without wires","تکثیر بدون اتصال")}</button>
    </div>
    {rename?.id===i.id&&<div className="seqControls"><label>{tr("Module ID","شناسه ماژول")}<input dir="ltr" maxLength={16} data-testid="module-new-id" value={rename.value} disabled={blocked} onChange={e=>setRename({id:i.id,value:e.target.value})}/></label><button data-testid="module-confirm-id" disabled={blocked||!/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(rename.value)||draft.instances.some(x=>x.id===rename.value)} onClick={()=>change(renameModuleInstance(draft,i.id,rename.value))}>{tr("Apply name","اعمال نام")}</button><button disabled={blocked} onClick={()=>setRename(null)}>{tr("Cancel","لغو")}</button></div>}
    <div className="seqControls">{Object.entries(i.params).map(([key,value])=><label key={key}>{label(key)}{key==="width"?<select data-testid={"module-param-"+i.id+"-"+key} disabled={blocked} value={value} onChange={e=>setParam(i,key,Number(e.target.value))}>{[1,4,8,16].map(w=><option key={w}>{w}</option>)}</select>:<input type="number" min={0} max={2**(i.params.width??4)-1} data-testid={"module-param-"+i.id+"-"+key} disabled={blocked} value={Number.isNaN(value)?"":value} onChange={e=>setParam(i,key,e.target.valueAsNumber)}/>}</label>)}</div>
    {ports?<p dir="ltr" className="modulePorts">{ports.inputs.map(p=>"IN "+p.name+" ("+p.width+")").concat(ports.outputs.map(p=>"OUT "+p.name+" ("+p.width+")")).join(" · ")}</p>:<p role="status">{tr("Invalid parameters","پارامتر نامعتبر")}</p>}
    <button data-testid={"module-remove-"+i.id} disabled={blocked} onClick={()=>change(removeModuleInstance(draft,i.id))}>{tr("Remove module and its wires","حذف ماژول و اتصال‌های آن")}</button>
   </article>;
  })}</div>
  <div className="seqControls">
   <label>{tr("Destination input","ورودی مقصد")}<select data-testid="module-target" value={target} disabled={blocked} onChange={e=>{setTarget(e.target.value);setSource("");}}><option value="">{tr("Choose input","انتخاب ورودی")}</option>{choices.map(p=><option key={p.to+":"+p.input} value={p.to+":"+p.input}>{p.to}.{p.input} ({p.width})</option>)}</select></label>
   <label>{tr("Compatible output","خروجی هم‌عرض")}<select data-testid="module-source" value={source} disabled={blocked||!dest} onChange={e=>setSource(e.target.value)}><option value="">{tr("Choose output","انتخاب خروجی")}</option>{dest?.sources.map(p=><option key={p.from+":"+p.output} value={p.from+":"+p.output}>{p.from}.{p.output}</option>)}</select></label>
   <button data-testid="module-connect" disabled={blocked||!dest||!src||draft.links.length>=192} onClick={addLink}>{tr("Connect","اتصال")}</button>
  </div>
  <div className="moduleWireList">{diag.wires.map(({link:l,reason,width},n)=><div key={n} data-invalid={!!reason} data-testid={"module-wire-status-"+n}><bdi>{l.from}.{l.output} → {l.to}.{l.input} {width===null?"":" · "+width+" bit"}</bdi>{reason&&<span>{errors[reason]?.[fa?1:0]??reason}</span>}<button data-testid={"module-unlink-"+n} disabled={blocked} onClick={()=>change({...draft,links:draft.links.filter((_,index)=>index!==n)})}>{tr("Disconnect","قطع اتصال")}</button></div>)}</div>
  {diag.missing.length>0&&<div className="moduleMissing" data-testid="module-missing"><strong>{tr("Required inputs","ورودی‌های ضروری")}</strong>{diag.missing.map(p=><button key={p.id+":"+p.port} data-testid={"module-missing-"+p.id+"-"+p.port} disabled={blocked} onClick={()=>{setTarget(p.id+":"+p.port);setSource("");panel.current?.querySelector<HTMLElement>('[data-testid="module-target"]')?.focus();}}><bdi>{p.id}.{p.port} · {p.width} bit</bdi></button>)}</div>}
  <p role="status" data-testid="module-validation" data-valid={!!project}>{project?tr("Ready: "+project.parts.length+" components, "+project.links.length+" wires.","آماده: "+project.parts.length+" قطعه، "+project.links.length+" اتصال."):(errors[error]?.[fa?1:0]??tr("Add valid modules and connect all inputs.","ماژول معتبر اضافه و همه ورودی‌ها را متصل کنید."))}</p>
  <button data-testid="module-apply" disabled={blocked||!project} onClick={()=>project&&onApply(project)}>{tr("Review and apply project","بررسی و اعمال پروژه")}</button>
 </details>;
}
