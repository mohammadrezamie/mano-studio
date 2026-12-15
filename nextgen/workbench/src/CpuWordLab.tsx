import {useEffect,useState} from "react";
import {assembleCpuWords,cpuAsmExample,cpuAsmTimerExample} from "./cpu-assembler-model.js";
import {cpuWordExample,parseCpuWords,runCpuWords} from "./cpu-word-model.js";
const timerExample="000040B7\n00100113\n0020A223\n00700193\n0030A023\n00005237\n00222023\n0100A283\n00C22303\n0020A823\n00622823";
const widthExample="lui x1, 1\naddi x2, x0, -128\nsb x2, 1(x1)\nlb x3, 1(x1)\nlbu x4, 1(x1)\nslt x5, x3, x4\nsltu x6, x3, x4\nblt x3, x4, signed\naddi x7, x0, 99\nsigned: srli x8, x3, 24\nsrai x9, x3, 24";
const stopExample="lui x1, 1\naddi x2, x0, 42\nsw x2, 0(x1)\nfence rw,rw\nlw x3, 0(x1)\nebreak\naddi x4, x0, 99";
const hex=(n:number,d=8)=>(n>>>0).toString(16).toUpperCase().padStart(d,"0");
export function CpuWordLab({lang,input,externalLevels}:{lang:"en"|"fa";input:number;externalLevels:number}){
 const tr=(en:string,fa:string)=>lang==="fa"?fa:en;
 const [source,setSource]=useState(cpuWordExample),[result,setResult]=useState<ReturnType<typeof runCpuWords>|null>(null),[index,setIndex]=useState(0);
 const [mode,setMode]=useState<"words"|"asm">("words"),[assembly,setAssembly]=useState(cpuAsmExample);
 const assembled=assembleCpuWords(assembly),parsed=parseCpuWords(source),words=mode==="asm"?assembled.words:parsed.words,invalid=mode==="asm"?assembled.error!==null:parsed.error!==null;
 const f=result?.frames[index];
 const clear=()=>{setResult(null);setIndex(0);};
 useEffect(()=>{setResult(null);setIndex(0);},[input,externalLevels]);
 const reset=(s:string)=>{if(mode==="asm")setAssembly(s);else setSource(s);clear();};
 const diagnostic:Record<string,string>={"source-limit":tr("Source exceeds limit","متن بیش از حد مجاز"),"image-limit":tr("Too many instructions","تعداد دستورها بیش از حد مجاز"),empty:tr("Empty program","برنامه خالی"),syntax:tr("Invalid syntax","نحو نامعتبر"),operands:tr("Invalid operands","عملوندهای نامعتبر"),register:tr("Invalid register","ثبات نامعتبر"),immediate:tr("Invalid immediate","مقدار فوری نامعتبر"),range:tr("Immediate outside allowed range","مقدار فوری خارج از محدوده"),alignment:tr("Target must be 4-byte aligned","مقصد باید مضرب ۴ باشد"),"duplicate-label":tr("Duplicate label","برچسب تکراری"),"undefined-label":tr("Undefined label","برچسب تعریف نشده"),unsupported:tr("Unsupported instruction","دستور پشتیبانی‌نشده")};
 const status:Record<string,string>={"ready":tr("Running","در حال اجرا"),"image-end":tr("End of image","پایان تصویر برنامه"),"step-limit":tr("128-instruction limit","سقف ۱۲۸ دستور"),"instruction-address-range":tr("PC outside instruction image","شمارنده برنامه خارج از تصویر"),"instruction-alignment":tr("Misaligned instruction target","مقصد دستور ناهم‌تراز"),"data-address-range":tr("Data address exceeds 16-bit bus","آدرس داده خارج از گذرگاه ۱۶ بیتی"),"data-access":tr("Data transfer rejected","انتقال داده رد شد"),"unsupported-instruction":tr("Unsupported instruction","دستور پشتیبانی‌نشده"),"environment-call":tr("Environment call — execution stopped","فراخوانی محیط — اجرا متوقف شد"),breakpoint:tr("Breakpoint — execution stopped","نقطه توقف — اجرا متوقف شد")};
 return <details data-testid="cpu-word-lab">
 <summary>{tr("Processor experiment · RV32I subset","آزمایش پردازنده · زیرمجموعه RV32I")}</summary>
 <p className="hint">{tr("Predict which instructions are skipped, then execute real 32-bit instruction words against a fresh instance of the same RAM/GPIO/timer/IRQ bus. Code is a separate read-only image, and each retired instruction advances the timer by one teaching tick. GPIO and external levels use the controls above; changing either resets this trace.","پیش‌بینی کنید کدام دستورها رد می‌شوند، سپس کدهای واقعی ۳۲ بیتی را روی نمونه تازه همان گذرگاه RAM/GPIO/تایمر/وقفه اجرا کنید. کد تصویر فقط‌خواندنی جداگانه است و هر دستور کامل‌شده تایمر را یک گام آموزشی جلو می‌برد. ورودی‌ها از کنترل‌های بالا می‌آیند؛ تغییر آن‌ها رد اجرا را بازنشانی می‌کند.")}</p>
 <p className="hint" dir="ltr">LUI · AUIPC · ADDI · SLTI · SLTIU · XORI · ORI · ANDI · SLLI · SRLI · SRAI · ADD · SUB · SLL · SLT · SLTU · XOR · SRL · SRA · OR · AND · BEQ · BNE · BLT · BGE · BLTU · BGEU · JAL · JALR · LB · LH · LW · LBU · LHU · SB · SH · SW · FENCE · ECALL · EBREAK</p>
 <div className="seqControls">
 <button aria-pressed={mode==="words"} data-testid="cpu-word-mode-words" onClick={()=>{setMode("words");clear();}}>{tr("Machine words","کد ماشین")}</button>
 <button aria-pressed={mode==="asm"} data-testid="cpu-word-mode-asm" onClick={()=>{setMode("asm");clear();}}>{tr("Assembly","اسمبلی")}</button>
 </div>
 {mode==="asm"&&<p className="hint">{tr("Use x0–x31 or ABI names, signed decimal or 0x hex immediates, and case-sensitive labels for branches. Numeric branch targets are relative byte offsets; no pseudo-instructions or directives.","از x0 تا x31 یا نام ABI، مقادیر فوری ده‌دهی علامت‌دار یا هگز با 0x و برچسب‌های حساس به بزرگی حروف استفاده کنید. مقصد عددی پرش آفست نسبی بایت است؛ بدون شبه‌دستور.")}</p>}
 <label>{mode==="asm"?tr("Assembly source","متن اسمبلی"):tr("Instruction words (one 8-digit hex word per line)","کد دستورها (هر خط یک کلمه هگز ۸ رقمی)")}<textarea rows={7} maxLength={4096} dir="ltr" spellCheck={false} data-testid="cpu-word-source" value={mode==="asm"?assembly:source} onChange={e=>reset(e.currentTarget.value)}/></label>
 {mode==="words"&&parsed.error!==null&&<p role="alert">{tr("Invalid or empty image; line ","تصویر نامعتبر یا خالی؛ خط ")}{parsed.error}</p>}
 {mode==="asm"&&assembled.error&&<p role="alert" data-testid="cpu-asm-error">{tr("Line ","خط ")}{assembled.error.line}: {diagnostic[assembled.error.code]??tr("Invalid source","متن نامعتبر")}</p>}
 {mode==="asm"&&!assembled.error&&<details data-testid="cpu-asm-listing"><summary>{tr("Machine code listing","فهرست کد ماشین")} · {assembled.words.length}</summary><div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>PC</th><th>{tr("Word","کلمه")}</th><th>{tr("Source","متن")}</th></tr></thead><tbody>{assembled.listing.map((r:{pc:number;word:number;source:string})=><tr key={r.pc}><td>{hex(r.pc)}</td><td>{hex(r.word)}</td><td>{r.source}</td></tr>)}</tbody></table></div></details>}
 <div className="seqControls">
 <button onClick={()=>reset(mode==="asm"?cpuAsmExample:cpuWordExample)}>{tr("RAM / GPIO example","مثال RAM / GPIO")}</button>
 <button data-testid="cpu-word-timer" onClick={()=>reset(mode==="asm"?cpuAsmTimerExample:timerExample)}>{tr("Timer / IRQ example","مثال تایمر / وقفه")}</button>
 <button data-testid="cpu-word-width" onClick={()=>reset(mode==="asm"?widthExample:assembleCpuWords(widthExample).words.map((w:number)=>hex(w)).join("\n"))}>{tr("Signed / unsigned memory example","مثال حافظه علامت‌دار و بدون علامت")}</button>
 <button data-testid="cpu-word-stop" onClick={()=>reset(mode==="asm"?stopExample:assembleCpuWords(stopExample).words.map((w:number)=>hex(w)).join("\n"))}>{tr("Fence / breakpoint example","مثال حصار حافظه / نقطه توقف")}</button>
 <button className="primary" data-testid="cpu-word-run" disabled={invalid} onClick={()=>{setResult(runCpuWords(words,input,externalLevels));setIndex(0);}}>{tr("Execute and inspect","اجرا و بررسی")}</button>
 </div>
 {result&&f&&<>
 <p role="status" data-testid="cpu-word-status" data-status={result.status}>{status[result.status]} · {result.retired} {tr("retired instructions","دستور کامل‌شده")}</p>
 <div className="seqControls">
 <button disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{tr("Previous","قبل")}</button>
 <span dir="ltr">{index+1}/{result.frames.length}</span>
 <button data-testid="cpu-word-next" disabled={index===result.frames.length-1} onClick={()=>setIndex(i=>i+1)}>{tr("Next","بعد")}</button>
 <button data-testid="cpu-word-last" onClick={()=>setIndex(result.frames.length-1)}>{tr("Final frame","گام نهایی")}</button>
 </div>
 <div className="mmioState" dir="ltr">{[["PC",hex(f.pc)],["WORD",hex(f.word)],["OP",f.mnemonic],["NEXT PC",hex(f.after.pc)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 <dl className="mmioFacts"><dt>{tr("Register write","نوشتن ثبات")}</dt><dd dir="ltr">{f.write===null?"—":"x"+f.write+" = "+hex(f.value??0)}</dd><dt>{tr("Data transfer","انتقال داده")}</dt><dd dir="ltr">{f.access?f.access.operation+String(f.access.size*8)+" "+hex(f.access.address,4)+" · "+f.access.device+" · "+f.access.status+(f.access.readValue===null?"":" · "+hex(f.access.readValue,f.access.size*2)):"—"}</dd></dl>
 <div className="mmioState" dir="ltr">{[["GPIO",hex(f.after.bus.pins,2)],["TICKS",String(f.after.bus.timer.cycles)],["IRQ",String(Number(f.after.bus.controller.irq))],["ACTIVE",String(f.after.bus.controller.active)]].map(([k,v])=><div key={k}><small>{k}</small><strong data-testid={"cpu-word-"+k}>{v}</strong></div>)}</div>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>#</th><th>PC</th><th>{tr("Instruction","دستور")}</th><th>{tr("Write","نوشتن")}</th></tr></thead><tbody>{result.frames.map((row,i)=><tr key={i} data-current={i===index}><td><button onClick={()=>setIndex(i)} aria-label={tr("Frame ","گام ")+(i+1)}>{i+1}</button></td><td>{hex(row.pc)}</td><td>{row.mnemonic}</td><td>{row.write===null?"—":"x"+row.write+" = "+hex(row.value??0)}</td></tr>)}</tbody></table></div>
 <details><summary>{tr("All 32 registers","همه ۳۲ ثبات")}</summary><div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><tbody>{f.after.registers.map((v,i)=><tr key={i}><th>x{i}</th><td data-testid={"cpu-word-x"+i}>{hex(v)}</td></tr>)}</tbody></table></div></details>
 </>}
 <p className="hint">{tr("All 40 base RV32I instruction mnemonics modeled within this bounded teaching environment. FENCE preserves the existing synchronous ordering; ECALL and EBREAK stop before retirement, without a trap handler. This is not a compliant full RISC-V platform. No full assembler, CSR, trap handler, instruction fetch bus, cache or hardware timing; the IRQ example uses software polling and claim/complete, not automatic interrupt entry.","هر ۴۰ نام دستور پایه RV32I در این محیط آموزشی محدود مدل شده‌اند. FENCE ترتیب همگام گذرگاه را حفظ می‌کند؛ ECALL و EBREAK پیش از تکمیل دستور و بدون ورود به روال استثنا اجرا را متوقف می‌کنند. این یک سکوی کامل و منطبق RISC-V نیست. بدون اسمبلر کامل، CSR، مدیریت استثنا، گذرگاه دریافت دستور، کش یا زمان‌بندی سخت‌افزاری؛ مثال وقفه از نظرسنجی نرم‌افزاری و دریافت/پایان استفاده می‌کند، نه ورود خودکار به وقفه.")}</p>
 </details>;
}
