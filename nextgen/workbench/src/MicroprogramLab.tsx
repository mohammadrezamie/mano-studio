import {CancelSourceRead} from "./CancelSourceRead";
import {useAcademyProjectRead} from "./useAcademyProjectRead";
import {focusProjectReview,type ProjectReviewFocus} from "./projectReadFocus";
import {useEffect,useMemo,useRef,useState} from "react";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import {fields,encode,decode,parseImage,hex,demoControl,demoMemory} from "./microprogram-image.js";
import {validateMicroTrace} from "./microprogram-trace.js";
import {MICRO_PROJECT_LIMIT,writeMicroProject,executionInputs,type MicroProject} from "./microProject";
import {readSavedProject,type SavedMicroProject} from "./project";
import {equalMicroDraft,MICRO_DRAFT_KEY,readMicroDraft} from "./microSessionDraft";
import {useLabDraftCheckpoint} from "./draftCheckpoint";
import {LabDraftRecoveryNotice} from "./LabDraftRecoveryNotice";
import {saveExportFile} from "./model";
type Reg={car:number;sbr:number;ac:number;dr:number;ar:number;pc:number};
type Frame={word:number;fields:number[];before:Reg;after:Reg;condition:boolean;next:string;candidates:number[];read:[number,number]|null;write:[number,number,number]|null};
type Trace={frames:Frame[];final_registers:Reg;watched:[number,number][];stop:string};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const keys=["car","sbr","ac","dr","ar","pc"] as const;
const symbolicDemo="# Original direct/indirect ADD microprogram\nORG 0\nADD_ENTRY: NOP I CALL POINTER\nREAD U JMP NEXT\nADD U JMP FETCH\n\nORG 64\nFETCH: PCTAR U JMP NEXT\nREAD, INCPC U JMP NEXT\nDRTAR U MAP\n\nORG 80\nPOINTER: READ U JMP NEXT\nDRTAR U RET";
const initial={car:"40",sbr:"00",ac:"0000",dr:"0000",ar:"000",pc:"000"};
const exampleProject:MicroProject={control:demoControl,memory:demoMemory,registers:initial,steps:"14",watch:"100 101 102",symbolic:symbolicDemo};
const serializeMicroDraft=(draft:MicroProject,explicit:boolean)=>!explicit&&equalMicroDraft(draft,exampleProject)?null:writeMicroProject(draft);
type Replacement={name:string|null;project:MicroProject;reviewFocus?:ProjectReviewFocus};
export function MicroprogramLab({lang,initialProject}:{lang:"en"|"fa";initialProject?:SavedMicroProject}){
 const tr=(en:string,fa:string)=>lang==="fa"?fa:en;
 const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__?.core?.invoke;
 const [{project:starting,recoveryRead,offer,rememberOnMount}]=useState(()=>{
  const recoveryRead=readMicroDraft(),stored=recoveryRead.value;
  const incoming=initialProject?.project;
  if(incoming&&stored&&!equalMicroDraft(incoming,stored))
   return {project:stored,recoveryRead,offer:initialProject,rememberOnMount:false};
  return {project:incoming??stored??exampleProject,recoveryRead,offer:null,rememberOnMount:!!incoming&&!stored};
 });
 const [control,setControl]=useState(starting.control),[memory,setMemory]=useState(starting.memory),[regs,setRegs]=useState(starting.registers),[steps,setSteps]=useState(starting.steps),[watch,setWatch]=useState(starting.watch);
 const [builder,setBuilder]=useState([0,0,0,0,0,0]),[address,setAddress]=useState("00");
 const [trace,setTrace]=useState<Trace|null>(null),[cursor,setCursor]=useState(0),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [symbolic,setSymbolic]=useState(starting.symbolic),[assemblyError,setAssemblyError]=useState(""),[assemblyStatus,setAssemblyStatus]=useState(""),[assembling,setAssembling]=useState(false);
 const [pending,setPending]=useState<Replacement|null>(offer??null),[fileBusy,setFileBusy]=useState(false),[fileStatus,setFileStatus]=useState("");
 const file=useRef<HTMLInputElement>(null),keep=useRef<HTMLButtonElement>(null),open=useRef<HTMLButtonElement>(null),reset=useRef<HTMLButtonElement>(null),fileLock=useRef(false),restore=useRef<"open"|"reset"|null>(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const projectRead=useAcademyProjectRead(open);
 const trackProjectSaveFocus=useNativeSaveFocus(Boolean(invoke)&&!pending,fileBusy);
 useEffect(()=>{
  if(pending){
   // The academy may focus the anchor when Home opens the lab.
   const id=window.requestAnimationFrame(()=>focusProjectReview(keep.current,pending.reviewFocus));
   return ()=>window.cancelAnimationFrame(id);
  }
  if(restore.current){const target=restore.current==="reset"?reset:open;restore.current=null;target.current?.focus();}
 },[pending]);
 const snapshot=useMemo(()=>({symbolic,control,memory,registers:regs,steps,watch}),[symbolic,control,memory,regs,steps,watch]);
 const recovery=useLabDraftCheckpoint(MICRO_DRAFT_KEY,snapshot,serializeMicroDraft,recoveryRead,
  {immediate:true,checkpointOnMount:rememberOnMount,equals:equalMicroDraft});
 const assemblyTicket=useRef(0);
 const ticket=useRef(0);const frame=trace?.frames[cursor];
 function invalidate(){ticket.current++;setTrace(null);setBusy(false);setError("");setCursor(0);}
 function editControl(v:string){invalidate();assemblyTicket.current++;setAssembling(false);setAssemblyStatus("");setControl(v);}
 async function assemble(){if(!invoke||assembling)return;const token=++assemblyTicket.current;setAssembling(true);setAssemblyError("");setAssemblyStatus("");try{const a=await invoke<{words:[number,number][];source_lines:[number,number][]}>("assemble_microprogram",{source:symbolic});if(token!==assemblyTicket.current)return;if(!Array.isArray(a.words)||a.words.length<1||a.words.length>128||!Array.isArray(a.source_lines)||a.source_lines.length!==a.words.length)throw Error("MICRO_ASSEMBLY_RESPONSE");const image=a.words.map(([loc,word])=>hex(loc)+":"+hex(word,5)).join("\n");parseImage(image,128,1048576);editControl(image);setAssemblyStatus(String(a.words.length));}catch(e){if(token===assemblyTicket.current){const d=e as {line?:number;code?:string};setAssemblyError(d?.code?d.code+" · "+String(d.line??0):String(e));}}finally{if(token===assemblyTicket.current)setAssembling(false);}}
 const current=():MicroProject=>({symbolic,control,memory,registers:regs,steps,watch});
 async function loadProject(f:File|undefined){
  if(!f||fileLock.current||projectRead.isReading()||pending||busy||assembling)return;
  if(!/\.mano$/i.test(f.name)||f.size>MICRO_PROJECT_LIMIT){setFileStatus("invalid");return;}
  await projectRead.start(f,bytes=>{
   const next=readSavedProject(bytes,f.name);
   if(next.kind!=="microprogram")throw Error("PROJECT_FORMAT");
   return {name:next.name,project:next.project};
  },(next,reviewFocus)=>setPending({...next,reviewFocus}),status=>setFileStatus(status??""));
 }

 function cancelFile(){
  if(!pending)return;
  restore.current=pending.name===null?"reset":"open";
  setPending(null);
 }
 function applyInputs(p:MicroProject){
  editControl(p.control);setMemory(p.memory);setRegs(p.registers);setSteps(p.steps);setWatch(p.watch);
  setSymbolic(p.symbolic);setAssemblyError("");setBuilder([0,0,0,0,0,0]);setAddress("00");
 }
 function applyFile(){
  if(!pending)return;
  applyInputs(pending.project);setFileStatus(pending.name===null?"":"loaded");cancelFile();
 }
 function requestReset(){
  if(fileBusy||projectRead.isReading()||pending)return;
  if(equalMicroDraft(current(),exampleProject)){applyInputs(exampleProject);setFileStatus("");return;}
  setFileStatus("");setPending({name:null,project:exampleProject});
 }
 async function saveProject(button:HTMLButtonElement){
  if(fileLock.current||projectRead.isReading()||pending||busy||assembling)return;
  const settleFocus=trackProjectSaveFocus(button);
  fileLock.current=true;setFileBusy(true);setFileStatus("");
  try{
   const content=writeMicroProject(current());
   if(invoke){const result=await saveExportFile(content,"microprogram.mano","mano");if(alive.current)setFileStatus(result?"saved":"cancelled");}
   else{const url=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="microprogram.mano";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);if(alive.current)setFileStatus("downloaded");}
  }catch{if(alive.current)setFileStatus("error");}
  finally{settleFocus();fileLock.current=false;if(alive.current)setFileBusy(false);}
 }
 function loadWord(){try{const a=parseImage(control,128,1048576).find(x=>x[0]===parseInt(address,16));if(!a||!/^[0-9a-f]{1,2}$/i.test(address))throw Error("MICRO_ADDRESS");setBuilder(decode(a[1]));setError("");}catch(e){setError(String(e));}}
 function apply(){try{if(!/^[0-9a-f]{1,2}$/i.test(address)||parseInt(address,16)>127)throw Error("MICRO_ADDRESS");const a=parseInt(address,16),rows=new Map(parseImage(control,128,1048576));rows.set(a,encode(builder));editControl([...rows].sort((a,b)=>a[0]-b[0]).map(([a,w])=>hex(a)+":"+hex(w,5)).join("\n"));}catch(e){setError(String(e));}}
 async function run(){invalidate();const token=ticket.current;setBusy(true);try{
  if(!invoke)throw Error("MICRO_NATIVE_REQUIRED");
  const {control:c,memory:m,initial:r,steps:n,watch:w}=executionInputs(current());
  const t=await invoke<Trace>("trace_microprogram",{control:c,memory:m,initial:r,steps:n,watch:w});
  if(token!==ticket.current)return;if(!validateMicroTrace(t,c,m,r,n,w))throw Error("MICRO_TRACE");
  setTrace(t);setCursor(0);
 }catch(e){if(token===ticket.current)setError(String(e));}finally{if(token===ticket.current)setBusy(false);}}
 return <section className="learningPractice microLab" data-testid="micro-lab">
 <h2>{tr("Chapter 7 · Microprogrammed control","فصل ۷ · کنترل ریزبرنامه‌ای")}</h2>
 <p>{tr("A separate 20-bit control store, 7-bit CAR/SBR, 11-bit data addresses and 16-bit AC/DR. Every transfer samples the old state. SBR is one register, not a call stack.","حافظه کنترل ۲۰ بیتی مستقل، CAR و SBR هفت‌بیتی، آدرس داده ۱۱ بیتی و AC و DR شانزده‌بیتی. انتقال‌ها از وضعیت قبلی نمونه می‌گیرند. SBR پشته فراخوانی نیست.")}</p>
 <div className="microActions"><button ref={open} data-testid="micro-open" disabled={fileBusy||projectRead.reading||!!pending||busy||assembling} onClick={()=>file.current?.click()}>{tr("Open project","باز کردن پروژه")}</button>{projectRead.reading&&<CancelSourceRead scope="micro" testId="micro-cancel-project-read" lang={lang} buttonRef={projectRead.cancelButton} onCancel={()=>projectRead.cancel(setFileStatus)}/>}<input ref={file} data-testid="micro-file" type="file" accept=".mano" hidden onChange={e=>{void loadProject(e.target.files?.[0]);e.target.value="";}}/><button data-testid="micro-save" aria-describedby={fileStatus?"micro-file-status":undefined} disabled={fileBusy||projectRead.reading||!!pending||busy||assembling} onClick={event=>void saveProject(event.currentTarget)}>{tr("Save project","ذخیره پروژه")}</button></div>
 <p className="hint">{tr("Project files preserve editable inputs, even invalid drafts. Re-run to compute results; no live snapshot or trace is saved.","فایل پروژه ورودی‌های قابل ویرایش، حتی پیش‌نویس نامعتبر را حفظ می‌کند. برای نتیجه دوباره اجرا کنید؛ رد اجرا یا وضعیت زنده ذخیره نمی‌شود.")}</p>
 {pending&&<div role="group" aria-labelledby="micro-replacement-question" className="rtlReplacePrompt" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();cancelFile();}}}>
  <p id="micro-replacement-question">{pending.name===null?tr("Replace current inputs with the original example?","ورودی‌های فعلی با مثال اولیه جایگزین شوند؟"):
   <>{tr("Replace current inputs with","جایگزینی ورودی‌ها با")} <bdi>{pending.name}</bdi>?</>}</p>
  <button type="button" ref={keep} data-testid="micro-keep" onClick={cancelFile}>{tr("Keep current","حفظ فعلی")}</button>
  <button type="button" data-testid="micro-replace" onClick={applyFile}>{pending.name===null?tr("Reset to example","بازنشانی به مثال"):tr("Replace","جایگزینی")}</button>
 </div>}
 <LabDraftRecoveryNotice lab="microprogram" lang={lang} unavailable={recovery.problem==="unavailable"}
  protectedCopy={recovery.problem==="unreadable"?recovery.prepareReplacement:undefined}
  active={!pending&&!fileBusy&&!projectRead.reading&&!busy&&!assembling} onReplaced={()=>open.current?.focus()}/>
 {fileStatus&&<p role="status" id="micro-file-status" data-testid="micro-file-status" data-state={fileStatus}>{(lang==="fa"?{saved:"پروژه ذخیره شد.",cancelled:"ذخیره لغو شد.",downloaded:"دانلود آغاز شد.",invalid:"فایل معتبر نیست؛ ورودی‌ها حفظ شدند.",error:"ذخیره ناموفق بود.",loaded:"پروژه باز شد؛ برای محاسبه اجرا کنید."}:{reading:"Reading project…","read-cancelled":"File read cancelled; inputs preserved.",saved:"Project saved.",cancelled:"Save cancelled.",downloaded:"Download started.",invalid:"Invalid project; inputs preserved.",error:"Save failed.",loaded:"Project opened; run to recompute."})[fileStatus as "reading"|"read-cancelled"|"saved"|"cancelled"|"downloaded"|"invalid"|"error"|"loaded"]}</p>}
 <fieldset disabled={fileBusy||projectRead.reading||!!pending} className="microEditor"><details><summary>{tr("Symbolic microassembler","اسمبلر نمادین ریزبرنامه")}</summary><p>{tr("ORG and branch targets are decimal or explicitly 0x hexadecimal. Use labels, NEXT and comma-separated operations. Assembling replaces the control image only on success.","ORG و مقصد پرش ده‌دهی یا شانزدهی با پیشوند 0x هستند. از برچسب، NEXT و ریزعملیات جداشده با ویرگول استفاده کنید. فقط اسمبلی موفق تصویر حافظه کنترل را جایگزین می‌کند.")}</p><label>{tr("Symbolic source","متن نمادین")}<textarea data-testid="micro-symbolic" dir="ltr" rows={12} spellCheck={false} value={symbolic} onChange={e=>{assemblyTicket.current++;setAssembling(false);setSymbolic(e.target.value);setAssemblyError("");setAssemblyStatus("");}}/></label><button data-testid="micro-assemble" disabled={!invoke||assembling} onClick={assemble}>{tr("Assemble and replace control store","اسمبل و جایگزینی حافظه کنترل")}</button>{assemblyStatus&&<p role="status" data-testid="micro-assembly-status" dir="ltr">{assemblyStatus}</p>}{assemblyError&&<p role="alert" data-testid="micro-assembly-error" dir="ltr">{assemblyError}</p>}</details>
 <div className="microInputs"><label>{tr("Control store · hex address:word","حافظه کنترل · آدرس:کلمه شانزدهی")}<textarea dir="ltr" spellCheck={false} rows={9} data-testid="micro-control" value={control} onChange={e=>editControl(e.target.value)}/></label>
 <label>{tr("Data memory · hex address:word","حافظه داده · آدرس:کلمه شانزدهی")}<textarea dir="ltr" rows={9} spellCheck={false} value={memory} onChange={e=>{invalidate();setMemory(e.target.value)}}/></label></div>
 <h3>{tr("Control-word builder","سازنده ریزدستور")}</h3>
 <div className="microFields">{["F1","F2","F3","CD","BR"].map((name,i)=><label key={name}>{name}<select dir="ltr" value={builder[i]} onChange={e=>setBuilder(b=>b.map((v,j)=>j===i?Number(e.target.value):v))}>{fields[i].map((s,j)=><option key={j} value={j}>{s}</option>)}</select></label>)}<label>AD (0–127)<input type="number" min={0} max={127} value={builder[5]} onChange={e=>setBuilder(b=>b.map((v,j)=>j===5?Math.max(0,Math.min(127,Math.trunc(Number(e.target.value)||0))):v))}/></label></div>
 <p dir="ltr" className="mono">{hex(encode(builder),5)} · {encode(builder).toString(2).padStart(20,"0")}</p>
 <div className="microActions"><label>CAR (hex)<input dir="ltr" value={address} maxLength={2} onChange={e=>setAddress(e.target.value)}/></label><button onClick={loadWord}>{tr("Decode selected word","رمزگشایی کلمه")}</button><button onClick={apply}>{tr("Write control word","ثبت ریزدستور")}</button></div>
 <div className="microFields">{keys.map(k=><label key={k}>{k.toUpperCase()}<input dir="ltr" value={regs[k]} maxLength={4} onChange={e=>{invalidate();setRegs(r=>({...r,[k]:e.target.value}))}}/></label>)}</div>
 <div className="microInputs"><label>{tr("Maximum edges","حداکثر لبه‌ها")}<input type="number" min={1} max={256} value={steps} onChange={e=>{invalidate();setSteps(e.target.value)}}/></label><label>{tr("Watch addresses (hex)","آدرس‌های دیده‌بانی (شانزدهی)")}<input dir="ltr" value={watch} onChange={e=>{invalidate();setWatch(e.target.value)}}/></label></div>
 <div className="microActions"><button className="primary" data-testid="micro-run" disabled={!invoke||busy} onClick={run}>{busy?tr("Running…","در حال اجرا…"):tr("Run native trace","اجرای رد بومی")}</button><button type="button" ref={reset} onClick={requestReset}>{tr("Reset example","بازنشانی مثال")}</button></div>
 {!invoke&&<p className="hint">{tr("Native application required for execution.","برای اجرا به نرم‌افزار بومی نیاز است.")}</p>}{error&&<p role="alert" dir="ltr">{error}</p>}
 {trace&&<><p data-testid="micro-stop" role="status" dir="ltr">{trace.stop} · {trace.frames.length}</p><p data-testid="micro-final-ac" dir="ltr">AC {hex(trace.final_registers.ac,4)}</p>
 {frame&&<><div className="microActions"><button disabled={cursor===0} onClick={()=>setCursor(c=>c-1)}>{tr("Previous","قبلی")}</button><input aria-label={tr("Microstep","ریزگام")} type="range" min={0} max={trace.frames.length-1} value={cursor} onChange={e=>setCursor(Number(e.target.value))}/><button disabled={cursor===trace.frames.length-1} onClick={()=>setCursor(c=>c+1)}>{tr("Next","بعدی")}</button><button data-testid="micro-last" onClick={()=>setCursor(trace.frames.length-1)}>{tr("Last","آخرین")}</button><strong dir="ltr">{cursor+1}/{trace.frames.length}</strong></div>
 <div className="microSequencer" dir="ltr"><strong>CAR {hex(frame.before.car)} → {hex(frame.word,5)}</strong><div>{frame.fields.slice(0,5).map((v,i)=><span key={i}>{fields[i][v]}</span>)}</div><div>{["CAR+1","AD","SBR","MAP"].map((s,i)=><span key={s} className={s===frame.next?"microSelected":""}>{s}: {hex(frame.candidates[i])}</span>)}</div><strong>{frame.next} → CAR {hex(frame.after.car)} · CD={Number(frame.condition)}</strong></div>
 <table dir="ltr"><thead><tr><th>Register</th><th>Before</th><th>After</th></tr></thead><tbody>{keys.map(k=><tr key={k}><th>{k.toUpperCase()}</th><td>{hex(frame.before[k],4)}</td><td className={frame.before[k]!==frame.after[k]?"microSelected":""}>{hex(frame.after[k],4)}</td></tr>)}</tbody></table>
 <p dir="ltr">{frame.read?"READ "+frame.read.map(n=>hex(n,4)).join(" → "):frame.write?"WRITE "+frame.write.map(n=>hex(n,4)).join(" → "):"No memory access"}</p></>}
 <p dir="ltr">{trace.watched.map(([a,v])=>hex(a,3)+":"+hex(v,4)).join(" · ")}</p></>}
 </fieldset>
 <p className="hint">{tr("Ideal edge model. RET/MAP select SBR/opcode unconditionally; unmapped control stops, not machine HALT. No electrical timing or nested-call stack.","مدل لبه ایده‌آل است. RET و MAP بدون شرط SBR یا کدعمل را انتخاب می‌کنند؛ آدرس کنترل تعریف‌نشده توقف رد است، نه HLT ماشین. زمان‌بندی الکتریکی یا پشته فراخوانی تودرتو مدل نشده است.")}</p>
 </section>;
}
