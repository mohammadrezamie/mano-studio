import {useEffect,useRef} from "react";
import type {SavedStateProject} from "./project";
import "./state-file-preview.css";

const words={
 en:{design:"Saved state-machine design",checkpoint:"Saved state-machine checkpoint",readOnly:"Read-only. The original file and open drafts are unchanged.",close:"Close preview",bits:"state bits",transitions:"Saved transition table",present:"Present state",input:"Input",next:"Next state",output:"Output",trace:"Replayed saved clock steps",step:"Step",base:"Starting state",staged:"Staged input (not clocked)",end:"State after saved inputs",empty:"No clock steps were saved."},
 fa:{design:"طرح ذخیره‌شدهٔ ماشین حالت",checkpoint:"نقطهٔ ذخیره‌شدهٔ ماشین حالت",readOnly:"فقط برای مشاهده؛ فایل اصلی و پیش‌نویس‌های باز تغییری نمی‌کنند.",close:"بستن پیش‌نمایش",bits:"بیت حالت",transitions:"جدول انتقال ذخیره‌شده",present:"حالت فعلی",input:"ورودی",next:"حالت بعد",output:"خروجی",trace:"بازپخش پالس‌های ساعت ذخیره‌شده",step:"گام",base:"حالت آغازین",staged:"ورودی آماده (بدون پالس ساعت)",end:"حالت بعد از ورودی‌های ذخیره‌شده",empty:"هیچ پالسی از ساعت ذخیره نشده است."},
};
export function StateFilePreview({project,lang,onClose,focusHeading}:{project:SavedStateProject;lang:"en"|"fa";onClose:()=>void;focusHeading:(heading:HTMLHeadingElement|null)=>void}){
 const t=words[lang],header=useRef<HTMLHeadingElement>(null),{design}=project;
 const code=(value:number)=>value.toString(2).padStart(design.bits,"0");
 useEffect(()=>{focusHeading(header.current);},[project,focusHeading]);
 const checkpoint=project.kind==="state-run"?project:null;
 let state=checkpoint?.base??0;
 // Follow only the complete saved table. The staged input is not a clock step.
 const trace=checkpoint?.inputs.map((input)=>{
  const present=state,[next,output]=design.table[present*2+input];
  state=next;
  return {present,input,next,output};
 })??[];
 const columns=[t.present,t.input,t.next,t.output];
 return <section className="stateFilePreview" data-testid="state-file-preview" aria-labelledby="state-file-heading"
  onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();onClose();}}}>
  <header><h2 id="state-file-heading" tabIndex={-1} ref={header}>{checkpoint?t.checkpoint:t.design}</h2><button type="button" onClick={onClose}>{t.close}</button></header>
  <p><bdi>{project.name}</bdi> · <span data-testid="state-file-type"><bdi>{design.mode} · {design.flipflop} · {design.bits}</bdi> {t.bits}</span></p>
  <p>{t.readOnly}</p>
  <div className="stateFileScroll" role="region" tabIndex={0} aria-label={t.transitions}>
   <table dir="ltr" data-testid="state-transitions"><caption dir={lang==="fa"?"rtl":"ltr"}>{t.transitions}</caption>
    <thead><tr>{columns.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{design.table.map(([next,output],i)=><tr key={i}><th scope="row">{code(i>>1)}</th><td>{i%2}</td><td>{code(next)}</td><td>{output}</td></tr>)}</tbody>
   </table>
  </div>
  {checkpoint&&<>
   <dl data-testid="state-checkpoint-summary">
    {[[t.base,code(checkpoint.base)],[t.staged,checkpoint.selected],[t.end,code(state)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd><code dir="ltr">{value}</code></dd></div>)}
   </dl>
   {trace.length===0?<p data-testid="state-no-steps">{t.empty}</p>:<div className="stateFileScroll" role="region" tabIndex={0} aria-label={t.trace}>
    <table dir="ltr" data-testid="state-checkpoint-trace"><caption dir={lang==="fa"?"rtl":"ltr"}>{t.trace}</caption>
     <thead><tr>{[t.step,...columns].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
     <tbody>{trace.map(({present,input,next,output},i)=><tr key={i}><th scope="row">{i+1}</th><td>{code(present)}</td><td>{input}</td><td>{code(next)}</td><td>{output}</td></tr>)}</tbody>
    </table>
   </div>}
  </>}
 </section>;
}
