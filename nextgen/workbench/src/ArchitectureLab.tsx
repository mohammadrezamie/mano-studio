import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from "react";
import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import {useLabDraftCheckpoint} from "./draftCheckpoint";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import {captureProjectReviewFocus,focusProjectReview,type ProjectReviewFocus} from "./projectReadFocus";
import {beginHistory,commitHistory,undoHistory,redoHistory,type History} from "./architecture-history.js";
import {ARCH_DRAFT_KEY,restoreArchitectureDraft,serializeArchitectureDraft,fromProject,toProject,fingerprint,equalSnapshots,validSteps as stepsValid,type Snapshot} from "./architectureRecovery";
import {ArchitectureCanvas} from "./ArchitectureCanvas";
import {ArchitectureAnalyzer} from "./ArchitectureAnalyzer";
import {diagnoseGraph} from "./architectureDiagnostics";
import {ARCH_PROJECT_LIMIT,kinds,inputs,outputs,initial,syncLayout,nextPartId,renamePart,writeArchitectureProject,type Kind,type Part,type Link,type Graph,type Point,type Layout,type ArchitectureProject} from "./architectureProject";
import {compileModules,accumulatorMemoryRecipe,validatedModuleRecipe} from "./module-composition.js";
import {ModuleComposer} from "./ModuleComposer";
import {LessonTraceReview} from "./LessonTraceReview";
import {readSavedProject} from "./project";
import {saveExportFile} from "./model";
type Frame={edge:number;outputs:Record<string,number[]>};
type Endpoint={id:string;port:number};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__?.core?.invoke;
const names:Record<Kind,string>={constant:"Constant",register:"Register",add:"Adder",and:"AND",xor:"XOR",not:"NOT",mux:"MUX",zero:"Zero detector",probe:"Probe",alu:"ALU",counter:"Counter",shift_register:"Shift register",decoder:"4-to-16 decoder",ram:"16-word RAM"};
const persian:Record<Kind,string>={constant:"ثابت",register:"ثبات",add:"جمع‌کننده",and:"AND",xor:"XOR",not:"NOT",mux:"مالتی‌پلکسر",zero:"تشخیص صفر",probe:"نمایشگر",alu:"واحد حساب و منطق",counter:"شمارنده",shift_register:"شیفت رجیستر",decoder:"دیکدر ۴ به ۱۶",ram:"حافظه ۱۶ کلمه‌ای"};
const observed=(p:Part)=>p.kind==="probe"?[["IN",p.width] as [string,number]]:outputs(p);
const hex=(v:number,w:number)=>v.toString(16).toUpperCase().padStart(Math.ceil(w/4),"0");
const part=(id:string,kind:Kind,width:number,value:number|null=null):Part=>({id,kind,width,initial:value});
const wire=(from:string,output:number,to:string,input:number):Link=>({from,output,to,input});
const counter=()=>({parts:[part("Q","register",4,14),part("One","constant",4,1),part("En","constant",1,1),part("Sum","add",4),part("Display","probe",4)],links:[wire("Q",0,"Sum",0),wire("One",0,"Sum",1),wire("Sum",0,"Q",0),wire("En",0,"Q",1),wire("Q",0,"Display",0)]});
const swap=()=>({parts:[part("A","register",8,0x12),part("B","register",8,0x34),part("En","constant",1,1)],links:[wire("A",0,"B",0),wire("B",0,"A",0),wire("En",0,"A",1),wire("En",0,"B",1)]});
const memoryExample=()=>({parts:[part("Count","counter",4,0),part("En","constant",1,1),part("Reset","constant",1,0),part("Data","constant",8,0xA5),part("Mem","ram",8),part("Decode","decoder",4),part("Display","probe",8)],links:[wire("En",0,"Count",0),wire("Reset",0,"Count",1),wire("Count",0,"Mem",0),wire("Data",0,"Mem",1),wire("En",0,"Mem",2),wire("Count",0,"Decode",0),wire("Mem",0,"Display",0)]});
const aluExample=()=>({parts:[part("A","constant",8,255),part("B","constant",8,1),part("Op","constant",4,0),part("ALU","alu",8),part("Flag","probe",1)],links:[wire("A",0,"ALU",0),wire("B",0,"ALU",1),wire("Op",0,"ALU",2),wire("ALU",2,"Flag",0)]});
const validFrames=(raw:unknown,parts:Part[],steps:number):raw is {frames:Frame[]}=>{
 if(!raw||typeof raw!=="object"||!("frames" in raw)||!Array.isArray(raw.frames)||raw.frames.length!==steps+1)return false;
 return raw.frames.every((f,i)=>f&&f.edge===i&&f.outputs&&typeof f.outputs==="object"&&!Array.isArray(f.outputs)&&Object.keys(f.outputs).length===parts.length&&parts.every(p=>{
  const v=f.outputs[p.id],ports=observed(p);
  return Object.hasOwn(f.outputs,p.id)&&Array.isArray(v)&&v.length===ports.length&&ports.every(([,w],j)=>Number.isInteger(v[j])&&v[j]>=0&&v[j]<2**w);
 }));
};
export function ArchitectureLab({lang,initialProject}:{lang:"en"|"fa";initialProject?:ArchitectureProject}){
 const fa=lang==="fa",[kind,setKind]=useState<Kind>("register"),[width,setWidth]=useState(4),[source,setSource]=useState<Endpoint|null>(null),[frames,setFrames]=useState<Frame[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [recovery]=useState(()=>{const graph=counter();return restoreArchitectureDraft({graph,layout:syncLayout(graph.parts),steps:"4"},initialProject);});
 const [history,setHistory]=useState(()=>beginHistory(recovery.snapshot)),historyRef=useRef(history);
 const {graph,layout,steps,recipe}=history.present;
 const [filter,setFilter]=useState(""),[rename,setRename]=useState<{id:string;value:string}|null>(null);
 const panel=useRef<HTMLElement>(null);
 const reveal=(id:string)=>{const el=panel.current?.querySelector<HTMLElement>("[data-testid=arch-"+id+"]");el?.focus({preventScroll:true});el?.scrollIntoView({block:"start",behavior:"auto"});};
 const [savedFingerprint,setSavedFingerprint]=useState(()=>recovery.restored?null:fingerprint(recovery.snapshot));
 const checkpoint=useLabDraftCheckpoint(ARCH_DRAFT_KEY,history.present,serializeArchitectureDraft,recovery.checkpoint,
  {immediate:true,checkpointOnMount:Boolean(initialProject)});
 const dirty=savedFingerprint!==fingerprint(history.present);
 const [pending,setPending]=useState<{name:string;project:ArchitectureProject;template?:boolean;reviewFocus?:ProjectReviewFocus}|null>(null),[status,setStatus]=useState<"saved"|"cancelled"|"downloaded"|"invalid"|"limit"|"error"|"loaded"|"reading"|"read-cancelled"|null>(null);
 const file=useRef<HTMLInputElement>(null),open=useRef<HTMLButtonElement>(null),keep=useRef<HTMLButtonElement>(null),restore=useRef(false);
 const [fileReading,setFileReading]=useState(false);
 const activeRead=useRef<number|null>(null),readCancel=useRef<HTMLButtonElement>(null),restoreRead=useRef(false);
 useLayoutEffect(()=>{
  if(fileReading)return;
  if(pending){restoreRead.current=false;focusProjectReview(keep.current,pending.reviewFocus);}
  else if(restore.current||restoreRead.current){
   restore.current=false;restoreRead.current=false;
   open.current?.focus();
  }
 },[pending,fileReading]);
 const blocked=busy||!!pending;
 const trackProjectSaveFocus=useNativeSaveFocus(Boolean(invoke)&&!pending,busy);
 const lock=useRef(false),rev=useRef(0);useEffect(()=>()=>{rev.current++;},[]);
 const {parts,links}=graph,byId=new Map(parts.map(p=>[p.id,p]));
 const current=frames[index],validSteps=stepsValid(steps);
 const issues=diagnoseGraph(graph),complete=issues.length===0;
 const visible=parts.filter(p=>[p.id,p.kind,names[p.kind],persian[p.kind],String(p.width)+"b"].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
 const renameValid=!!rename&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(rename.value)&&rename.id!==rename.value&&!byId.has(rename.value)&&byId.has(rename.id);
 function changeHistory(next:History<Snapshot>){
  const before=historyRef.current;if(next===before)return;
  historyRef.current=next;setHistory(next);setRename(null);
  // A move changes presentation only. Topology or edge edits invalidate trace.
  if(before.present.graph!==next.present.graph||before.present.steps!==next.present.steps){
   rev.current++;setFrames([]);setIndex(0);setError("");setSource(null);
  }
  setStatus(null);
 }
 function commit(snapshot:Snapshot){changeHistory(commitHistory(historyRef.current,snapshot,equalSnapshots));}
 function edit(next:Graph,arrange=false){const prev=historyRef.current.present;commit({graph:next,layout:syncLayout(next.parts,arrange?{}:prev.layout),steps:prev.steps});}
 function move(id:string,point:Point){if(blocked||lock.current)return;const prev=historyRef.current.present;commit({...prev,layout:{...prev.layout,[id]:point}});}
 function arrange(){if(blocked||lock.current)return;const prev=historyRef.current.present;commit({...prev,layout:syncLayout(prev.graph.parts)});}
 function undo(){if(!blocked&&!lock.current)changeHistory(undoHistory(historyRef.current));}
 function redo(){if(!blocked&&!lock.current)changeHistory(redoHistory(historyRef.current));}
 function shortcuts(e:KeyboardEvent<HTMLElement>){
  if(blocked||e.defaultPrevented||!(e.ctrlKey||e.metaKey)||e.altKey)return;
  const target=e.target as HTMLElement;
  if(target.closest("input,textarea,select,[contenteditable=true]"))return;
  const key=e.key.toLowerCase();if(key==="z"||key==="y"){e.preventDefault();if(key==="y"||e.shiftKey)redo();else undo();}
 }
 async function load(f:File|undefined){
  if(!f||lock.current||pending)return;setStatus(null);
  if(!/\.mano$/i.test(f.name)){setStatus("invalid");return;}
  if(f.size>ARCH_PROJECT_LIMIT){setStatus("limit");return;}
  lock.current=true;
  const id=++rev.current;
  activeRead.current=id;
  setFileReading(true);setBusy(true);setStatus("reading");
  const isCurrent=()=>id===rev.current&&activeRead.current===id;
  try{
   const bytes=await f.arrayBuffer();
   if(!isCurrent())return;
   const next=readSavedProject(bytes,f.name);
   if(next.kind!=="architecture")throw Error("PROJECT_FORMAT");
   const reviewFocus=captureProjectReviewFocus(open.current,readCancel.current);
   setStatus(null);setPending({name:next.name,project:next.project,reviewFocus});
  }catch{if(isCurrent())setStatus("invalid");}
  finally{
   // A previous OS read may still complete after cancel and a new operation.
   // Only the owning read may release the current lock or move focus.
   if(activeRead.current===id){
    activeRead.current=null;lock.current=false;
    if(id===rev.current){
     restoreRead.current=document.activeElement===readCancel.current;
     setFileReading(false);setBusy(false);
    }
   }
  }
 }
 function cancelFileRead(){
  if(activeRead.current===null)return;
  rev.current++;activeRead.current=null;lock.current=false;restoreRead.current=true;
  setFileReading(false);setBusy(false);setStatus("read-cancelled");
 }
 function cancel(){restore.current=true;setPending(null);}
 function apply(){if(!pending)return;const next=fromProject(pending.project);commit(next);if(!pending.template)setSavedFingerprint(fingerprint(next));restore.current=true;setPending(null);setStatus(pending.template?null:"loaded");}
 const [moduleInitial,setModuleInitial]=useState("FFFE"),[moduleIncrement,setModuleIncrement]=useState("0001"),[moduleEnabled,setModuleEnabled]=useState(true);
 const moduleValid=[moduleInitial,moduleIncrement].every(v=>/^[0-9a-f]{1,4}$/i.test(v.trim()));
 function prepareComposition(){if(blocked||!moduleValid)return;const recipe=accumulatorMemoryRecipe(parseInt(moduleInitial,16),parseInt(moduleIncrement,16),moduleEnabled,16);const graph=compileModules(recipe);setPending({name:fa?"انباشتگر و بانک حافظه":"Accumulator and memory bank",project:{...graph,layout:syncLayout(graph.parts),recipe:validatedModuleRecipe(recipe,graph)},template:true});}
 async function save(button:HTMLButtonElement){
  if(!validSteps||lock.current||pending)return;
  const settleFocus=trackProjectSaveFocus(button);
  lock.current=true;const id=++rev.current;setBusy(true);setStatus(null);
  try{const snapshot=historyRef.current.present;const content=writeArchitectureProject(toProject(snapshot));
   if(invoke){const saved=await saveExportFile(content,"architecture.mano","mano");if(id===rev.current){setStatus(saved?"saved":"cancelled");if(saved)setSavedFingerprint(fingerprint(snapshot));}}
   else{const url=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="architecture.mano";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);if(id===rev.current)setStatus("downloaded");}
  }catch{if(id===rev.current)setStatus("error");}finally{settleFocus();lock.current=false;if(id===rev.current)setBusy(false);}
 }
 async function saveAnalyzerTrace(content:string):Promise<string|null>{
  if(!invoke||lock.current||pending)throw Error("ARCH_BUSY");
  lock.current=true;const id=++rev.current;setBusy(true);
  try{return await saveExportFile(content,"architecture-trace.csv","trace_csv");}
  finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 async function saveAuthoringDraft(content:string):Promise<"saved"|"cancelled"|"downloaded">{
  if(lock.current||pending)throw Error("ARCH_BUSY");
  lock.current=true;const id=++rev.current;setBusy(true);
  try{if(invoke)return await saveExportFile(content,"module-draft.mano","mano")?"saved":"cancelled";
   const url=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="module-draft.mano";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return "downloaded";
  }finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 function add(){if(blocked||parts.length>=64)return;setFilter("");edit({...graph,parts:[...parts,part(nextPartId(parts),kind,kind==="decoder"?4:width,initial(kind)?0:null)]});}
 function duplicate(p:Part){if(blocked||parts.length>=64)return;setFilter("");edit({...graph,parts:[...parts,{...p,id:nextPartId(parts)}]});}
 function applyRename(){if(blocked||!rename||!renameValid)return;const next=renamePart(graph,layout,rename.id,rename.value);if(!next)return;setFilter("");commit({...next,steps});}
 function locatePart(id:string){const node=panel.current?.querySelector<SVGGElement>('[data-testid="arch-move-'+id+'"]');node?.focus();node?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"auto"});}
 function remove(id:string){edit({parts:parts.filter(p=>p.id!==id),links:links.filter(l=>l.from!==id&&l.to!==id)});}
 function connect(to:Part,input:number){
  if(!source||blocked)return;const from=byId.get(source.id);if(!from||outputs(from)[source.port]?.[1]!==inputs(to)[input]?.[1])return;
  const existing=links.find(l=>l.to===to.id&&l.input===input);if(existing||links.length>=192)return;
  edit({...graph,links:[...links,wire(from.id,source.port,to.id,input)]});
 }
 async function run(){if(!invoke||!complete||!validSteps||lock.current||pending)return;
  lock.current=true;const id=++rev.current;setBusy(true);setError("");setFrames([]);setIndex(0);
  try{const t=await invoke<unknown>("trace_architecture",{parts,links,steps:Number(steps)});if(id!==rev.current)return;if(!validFrames(t,parts,Number(steps)))throw Error("ARCH_RESPONSE");setFrames(t.frames);}
  catch(e){if(id===rev.current)setError(e&&typeof e==="object"&&"code" in e&&typeof e.code==="string"&&/^ARCH_[A-Z_]+$/.test(e.code)?e.code:e instanceof Error&&e.message==="ARCH_RESPONSE"?"ARCH_RESPONSE":"ARCH_EXECUTION");}
  finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 return <section className="interactiveLesson architectureWorkspace" data-testid="architecture-lab" ref={panel} onKeyDown={shortcuts}>
 <h2>{fa?"طراح آزاد مسیر داده":"Word datapath designer"}</h2>
 <p>{fa?"قطعات ۱، ۴، ۸ و ۱۶ بیتی را به هم وصل کنید. ثبات‌ها در هر لبه به‌طور همزمان به‌روزرسانی می‌شوند. این مدل آموزشی ایده‌آل است، نه مدار الکتریکی یا اتصال آزاد CPU و DMA.":"Connect 1-, 4-, 8- and 16-bit components. Registers update simultaneously on each edge. This ideal teaching model is not electrical simulation or arbitrary CPU/DMA wiring."}</p>
 <div className="archOverview" data-testid="arch-overview">
 <div><span>{fa?"قطعات":"Components"}</span><strong dir="ltr">{parts.length} / 64</strong></div><div><span>{fa?"اتصالات":"Connections"}</span><strong dir="ltr">{links.length} / 192</strong></div><div><span>{fa?"اعتبار مدار":"Graph validation"}</span><strong data-state={complete?"ready":"incomplete"}>{complete?(fa?"آماده اجرا":"Ready"):(fa?"نیاز به بررسی":"Needs attention")}</strong></div><div><span>{fa?"نمونه‌های ثبت‌شده":"Recorded samples"}</span><strong dir="ltr">{frames.length}</strong></div>
 </div>
 <nav className="archSectionNav" aria-label={fa?"ابزارهای طراحی":"Design tools"}>{[["canvas-section",fa?"بوم طراحی":"Canvas"],["inspector-section",fa?"قطعات":"Components"],["links-section",fa?"اتصالات":"Wires"],["run-section",fa?"اجرا و بررسی":"Run & inspect"]].map(([id,label])=><button key={id} data-testid={"arch-jump-"+id} onClick={()=>reveal(id)}>{label}</button>)}</nav>
 <div className="archHistoryBar">
 <div className="seqControls"><button data-testid="arch-undo" disabled={blocked||!history.past.length} onClick={undo} title="Ctrl+Z">{fa?"واگرد":"Undo"}</button><button data-testid="arch-redo" disabled={blocked||!history.future.length} onClick={redo} title="Ctrl+Shift+Z / Ctrl+Y">{fa?"انجام دوباره":"Redo"}</button><span data-testid="arch-history-count" dir="ltr">{history.past.length} / {history.future.length}</span></div>
 <span data-testid="arch-module-state" data-mode={recipe?"composed":"flat"}>{recipe?(fa?"ساختار ماژول‌ها حفظ شده":"Module structure retained"):(fa?"مدار آزاد":"Flat graph")}</span>
 <span data-testid="arch-dirty" data-dirty={dirty} role="status">{dirty?(fa?"ذخیره‌نشده":"Unsaved changes"):(fa?"بدون تغییر":"No unsaved changes")}</span>
 </div>
 {recovery.restored&&<p className="hint" data-testid="arch-recovered">{fa?"پیش‌نویس این نشست بازیابی شد؛ تاریخچه و نتایج اجرا ذخیره نشده‌اند.":"Session draft recovered; undo history and execution results are not restored."}</p>}
 {checkpoint.problem==="unreadable"?<><SourceRecoveryNotice kind="architecture" lang={lang} problem="unreadable"
  active={!blocked} replacementBlocked={!validSteps} prepareReplacement={checkpoint.prepareReplacement} onReplaced={()=>open.current?.focus()}/>
  {!validSteps&&<p className="hint" role="status">{fa?"برای جایگزینی نسخهٔ بازیابی، تعداد لبهٔ معتبر وارد کنید.":"Enter a valid edge count before replacing the recovery copy."}</p>}</>
 :checkpoint.problem==="unavailable"&&<p role="status" data-testid="arch-recovery-problem">{fa?"بازیابی نشست در دسترس نیست یا تعداد لبه نامعتبر است؛ برای نگهداری دائمی فایل ذخیره کنید.":"Session recovery unavailable or edge count invalid; save a file for permanent storage."}</p>}
 <div className="seqControls">
 <button data-testid="arch-counter" disabled={blocked} onClick={()=>edit(counter(),true)}>{fa?"شمارنده نمونه":"Counter example"}</button>
 <button data-testid="arch-swap" disabled={blocked} onClick={()=>edit(swap(),true)}>{fa?"تبادل ثبات‌ها":"Register swap"}</button>
 <button data-testid="arch-memory" disabled={blocked} onClick={()=>edit(memoryExample(),true)}>{fa?"شمارنده و حافظه":"Counter and RAM"}</button>
 <button data-testid="arch-alu" disabled={blocked} onClick={()=>edit(aluExample(),true)}>{fa?"نمونه ALU":"ALU example"}</button>
 <button data-testid="arch-empty" disabled={blocked} onClick={()=>edit({parts:[],links:[]},true)}>{fa?"مدار خالی":"Empty graph"}</button>
 </div>
 <details className="architectureHelp" data-testid="arch-composition"><summary>{fa?"پروژه ترکیبی فصل‌ها":"Cross-chapter module project"}</summary><p>{fa?"انباشتگر (ALU و ثبات)، شمارنده آدرس و بانک RAM روی یک ساعت مشترک کار می‌کنند. در هر لبه، RAM مقدار قبلی ثبات را در آدرس قبلی می‌نویسد؛ شمارنده و انباره هم‌زمان به‌روزرسانی می‌شوند.":"An accumulator (ALU and register), address counter and RAM bank share one clock. Each edge writes the old register value at the old address while the counter and accumulator update simultaneously."}</p><div className="microInputs"><label>{fa?"مقدار اولیه (هگز)":"Initial value (hex)"}<input data-testid="module-initial" dir="ltr" maxLength={4} disabled={blocked} value={moduleInitial} onChange={e=>setModuleInitial(e.target.value)}/></label><label>{fa?"مقدار افزایش (هگز)":"Increment (hex)"}<input data-testid="module-increment" dir="ltr" maxLength={4} disabled={blocked} value={moduleIncrement} onChange={e=>setModuleIncrement(e.target.value)}/></label><label className="check"><input type="checkbox" checked={moduleEnabled} disabled={blocked} onChange={e=>setModuleEnabled(e.target.checked)}/>{fa?"فعال‌سازی لبه و نوشتن":"Enable clock updates and writes"}</label></div><div className="guidedFlow"><span>ALU + REG</span><span aria-hidden="true">→</span><span>RAM + DEC</span><span aria-hidden="true">←</span><span>ADDR</span></div><button data-testid="arch-compose" disabled={blocked||!moduleValid} onClick={prepareComposition}>{fa?"ساخت پروژه ترکیبی":"Create composed project"}</button><p className="hint">{fa?"ماژول‌ها با درگاه‌های هم‌عرض به مدار قابل ویرایش تبدیل می‌شوند. فایل .mano ساختار ماژول‌ها را همراه مدار حفظ می‌کند. تغییر مستقیم قطعات یا سیم‌ها آن را به مدار آزاد تبدیل می‌کند؛ واگرد ساختار را بازمی‌گرداند. این مدل زمان‌بندی الکتریکی یا پردازنده کامل نیست.":"Typed module ports expand into an editable graph. The .mano file retains the module recipe with its expanded graph. Direct component or wire edits detach the recipe; Undo restores it. This is not electrical timing or a complete CPU."}</p>{recipe&&<div data-testid="arch-module-recipe"><h3>{fa?"ماژول‌های پروژه":"Project modules"}</h3><ul>{recipe.instances.map(i=><li key={i.id} dir="ltr"><strong>{i.id}</strong> · {i.kind} · {Object.entries(i.params).map(([k,value])=>`${k}=${value}`).join(", ")}</li>)}</ul><h3>{fa?"درگاه‌های متصل":"Connected ports"}</h3><ul>{recipe.links.map(l=><li key={l.to+":"+l.input} dir="ltr">{l.from}.{l.output} → {l.to}.{l.input}</li>)}</ul></div>}</details>
 <div className="seqControls"><label>{fa?"قطعه":"Component"}<select data-testid="arch-kind" value={kind} disabled={blocked} onChange={e=>setKind(e.target.value as Kind)}>{kinds.map(k=><option key={k} value={k}>{fa?persian[k]:names[k]}</option>)}</select></label>
 <label>{fa?"پهنای بیت":"Bit width"}<select data-testid="arch-width" value={kind==="decoder"?4:width} disabled={blocked||kind==="decoder"} onChange={e=>setWidth(Number(e.target.value))}>{[1,4,8,16].map(w=><option key={w}>{w}</option>)}</select></label>
 <button data-testid="arch-add" disabled={blocked||parts.length>=64} onClick={add}>{fa?"افزودن":"Add component"}</button></div>
 <details className="architectureHelp"><summary>{fa?"راهنمای قطعات پیشرفته":"Advanced component reference"}</summary>
 <p>{fa?"ALU با ورودی OP چهار بیتی انتخاب می‌شود. خروجی C در تفریق به معنی نبود قرض است؛ Z برای نتیجه صفر فعال می‌شود.":"ALU uses a 4-bit OP selector. C means no borrow for subtraction; Z indicates a zero result."}</p>
 <div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>OP (hex)</th><th>Operation</th></tr></thead><tbody>{["ADD","SUB","AND","OR","XOR","NOT A","SHL A","SHR A","ASR A","ROL A","ROR A","PASS A","PASS B","INC A","DEC A","NAND"].map((n,i)=><tr key={i}><td>{i.toString(16).toUpperCase()}</td><td>{n}</td></tr>)}</tbody></table></div>
 <p>{fa?"RST شمارنده بر EN اولویت دارد. در شیفت رجیستر DIR=0 شیفت چپ و DIR=1 شیفت راست است. حافظه ۱۶ کلمه از صفر شروع می‌شود؛ خواندن ترکیبی، نوشتن با WE در لبه و با آدرس پیش از لبه است.":"Counter RST overrides EN. Shift register DIR=0 shifts left and DIR=1 shifts right. RAM starts with 16 zero words; read is combinational and WE writes at the edge using the pre-edge address."}</p>
 </details>
 <p className="hint">{fa?"یک خروجی و سپس ورودی هم‌پهنای آزاد را انتخاب کنید. اتصال قبلی باید ابتدا حذف شود.":"Select an output, then an unused input with the same width. Remove an existing link before replacing it."}</p>
 <p data-testid="arch-selection" role="status" dir="ltr">{source?source.id+"."+outputs(byId.get(source.id)!)[source.port][0]:"—"}</p>
 <div className="archAnchor" tabIndex={-1} data-testid="arch-canvas-section"><ArchitectureCanvas lang={lang} graph={graph} layout={layout} source={source} disabled={blocked} frame={current} onSelect={setSource} onConnect={connect} onMove={move} onArrange={arrange}/></div>
 <div className="seqControls">
 <button ref={open} data-testid="arch-open" aria-describedby={status?"arch-file-status":undefined} disabled={blocked} onClick={()=>file.current?.click()}>{fa?"باز کردن مدار":"Open project"}</button>
 {fileReading&&<button type="button" ref={readCancel} data-testid="arch-cancel-read" onClick={cancelFileRead}
  onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();cancelFileRead();}}}>{fa?"لغو خواندن فایل":"Cancel file read"}</button>}
 <input ref={file} data-testid="arch-file" type="file" accept=".mano" hidden onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/>
 <button data-testid="arch-save" aria-describedby={status?"arch-file-status":undefined} disabled={blocked||!validSteps} onClick={event=>void save(event.currentTarget)}>{fa?"ذخیره مدار":"Save project"}</button></div>
 <p className="hint">{fa?"ساختار، چیدمان و تعداد لبه‌ها ذخیره می‌شوند؛ نتایج باید دوباره محاسبه شوند. مدار ناقص نیز قابل ذخیره است.":"Topology, layout and edge count are saved; results must be recomputed. Incomplete drafts can be saved."}</p>
 <ModuleComposer lang={lang} active={recipe} steps={steps} blocked={blocked} onSaveDraft={saveAuthoringDraft} onApply={project=>setPending({name:fa?"پروژه ماژولی دلخواه":"Custom module project",project:{...project,layout:syncLayout(project.parts,historyRef.current.present.layout)},template:true})}/>
 {pending&&<div role="group" data-testid="arch-replace" className="rtlReplacePrompt" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();cancel();}}}><p>{pending.template?(fa?"جایگزینی مدار با الگو":"Replace graph with template"):(fa?"جایگزینی مدار با فایل":"Replace graph with")} <bdi>{pending.name}</bdi>?</p><button ref={keep} data-testid="arch-keep" onClick={cancel}>{fa?"حفظ مدار فعلی":"Keep current"}</button><button data-testid="arch-apply" onClick={apply}>{fa?"جایگزینی":"Replace"}</button></div>}
 {status&&<p role="status" id="arch-file-status" data-testid="arch-file-status" data-state={status}>{(fa?{reading:"در حال خواندن فایل معماری…","read-cancelled":"خواندن فایل لغو شد؛ مدار و پیش‌نویس حفظ شدند.",saved:"ذخیره شد.",cancelled:"ذخیره لغو شد.",downloaded:"دانلود آغاز شد.",invalid:"فایل معتبر نیست؛ مدار حفظ شد.",limit:"فایل بزرگ است؛ مدار حفظ شد.",error:"ذخیره ناموفق بود.",loaded:"مدار باز شد."}:{reading:"Reading architecture file…","read-cancelled":"File read cancelled; graph and draft preserved.",saved:"Project saved.",cancelled:"Save cancelled.",downloaded:"Download started.",invalid:"Invalid project; graph preserved.",limit:"File too large; graph preserved.",error:"Save failed.",loaded:"Project opened."})[status]}</p>}
 <div className="archAnchor archInspectorHead" tabIndex={-1} data-testid="arch-inspector-section"><div className="architectureHeading"><h3>{fa?"مدیریت قطعات":"Component inspector"}</h3><span dir="ltr">{visible.length} / {parts.length}</span></div>
 <label>{fa?"جستجوی قطعات":"Find components"}<input data-testid="arch-component-filter" value={filter} onChange={e=>setFilter(e.target.value)} placeholder={fa?"نام، نوع یا پهنای بیت":"ID, kind or bit width"}/></label>
 </div>
 <div className="architectureParts" data-testid="arch-parts">{visible.map(p=><article key={p.id} className="architecturePart">
 <div className="architectureHeading"><strong dir="ltr">{p.id} · {p.width}b</strong><button disabled={blocked} aria-label={(fa?"حذف ":"Remove ")+p.id} onClick={()=>remove(p.id)}>×</button></div>
 <small>{fa?persian[p.kind]:names[p.kind]}</small>
 <div className="archPartActions"><button data-testid={"arch-locate-"+p.id} onClick={()=>locatePart(p.id)}>{fa?"یافتن":"Locate"}</button><button data-testid={"arch-rename-"+p.id} disabled={blocked} onClick={()=>setRename({id:p.id,value:p.id})}>{fa?"تغییر نام":"Rename"}</button><button data-testid={"arch-duplicate-"+p.id} disabled={blocked||parts.length>=64} onClick={()=>duplicate(p)}>{fa?"کپی قطعه":"Duplicate"}</button></div>
 {rename?.id===p.id&&<div className="archRename" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();setRename(null);}else if(e.key==="Enter"){e.preventDefault();applyRename();}}}><input data-testid="arch-rename-input" aria-label={fa?"شناسه جدید":"New component ID"} dir="ltr" maxLength={24} value={rename.value} onChange={e=>setRename({id:p.id,value:e.target.value})}/><button data-testid="arch-rename-apply" disabled={blocked||!renameValid} onClick={applyRename}>{fa?"تأیید":"Apply"}</button><button onClick={()=>setRename(null)}>{fa?"لغو":"Cancel"}</button></div>}
 {initial(p.kind)&&<label>{fa?"مقدار اولیه":"Initial value"}<input aria-label={p.id+" initial"} type="number" min={0} max={2**p.width-1} value={p.initial??0} disabled={blocked} onChange={e=>{const v=Number(e.target.value);if(Number.isInteger(v)&&v>=0&&v<2**p.width)edit({...graph,parts:parts.map(x=>x.id===p.id?{...x,initial:v}:x)});}}/></label>}
 <div className="architecturePorts" dir="ltr">{inputs(p).map(([name,w],i)=>{const driver=links.find(l=>l.to===p.id&&l.input===i);return <button key={i} data-testid={"arch-in-"+p.id+"-"+i} disabled={blocked||!!driver||!source||outputs(byId.get(source.id)!)[source.port][1]!==w} onClick={()=>connect(p,i)}>{name} · {w}b {driver?"✓":""}</button>;})}
 {outputs(p).map(([name,w],i)=><button key={"o"+i} data-testid={"arch-out-"+p.id+"-"+i} aria-pressed={source?.id===p.id&&source.port===i} disabled={blocked} onClick={()=>setSource({id:p.id,port:i})}>{name} · {w}b</button>)}</div>
 {current&&<p data-testid={"arch-value-"+p.id} dir="ltr">{observed(p).map(([name,w],i)=>name+" "+hex(current.outputs[p.id][i],w)).join(" · ")}</p>}
 </article>)}</div>
 {!visible.length&&<p className="hint">{fa?"قطعه‌ای مطابق جستجو نیست.":"No matching components."}</p>}
 <h3 className="archAnchor" tabIndex={-1} data-testid="arch-links-section">{fa?"اتصالات مدار":"Circuit connections"}</h3>
 <div className="architectureLinks" dir="ltr" data-testid="arch-links">{links.map((l,i)=><div key={i}><code>{l.from}.{outputs(byId.get(l.from)!)[l.output][0]} → {l.to}.{inputs(byId.get(l.to)!)[l.input][0]}</code><button data-testid={"arch-unlink-"+i} disabled={blocked} onClick={()=>edit({...graph,links:links.filter((_,j)=>i!==j)})} aria-label={"Remove link "+(i+1)}>×</button></div>)}</div>
 <h3 className="archAnchor" tabIndex={-1} data-testid="arch-run-section">{fa?"اجرا و تحلیل":"Run & analyze"}</h3>
 <label>{fa?"تعداد لبه ساعت":"Clock edges"}<input data-testid="arch-steps" dir="ltr" value={steps} maxLength={3} disabled={blocked} onChange={e=>commit({...historyRef.current.present,steps:e.target.value})}/></label>
 <button className="primary" data-testid="arch-run" disabled={!invoke||blocked||!complete||!validSteps} onClick={()=>void run()}>{fa?"اجرای مسیر داده":"Run datapath"}</button>
 {!!issues.length&&<section className="archDiagnostics" data-testid="arch-diagnostics" aria-label={fa?"عیب‌یابی مسیر داده":"Datapath diagnostics"}>
 <h3>{fa?"خطاهای مدار":"Graph diagnostics"} · {issues.length}</h3>
 {issues.map((issue,i)=><div key={i} data-testid={"arch-issue-"+i} data-code={issue.code}><div><strong>{issue.code}</strong><p>{issue.code==="ARCH_EMPTY"?(fa?"حداقل یک قطعه اضافه کنید.":"Add at least one component."):issue.code==="ARCH_UNCONNECTED"?(fa?"ورودی بدون اتصال":"Unconnected input"):(fa?"حلقه ترکیبی؛ مسیر باید با ثبات قطع شود.":"Combinational cycle; break the path with a register.")} <bdi>{issue.parts.join(", ")}{issue.port?"."+issue.port:""}</bdi></p></div>
 {issue.parts.length>0&&<button disabled={blocked} onClick={()=>locatePart(issue.parts[0])}>{fa?"یافتن قطعه":"Locate"}</button>}</div>)}
 </section>}{error&&<p role="alert" data-testid="arch-error" dir="ltr">{error}</p>}
 {current&&<div className="cpuTraceDebugger"><div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="arch-position" dir="ltr">{index} / {frames.length-1}</span><button data-testid="arch-next" disabled={index===frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="arch-last" disabled={index===frames.length-1} onClick={()=>setIndex(frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <p className="hint">{fa?"لبه صفر وضعیت اولیه است. مقادیر پس از تثبیت ترکیبی نمایش داده می‌شوند.":"Edge zero is the initial state. Values are displayed after combinational settling."}</p></div>}
 {current&&<LessonTraceReview lang={lang} graph={{parts,links,steps:Number(steps)}} frames={frames} onCursor={setIndex} blocked={blocked}/>}
 {current&&<ArchitectureAnalyzer lang={lang} parts={parts} frames={frames} cursor={index} onCursor={setIndex} disabled={blocked} saveTrace={saveAnalyzerTrace}/>}
 </section>;
}
