import {useMemo,useState} from "react";
import {indexMemoryTrace} from "./memory-trace.js";
type MemoryAccess=[number,number];
export type DataflowFrame={timing:number;interrupt?:boolean;rtl:string;memory_read:MemoryAccess|null;memory_write:MemoryAccess|null;source_line:number|null;registers:{ir:number;sc:number;r?:boolean}};
export type MemoryImage={image:MemoryAccess[];frames:DataflowFrame[]};
const hex=(n:number,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
export function CpuDataflow({lang,trace,index,source,onSourceLine}:{lang:"en"|"fa";trace:MemoryImage;index:number;source:string;onSourceLine:(line:number)=>void}){
 const fa=lang==="fa";
 const [address,setAddress]=useState("300");
 const entered=address.trim();
 const valid=/^(?:0x)?[0-9a-f]{1,3}$/i.test(entered);
 const target=valid?parseInt(entered,16):0;
 const frame=index>0?trace.frames[index-1]:null;
 const memory=useMemo(()=>indexMemoryTrace(trace),[trace]);
 const sourceLines=useMemo(()=>source.split(/\r?\n/),[source]);
 const read=frame?.memory_read,write=frame?.memory_write;
 const access=read??write;
 const op=frame?(frame.registers.ir>>12)&7:0;
 const register=frame?.interrupt?(write?"TR":null):read?(frame?.timing===1?"IR":frame?.timing===3?"AR":"DR"):(write?(op===3?"AC":op===5?"PC":"DR"):null);
 const from=read?"MEMORY":register,to=read?register:"MEMORY";
 const sourceLine=frame?.source_line;
 const sourceText=sourceLine&&Number.isSafeInteger(sourceLine)&&sourceLine>0?sourceLines[sourceLine-1]:undefined;
 return <section className="cpuDataflow" aria-label={fa?"مسیر انتقال داده":"Data transfer"}>
 <div className="cpuFlowHeader"><h2>{fa?"مسیر انتقال داده":"Data transfer"}</h2><span className="chip">{frame?(frame.interrupt?"RT":"T")+frame.timing:"READY"}</span></div>
 <div className="cpuRtlAction" data-testid="cpu-rtl-action" dir="ltr">{frame?frame.rtl:"—"}{frame&&!frame.interrupt&&frame.registers.r&&!(index>1&&trace.frames[index-2].registers.r)?", R ← 1":""}{frame&&frame.registers.sc===0?", SC ← 0":""}</div>
 {frame?.interrupt?<p className="hint" data-testid="cpu-interrupt-cycle">{fa?"چرخه وقفه سخت‌افزاری؛ دستور اسمبلی واکشی نمی‌شود.":"Hardware interrupt cycle; no assembly instruction is fetched."}</p>:sourceLine&&sourceText!==undefined?<div className="cpuSourceLocation"><small>{fa?"خط متن اولیه حافظه":"Original memory-image source line"} {sourceLine}</small><code dir="ltr">{sourceText}</code><button data-testid="cpu-jump-source" onClick={()=>onSourceLine(sourceLine)}>{fa?"رفتن به خط ":"Go to source line "}{sourceLine}</button></div>:frame&&frame.timing!==0?<p className="hint" data-testid="cpu-unmapped-source" role="status">{fa?"این دستورِ خوانده‌شده با هیچ خطی از تصویر اولیه حافظه مطابقت ندارد؛ ممکن است حافظه هنگام اجرا تغییر کرده باشد.":"The fetched instruction has no matching line in the original memory image; memory may have changed during execution."}</p>:null}
 {access&&register?<div className="cpuTransfer" dir="ltr" data-testid="cpu-transfer" aria-label={from+" to "+to}>
   <div><small>{from}</small><strong>{from==="MEMORY"?"M["+hex(access[0],3)+"]":from}</strong></div>
   <div className="cpuTransferArrow"><small>{hex(access[1])}</small><svg viewBox="0 0 100 18" aria-hidden="true"><path d="M3 9 H93 M85 2 L93 9 L85 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
   <div><small>{to}</small><strong>{to==="MEMORY"?"M["+hex(access[0],3)+"]":to}</strong></div>
 </div>:<p className="hint">{fa?"در این چرخه انتقال حافظه ثبت نشده است؛ ریزعملیات ثبات‌ها در بالا نمایش داده می‌شود.":"No memory transfer recorded at this clock; see the register microoperation above."}</p>}
 {access&&<p className="hint" data-testid="cpu-access" dir="ltr">{read?"READ":"WRITE"} · M[{hex(access[0],3)}] = {hex(access[1])}{read&&frame?.timing===3?" · AR = "+hex(access[1]&0xfff,3):""}</p>}
 <div className="cpuMemoryHead"><h3>{fa?"مشاهده حافظه در چرخه انتخاب‌شده":"Memory at selected clock"}</h3>{access&&<button onClick={()=>setAddress(hex(access[0],3))}>{fa?"مشاهده آدرس انتقال":"Inspect transfer address"}</button>}</div>
 <label className="cpuMemoryAddress"><span>{fa?"آدرس هگز (000–FFF، پیشوند 0x اختیاری)":"Hex address (000–FFF, optional 0x prefix)"}</span><input data-testid="cpu-memory-address" dir="ltr" value={address} onChange={e=>setAddress(e.target.value)} aria-invalid={!valid} aria-describedby={valid?undefined:"cpu-memory-address-error"}/></label>
 {valid?<div className="cpuMemoryTable" dir="ltr" data-testid="cpu-memory-table">{Array.from({length:Math.min(8,4096-target)},(_,i)=>{
 const a=target+i;
 return <div key={a} data-memory-address={hex(a,3)} className={access?.[0]===a?"cpuMemoryActive":""}><span>{hex(a,3)}</span><strong>{hex(memory.wordAt(a,index))}</strong><small>{write?.[0]===a?"WRITE":read?.[0]===a?"READ":""}</small></div>;
 })}</div>:<p id="cpu-memory-address-error" role="alert" className="hint">{fa?"آدرس ۱۲ بیتی معتبر وارد کنید.":"Enter a valid 12-bit hexadecimal address."}</p>}
 <p className="hint">{fa?"این نمای مفهومی انتقال واقعی داده است، نه نقشه کامل سیم‌کشی گذرگاه. حافظه از تصویر اولیه و نوشته‌های ثبت‌شده بازسازی می‌شود.":"Conceptual view of actual transfers, not the complete bus schematic. Memory is reconstructed from the initial image and recorded writes."}</p>
 </section>;
}
