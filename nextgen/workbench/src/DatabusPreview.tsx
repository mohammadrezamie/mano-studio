import {useEffect,useRef,useState} from "react";
import type {SavedBusControls,SavedBusProject} from "./project";
import {nativeDatabus,type DatabusReplay} from "./databusNative";
import "./state-file-preview.css";
import "./databus-preview.css";

const words={
 en:{title:"Saved data bus experiment",close:"Close preview",readOnly:"Read-only. No original file or open draft changes.",native:"Replay with Rust",busy:"Replaying saved transfers…",desktop:"This browser shows saved values only. Use the installed app to replay them.",error:"The saved bus replay could not be verified. No draft was changed. Try again.",base:"Starting registers",ram:"Starting RAM",final:"Final registers",finalRam:"Final RAM",staged:"Staged controls (not clocked)",sources:"Drivers",destinations:"Destinations",external:"External",operation:"ALU",carry:"Carry input",steps:"Saved clock events",index:"Clock",bus:"Bus",result:"Native replay",address:"Old AR",before:"Before",after:"After",write:"RAM write",empty:"No saved clock events.",none:"None",blocked:"These staged controls cannot clock a transfer; enable exactly one driver.",bits:"Data values use four bits. X means conflicting drivers; Z means no driver."},
 fa:{title:"آزمایش ذخیره‌شدهٔ گذرگاه داده",close:"بستن پیش‌نمایش",readOnly:"فقط برای مشاهده؛ فایل اصلی و پیش‌نویس باز تغییری نمی‌کنند.",native:"بازپخش با موتور Rust",busy:"در حال بازپخش انتقال‌ها…",desktop:"مرورگر فقط مقادیر ذخیره‌شده را نشان می‌دهد. برای بازپخش از نسخهٔ نصب‌شده استفاده کنید.",error:"بازپخش گذرگاه تأیید نشد. هیچ پیش‌نویسی تغییر نکرد؛ دوباره تلاش کنید.",base:"ثبات‌های آغازین",ram:"حافظهٔ آغازین",final:"ثبات‌های نهایی",finalRam:"حافظهٔ نهایی",staged:"کنترل‌های آماده (بدون پالس ساعت)",sources:"درایورها",destinations:"مقصدها",external:"ورودی بیرونی",operation:"عمل ALU",carry:"نقلی ورودی",steps:"پالس‌های ساعت ذخیره‌شده",index:"پالس",bus:"گذرگاه",result:"بازپخش موتور محلی",address:"آدرس قبلی AR",before:"قبل",after:"بعد",write:"نوشتن در حافظه",empty:"هیچ پالسی از ساعت ذخیره نشده است.",none:"هیچ‌کدام",blocked:"این کنترل‌ها نمی‌توانند انتقال دهند؛ تنها یک درایور را فعال کنید.",bits:"مقادیر چهار بیتی‌اند. X یعنی تعارض و Z یعنی نبود درایور."},
};
const nibble=(value:number)=>value.toString(2).padStart(4,"0");
const regs=(values:number[])=>values.map(nibble).join(" / ");
const names=(pins:string[])=>pins.join(", ")||"—";
export function DatabusPreview({project,lang,native,onClose,focusHeading}:{project:SavedBusProject;lang:"en"|"fa";native:boolean;onClose:()=>void;focusHeading:(heading:HTMLHeadingElement|null)=>void}){
 const t=words[lang],header=useRef<HTMLHeadingElement>(null),revision=useRef(0);
 const [answer,setAnswer]=useState<DatabusReplay|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const saved=project.checkpoint;
 useEffect(()=>{
  focusHeading(header.current);setAnswer(null);setBusy(false);setError(false);
  return ()=>{revision.current++;};
 },[project,focusHeading]);
 async function run(){
  if(!native||busy)return;
  const tag=++revision.current;setBusy(true);setError(false);setAnswer(null);
  try{const result=await nativeDatabus(saved);if(tag===revision.current)setAnswer(result);}
  catch{if(tag===revision.current)setError(true);}
  finally{if(tag===revision.current)setBusy(false);}
 }
 function registers(values:number[],label:string){
  return <dl className="labRegisterStrip" aria-label={label} dir="ltr">
   {["AR","R0","R1"].map((r,i)=><div key={r}><dt>{r}</dt><dd><code>{nibble(values[i])}</code></dd></div>)}
  </dl>;
 }
 function memory(values:number[],label:string){
  return <details className="databusMemory"><summary>{label}</summary>
   <table dir="ltr"><caption>{label}</caption><thead><tr>{values.map((_,address)=>
    <th scope="col" key={address}>{address.toString(16).toUpperCase()}</th>)}</tr></thead>
    <tbody><tr>{values.map((value,address)=><td key={address}><code>{value.toString(16).toUpperCase()}</code></td>)}</tr></tbody>
   </table>
  </details>;
 }
 function fields(c:SavedBusControls){
  return <><td>{names(c.sources)}</td><td>{names(c.destinations)}</td><td>{nibble(c.external)}</td><td>{c.operation}</td><td>{c.carry}</td></>;
 }
 return <section className="stateFilePreview databusPreview" data-testid="databus-preview" aria-labelledby="databus-heading"
  onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();onClose();}}}>
  <header><h2 id="databus-heading" ref={header} tabIndex={-1}>{t.title}</h2><button type="button" onClick={onClose}>{t.close}</button></header>
  <p><bdi>{project.name}</bdi> · {t.readOnly}</p>
  <h3>{t.base}</h3>{registers(saved.registers,t.base)}{memory(saved.ram,t.ram)}
  <h3>{t.staged}</h3><div className="stateFileScroll" role="region" tabIndex={0} aria-label={t.staged}>
   <table dir="ltr" data-testid="databus-staged"><thead><tr>{[t.sources,t.destinations,t.external,t.operation,t.carry].map(w=><th key={w} scope="col">{w}</th>)}</tr></thead>
    <tbody><tr>{fields(saved.controls)}</tr></tbody>
   </table>
  </div>
  <h3>{t.steps}</h3>
  {saved.events.length>0?<div className="stateFileScroll" role="region" tabIndex={0} aria-label={t.steps}>
   <table dir="ltr" data-testid="databus-events"><thead><tr>{[t.index,t.sources,t.destinations,t.external,t.operation,t.carry].map(w=><th key={w} scope="col">{w}</th>)}</tr></thead>
    <tbody>{saved.events.map((event,i)=><tr key={i}><th scope="row">{i+1}</th>{fields(event)}</tr>)}</tbody>
   </table>
  </div>:<p>{t.empty}</p>}
  {native?<button type="button" className="primary databusRun" data-testid="databus-run" disabled={busy} onClick={()=>void run()}>{busy?t.busy:t.native}</button>:<p>{t.desktop}</p>}
  {error&&<p role="alert">{t.error}</p>}
  {answer&&<section aria-label={t.result} data-testid="databus-result">
   <h3>{t.result}</h3><p>{t.bits}</p>
   <p>{t.staged}: <code dir="ltr" data-testid="databus-staged-bits">{answer.staged.bits}</code></p>
   {!answer.stagedCanClock&&<p role="status">{t.blocked}</p>}
   <h3>{t.final}</h3>{registers(answer.registers,t.final)}{memory(answer.ram,t.finalRam)}
   {answer.cycles.length>0&&<div className="stateFileScroll" role="region" tabIndex={0} aria-label={t.result}>
    <table dir="ltr" data-testid="databus-trace"><thead><tr>{[t.index,t.address,t.bus,t.before,t.after,t.write,t.operation].map(w=><th key={w} scope="col">{w}</th>)}</tr></thead>
     <tbody>{answer.cycles.map((c,i)=><tr key={i}><th scope="row">{i+1}</th><td>{nibble(c.address)}</td><td>{c.bus.bits}</td>
      <td>{regs(c.before)}</td><td>{regs(c.after)}</td><td>{c.write?nibble(c.write.address)+": "+nibble(c.write.before)+" → "+nibble(c.write.after):"—"}</td>
      <td>{c.bus.arithmetic?"C="+(c.bus.arithmetic.carry??"—")+" · V="+(c.bus.arithmetic.overflow===null?"—":Number(c.bus.arithmetic.overflow))+
       " · N="+Number(c.bus.arithmetic.negative)+" · Z="+Number(c.bus.arithmetic.zero):"—"}</td></tr>)}</tbody>
    </table>
   </div>}
  </section>}
 </section>;
}
