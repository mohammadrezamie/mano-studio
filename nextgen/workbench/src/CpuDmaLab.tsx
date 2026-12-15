import {CancelSourceRead} from "./CancelSourceRead";
import {useAcademyProjectRead} from "./useAcademyProjectRead";
import {focusProjectReview,type ProjectReviewFocus} from "./projectReadFocus";
import {useEffect,useMemo,useRef,useState} from "react";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import {CPU_DMA_PROJECT_LIMIT,cpuDmaRecipeToDraft,draftToCpuDmaRecipe,writeCpuDmaProject,type CpuDmaDraft,type CpuDmaRecipe} from "./cpuDmaProject";
import {CPU_DMA_DRAFT_KEY,equalCpuDmaDrafts,readCpuDmaDraft,serializeCpuDmaDraft} from "./cpuDmaSessionDraft";
import {useLabDraftCheckpoint} from "./draftCheckpoint";
import {LabDraftRecoveryNotice} from "./LabDraftRecoveryNotice";
import {readSavedProject} from "./project";
import {saveExportFile} from "./model";
import {DmaScheduleDesigner,DmaArchitectureTrace} from "./DmaArchitecture";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Reg={ac:number;pc:number;sc:number;running:boolean;e:boolean};
type Tick={timing:number;rtl:string;read:[number,number]|null;write:[number,number]|null};
type Transfer={address:number;before:number;value:number;after:number;write:boolean};
type Frame={action:"C"|"D";before:Reg;after:Reg;ticks:Tick[];transfers:Transfer[];remaining:number;completion:boolean;idle:boolean;watched:number[]};
type Trace={frames:Frame[];output:number[];remaining:number;complete:boolean;registers:Reg;watched:number[]};
const initialSource="ORG 100\nLDA 200\nADD 201\nSTA 202\nHLT\nORG 200\nDEC 2\nDEC 3\nDEC 0\nEND";
const hex=(n:number,d=4)=>n.toString(16).toUpperCase().padStart(d,"0");
const word=(n:unknown,max=65535):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const isReg=(r:any):r is Reg=>!!r&&word(r.ac)&&word(r.pc,4095)&&r.sc===0&&typeof r.running==="boolean"&&typeof r.e==="boolean";
const same=(a:Reg,b:Reg)=>a.ac===b.ac&&a.pc===b.pc&&a.sc===b.sc&&a.running===b.running&&a.e===b.e;
const pair=(a:any)=>a===null||Array.isArray(a)&&a.length===2&&word(a[0],4095)&&word(a[1]);
const values=(a:any,n:number)=>Array.isArray(a)&&a.length===n&&a.every((v:unknown)=>word(v));
function checked(t:any,schedule:string[],count:number,start:number,mode:string,input:number[]|null,watch:number[]):t is Trace{
 if(!t||!Array.isArray(t.frames)||t.frames.length!==schedule.length||!isReg(t.registers)||!values(t.watched,watch.length)||!word(t.remaining,count)||t.complete!==(t.remaining===0)||!Array.isArray(t.output))return false;
 let cursor=0;const out:number[]=[];let prior:Frame|null=null;
 for(let i=0;i<schedule.length;i++){
  const f=t.frames[i];if(!f||f.action!==schedule[i]||!isReg(f.before)||!isReg(f.after)||!values(f.watched,watch.length)||typeof f.idle!=="boolean"||typeof f.completion!=="boolean"||!Array.isArray(f.ticks)||!Array.isArray(f.transfers)||prior&&!same(prior.after,f.before))return false;
  const before=cursor;
  if(f.action==="C"){
   if(f.transfers.length||f.completion||f.idle===f.before.running||f.ticks.length>7||(f.idle?f.ticks.length!==0||!same(f.before,f.after):f.ticks.length<4))return false;
   if(!f.ticks.every((k:any,j:number)=>k&&k.timing===j&&typeof k.rtl==="string"&&k.rtl.length<=256&&pair(k.read)&&pair(k.write)))return false;
  }else{
   const expected=cursor===count?0:mode==="burst"?count-cursor:1;
   if(f.ticks.length||!same(f.before,f.after)||f.transfers.length!==expected||f.idle!==(expected===0))return false;
   for(const x of f.transfers){
    if(!x||x.address!==start+cursor||!word(x.before)||!word(x.value)||!word(x.after)||x.write!==(input!==null))return false;
    if(input!==null){if(x.value!==input[cursor]||x.after!==x.value)return false;}
    else{if(x.before!==x.value||x.after!==x.before)return false;out.push(x.value);}
    cursor++;
   }
   if(f.completion!==(before<count&&cursor===count))return false;
  }
  if(f.remaining!==count-cursor)return false;prior=f;
 }
 return !!prior&&same(prior.after,t.registers)&&JSON.stringify(prior.watched)===JSON.stringify(t.watched)&&t.remaining===count-cursor&&JSON.stringify(t.output)===JSON.stringify(out);
}
type FileRecipe={name:string;recipe:CpuDmaRecipe;reviewFocus?:ProjectReviewFocus};
const exampleDraft:CpuDmaDraft={source:initialSource,start:"200",mode:"burst",direction:"to_memory",payload:"0007 0009",schedule:"D C C D C C",watch:"200 201 202"};
export function CpuDmaLab({lang,initialProject}:{lang:"en"|"fa";initialProject?:FileRecipe}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [{draft:initial,recoveryRead,offer,rememberOnMount}]=useState(()=>{
  const recoveryRead=readCpuDmaDraft(),stored=recoveryRead.value;
  const incoming=initialProject?cpuDmaRecipeToDraft(initialProject.recipe):null;
  if(initialProject&&incoming&&stored&&!equalCpuDmaDrafts(stored,incoming))
   return {draft:stored,recoveryRead,offer:initialProject,rememberOnMount:false};
  return {draft:incoming??stored??exampleDraft,recoveryRead,offer:null,rememberOnMount:incoming!==null&&stored===null};
 });
 const [source,setSource]=useState(initial.source),[start,setStart]=useState(initial.start),[mode,setMode]=useState(initial.mode),[direction,setDirection]=useState(initial.direction),[payload,setPayload]=useState(initial.payload),[schedule,setSchedule]=useState(initial.schedule),[watch,setWatch]=useState(initial.watch);
 const [result,setResult]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [capturing,setCapturing]=useState(false);
 const [comparison,setComparison]=useState<{burst:Trace;interleaved:Trace}|null>(null);
 const rev=useRef(0),lock=useRef(false);useEffect(()=>()=>{rev.current++;},[]);
 const [pending,setPending]=useState<FileRecipe|null>(offer),[fileStatus,setFileStatus]=useState<"saved"|"cancelled"|"downloaded"|"invalid"|"limit"|"error"|"loaded"|"reading"|"read-cancelled"|null>(null);
 const fileInput=useRef<HTMLInputElement>(null),keep=useRef<HTMLButtonElement>(null),open=useRef<HTMLButtonElement>(null),restoreFocus=useRef(false);
 useEffect(()=>{
  if(pending){
   // Home also focuses the lab section when routing here; the decision button wins.
   const focus=window.requestAnimationFrame(()=>focusProjectReview(keep.current,pending.reviewFocus));
   return ()=>window.cancelAnimationFrame(focus);
  }
  if(restoreFocus.current){restoreFocus.current=false;open.current?.focus();}
 },[pending]);
 const projectRead=useAcademyProjectRead(open);
 const snapshot=useMemo(()=>({source,start,mode,direction,payload,schedule,watch}),[source,start,mode,direction,payload,schedule,watch]);
 const recovery=useLabDraftCheckpoint(CPU_DMA_DRAFT_KEY,snapshot,serializeCpuDmaDraft,recoveryRead,
  {immediate:true,checkpointOnMount:rememberOnMount,equals:equalCpuDmaDrafts});
 const recipe=draftToCpuDmaRecipe({source,start,mode,direction,payload,schedule,watch});
 const watchList=recipe?.watch,valid=recipe!==null,blocked=busy||projectRead.reading||pending!==null;
 const executionUnavailable=!invoke||!valid||projectRead.reading||pending!==null||(busy&&!capturing);
 const trackProjectSaveFocus=useNativeSaveFocus(Boolean(invoke)&&!pending,busy);
 function reset(){rev.current++;setComparison(null);setResult(null);setIndex(0);setError(false);setFileStatus(null);}
 async function run(compare=false){if(!invoke||!recipe||lock.current||projectRead.isReading()||pending)return;
  lock.current=true;const id=++rev.current;setBusy(true);setCapturing(true);setError(false);
  const input=recipe.direction.kind==="to_memory"?recipe.direction.words:null;
  const count=recipe.direction.kind==="to_memory"?recipe.direction.words.length:recipe.direction.count;
  try{
   const execute=async(mode:CpuDmaRecipe["mode"])=>{const t=await invoke<unknown>("trace_cpu_dma",{...recipe,mode});if(!checked(t,recipe.schedule,count,recipe.start,mode,input,recipe.watch))throw Error("Invalid trace");return t;};
   if(compare){
    const burst=await execute("burst");if(id!==rev.current)return;
    const interleaved=await execute("interleaved");if(id!==rev.current)return;
    setComparison({burst,interleaved});setResult(recipe.mode==="burst"?burst:interleaved);setIndex(0);
   }else{const t=await execute(recipe.mode);if(id!==rev.current)return;setComparison(null);setResult(t);setIndex(0);}
  }catch{if(id===rev.current)setError(true);}finally{lock.current=false;if(id===rev.current){setCapturing(false);setBusy(false);}}
 }
 async function load(file:File|undefined){
  if(!file||lock.current||projectRead.isReading()||pending)return;
  if(!/\.mano$/i.test(file.name)){setFileStatus("invalid");return;}
  if(file.size>CPU_DMA_PROJECT_LIMIT){setFileStatus("limit");return;}
  await projectRead.start(file,bytes=>{
   const next=readSavedProject(bytes,file.name);
   if(next.kind!=="cpu-dma")throw Error("PROJECT_FORMAT");
   return {name:next.name,recipe:next.recipe};
  },(next,reviewFocus)=>setPending({...next,reviewFocus}),setFileStatus);
 }

 function cancel(){restoreFocus.current=true;setPending(null);}
 function apply(){if(!pending)return;const d=cpuDmaRecipeToDraft(pending.recipe);reset();setSource(d.source);setStart(d.start);setMode(d.mode);setDirection(d.direction);setPayload(d.payload);setSchedule(d.schedule);setWatch(d.watch);restoreFocus.current=true;setPending(null);setFileStatus("loaded");}
 async function save(button:HTMLButtonElement){
  if(!recipe||lock.current||projectRead.isReading()||pending)return;
  const settleFocus=trackProjectSaveFocus(button);
  lock.current=true;const id=++rev.current;setBusy(true);setFileStatus(null);
  try{const content=writeCpuDmaProject(recipe);
   if(invoke){const saved=await saveExportFile(content,"cpu-dma.mano","mano");if(id===rev.current)setFileStatus(saved?"saved":"cancelled");}
   else{const url=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="cpu-dma.mano";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);if(id===rev.current)setFileStatus("downloaded");}
  }catch{if(id===rev.current)setFileStatus("error");}finally{settleFocus();lock.current=false;if(id===rev.current)setBusy(false);}
 }
 const f=result?.frames[index];
 return <section className="interactiveLesson" data-testid="cpu-dma-lab">
 <h2>{fa?"پردازنده و DMA با حافظه مشترک":"CPU and DMA shared memory"}</h2>
 <p>{fa?"برنامه اسمبلی واقعی اجرا می‌شود؛ C یک دستور کامل پردازنده و D اجازه انتقال به DMA می‌دهد. در حالت درهم‌تنیده هر D یک کلمه و در حالت دسته‌ای همه کلمات باقی‌مانده منتقل می‌شوند. این مدل زمان‌بندی در مرز دستور است، نه سیکل‌دزدی سخت‌افزاری.":"Real assembly executes. C runs a complete CPU instruction; D grants DMA. Interleaved mode transfers one word per D, burst transfers all remaining words. This is instruction-boundary scheduling, not hardware cycle stealing."}</p>
 <label>{fa?"برنامه اسمبلی":"Assembly program"}<textarea data-testid="cpu-dma-source" dir="ltr" rows={10} maxLength={16384} disabled={blocked} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label>
 <label>{fa?"آدرس آغاز (هگز)":"Start address (hex)"}<input data-testid="cpu-dma-start" dir="ltr" maxLength={4} disabled={blocked} value={start} onChange={e=>{reset();setStart(e.target.value);}}/></label>
 <label>{fa?"حالت انتقال":"Transfer mode"}<select data-testid="cpu-dma-mode" disabled={blocked} value={mode} onChange={e=>{reset();setMode(e.target.value);}}><option value="burst">{fa?"دسته‌ای":"Burst"}</option><option value="interleaved">{fa?"درهم‌تنیده":"Interleaved"}</option></select></label>
 <label>{fa?"جهت انتقال":"Direction"}<select data-testid="cpu-dma-direction" disabled={blocked} value={direction} onChange={e=>{reset();setDirection(e.target.value);setPayload(e.target.value==="to_memory"?"0007 0009":"2");}}><option value="to_memory">{fa?"به حافظه":"To memory"}</option><option value="from_memory">{fa?"از حافظه":"From memory"}</option></select></label>
 <label>{direction==="to_memory"?(fa?"کلمات ورودی (هگز)":"Input words (hex)"):(fa?"تعداد کلمات (ده‌دهی)":"Word count (decimal)")}<input data-testid="cpu-dma-payload" dir="ltr" maxLength={512} disabled={blocked} value={payload} onChange={e=>{reset();setPayload(e.target.value);}}/></label>
 <label>{fa?"ترتیب اجرا":"Schedule"}<input data-testid="cpu-dma-schedule" dir="ltr" maxLength={512} disabled={blocked} value={schedule} onChange={e=>{reset();setSchedule(e.target.value);}}/></label>
 <DmaScheduleDesigner lang={lang} schedule={schedule} disabled={blocked} onChange={v=>{reset();setSchedule(v);}}/>
 <label>{fa?"آدرس‌های دیده‌بانی (هگز)":"Watch addresses (hex)"}<input dir="ltr" maxLength={128} disabled={blocked} value={watch} onChange={e=>{reset();setWatch(e.target.value);}}/></label>
 <p className="hint">{fa?"DMA می‌تواند حتی کلمات برنامه را تغییر دهد. پایان انتقال یک رویداد آموزشی است و وقفه پردازنده ایجاد نمی‌کند.":"DMA may overwrite program words. Completion is an educational event, not a CPU interrupt."}</p>
 <div className="seqControls">
 <button ref={open} data-testid="cpu-dma-open" disabled={blocked} onClick={()=>fileInput.current?.click()}>{fa?"باز کردن پروژه":"Open project"}</button>
 {projectRead.reading&&<CancelSourceRead scope="cpu-dma" testId="cpu-dma-cancel-project-read" lang={lang} buttonRef={projectRead.cancelButton} onCancel={()=>projectRead.cancel(setFileStatus)}/>}
 <input ref={fileInput} data-testid="cpu-dma-file" type="file" accept=".mano" hidden onChange={e=>{void load(e.target.files?.[0]);e.target.value="";}}/>
 <button data-testid="cpu-dma-save" aria-describedby={fileStatus?"cpu-dma-file-status":undefined} disabled={blocked||!valid} onClick={event=>void save(event.currentTarget)}>{fa?"ذخیره پروژه":"Save project"}</button>
 </div>
 <p className="hint">{fa?"فایل .mano ورودی‌ها و برنامه را برای اجرای دوباره ذخیره می‌کند؛ نتیجه یا وضعیت زنده ذخیره نمی‌شود.":"The .mano file stores replay inputs, not results or live state."}</p>
 <LabDraftRecoveryNotice lab="cpu-dma" lang={lang} unavailable={recovery.problem==="unavailable"}
  protectedCopy={recovery.problem==="unreadable"?recovery.prepareReplacement:undefined}
  active={!blocked} onReplaced={()=>open.current?.focus()}/>
 {pending&&<div role="group" data-testid="cpu-dma-replace" className="rtlReplacePrompt" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();cancel();}}}><p>{fa?"جایگزینی تنظیمات فعلی با فایل":"Replace current inputs with"} <bdi>{pending.name}</bdi>?</p><button ref={keep} data-testid="cpu-dma-keep" onClick={cancel}>{fa?"حفظ تنظیمات":"Keep current"}</button><button data-testid="cpu-dma-apply" onClick={apply}>{fa?"باز کردن":"Replace"}</button></div>}
 {fileStatus&&<p role="status" id="cpu-dma-file-status" data-testid="cpu-dma-file-status" data-state={fileStatus}>{(fa?{reading:"در حال خواندن فایل…","read-cancelled":"خواندن فایل لغو شد؛ ورودی‌ها حفظ شدند.",saved:"پروژه ذخیره شد.",cancelled:"ذخیره لغو شد.",downloaded:"دانلود آغاز شد.",invalid:"فایل معتبر نیست؛ ورودی‌ها حفظ شدند.",limit:"فایل بیش از حد بزرگ است؛ ورودی‌ها حفظ شدند.",error:"ذخیره ناموفق بود.",loaded:"پروژه باز شد؛ برای محاسبه اجرا کنید."}:{reading:"Reading project…","read-cancelled":"File read cancelled; inputs preserved.",saved:"Project saved.",cancelled:"Save cancelled.",downloaded:"Download started.",invalid:"Invalid project; inputs preserved.",limit:"File too large; inputs preserved.",error:"Save failed.",loaded:"Project opened; run to recompute."})[fileStatus]}</p>}
 <button className="primary" data-testid="cpu-dma-run" disabled={executionUnavailable} aria-disabled={capturing||undefined} onClick={()=>void run()}>{fa?"اجرای آزمایش":"Run experiment"}</button>
 <button data-testid="cpu-dma-compare" disabled={executionUnavailable} aria-disabled={capturing||undefined} onClick={()=>void run(true)}>{fa?"مقایسه دو روش انتقال":"Compare transfer modes"}</button>
 {(capturing||result)&&<p role="status" className="hint" data-testid="cpu-dma-capture-evidence" data-state={capturing?"pending":error?"earlier":"current"}>
 {capturing
  ?(result?(fa?"در حال بررسی اجرای جدید؛ نتیجهٔ تأییدشدهٔ قبلی همچنان نمایش داده می‌شود.":"Checking a new run; the earlier verified result remains visible."):(fa?"در حال بررسی اجرا…":"Checking the run…"))
  :error?(fa?"اجرای جدید تأیید نشد؛ نتیجهٔ تأییدشدهٔ قبلی نمایش داده می‌شود.":"The new run was not verified; showing the earlier verified result.")
  :(fa?"نتیجهٔ تأییدشدهٔ فعلی":"Current verified result")}
 </p>}
 {comparison&&watchList&&<section className="architectureCompare" data-testid="cpu-dma-comparison">
 <h3>{fa?"مقایسه دو اجرای مستقل":"Compare independent executions"}</h3>
 <p className="hint">{fa?"هر دو اجرا از همان برنامه، حافظه اولیه و ترتیب رویداد شروع می‌شوند. تعداد ریزعملیات پردازنده و کلمات DMA زمان فیزیکی نیستند.":"Both runs start with the same program, initial memory and schedule. CPU microcycle and DMA word counts are not physical timing."}</p>
 <div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>Metric</th><th>Burst</th><th>Interleaved</th></tr></thead><tbody>
 {([["AC",hex(comparison.burst.registers.ac),hex(comparison.interleaved.registers.ac)],["CPU clocks",String(comparison.burst.frames.reduce((n,f)=>n+f.ticks.length,0)),String(comparison.interleaved.frames.reduce((n,f)=>n+f.ticks.length,0))],["DMA words",String(comparison.burst.frames.reduce((n,f)=>n+f.transfers.length,0)),String(comparison.interleaved.frames.reduce((n,f)=>n+f.transfers.length,0))],["Remaining",String(comparison.burst.remaining),String(comparison.interleaved.remaining)],...watchList.map((a,i)=>["M["+hex(a,3)+"]",hex(comparison.burst.watched[i]),hex(comparison.interleaved.watched[i])])]).map(([label,b,c],i)=><tr key={i} data-different={b!==c}><th scope="row">{label}</th><td>{b}</td><td>{c}</td></tr>)}
 </tbody></table></div><div className="seqControls"><button data-testid="cpu-dma-view-burst" disabled={blocked} onClick={()=>{setResult(comparison.burst);setIndex(0);}}>{fa?"بازپخش دسته‌ای":"Replay burst"}</button><button data-testid="cpu-dma-view-interleaved" disabled={blocked} onClick={()=>{setResult(comparison.interleaved);setIndex(0);}}>{fa?"بازپخش درهم‌تنیده":"Replay interleaved"}</button></div>
 </section>}
 {!valid&&<p role="alert">{fa?"ورودی نامعتبر است.":"Invalid input."}</p>}{error&&<p role="alert" data-testid="cpu-dma-error">{fa?"برنامه یا رد اجرا معتبر نیست.":"Program or trace is invalid."}</p>}{!invoke&&<p>{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
 {f&&result&&watchList&&<div className="cpuTraceDebugger">
 <div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="cpu-dma-position" dir="ltr">{index+1} / {result.frames.length}</span><button data-testid="cpu-dma-next" disabled={index===result.frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="cpu-dma-last" disabled={index===result.frames.length-1} onClick={()=>setIndex(result.frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <DmaArchitectureTrace key={index+":"+f.action+":"+f.ticks.length+":"+f.transfers.length} lang={lang} frame={f} index={index} total={result.frames.length}/>
 <p data-testid="cpu-dma-event" dir="ltr">{f.action==="C"?"CPU":"DMA"} · AC {hex(f.before.ac)} → {hex(f.after.ac)} · PC {hex(f.after.pc,3)} · {f.idle?"IDLE":f.completion?"DMA COMPLETE":f.after.running?"ACTIVE":"HALTED"} · {f.remaining} remaining</p>
 <div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>Address</th><th>Word</th></tr></thead><tbody>{watchList.map((a,i)=><tr key={i}><td>{hex(a,3)}</td><td>{hex(f.watched[i])}</td></tr>)}</tbody></table></div>
 <p data-testid="cpu-dma-watch" dir="ltr">{f.watched.map(v=>hex(v)).join(" ")}</p>
 {f.ticks.length>0&&<div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>T</th><th>RTL</th><th>Read</th><th>Write</th></tr></thead><tbody>{f.ticks.map(t=><tr key={t.timing}><td>{t.timing}</td><td>{t.rtl}</td><td>{t.read?t.read.map(v=>hex(v)).join(":"):"—"}</td><td>{t.write?t.write.map(v=>hex(v)).join(":"):"—"}</td></tr>)}</tbody></table></div>}
 {f.transfers.length>0&&<div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>DMA</th><th>Address</th><th>Before</th><th>Value</th><th>After</th></tr></thead><tbody>{f.transfers.map(t=><tr key={t.address}><td>{t.write?"W":"R"}</td><td>{hex(t.address,3)}</td><td>{hex(t.before)}</td><td>{hex(t.value)}</td><td>{hex(t.after)}</td></tr>)}</tbody></table></div>}
 {index===result.frames.length-1&&<p dir="ltr" data-testid="cpu-dma-final">{result.complete?"DMA COMPLETE":"DMA INCOMPLETE"} · Device: {result.output.map(v=>hex(v)).join(" ")||"—"}</p>}
 </div>}
 </section>;
}
