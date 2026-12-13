import {ratio} from "./memory-trace-presentation.js";
import "./memory-trace-presentation.css";
type Lang="en"|"fa";
export function TracePosition({lang,prefix,min,max,value,onChange}:{lang:Lang;prefix:string;min:number;max:number;value:number;onChange:(value:number)=>void}){
 return <label className="memoryTracePosition">{lang==="fa"?"رفتن به مرحله":"Jump to recorded step"}<input data-testid={prefix+"-jump"} type="range" min={min} max={max} step={1} value={value} disabled={min===max} onChange={e=>onChange(Number(e.target.value))}/><output dir="ltr">{value} / {max}</output></label>;
}
export function AddressFields({lang,fields,testId}:{lang:Lang;fields:{label:string;value:string}[];testId:string}){
 return <div className="memoryAddressFields" data-testid={testId} dir="ltr">{fields.map(f=><div key={f.label} className="memoryAddressField"><small dir={lang==="fa"?"rtl":"ltr"}>{f.label} · {f.value.length} {lang==="fa"?"بیت":"bits"}</small><strong>{f.value||"—"}</strong></div>)}</div>;
}
export function TraceRate({lang,label,count,total,testId}:{lang:Lang;label:string;count:number;total:number;testId:string}){
 const value=ratio(count,total);
 return <div className="memoryTraceRate" data-testid={testId}><span>{label}</span><strong dir="ltr">{value===null?"—":new Intl.NumberFormat(lang==="fa"?"fa-IR":"en-US",{style:"percent",maximumFractionDigits:1}).format(value)}</strong>{value!==null&&<meter aria-label={label} min={0} max={1} value={value}/>}<small dir="ltr">{count} / {total}</small></div>;
}

export function TraceChangeSummary({lang,label,changed,testId}:{lang:Lang;label:string;changed:string[];testId:string}){
 const fa=lang==="fa";
 return <section className="memoryTraceChanges" data-testid={testId} aria-label={label}><h3>{label}</h3>{changed.length?<ul>{changed.map(value=><li key={value} dir="ltr">{value}</li>)}</ul>:<p>{fa?"در این مرحله تغییری در وضعیت نمایش‌داده‌شده مشاهده نشد.":"No change in the displayed state at this step."}</p>}</section>;
}
