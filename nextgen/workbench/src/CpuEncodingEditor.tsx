import {useState} from "react";
import {inspectCpuEncoding} from "./cpu-encoding-model.js";
import {parseEncodingWord,toggleEncodingBit,replaceEncodingField,encodeSingleInstruction} from "./cpu-encoding-editor-model.js";
const hex=(n:number)=>(n>>>0).toString(16).toUpperCase().padStart(8,"0");
export function CpuEncodingEditor({lang,onTransfer}:{lang:"en"|"fa";onTransfer:(word:number)=>void}){
 const tr=(en:string,fa:string)=>lang==="fa"?fa:en;
 const [raw,setRaw]=useState("002081B3"),[assembly,setAssembly]=useState("add x3,x1,x2"),[error,setError]=useState<string|null>(null);
 const word=parseEncodingWord(raw),layout=word===null?null:inspectCpuEncoding(word);
 const change=(n:number)=>{setRaw(hex(n));setError(null);};
 const assemble=()=>{const r=encodeSingleInstruction(assembly);if(r.word===null)setError(r.error);else change(r.word);};
 return <details className="cpuEncodingEditor" data-testid="cpu-encoding-editor">
 <summary>{tr("Interactive instruction construction","ساخت تعاملی دستور")}</summary>
 <p className="hint">{tr("Change physical bits or unsigned field values. This independent editor never runs a program or modifies the debugger until you explicitly transfer the word.","بیت‌های فیزیکی یا مقدار بدون علامت فیلدها را تغییر دهید. این ویرایشگر مستقل تا انتقال صریح کلمه، برنامه یا دیباگر را تغییر نمی‌دهد.")}</p>
 <label>{tr("32-bit hexadecimal word","کلمه هگز ۳۲ بیتی")}<input dir="ltr" data-testid="cpu-encoding-raw" aria-invalid={word===null} spellCheck={false} autoComplete="off" value={raw} maxLength={10} onChange={e=>{setRaw(e.currentTarget.value);setError(null);}}/></label>
 <label>{tr("Single assembly instruction","یک دستور اسمبلی")}<input dir="ltr" data-testid="cpu-encoding-asm" spellCheck={false} autoComplete="off" value={assembly} maxLength={256} onChange={e=>{setAssembly(e.currentTarget.value);setError(null);}}/></label>
 <div className="seqControls"><button data-testid="cpu-encoding-assemble" onClick={assemble}>{tr("Encode instruction","کدگذاری دستور")}</button><button data-testid="cpu-encoding-reset" onClick={()=>{change(0x002081b3);setAssembly("add x3,x1,x2");}}>{tr("Reset example","بازنشانی مثال")}</button></div>
 {error&&<p role="alert" data-testid="cpu-encoding-error">{tr("Cannot encode a single instruction","امکان کدگذاری یک دستور وجود ندارد")} · {error}</p>}
 {word===null&&<p role="alert">{tr("Enter exactly eight hexadecimal digits.","دقیقاً هشت رقم هگز وارد کنید.")}</p>}
 {layout&&word!==null&&<>
 <p dir="ltr" data-testid="cpu-encoding-decoded">{layout.assembly??tr("Unsupported or noncanonical encoding","کدگذاری پشتیبانی‌نشده یا غیرمتعارف")}</p>
 <div className="cpuTraceTable" tabIndex={0}><table className="cpuEncodingBits" dir="ltr"><thead><tr>{layout.groups.map(g=><th key={g.name} colSpan={g.width}>{g.name}</th>)}</tr><tr>{Array.from({length:32},(_,i)=><th key={i}>{31-i}</th>)}</tr></thead><tbody><tr>{Array.from({length:32},(_,i)=>{const bit=31-i,on=Boolean((word>>>bit)&1);return <td key={bit}><button data-testid={"cpu-encoding-bit-"+bit} aria-label={tr("Toggle bit ","تغییر بیت ")+bit+tr("; current value ","؛ مقدار فعلی ")+(on?1:0)} aria-pressed={on} onClick={()=>change(toggleEncodingBit(word,bit))}>{on?1:0}</button></td>;})}</tr></tbody></table></div>
 <div className="cpuTraceTable" tabIndex={0}><table className="cpuEncodingFields" dir="ltr"><thead><tr><th>{tr("Field","فیلد")}</th><th>{tr("Bits","بیت‌ها")}</th><th>{tr("Unsigned value","مقدار بدون علامت")}</th></tr></thead><tbody>{layout.groups.map(g=><tr key={g.name}><th scope="row">{g.name}</th><td>{g.bits}</td><td><input aria-label={g.name} type="number" min={0} max={2**g.width-1} step={1} data-testid={"cpu-encoding-field-"+g.name} value={g.value} onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<2**g.width)change(replaceEncodingField(word,g.name,n));}}/></td></tr>)}</tbody></table></div>
 {layout.immediate.value!==null&&<p dir="ltr" data-testid="cpu-encoding-immediate">imm = {layout.immediate.value} · 0x{hex(layout.immediate.extended??0)}</p>}
 <button data-testid="cpu-encoding-transfer" disabled={layout.assembly===null} onClick={()=>onTransfer(word)}>{tr("Replace machine-word draft with this instruction","جایگزینی پیش‌نویس کد ماشین با این دستور")}</button>
 </>}
 </details>;
}
