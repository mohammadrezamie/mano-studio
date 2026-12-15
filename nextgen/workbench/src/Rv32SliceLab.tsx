import {useState} from "react";
import {parseRvWords,runRv,rvExample} from "./rv32i-slice.js";
import "./mmio-bus.css";
const hex=(n:number)=>n.toString(16).toUpperCase().padStart(8,"0");
export function Rv32SliceLab({lang}:{lang:"en"|"fa"}){
 const tr=(en:string,fa:string)=>lang==="fa"?fa:en;
 const [source,setSource]=useState(rvExample),[trace,setTrace]=useState<ReturnType<typeof runRv>|null>(null),[index,setIndex]=useState(0);
 const parsed=parseRvWords(source),f=trace?.frames[index];
 const reset=()=>{setTrace(null);setIndex(0);};
 const labels:Record<string,string>={"image-end":tr("End of instruction image","پایان تصویر دستورها"),"step-limit":tr("Step limit reached","حد اجرای مراحل"),"fetch-fault":tr("Instruction fetch outside image","واکشی خارج از تصویر"),unsupported:tr("Unsupported instruction","دستور پشتیبانی‌نشده"),"data-range":tr("Address outside teaching data bus","آدرس خارج از گذرگاه آموزشی"),"data-alignment":tr("Misaligned data access","دسترسی ناهم‌تراز داده"),"data-access":tr("Rejected data access","دسترسی داده رد شد"),"instruction-alignment":tr("Misaligned instruction target","مقصد دستور ناهم‌تراز")};
 return <section className="interactiveLesson mmioBus" data-testid="rv32-slice-lab">
 <div className="lessonBanner"><div><span className="eyebrow">RISC-V · RV32I v2.1 SUBSET</span><h2>{tr("RV32I machine-word execution","اجرای کلمات ماشین RV32I")}</h2><p>{tr("Execute a bounded RV32I integer subset with 32 registers and the shared RAM/ROM/GPIO/timer/IRQ data bus. This is a separate teaching architecture, not Mano and not full RISC-V compliance.","زیرمجموعه محدود RV32I با ۳۲ ثبات و گذرگاه مشترک حافظه و دستگاه‌های جانبی. معماری آموزشی مستقل، نه مانو و نه پیاده‌سازی کامل RISC-V.")}</p></div></div>
 <label>{tr("Instruction image: one eight-digit hex word per line","تصویر دستورها: یک کلمه هشت‌رقمی هگز در هر خط")}<textarea data-testid="rv32-source" dir="ltr" spellCheck={false} rows={10} maxLength={4096} value={source} onChange={e=>{setSource(e.currentTarget.value);reset();}}/></label>
 {parsed.error!==null&&<p role="alert" data-testid="rv32-invalid">{tr("Invalid or empty image; line ","تصویر نامعتبر یا خالی؛ خط ")}{parsed.error}</p>}
 <div className="seqControls"><button onClick={()=>{setSource(rvExample);reset();}}>{tr("Load RAM/GPIO example","مثال RAM و GPIO")}</button><button className="primary" data-testid="rv32-run" disabled={parsed.error!==null} onClick={()=>{setTrace(runRv(parsed.words));setIndex(0);}}>{tr("Run image","اجرای تصویر")}</button></div>
 {trace&&<p role="status" data-testid="rv32-status" data-status={trace.status}>{labels[trace.status]} · PC <span dir="ltr">{hex(trace.pc)}</span></p>}
 {trace&&f&&<>
 <div className="seqControls"><button data-testid="rv32-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{tr("Previous","قبل")}</button><span dir="ltr">{index+1}/{trace.frames.length}</span><button data-testid="rv32-next" disabled={index===trace.frames.length-1} onClick={()=>setIndex(i=>i+1)}>{tr("Next","بعد")}</button></div>
 <p dir="ltr" data-testid="rv32-instruction">{hex(f.pc)} · {hex(f.word)} · {f.name} → {hex(f.nextPc)}</p>
 {f.fault&&<p role="alert">{labels[f.fault]}</p>}
 <div className="mmioState" dir="ltr">{f.after.map((v,i)=><div key={i} data-current={v!==f.before[i]}><small>x{i}{i===0?" · zero":""}</small><strong data-testid={"rv32-x"+i}>{hex(v)}</strong></div>)}</div>
 <p dir="ltr" data-testid="rv32-bus">{f.transfer?f.transfer.operation+String(f.transfer.size*8)+" "+hex(f.transfer.address!)+" · "+f.transfer.status+" · "+(f.transfer.readValue===null?"—":hex(f.transfer.readValue)):"—"}</p>
 <div className="mmioState" dir="ltr">{[["GPIO",f.bus.pins],["TIMER COUNT",f.bus.timer.counter],["IRQ",Number(f.bus.controller.irq)],["TICKS",f.bus.timer.cycles]].map(([n,v])=><div key={n}><small>{n}</small><strong data-testid={"rv32-state-"+n}>{v}</strong></div>)}</div>
 <div className="cpuTraceTable" tabIndex={0}><table dir="ltr"><thead><tr><th>#</th><th>PC</th><th>Word</th><th>Instruction</th></tr></thead><tbody>{trace.frames.map((row,i)=><tr key={i} data-current={i===index}><td><button data-testid={"rv32-row-"+i} onClick={()=>setIndex(i)}>{i+1}</button></td><td>{hex(row.pc)}</td><td>{hex(row.word)}</td><td>{row.name}</td></tr>)}</tbody></table></div>
 </>}
 <p className="hint">{tr("Supports integer register/immediate arithmetic, LUI/AUIPC, byte/halfword/word loads and stores, six branches, JAL/JALR. Separate immutable instruction image; data bus addresses 0000–FFFF. One teaching tick per retired instruction. No assembler, CSR, privilege, trap entry, compressed instructions, fences, or physical timing. Faults stop execution; reaching image end is a host stop, not an ISA instruction.","محاسبات ثباتی و فوری، LUI/AUIPC، خواندن و نوشتن بایت/نیم‌کلمه/کلمه، شش پرش شرطی و JAL/JALR. تصویر دستور مستقل و تغییرناپذیر؛ گذرگاه داده 0000–FFFF. هر دستور کامل یک تیک آموزشی. بدون اسمبلر، CSR، سطح دسترسی، ورود به استثنا، دستور فشرده، fence یا زمان‌بندی واقعی. خطا اجرا را متوقف می‌کند؛ پایان تصویر فرمان ISA نیست.")}</p>
 </section>;
}
