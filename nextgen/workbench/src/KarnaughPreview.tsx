import {useEffect,useRef,useState} from "react";
import type {SavedKarnaughProject} from "./project";
import {nativeKarnaugh} from "./karnaughNative";
import type {NativeKarnaughAnswer} from "./karnaughNative";
import "./karnaugh-preview.css";

const gray=(count:number)=>Array.from({length:2**count},(_,i)=>i^(i>>1));
const binary=(value:number,bits:number)=>value.toString(2).padStart(bits,"0");

export function KarnaughPreview({project,lang,native,onClose,focusHeading}:{project:SavedKarnaughProject;lang:"en"|"fa";native:boolean;onClose:()=>void;focusHeading:(heading:HTMLHeadingElement|null)=>void}){
 const title=useRef<HTMLHeadingElement>(null),fa=lang==="fa";
 const request=useRef(0);
 const [current,setCurrent]=useState<{project:SavedKarnaughProject;state:"pending"|"failed"|"ready";answer?:NativeKarnaughAnswer}>();
 const [selected,setSelected]=useState<number|null>(null);
 useEffect(()=>{focusHeading(title.current);return ()=>{request.current++;};},[project,focusHeading]);
 const active=current?.project===project?current:undefined;
 const answer=active?.answer;
 const highlight=selected===null?[]:answer?.groups[selected]?.cells??[];
 async function compute(){
  const id=++request.current;
  setSelected(null);setCurrent({project,state:"pending"});
  try{
   const answer=await nativeKarnaugh(project);
   if(request.current===id)setCurrent({project,state:"ready",answer});
  }catch{
   if(request.current===id)setCurrent({project,state:"failed"});
  }
 }
 const size=Math.log2(project.values.length),rowBits=Math.floor(size/2),columnBits=size-rowBits;
 const rows=gray(rowBits),columns=gray(columnBits),variables="ABCD".slice(0,size);
 return <section className="karnaughPreview" aria-labelledby="karnaugh-preview-title" data-testid="karnaugh-preview"
   onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onClose();}}}>
  <header><h2 id="karnaugh-preview-title" tabIndex={-1} ref={title}>{fa?"نقشهٔ کارنو، فقط برای مشاهده":"Karnaugh map, read-only"}</h2>
   <button type="button" onClick={onClose}>{fa?"بستن پیش‌نمایش":"Close preview"}</button></header>
  <p className="karnaughFile" data-testid="karnaugh-file"><bdi>{project.name}</bdi> · <bdi>{project.form}</bdi></p>
  <p>{fa?"مقادیر ذخیره‌شده را می‌بینید. پیش‌نویس دیگری تغییر نکرد. برای ویرایش فایل، آن را در نسخهٔ Qt باز کنید.":"These are the saved values. No workspace draft changed. Use the Qt edition to edit the file."}</p>
  <table dir="ltr" data-testid="karnaugh-map" aria-describedby="karnaugh-map-key">
   <caption>{fa?"خانه‌ها با کد گری":"Cells in Gray-code order"}</caption>
   <thead><tr><th scope="col">{variables.slice(0,rowBits)} / {variables.slice(rowBits)}</th>
    {columns.map(column=><th key={column} scope="col">{binary(column,columnBits)}</th>)}</tr></thead>
   <tbody>{rows.map(row=><tr key={row}><th scope="row">{binary(row,rowBits)}</th>
    {columns.map(column=>{const index=(row<<columnBits)|column;
     return <td key={column} data-minterm={index} data-group-member={highlight.includes(index)?"true":undefined}>
      <small>m{index}</small><strong>{project.values[index]??"X"}</strong>
      {highlight.includes(index)&&<span className="karnaugh-member" aria-label={fa?"عضو گروه":"Group member"}>●</span>}</td>;
    })}</tr>)}</tbody>
  </table>
  <p id="karnaugh-map-key" className="hint">{fa?"X یعنی مقدار اهمیتی ندارد؛ m شمارهٔ خانه در جدول درستی است.":"X means don't care; m labels the truth-table index."}</p>
 <div className="karnaugh-proof" aria-label={fa?"ساده‌سازی نقشه":"Map minimization"}>
  {native?<button type="button" className="primary" data-testid="karnaugh-minimize"
    disabled={active?.state==="pending"} onClick={()=>void compute()}>{fa?"ساده‌سازی با موتور Rust":"Minimize with Rust"}</button>:
    <p className="hint">{fa?"ساده‌سازی با موتور Rust فقط در برنامهٔ دسکتاپ در دسترس است.":"Rust minimization is available in the desktop app."}</p>}
  {active?.state==="pending"&&<p role="status">{fa?"در حال محاسبه…":"Calculating…"}</p>}
  {active?.state==="failed"&&<p role="alert" data-testid="karnaugh-proof-error">{fa?"نتیجه دریافت نشد؛ نقشهٔ اصلی محفوظ است.":"No result received; the original map is preserved."}</p>}
  {answer&&<>
   <p role="status" className="karnaugh-result"><span>{fa?"عبارت ساده‌شده:":"Minimized expression:"}</span>
    <code dir="ltr" data-testid="karnaugh-expression">{answer.expression}</code></p>
   {answer.groups.length>0&&<div className="karnaugh-group-list" role="group" aria-label={fa?"گروه‌های پاسخ":"Solution groups"}>
    {answer.groups.map((group,index)=><button type="button" key={group.pattern} dir="ltr" data-testid={"karnaugh-group-"+index}
     aria-pressed={selected===index} onClick={()=>setSelected(selected===index?null:index)}>
     {fa?"گروه":"Group"} {index+1} · <code>{group.pattern}</code>
    </button>)}
   </div>}
  </>}
 </div>
 </section>;
}
