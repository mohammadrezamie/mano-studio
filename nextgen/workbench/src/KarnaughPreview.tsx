import {useEffect,useRef} from "react";
import type {SavedKarnaughProject} from "./project";
import "./karnaugh-preview.css";

const gray=(count:number)=>Array.from({length:2**count},(_,i)=>i^(i>>1));
const binary=(value:number,bits:number)=>value.toString(2).padStart(bits,"0");

export function KarnaughPreview({project,lang,onClose}:{project:SavedKarnaughProject;lang:"en"|"fa";onClose:()=>void}){
 const title=useRef<HTMLHeadingElement>(null),fa=lang==="fa";
 useEffect(()=>title.current?.focus(),[project]);
 const size=Math.log2(project.values.length),rowBits=Math.floor(size/2),columnBits=size-rowBits;
 const rows=gray(rowBits),columns=gray(columnBits),variables="ABCD".slice(0,size);
 return <section className="karnaughPreview" aria-labelledby="karnaugh-preview-title" data-testid="karnaugh-preview"
   onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onClose();}}}>
  <header><h2 id="karnaugh-preview-title" tabIndex={-1} ref={title}>{fa?"نقشهٔ کارنو، فقط برای مشاهده":"Karnaugh map, read-only"}</h2>
   <button type="button" onClick={onClose}>{fa?"بستن پیش‌نمایش":"Close preview"}</button></header>
  <p className="karnaughFile" data-testid="karnaugh-file"><bdi>{project.name}</bdi> · <bdi>{project.form}</bdi></p>
  <p>{fa?"مقادیر ذخیره‌شده را می‌بینید. پیش‌نویس دیگری تغییر نکرد. برای ویرایش یا ساده‌سازی، فایل را در نسخهٔ Qt باز کنید.":"These are the saved values. No workspace draft changed. Use the Qt edition to edit or minimize this map."}</p>
  <table dir="ltr" data-testid="karnaugh-map" aria-describedby="karnaugh-map-key">
   <caption>{fa?"خانه‌ها با کد گری":"Cells in Gray-code order"}</caption>
   <thead><tr><th scope="col">{variables.slice(0,rowBits)} / {variables.slice(rowBits)}</th>
    {columns.map(column=><th key={column} scope="col">{binary(column,columnBits)}</th>)}</tr></thead>
   <tbody>{rows.map(row=><tr key={row}><th scope="row">{binary(row,rowBits)}</th>
    {columns.map(column=>{const index=(row<<columnBits)|column;
     return <td key={column} data-minterm={index}><small>m{index}</small><strong>{project.values[index]??"X"}</strong></td>;
    })}</tr>)}</tbody>
  </table>
  <p id="karnaugh-map-key" className="hint">{fa?"X یعنی مقدار اهمیتی ندارد؛ m شمارهٔ خانه در جدول درستی است.":"X means don't care; m labels the truth-table index."}</p>
 </section>;
}
