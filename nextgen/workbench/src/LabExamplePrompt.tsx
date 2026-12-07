import {useLayoutEffect,useRef} from "react";

export function sameSampleRows<T extends object>(actual:readonly T[],example:readonly T[]){
 return actual.length===example.length&&example.every((row,i)=>
  (Object.keys(row) as (keyof T)[]).every(key=>Object.is(row[key],actual[i][key])));
}

export function LabExamplePrompt({lang,active,onResolve}:{lang:"en"|"fa";active:boolean;onResolve:(replace:boolean)=>void}){
 const keep=useRef<HTMLButtonElement>(null);
 const fa=lang==="fa";
 useLayoutEffect(()=>{if(active)keep.current?.focus();},[active]);
 return <div className="rtlReplacePrompt" role="group" aria-label={fa?"جایگزینی با مثال":"Replace the lab draft"} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onResolve(false);}
 }}>
  <p>{fa?"پیش‌نویس این آزمایش با مثال جایگزین شود؟":"Replace this lab draft with the example?"}</p>
  <div className="rtlActions">
   <button ref={keep} type="button" onClick={()=>onResolve(false)}>{fa?"پیش‌نویس بماند":"Keep draft"}</button>
   <button type="button" onClick={()=>onResolve(true)}>{fa?"جایگزینی با مثال":"Replace with example"}</button>
  </div>
 </div>;
}
