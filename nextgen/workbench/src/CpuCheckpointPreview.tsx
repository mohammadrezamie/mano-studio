import {useEffect,useMemo,useRef,useState} from "react";
import type {SavedCpuProject} from "./project";
import {native,saveExportFile} from "./model";
import {sourceExportName} from "./sourceExportName";
import {cpuRegisterOrder,cpuRegisterWidths,parseSavedCpuAddress} from "./savedCpuCheckpoint";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
import "./state-file-preview.css";
import "./cpu-checkpoint-preview.css";

const words={
 en:{title:"Saved Basic Computer snapshot",close:"Close preview",readOnly:"Read-only. No execution, restored history or changes to the open draft.",halted:"Halted at save",paused:"Not halted at save",steps:"Saved instruction count",registers:"Saved registers",memory:"Saved memory",address:"Hex memory address",go:"Go to address",previous:"Previous 16 words",next:"Next 16 words",badAddress:"Enter a hexadecimal address from 000 through FFF.",word:"Word",stop:"Breakpoint",pc:"Saved PC",inspect:"Inspecting",storedWord:"Saved word",selected:"Inspected",jumpPc:"Jump to saved PC",previousStop:"Previous saved breakpoint",nextStop:"Next saved breakpoint",source:"Saved Assembly source",unverified:"Source is shown exactly as stored. Compatibility and execution are not verified.",breakpoints:"Saved breakpoints",save:"Save Assembly copy",saving:"Saving Assembly copy…",saved:"Assembly copy saved: ",download:"Assembly download started.",cancelled:"Save cancelled.",failed:"Assembly copy could not be saved.",blocked:"The saved source contains a NUL character and cannot be exported as a text file."},
 fa:{title:"وضعیت ذخیره‌شدهٔ کامپیوتر پایه",close:"بستن پیش‌نمایش",readOnly:"فقط برای مشاهده؛ نه اجرا می‌شود، نه تاریخچه بازیابی می‌شود و نه پیش‌نویس باز تغییر می‌کند.",halted:"هنگام ذخیره متوقف بود",paused:"هنگام ذخیره متوقف نشده بود",steps:"تعداد دستورهای ذخیره‌شده",registers:"ثبات‌های ذخیره‌شده",memory:"حافظهٔ ذخیره‌شده",address:"آدرس شانزده‌شانزدهی حافظه",go:"رفتن به آدرس",previous:"۱۶ کلمهٔ قبلی",next:"۱۶ کلمهٔ بعدی",badAddress:"یک آدرس شانزده‌شانزدهی از 000 تا FFF وارد کنید.",word:"کلمه",stop:"نقطهٔ توقف",pc:"شمارندهٔ برنامه",inspect:"آدرس در حال بررسی",storedWord:"کلمهٔ ذخیره‌شده",selected:"در حال بررسی",jumpPc:"رفتن به شمارندهٔ ذخیره‌شده",previousStop:"نقطهٔ توقف ذخیره‌شدهٔ قبلی",nextStop:"نقطهٔ توقف ذخیره‌شدهٔ بعدی",source:"سورس اسمبلی ذخیره‌شده",unverified:"سورس عیناً نمایش داده می‌شود. سازگاری و اجرای آن بررسی نشده است.",breakpoints:"نقاط توقف ذخیره‌شده",save:"ذخیرهٔ یک کپی از اسمبلی",saving:"در حال ذخیرهٔ کپی اسمبلی…",saved:"کپی اسمبلی ذخیره شد: ",download:"دانلود اسمبلی شروع شد.",cancelled:"ذخیره لغو شد.",failed:"خطا در ذخیرهٔ کپی اسمبلی.",blocked:"سورس ذخیره‌شده نویسهٔ NUL دارد و نمی‌توان آن را به‌عنوان فایل متنی ذخیره کرد."},
};
const hex=(n:number,d:number)=>n.toString(16).toUpperCase().padStart(d,"0");
export function CpuCheckpointPreview({project,lang,onClose,focusHeading}:{project:SavedCpuProject;lang:"en"|"fa";onClose:()=>void;focusHeading:(heading:HTMLHeadingElement|null)=>void}){
 const t=words[lang],c=project.checkpoint,start=c.registers.PC;
 const header=useRef<HTMLHeadingElement>(null);
 const [address,setAddress]=useState(start),[query,setQuery]=useState(hex(start,3)),[bad,setBad]=useState(false);
 const base=address&~15;
 const savedWord=c.memory.get(address)??0;
 const orderedBreakpoints=useMemo(()=>[...c.breakpoints].sort((a,b)=>a-b),[c.breakpoints]);
 const firstAtOrAfter=orderedBreakpoints.findIndex(stop=>stop>=address);
 const previousBreakpoint=orderedBreakpoints[(firstAtOrAfter<0?orderedBreakpoints.length:firstAtOrAfter)-1];
 const nextBreakpoint=firstAtOrAfter<0?undefined:
  orderedBreakpoints[firstAtOrAfter+(orderedBreakpoints[firstAtOrAfter]===address?1:0)];
 const [sourceOpen,setSourceOpen]=useState(false);
 const saveBusy=useRef(false);
 const [saveStatus,setSaveStatus]=useState<{state:"saving"|"saved"|"download"|"cancelled"|"failed";path?:string}|null>(null);
 const sourceBlocked=c.source.includes("\u0000");
 const trackSaveFocus=useNativeSaveFocus(native&&sourceOpen&&!sourceBlocked,saveStatus?.state==="saving");
 async function recoverSource(button:HTMLButtonElement){
  if(saveBusy.current||sourceBlocked)return;
  const name=sourceExportName(project.name.replace(/\.mano$/i,"")+"-recovered.mano","asm");
  const finishFocus=trackSaveFocus(button);
  saveBusy.current=true;setSaveStatus({state:"saving"});
  try{
   if(native){
    const path=await saveExportFile(c.source,name,"asm");
    setSaveStatus(path?{state:"saved",path}:{state:"cancelled"});
   }else{
    const url=URL.createObjectURL(new Blob([c.source],{type:"text/plain;charset=utf-8"}));
    try{
     const link=document.createElement("a");link.href=url;link.download=name;link.click();
     setSaveStatus({state:"download"});
    }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
   }
  }catch{setSaveStatus({state:"failed"});}
  finally{finishFocus();saveBusy.current=false;}
 }
 useEffect(()=>{focusHeading(header.current);setAddress(start);setQuery(hex(start,3));setBad(false);setSourceOpen(false);},[project,start,focusHeading]);
 function inspect(next:number|undefined){
  if(next===undefined)return;
  setAddress(next);setQuery(hex(next,3));setBad(false);
 }
 return <section className="stateFilePreview cpuCheckpointPreview" data-testid="cpu-checkpoint-preview" aria-labelledby="cpu-checkpoint-heading"
  onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();onClose();}}}>
  <header><h2 id="cpu-checkpoint-heading" ref={header} tabIndex={-1}>{t.title}</h2><button type="button" onClick={onClose}>{t.close}</button></header>
  <p><bdi>{project.name}</bdi> · {t.readOnly}</p>
  <p data-testid="cpu-checkpoint-status" data-halted={c.registers.HALTED}>{c.registers.HALTED?t.halted:t.paused}</p>
  <dl aria-label={t.registers} dir="ltr">
   {cpuRegisterOrder.map(key=><div key={key}><dt>{key}</dt><dd><code data-testid={"cpu-checkpoint-"+key.toLowerCase()}>{hex(c.registers[key],cpuRegisterWidths[key])}</code></dd></div>)}
  </dl>
  <p>{t.steps}: <code dir="ltr" data-testid="cpu-checkpoint-steps">{c.steps}</code> · {t.breakpoints}: <code dir="ltr">{c.breakpoints.size}</code></p>
  <h3>{t.memory}</h3>
  <form className="cpuCheckpointAddress" onSubmit={e=>{e.preventDefault();const next=parseSavedCpuAddress(query);if(next===null){setBad(true);return;}inspect(next);}}>
   <label>{t.address} <input data-testid="cpu-checkpoint-memory-address" dir="ltr" size={7} maxLength={8} spellCheck={false} autoComplete="off" value={query} aria-invalid={bad||undefined} aria-describedby={bad?"cpu-checkpoint-memory-alert":undefined} onChange={e=>{setQuery(e.currentTarget.value);setBad(false);}}/></label>
   <button type="submit">{t.go}</button>
  </form>
  {bad&&<p role="alert" id="cpu-checkpoint-memory-alert" data-testid="cpu-checkpoint-memory-error">{t.badAddress}</p>}
  <div className="cpuCheckpointPages">
   <button type="button" data-testid="cpu-checkpoint-memory-prev" disabled={base===0} onClick={()=>inspect(base-16)}>{t.previous}</button>
   <span dir="ltr">{hex(base,3)}–{hex(base+15,3)}</span>
   <button type="button" data-testid="cpu-checkpoint-memory-next" disabled={base===0xFF0} onClick={()=>inspect(base+16)}>{t.next}</button>
  </div>
  <div className="cpuCheckpointPages">
   <button type="button" data-testid="cpu-checkpoint-jump-pc" onClick={()=>inspect(start)}>{t.jumpPc}</button>
   <button type="button" data-testid="cpu-checkpoint-prev-breakpoint" aria-disabled={previousBreakpoint===undefined} onClick={()=>inspect(previousBreakpoint)}>{t.previousStop}</button>
   <button type="button" data-testid="cpu-checkpoint-next-breakpoint" aria-disabled={nextBreakpoint===undefined} onClick={()=>inspect(nextBreakpoint)}>{t.nextStop}</button>
  </div>
  <output className="cpuCheckpointSelected" data-testid="cpu-checkpoint-selected-word" data-address={hex(address,3)} data-word={hex(savedWord,4)}>
   {t.inspect}: <code dir="ltr">{hex(address,3)}</code> · {t.storedWord}: <code dir="ltr">{hex(savedWord,4)}</code>
  </output>
  <div className="stateFileScroll" role="region" aria-label={t.memory} tabIndex={0}>
   <table dir="ltr"><thead><tr>{[t.address,t.word,t.pc,t.stop].map(s=><th key={s} scope="col">{s}</th>)}</tr></thead>
    <tbody>{Array.from({length:16},(_,i)=>base+i).map(row=><tr key={row} data-address={hex(row,3)} data-breakpoint={c.breakpoints.has(row)} data-program-counter={row===start}
     data-inspected={row===address} aria-current={row===address?"true":undefined}>
     <th scope="row"><code>{hex(row,3)}</code>{row===address&&<span className="cpuCheckpointMarker">{t.selected}</span>}</th><td><code>{hex(c.memory.get(row)??0,4)}</code></td>
     <td>{row===start?"PC":"—"}</td><td>{c.breakpoints.has(row)?"●":"—"}</td>
    </tr>)}</tbody>
   </table>
  </div>
  <button type="button" data-testid="cpu-checkpoint-source-toggle" aria-expanded={sourceOpen} aria-controls={sourceOpen?"cpu-checkpoint-source":undefined} onClick={()=>setSourceOpen(v=>!v)}>{t.source}</button>
  {sourceOpen&&<>
   <p>{t.unverified}</p>
   <pre id="cpu-checkpoint-source" role="region" aria-label={t.source} data-testid="cpu-checkpoint-source" tabIndex={0} dir="ltr">{c.source}</pre>
   <div className="cpuCheckpointActions">
    <button type="button" data-testid="cpu-checkpoint-save-source" onClick={event=>void recoverSource(event.currentTarget)}
     disabled={sourceBlocked||saveStatus?.state==="saving"} aria-describedby={sourceBlocked?"cpu-checkpoint-source-blocked":undefined}>{t.save}</button>
    <output role="status" data-testid="cpu-checkpoint-save-status">{saveStatus&&<>{t[saveStatus.state]}{saveStatus.path&&<bdi>{saveStatus.path}</bdi>}</>}</output>
   </div>
   {sourceBlocked&&<p id="cpu-checkpoint-source-blocked" data-testid="cpu-checkpoint-source-blocked">{t.blocked}</p>}
  </>}
 </section>;
}
