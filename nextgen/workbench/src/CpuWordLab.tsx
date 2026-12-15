import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {cpuChallenges,evaluateCpuChallenge} from "./cpu-challenge-model.js";
import {cpuRecoveryKey,readCpuRecovery,updateCpuRecovery,clearCpuRecovery} from "./cpu-recovery-model.js";
import {cpuProjectLimit,parseCpuProject,serializeCpuProject} from "./cpu-project-model.js";
import {profileCpuTrace,inspectCpuRam} from "./cpu-profiler-model.js";
import {CpuEncodingEditor} from "./CpuEncodingEditor";
import {inspectCpuEncoding} from "./cpu-encoding-model.js";
import {decodeCpuWord,disassembleCpuWords} from "./cpu-disassembler-model.js";
import {createCpuDebugger,parseDebugPoints,diffCpuStates} from "./cpu-debugger-model.js";
import {assembleCpuWords,cpuAsmExample,cpuAsmTimerExample} from "./cpu-assembler-model.js";
import {cpuWordExample,parseCpuWords} from "./cpu-word-model.js";
const timerExample="000040B7\n00100113\n0020A223\n00700193\n0030A023\n00005237\n00222023\n0100A283\n00C22303\n0020A823\n00622823";
const widthExample="lui x1, 1\naddi x2, x0, -128\nsb x2, 1(x1)\nlb x3, 1(x1)\nlbu x4, 1(x1)\nslt x5, x3, x4\nsltu x6, x3, x4\nblt x3, x4, signed\naddi x7, x0, 99\nsigned: srli x8, x3, 24\nsrai x9, x3, 24";
const stopExample="lui x1, 1\naddi x2, x0, 42\nsw x2, 0(x1)\nfence rw,rw\nlw x3, 0(x1)\nebreak\naddi x4, x0, 99";
const machineExample="addi x1,x0,60\ncsrrw x0,mtvec,x1\nlui x2,5\naddi x3,x0,1\nsw x3,0(x2)\nlui x4,1\nsrli x4,x4,1\ncsrrw x0,mie,x4\ncsrrsi x0,mstatus,8\nlui x5,4\nsw x3,4(x5)\naddi x6,x0,5\nsw x6,0(x5)\naddi x7,x0,42\njal x0,done\nlw x8,12(x2)\nsw x3,16(x5)\nsw x8,16(x2)\ncsrrs x9,mcause,x0\nmret\ndone:";
const multiplyExample="addi x1,x0,-7\naddi x2,x0,3\nmul x3,x1,x2\nmulh x4,x1,x2\nmulhsu x5,x1,x2\nmulhu x6,x1,x2\ndiv x7,x1,x2\ndivu x8,x1,x2\nrem x9,x1,x2\nremu x10,x1,x2\ndiv x11,x1,x0\nrem x12,x1,x0";
const hex=(n:number,d=8)=>(n>>>0).toString(16).toUpperCase().padStart(d,"0");
export function CpuWordLab({lang,input,externalLevels,onInputs}:{lang:"en"|"fa";input:number;externalLevels:number;onInputs:(gpio:number,irq:number)=>void}){
 const tr=(en:string,fa:string)=>lang==="fa"?fa:en;
 const [source,setSource]=useState(cpuWordExample),[result,setResult]=useState<ReturnType<ReturnType<typeof createCpuDebugger>["snapshot"]>|null>(null),[index,setIndex]=useState(0);
 const [machineMode,setMachineMode]=useState(false);
 const [mode,setMode]=useState<"words"|"asm">("words"),[assembly,setAssembly]=useState(cpuAsmExample);
 const assembled=useMemo(()=>assembleCpuWords(assembly),[assembly]),parsed=useMemo(()=>parseCpuWords(source),[source]);
 const words=mode==="asm"?assembled.words:parsed.words,invalid=mode==="asm"?assembled.error!==null:parsed.error!==null;
 const f=result?.frames[index];
 const decoded=useMemo(()=>mode==="words"&&parsed.error===null?disassembleCpuWords(parsed.words):null,[mode,parsed]);
 const selectedWord=f&&f.word!==null?decodeCpuWord(f.word,f.pc):null;
 const encoding=f&&f.word!==null?inspectCpuEncoding(f.word,f.pc):null;
 const profile=useMemo(()=>result?profileCpuTrace(words,result):null,[words,result]);
 const ram=f&&result?inspectCpuRam(f.after.bus.ram,(index===0?result.initial:result.frames[index-1].after).bus.ram):null;
 const delta=f&&result?diffCpuStates(index===0?result.initial:result.frames[index-1].after,f.after):null;
 const live=useRef<ReturnType<typeof createCpuDebugger>|null>(null);
 const [breakText,setBreakText]=useState(""),[watchText,setWatchText]=useState("");
 const breaks=parseDebugPoints(breakText,Math.max(0,words.length*4-4),4),watches=parseDebugPoints(watchText,65535);
 const debugInvalid=breaks===null||watches===null;
 const pending=useRef<ReturnType<typeof parseCpuProject>|null>(null);
 const fileEpoch=useRef(0);
 const [projectMessage,setProjectMessage]=useState<"saved"|"opened"|"invalid"|null>(null);
 const clear=()=>{fileEpoch.current++;pending.current=null;live.current=null;setResult(null);setIndex(0);setProjectMessage(null);};
 // An explicit successful import is the only exception to input-change invalidation.
 useLayoutEffect(()=>{
  const p=pending.current;pending.current=null;
  if(p&&p.project.input===input&&p.project.externalLevels===externalLevels){live.current=p.debugger;setResult(p.result);setIndex(p.project.selected);}
  else{fileEpoch.current++;live.current=null;setResult(null);setIndex(0);}
 },[input,externalLevels]);
 const recoveryRaw=useRef<string|null>(null);
 const [recovery,setRecovery]=useState<"empty"|"available"|"invalid"|"unavailable"|"active"|"off"|"conflict">(()=>{
  try{const state=readCpuRecovery(window.localStorage).state;return state==="available"?"available":state==="invalid"?"invalid":state==="unavailable"?"unavailable":"empty";}catch{return "unavailable";}
 });
 const project=useMemo(()=>({format:"mano-rv32-lab" as const,version:1 as const,source,assembly,mode,machineMode,breakText,watchText,input,externalLevels,events:result?.frames.length??null,selected:result?index:0}),[source,assembly,mode,machineMode,breakText,watchText,input,externalLevels,result,index]);
 useEffect(()=>{
  if(recovery!=="active"||pending.current)return;
  try{const next=updateCpuRecovery(window.localStorage,recoveryRaw.current,project);if(next.state==="saved")recoveryRaw.current=next.raw;else setRecovery(next.state==="conflict"?"conflict":"unavailable");}
  catch{setRecovery("unavailable");}
 },[project,recovery]);
 const startRecovery=()=>{recoveryRaw.current=null;setRecovery("active");};
 const discardRecovery=()=>{
  try{if(clearCpuRecovery(window.localStorage)){recoveryRaw.current=null;setRecovery("off");}else setRecovery("unavailable");}
  catch{setRecovery("unavailable");}
 };
 const restoreRecovery=()=>{
  try{
   const raw=window.localStorage.getItem(cpuRecoveryKey);
   const r=readCpuRecovery(window.localStorage);
   if(r.state!=="available"||!r.restored){setRecovery(r.state==="invalid"?"invalid":r.state==="empty"?"empty":"unavailable");return;}
   if(window.localStorage.getItem(cpuRecoveryKey)!==raw){setRecovery("conflict");return;}
   recoveryRaw.current=raw;fileEpoch.current++;
   applyProject(r.restored);setRecovery("active");
  }catch{setRecovery("unavailable");}
 };
 const saveProject=()=>{
  try{
   const text=serializeCpuProject(project);
   const url=URL.createObjectURL(new Blob([text],{type:"application/json"}));
   const a=document.createElement("a");a.href=url;a.download="rv32-lab.mano-rv32.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setProjectMessage("saved");
  }catch{setProjectMessage("invalid");}
 };
 const applyProject=(restored:ReturnType<typeof parseCpuProject>)=>{
   const p=restored.project;
   setSource(p.source);setAssembly(p.assembly);setMode(p.mode);setMachineMode(p.machineMode);setBreakText(p.breakText);setWatchText(p.watchText);
   if(p.input!==input||p.externalLevels!==externalLevels){
    pending.current=restored;live.current=null;setResult(null);setIndex(0);onInputs(p.input,p.externalLevels);
   }else{live.current=restored.debugger;setResult(restored.result);setIndex(p.selected);}
   setProjectMessage("opened");
 };
 const openProject=async(file:File)=>{
  const epoch=++fileEpoch.current;setProjectMessage(null);
  try{
   if(file.size>cpuProjectLimit)throw Error("CPU_PROJECT_SIZE");
   const restored=parseCpuProject(await file.text());
   if(epoch!==fileEpoch.current)return;
   applyProject(restored);
  }catch{if(epoch===fileEpoch.current)setProjectMessage("invalid");}
 };
 const execute=(action:"restart"|"step"|"resume")=>{
  if(invalid||breaks===null||watches===null)return;
  fileEpoch.current++;
  if(action==="restart"||!live.current)live.current=createCpuDebugger(words,input,externalLevels,machineMode);
  const d=live.current;
  d.configure(breaks,watches);
  const next=action==="step"?d.step():d.resume();
  setResult(next);setIndex(action==="restart"?0:Math.max(0,next.frames.length-1));
 };
 const selectFrame=(target:number)=>{fileEpoch.current++;setIndex(target);};
 const rewind=(target:number)=>{if(!live.current)return;fileEpoch.current++;const next=live.current.rewind(target);setResult(next);setIndex(Math.max(0,next.frames.length-1));};
 const reason:Record<string,string>={rewound:tr("Restored earlier execution state","وضعیت قبلی اجرا بازیابی شد"),ready:tr("Ready","آماده"),step:tr("Single event completed","یک رویداد انجام شد"),breakpoint:tr("Paused before PC breakpoint","توقف پیش از نقطه توقف PC"),watchpoint:tr("Paused after memory access","توقف پس از دسترسی حافظه"),terminal:tr("Execution ended","پایان اجرا")};
 const reset=(s:string)=>{if(mode==="asm")setAssembly(s);else setSource(s);clear();};
 const [challengeId,setChallengeId]=useState(cpuChallenges[0].id);
 const challenge=cpuChallenges.find(c=>c.id===challengeId)??cpuChallenges[0];
 const [challengeResult,setChallengeResult]=useState<{id:string;source:string;result:ReturnType<typeof evaluateCpuChallenge>}|null>(null);
 const assessment=challengeResult?.id===challengeId&&challengeResult.source===assembly?challengeResult.result:null;
 const loadChallenge=()=>{setAssembly(challenge.starter);setMode("asm");setMachineMode(challenge.machineMode);clear();setChallengeResult(null);};
 const checkChallenge=()=>{setChallengeResult({id:challengeId,source:assembly,result:evaluateCpuChallenge(challengeId,assembly)});};
 const challengeCheckLabel=(kind:string,address:string|number)=>kind==="register"?"x"+address:kind==="ram"?"RAM "+hex(0x1000+Number(address),4):kind==="csr"?String(address):kind==="direction"?"GPIO direction":kind==="timer"?"TIMER."+address:kind==="controller"?"IRQ."+address:kind==="instruction"?String(address):String(address);
 const isEvidence=(kind:string)=>kind==="instruction"||kind==="access";
 const diagnostic:Record<string,string>={"source-limit":tr("Source exceeds limit","متن بیش از حد مجاز"),"image-limit":tr("Too many instructions","تعداد دستورها بیش از حد مجاز"),empty:tr("Empty program","برنامه خالی"),syntax:tr("Invalid syntax","نحو نامعتبر"),operands:tr("Invalid operands","عملوندهای نامعتبر"),register:tr("Invalid register","ثبات نامعتبر"),immediate:tr("Invalid immediate","مقدار فوری نامعتبر"),range:tr("Immediate outside allowed range","مقدار فوری خارج از محدوده"),alignment:tr("Target must be 4-byte aligned","مقصد باید مضرب ۴ باشد"),"duplicate-label":tr("Duplicate label","برچسب تکراری"),"undefined-label":tr("Undefined label","برچسب تعریف نشده"),unsupported:tr("Unsupported instruction","دستور پشتیبانی‌نشده"),csr:tr("Unsupported CSR","ثبات کنترلی پشتیبانی‌نشده")};
 const status:Record<string,string>={"ready":tr("Paused / ready","آماده / متوقف"),"image-end":tr("End of image","پایان تصویر برنامه"),"step-limit":tr("128-event limit","سقف ۱۲۸ رویداد"),"trap-vector-range":tr("Trap vector outside image","آدرس روال استثنا خارج از برنامه"),"instruction-address-range":tr("PC outside instruction image","شمارنده برنامه خارج از تصویر"),"instruction-alignment":tr("Misaligned instruction target","مقصد دستور ناهم‌تراز"),"data-address-range":tr("Data address exceeds 16-bit bus","آدرس داده خارج از گذرگاه ۱۶ بیتی"),"data-access":tr("Data transfer rejected","انتقال داده رد شد"),"unsupported-instruction":tr("Unsupported instruction","دستور پشتیبانی‌نشده"),"environment-call":tr("Environment call — execution stopped","فراخوانی محیط — اجرا متوقف شد"),breakpoint:tr("Breakpoint — execution stopped","نقطه توقف — اجرا متوقف شد")};
 return <details data-testid="cpu-word-lab">
 <summary>{tr("Processor experiment · RV32IM + machine traps","آزمایش پردازنده · RV32IM و استثناهای ماشین")}</summary>
 <p className="hint">{tr("Predict which instructions are skipped, then execute real 32-bit instruction words against a fresh instance of the same RAM/GPIO/timer/IRQ bus. Code is a separate read-only image, and each retired instruction advances the timer by one teaching tick. GPIO and external levels use the controls above; changing either resets this trace.","پیش‌بینی کنید کدام دستورها رد می‌شوند، سپس کدهای واقعی ۳۲ بیتی را روی نمونه تازه همان گذرگاه RAM/GPIO/تایمر/وقفه اجرا کنید. کد تصویر فقط‌خواندنی جداگانه است و هر دستور کامل‌شده تایمر را یک گام آموزشی جلو می‌برد. ورودی‌ها از کنترل‌های بالا می‌آیند؛ تغییر آن‌ها رد اجرا را بازنشانی می‌کند.")}</p>
 <p className="hint" dir="ltr">LUI · AUIPC · ADDI · SLTI · SLTIU · XORI · ORI · ANDI · SLLI · SRLI · SRAI · ADD · SUB · SLL · SLT · SLTU · XOR · SRL · SRA · OR · AND · BEQ · BNE · BLT · BGE · BLTU · BGEU · JAL · JALR · LB · LH · LW · LBU · LHU · SB · SH · SW · FENCE · ECALL · EBREAK · MUL · MULH · MULHSU · MULHU · DIV · DIVU · REM · REMU</p>
 <div className="seqControls">
 <button data-testid="cpu-project-save" onClick={saveProject}>{tr("Save RV32 lab file","ذخیره فایل آزمایشگاه RV32")}</button>
 <label>{tr("Open RV32 file (replace both drafts)","بازکردن فایل RV32 (جایگزینی هر دو پیش‌نویس)")}<input type="file" accept=".json" data-testid="cpu-project-open" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void openProject(file);}}/></label>
 </div>
 <div className="seqControls" data-testid="cpu-recovery" data-state={recovery}>
 {(recovery==="available"||recovery==="conflict")&&<><span>{tr("A local recovery is available; your current drafts are unchanged.","نسخه بازیابی محلی موجود است؛ پیش‌نویس فعلی تغییر نکرده است.")}</span><button data-testid="cpu-recovery-restore" onClick={restoreRecovery}>{tr("Restore local session","بازیابی نشست محلی")}</button></>}
 {recovery==="conflict"&&<span role="alert">{tr("Another window changed the recovery copy. Autosave stopped; save your current file before restoring or clearing.","پنجره دیگری نسخه بازیابی را تغییر داده است. ذخیره خودکار متوقف شد؛ پیش از بازیابی یا پاک‌کردن، فایل فعلی را ذخیره کنید.")}</span>}
 {recovery==="invalid"&&<span role="alert">{tr("Local recovery is invalid. It has not been overwritten.","نسخه بازیابی محلی نامعتبر است و بازنویسی نشده است.")}</span>}
 {recovery==="unavailable"&&<span role="status">{tr("Local recovery unavailable. Save a project file instead.","بازیابی محلی در دسترس نیست؛ فایل پروژه را ذخیره کنید.")}</span>}
 {recovery==="active"&&<span role="status">{tr("Local recovery active","بازیابی محلی فعال است")}</span>}
 {(recovery==="empty"||recovery==="off")&&<button data-testid="cpu-recovery-enable" onClick={startRecovery}>{tr("Enable local autosave","فعال‌سازی ذخیره خودکار محلی")}</button>}
 {["available","invalid","active","unavailable","conflict"].includes(recovery)&&<button data-testid="cpu-recovery-discard" onClick={discardRecovery}>{tr("Clear local recovery and disable","پاک‌کردن و غیرفعال‌سازی بازیابی محلی")}</button>}
 </div>
 {projectMessage&&<p role={projectMessage==="invalid"?"alert":"status"} data-testid="cpu-project-message" data-state={projectMessage}>{projectMessage==="saved"?tr("Lab file prepared for download","فایل آزمایشگاه برای دریافت آماده شد"):projectMessage==="opened"?tr("Lab restored; execution rebuilt from source","آزمایشگاه بازیابی شد؛ اجرا از متن برنامه بازسازی شد"):tr("Invalid or incompatible lab file; existing work retained","فایل آزمایشگاه نامعتبر یا ناسازگار؛ کار قبلی حفظ شد")}</p>}
 <div className="seqControls">
 <button aria-pressed={mode==="words"} data-testid="cpu-word-mode-words" onClick={()=>{setMode("words");clear();}}>{tr("Machine words","کد ماشین")}</button>
 <button aria-pressed={mode==="asm"} data-testid="cpu-word-mode-asm" onClick={()=>{setMode("asm");clear();}}>{tr("Assembly","اسمبلی")}</button>
 </div>
 {mode==="asm"&&<p className="hint">{tr("Use x0–x31 or ABI names, signed decimal or 0x hex immediates, and case-sensitive labels for branches. Numeric branch targets are relative byte offsets; no pseudo-instructions or directives.","از x0 تا x31 یا نام ABI، مقادیر فوری ده‌دهی علامت‌دار یا هگز با 0x و برچسب‌های حساس به بزرگی حروف استفاده کنید. مقصد عددی پرش آفست نسبی بایت است؛ بدون شبه‌دستور.")}</p>}
 <label><input type="checkbox" data-testid="cpu-machine-mode" checked={machineMode} onChange={e=>{setMachineMode(e.currentTarget.checked);clear();}}/>{tr("Enable machine trap model (M-only)","فعال‌سازی مدل استثنا در حالت ماشین")}</label>
 {machineMode&&<p className="hint">{tr("M-mode only, direct mtvec; six CSR instructions and MRET. External IRQ is delivered between instructions when MIE and MEIE are set. An IRQ or exception consumes a trace event, not a retirement tick.","فقط حالت ماشین با mtvec مستقیم؛ شش دستور CSR و MRET. در صورت فعال بودن MIE و MEIE، وقفه خارجی بین دستورها دریافت می‌شود. وقفه یا استثنا یک رویداد ردگیری است نه یک گام تکمیل دستور.")}</p>}
 <CpuEncodingEditor lang={lang} onTransfer={word=>{setSource(hex(word));setMode("words");clear();}}/>
 <details data-testid="cpu-challenges"><summary>{tr("Guided RV32 exercises","تمرین‌های هدفمند RV32")}</summary>
 <label>{tr("Exercise","تمرین")}<select data-testid="cpu-challenge-select" value={challengeId} onChange={e=>{setChallengeId(e.currentTarget.value);setChallengeResult(null);}}>{cpuChallenges.map(c=><option key={c.id} value={c.id}>{lang==="fa"?c.titleFa:c.title}</option>)}</select></label>
 <p className="hint" data-testid="cpu-challenge-count">{cpuChallenges.length} {tr("exercises","تمرین")} · {challenge.cases.length} {tr("input cases","حالت ورودی")}</p>
 <p data-testid="cpu-challenge-goal">{lang==="fa"?challenge.goalFa:challenge.goal}</p>
 <p className="hint">{tr("Assessment runs your assembly in fresh independent simulations with the exercise inputs and machine mode; it does not change the live debugger. Loading a starter replaces the assembly draft.","ارزیابی اسمبلی شما را با ورودی‌ها و حالت ماشین تمرین در شبیه‌سازی‌های مستقل اجرا می‌کند و دیباگر فعلی را تغییر نمی‌دهد. بارگذاری الگو پیش‌نویس اسمبلی را جایگزین می‌کند.")}</p>
 <div className="seqControls"><button data-testid="cpu-challenge-load" onClick={loadChallenge}>{tr("Load starter","بارگذاری الگو")}</button><button data-testid="cpu-challenge-check" onClick={checkChallenge}>{tr("Check assembly","ارزیابی اسمبلی")}</button></div>
 {assessment&&<div data-testid="cpu-challenge-result" data-passed={assessment.passed}><p role="status">{assessment.passed?tr("All cases passed","تمام حالت‌ها موفق"):tr("Not yet passed","هنوز موفق نشده")}</p>
 {assessment.error&&<p role="alert">{tr("Assembly error at line","خطای اسمبلی در خط")} {assessment.error.line}: {diagnostic[assessment.error.code]??assessment.error.code}</p>}
 {assessment.cases.map((test,i)=><div key={i} data-testid={"cpu-challenge-case-"+i} data-passed={test.passed}><p dir="ltr">GPIO {hex(test.input,2)} · IRQ {test.externalLevels} · {test.status} · {test.retired} {tr("retired","دستور")}</p><div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>{tr("Check","معیار")}</th><th>{tr("Expected","مورد انتظار")}</th><th>{tr("Actual","واقعی")}</th></tr></thead><tbody>{test.checks.map((v,j)=><tr key={j} data-passed={v.passed}><td>{challengeCheckLabel(v.kind,v.address)}</td><td>{isEvidence(v.kind)?tr("Observed","مشاهده‌شده"):hex(Number(v.expected))}</td><td>{v.actual===null?"—":isEvidence(v.kind)?v.actual===1?tr("Observed","مشاهده‌شده"):tr("Not observed","مشاهده‌نشده"):hex(v.actual)}</td></tr>)}</tbody></table></div></div>)}
 </div>}
 </details>
 <label>{mode==="asm"?tr("Assembly source","متن اسمبلی"):tr("Instruction words (one 8-digit hex word per line)","کد دستورها (هر خط یک کلمه هگز ۸ رقمی)")}<textarea rows={7} maxLength={4096} dir="ltr" spellCheck={false} data-testid="cpu-word-source" value={mode==="asm"?assembly:source} onChange={e=>reset(e.currentTarget.value)}/></label>
 {mode==="words"&&parsed.error!==null&&<p role="alert">{tr("Invalid or empty image; line ","تصویر نامعتبر یا خالی؛ خط ")}{parsed.error}</p>}
 {mode==="asm"&&assembled.error&&<p role="alert" data-testid="cpu-asm-error">{tr("Line ","خط ")}{assembled.error.line}: {diagnostic[assembled.error.code]??tr("Invalid source","متن نامعتبر")}</p>}
 {mode==="asm"&&!assembled.error&&<details data-testid="cpu-asm-listing"><summary>{tr("Machine code listing","فهرست کد ماشین")} · {assembled.words.length}</summary><div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>PC</th><th>{tr("Word","کلمه")}</th><th>{tr("Source","متن")}</th></tr></thead><tbody>{assembled.listing.map((r:{pc:number;word:number;source:string})=><tr key={r.pc}><td>{hex(r.pc)}</td><td>{hex(r.word)}</td><td>{r.source}</td></tr>)}</tbody></table></div></details>}
 {decoded&&<details data-testid="cpu-disassembly"><summary>{tr("Machine code → assembly","کد ماشین به اسمبلی")} · {decoded.rows.length}</summary>
 <p className="hint">{tr("Canonical assembly is transferred only if every word reassembles exactly. Unsupported or noncanonical words remain visible in the listing.","اسمبلی فقط وقتی منتقل می‌شود که همه کلمات دقیقاً به کد اولیه تبدیل شوند. کلمات پشتیبانی‌نشده یا غیراستاندارد در فهرست باقی می‌مانند.")}</p>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>PC</th><th>{tr("Word","کلمه")}</th><th>{tr("Format","قالب")}</th><th>{tr("Assembly","اسمبلی")}</th></tr></thead><tbody>{decoded.rows.map(r=><tr key={r.pc} data-testid={"cpu-disassembly-row-"+r.pc}><td>{hex(r.pc)}</td><td>{hex(r.word)}</td><td>{r.format}</td><td>{r.assembly??(r.reason==="noncanonical-fence"?tr("Noncanonical FENCE","حصار غیراستاندارد"):r.reason==="unaligned-direct-target"?tr("Unaligned target","مقصد ناهم‌تراز"):tr("Unsupported encoding","کدگذاری پشتیبانی‌نشده"))}{r.machineOnly&&" · M"}</td></tr>)}</tbody></table></div>
 <button data-testid="cpu-disassembly-transfer" disabled={decoded.source===null} onClick={()=>{if(decoded.source!==null){setAssembly(decoded.source);setMode("asm");clear();}}}>{tr("Use decoded assembly (replace assembly draft)","استفاده از اسمبلی رمزگشایی‌شده (جایگزینی پیش‌نویس اسمبلی)")}</button>
 </details>}
 <div className="seqControls">
 <button onClick={()=>reset(mode==="asm"?cpuAsmExample:cpuWordExample)}>{tr("RAM / GPIO example","مثال RAM / GPIO")}</button>
 <button data-testid="cpu-word-timer" onClick={()=>reset(mode==="asm"?cpuAsmTimerExample:timerExample)}>{tr("Timer / IRQ example","مثال تایمر / وقفه")}</button>
 <button data-testid="cpu-word-width" onClick={()=>reset(mode==="asm"?widthExample:assembleCpuWords(widthExample).words.map((w:number)=>hex(w)).join("\n"))}>{tr("Signed / unsigned memory example","مثال حافظه علامت‌دار و بدون علامت")}</button>
 <button data-testid="cpu-word-multiply" onClick={()=>reset(mode==="asm"?multiplyExample:assembleCpuWords(multiplyExample).words.map((w:number)=>hex(w)).join("\n"))}>{tr("Multiply / divide example","مثال ضرب و تقسیم")}</button>
 <button data-testid="cpu-word-stop" onClick={()=>reset(mode==="asm"?stopExample:assembleCpuWords(stopExample).words.map((w:number)=>hex(w)).join("\n"))}>{tr("Fence / breakpoint example","مثال حصار حافظه / نقطه توقف")}</button>
 <button data-testid="cpu-machine-example" onClick={()=>{setMachineMode(true);reset(mode==="asm"?machineExample:assembleCpuWords(machineExample).words.map((w:number)=>hex(w)).join("\n"));}}>{tr("Automatic timer IRQ / MRET","وقفه خودکار تایمر / MRET")}</button>
 <button className="primary" data-testid="cpu-word-run" disabled={invalid||debugInvalid} onClick={()=>execute("restart")}>{tr("Run from reset","اجرا از ابتدا")}</button>
 <button data-testid="cpu-debug-step" disabled={invalid||debugInvalid||(result!==null&&result.status!=="ready")} onClick={()=>execute("step")}>{tr("Step one event","اجرای یک رویداد")}</button>
 <button data-testid="cpu-debug-resume" disabled={invalid||debugInvalid||(result!==null&&result.status!=="ready")} onClick={()=>execute("resume")}>{tr("Continue","ادامه اجرا")}</button>
 <button data-testid="cpu-debug-back" disabled={!result?.frames.length} onClick={()=>rewind((result?.frames.length??1)-1)}>{tr("Reverse one event","بازگشت یک رویداد")}</button>
 <button data-testid="cpu-debug-reset" onClick={clear} disabled={!result}>{tr("Reset execution","بازنشانی اجرا")}</button>
 </div>
 <div className="seqControls">
 <label>{tr("PC breakpoints (hex)","نقاط توقف PC (هگز)")}<input dir="ltr" maxLength={1024} data-testid="cpu-debug-breaks" value={breakText} onChange={e=>{fileEpoch.current++;setBreakText(e.currentTarget.value);}}/></label>
 <label>{tr("Memory watchpoints (hex byte address)","نقاط پایش حافظه (آدرس بایت هگز)")}<input dir="ltr" maxLength={1024} data-testid="cpu-debug-watches" value={watchText} onChange={e=>{fileEpoch.current++;setWatchText(e.currentTarget.value);}}/></label>
 </div>
 <p className="hint">{tr("Separate addresses by spaces or commas. Breakpoints pause before an event at that PC; watchpoints pause after a successful overlapping data transfer. Continue bypasses a hit PC once; stepping executes one real event. Selecting history never rewinds the live CPU. Explicit reverse reconstructs the verified prefix and discards later history.","آدرس‌ها را با فاصله یا ویرگول جدا کنید. نقطه توقف پیش از رویداد در PC و نقطه پایش پس از انتقال موفق داده متوقف می‌کند. ادامه یک بار از نقطه توقف فعلی عبور می‌کند؛ تک‌گام یک رویداد واقعی اجرا می‌کند. انتخاب تاریخچه پردازنده زنده را به عقب نمی‌برد. بازگشت صریح پیشوند تأییدشده را بازسازی و تاریخچه بعدی را حذف می‌کند.")}</p>
 {debugInvalid&&<p role="alert" data-testid="cpu-debug-invalid">{tr("Invalid debug points: use up to 32 valid addresses; PC addresses must be aligned and in the image.","نقاط توقف نامعتبر: حداکثر ۳۲ آدرس معتبر؛ آدرس PC باید هم‌تراز و داخل تصویر برنامه باشد.")}</p>}
 {result&&<>
 <p data-testid="cpu-debug-reason" data-reason={result.reason}>{reason[result.reason]}</p>
 <div className="mmioState" dir="ltr">{[["LIVE PC",hex(result.pc)],["RETIRED",String(result.retired)],["EVENTS",String(result.frames.length)],["WATCH",result.watchHit===null?"—":hex(result.watchHit,4)]].map(([k,v])=><div key={k}><small>{k}</small><strong data-testid={"cpu-debug-"+k.replace(" ","-")}>{v}</strong></div>)}</div>
 <p role="status" data-testid="cpu-word-status" data-status={result.status}>{status[result.status]} · {result.retired} {tr("retired instructions","دستور کامل‌شده")}</p>
 {profile&&<details data-testid="cpu-profile"><summary>{tr("Execution coverage and profile","پوشش اجرا و تحلیل برنامه")} · {profile.covered}/{profile.total}</summary>
 <p className="hint">{tr("Counts describe the retained execution prefix, not hardware performance. Rewinding removes later events from these statistics.","شمارنده‌ها مربوط به تاریخچه فعلی اجرا هستند، نه کارایی سخت‌افزار. بازگشت، رویدادهای بعدی را از آمار حذف می‌کند.")}</p>
 <div className="mmioState" dir="ltr">{[["COVERED",profile.covered+"/"+profile.total],["RETIRED",profile.retired],["IRQ",profile.interrupts],["EXCEPTIONS",profile.exceptions],["STOPS",profile.stops],["READ BYTES",profile.readBytes],["WRITE BYTES",profile.writeBytes],["REJECTED",profile.rejected]].map(([k,v])=><div key={k}><small>{k}</small><strong data-testid={"cpu-profile-"+String(k).replace(" ","-")}>{v}</strong></div>)}</div>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>PC</th><th>{tr("Assembly","اسمبلی")}</th><th>{tr("Attempts","تلاش")}</th><th>{tr("Retired","تکمیل")}</th><th>{tr("Faults","خطا")}</th><th>{tr("Taken","پرش")}</th><th>{tr("Not taken","بدون پرش")}</th></tr></thead><tbody>{profile.rows.map(r=><tr key={r.pc} data-testid={"cpu-profile-row-"+r.pc} data-current={r.retired>0}><td>{hex(r.pc)}</td><td>{r.assembly??hex(r.word)}</td><td>{r.attempts}</td><td>{r.retired}</td><td>{r.faults}</td><td>{r.taken}</td><td>{r.notTaken}</td></tr>)}</tbody></table></div>
 <h3>{tr("Memory and peripheral traffic","ترافیک حافظه و دستگاه‌ها")}</h3>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>{tr("Device","دستگاه")}</th><th>R</th><th>W</th><th>R bytes</th><th>W bytes</th><th>{tr("Rejected","ردشده")}</th></tr></thead><tbody>{profile.devices.map(d=><tr key={d.device}><td>{d.device}</td><td>{d.reads}</td><td>{d.writes}</td><td>{d.readBytes}</td><td>{d.writeBytes}</td><td>{d.rejected}</td></tr>)}</tbody></table></div>
 <h3>{tr("Observed retired control flow","مسیر اجرای مشاهده‌شده")}</h3>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>{tr("From","از")}</th><th>{tr("To","به")}</th><th>{tr("Count","تعداد")}</th></tr></thead><tbody>{profile.edges.map(e=><tr key={e.from+":"+e.to}><td>{hex(e.from)}</td><td>{hex(e.to)}</td><td>{e.count}</td></tr>)}</tbody></table></div>
 </details>}
 {f&&<><div className="seqControls">
 <button disabled={index===0} onClick={()=>selectFrame(index-1)}>{tr("Previous","قبل")}</button>
 <span dir="ltr">{index+1}/{result.frames.length}</span>
 <button data-testid="cpu-word-next" disabled={index===result.frames.length-1} onClick={()=>selectFrame(index+1)}>{tr("Next","بعد")}</button>
 <button data-testid="cpu-word-last" onClick={()=>selectFrame(result.frames.length-1)}>{tr("Final frame","گام نهایی")}</button>
 </div>
 <div className="seqControls">
 <button data-testid="cpu-debug-restore-selected" disabled={index+1===(result?.frames.length??0)} onClick={()=>rewind(index+1)}>{tr("Restore selected state","بازیابی وضعیت انتخاب‌شده")}</button>
 <button data-testid="cpu-debug-restore-initial" onClick={()=>rewind(0)}>{tr("Restore initial state","بازیابی وضعیت اولیه")}</button>
 </div>
 <div className="mmioState" dir="ltr">{[["PC",hex(f.pc)],["WORD",f.word===null?"—":hex(f.word)],["OP",f.mnemonic],["NEXT PC",hex(f.after.pc)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 {selectedWord&&<details data-testid="cpu-decoded-fields"><summary>{tr("Instruction fields","فیلدهای دستور")} · {selectedWord.format}</summary>
 <p dir="ltr" data-testid="cpu-decoded-assembly">{selectedWord.assembly??"—"}</p>
 {encoding&&<section data-testid="cpu-bitfield" aria-label={tr("Instruction bit layout","چینش بیت‌های دستور")}>
 <p className="hint">{tr("Physical instruction bits 31–0, grouped by field. The logical operand below shows how scattered immediate bits are reassembled.","بیت‌های فیزیکی دستور از ۳۱ تا صفر بر اساس فیلد گروه‌بندی شده‌اند. عملوند منطقی زیر نحوه بازسازی بیت‌های پراکنده مقدار فوری را نشان می‌دهد.")}</p>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr" data-testid="cpu-bitfield-layout"><thead><tr>{encoding.groups.map(g=><th key={g.name} scope="col">{g.name}<small style={{display:"block"}}>{g.hi===g.lo?g.hi:g.hi+":"+g.lo}</small></th>)}</tr></thead><tbody><tr>{encoding.groups.map(g=><td key={g.name} data-testid={"cpu-bits-"+g.name} style={{fontFamily:"monospace",fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{g.bits}</td>)}</tr></tbody></table></div>
 {encoding.immediate.value!==null&&<><h4>{tr("Reconstructed operand","عملوند بازسازی‌شده")} · {encoding.immediate.kind}</h4>
 <div className="mmioState" dir="ltr"><div><small>{tr("Value","مقدار")}</small><strong data-testid="cpu-bitfield-value">{encoding.immediate.value}</strong></div><div><small>32-bit</small><strong data-testid="cpu-bitfield-extended">{hex(encoding.immediate.extended??0)}</strong></div></div>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>imm bit</th>{encoding.immediate.mapping.map(b=><th key={b.destination}>{b.destination}</th>)}</tr></thead><tbody><tr><th>inst bit</th>{encoding.immediate.mapping.map(b=><td key={b.destination} data-testid={"cpu-bit-source-"+b.destination}>{b.source??"0*"}</td>)}</tr><tr><th>value</th>{encoding.immediate.mapping.map(b=><td key={b.destination}>{b.bit}</td>)}</tr></tbody></table></div><p className="hint">{tr("0* = implicit zero, not an instruction bit. U-format value includes the twelve low zero bits.","0* = صفر ضمنی، نه بیت دستور. مقدار قالب U شامل دوازده بیت صفر پایین است.")}</p></>}
 </section>}
 <div className="mmioState" dir="ltr">{[["opcode",hex(selectedWord.opcode,2)],["funct3",selectedWord.funct3===null?"—":String(selectedWord.funct3)],["funct7",selectedWord.funct7===null?"—":String(selectedWord.funct7)],["rd",selectedWord.rd===null?"—":"x"+selectedWord.rd],["rs1",selectedWord.rs1===null?"—":"x"+selectedWord.rs1],["rs2",selectedWord.rs2===null?"—":"x"+selectedWord.rs2],["imm",selectedWord.immediate===null?"—":String(selectedWord.immediate)],["target",selectedWord.target===null?"—":hex(selectedWord.target)]].map(([k,v])=><div key={k}><small>{k}</small><strong data-testid={"cpu-field-"+k}>{v}</strong></div>)}</div></details>}
 <dl className="mmioFacts"><dt>{tr("Register write","نوشتن ثبات")}</dt><dd dir="ltr">{f.write===null?"—":"x"+f.write+" = "+hex(f.value??0)}</dd><dt>{tr("Data transfer","انتقال داده")}</dt><dd dir="ltr">{f.access?f.access.operation+String(f.access.size*8)+" "+hex(f.access.address,4)+" · "+f.access.device+" · "+f.access.status+(f.access.readValue===null?"":" · "+hex(f.access.readValue,f.access.size*2)):"—"}</dd></dl>
 <div className="mmioState" dir="ltr">{[["GPIO",hex(f.after.bus.pins,2)],["TICKS",String(f.after.bus.timer.cycles)],["IRQ",String(Number(f.after.bus.controller.irq))],["ACTIVE",String(f.after.bus.controller.active)]].map(([k,v])=><div key={k}><small>{k}</small><strong data-testid={"cpu-word-"+k}>{v}</strong></div>)}</div>
 {f.after.machine&&<><h3>{tr("Machine control state","وضعیت کنترل ماشین")}</h3>
 {"trap" in f&&f.trap&&<p data-testid="cpu-machine-trap" dir="ltr">TRAP · {hex(f.trap.cause)} · MTVAL {hex(f.trap.mtval)}</p>}
 <div className="mmioState" dir="ltr">{Object.entries(f.after.machine).map(([k,v])=><div key={k}><small>{k.toUpperCase()}</small><strong data-testid={"cpu-machine-"+k}>{hex(Number(v))}</strong></div>)}</div></>}
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>#</th><th>PC</th><th>{tr("Instruction","دستور")}</th><th>{tr("Write","نوشتن")}</th></tr></thead><tbody>{result.frames.map((row,i)=><tr key={i} data-current={i===index}><td><button onClick={()=>selectFrame(i)} aria-label={tr("Frame ","گام ")+(i+1)}>{i+1}</button></td><td>{hex(row.pc)}</td><td>{row.mnemonic}</td><td>{row.write===null?"—":"x"+row.write+" = "+hex(row.value??0)}</td></tr>)}</tbody></table></div>
 {delta&&<details data-testid="cpu-debug-delta"><summary>{tr("Changes in selected event","تغییرات رویداد انتخاب‌شده")} · {delta.registers.length+delta.ram.length+delta.csr.length+delta.peripheral.length}</summary>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>{tr("Field","فیلد")}</th><th>{tr("Before","قبل")}</th><th>{tr("After","بعد")}</th></tr></thead><tbody>
 {delta.registers.map((v:{index:number;before:number;after:number})=><tr key={"r"+v.index}><th>x{v.index}</th><td>{hex(v.before)}</td><td>{hex(v.after)}</td></tr>)}
 {delta.ram.map((v:{address:number;before:number;after:number})=><tr key={"m"+v.address} data-testid={"cpu-debug-delta-ram-"+hex(v.address,4)}><th>RAM {hex(v.address,4)}</th><td>{hex(v.before,2)}</td><td>{hex(v.after,2)}</td></tr>)}
 {delta.csr.map((v:{key:string;before:number;after:number})=><tr key={"c"+v.key}><th>{v.key}</th><td>{hex(v.before)}</td><td>{hex(v.after)}</td></tr>)}
 {delta.peripheral.map((v:{key:string;before:number|boolean;after:number|boolean})=><tr key={v.key}><th>{v.key}</th><td>{String(v.before)}</td><td>{String(v.after)}</td></tr>)}
 </tbody></table></div></details>}
 {ram&&<details data-testid="cpu-ram-inspector"><summary>{tr("RAM inspector · 256 bytes","بازرس RAM · ۲۵۶ بایت")}</summary><p className="hint">{tr("Highlighted bytes changed during the selected event.","بایت‌های برجسته در رویداد انتخاب‌شده تغییر کرده‌اند.")}</p>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>{tr("Address","آدرس")}</th>{Array.from({length:16},(_,i)=><th key={i}>{hex(i,1)}</th>)}</tr></thead><tbody>{ram.map(r=><tr key={r.address}><th>{hex(r.address,4)}</th>{r.cells.map(cell=><td key={cell.address} data-testid={"cpu-ram-"+hex(cell.address,4)} data-current={cell.changed}>{cell.changed?<strong>{hex(cell.value,2)}</strong>:hex(cell.value,2)}</td>)}</tr>)}</tbody></table></div></details>}
 <details><summary>{tr("All 32 registers","همه ۳۲ ثبات")}</summary><div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><tbody>{f.after.registers.map((v,i)=><tr key={i}><th>x{i}</th><td data-testid={"cpu-word-x"+i}>{hex(v)}</td></tr>)}</tbody></table></div></details>
 </>}</>}
 <p className="hint">{tr("All 40 base RV32I mnemonics, eight RV32M arithmetic instructions and a restricted M-mode CSR/trap model. Multiply-high retains the upper half of the 64-bit product; division by zero returns the specified integer result, not a trap. Default mode stops at ECALL/EBREAK; machine mode enters direct mtvec. The timer IRQ is routed via the generic external controller. No full privileged ISA, instruction fetch bus, cache, real hardware timing or compliance claim.","هر ۴۰ نام دستور پایه RV32I، هشت دستور حسابی RV32M و مدل محدود CSR و استثنا در حالت ماشین پیاده شده‌اند. ضرب نیمه بالایی، ۳۲ بیت بالای حاصل ۶۴ بیتی را می‌دهد؛ تقسیم بر صفر نتیجه صحیح تعریف‌شده دارد، نه استثنا. در حالت پیش‌فرض ECALL و EBREAK اجرا را متوقف می‌کنند؛ در حالت ماشین به mtvec مستقیم وارد می‌شوند. وقفه تایمر از کنترلر خارجی عمومی عبور می‌کند. بدون مجموعه کامل دستورهای ممتاز، گذرگاه دریافت دستور، کش، زمان‌بندی واقعی یا ادعای انطباق کامل.")}</p>
 </details>;
}
