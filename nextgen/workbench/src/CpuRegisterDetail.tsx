import {useState} from "react";

type State={ar:number;dr:number;ir:number;ac:number;pc:number;sc:number;i:boolean;e:boolean;running:boolean;fgi:boolean;fgo:boolean;ien:boolean;input:number;output:number;r?:boolean;tr?:number};
const fields=[
 ["PC","pc",12],["AR","ar",12],["IR","ir",16],["DR","dr",16],["AC","ac",16],["SC","sc",4],
 ["E","e",1],["I","i",1],["S","running",1],["FGI","fgi",1],["FGO","fgo",1],["IEN","ien",1],
 ["INPR","input",8],["OUTR","output",8],["R","r",1],["TR","tr",16]
] as const;
type Field=typeof fields[number][1];
const hex=(n:number,width:number)=>n.toString(16).toUpperCase().padStart(Math.ceil(width/4),"0");

export function CpuRegisterDetail({lang,current,previous}:{lang:"en"|"fa";current:State;previous:State|null}){
 const fa=lang==="fa",[selected,setSelected]=useState<Field>("ac");
 const [name,key,width]=fields.find(f=>f[1]===selected)??fields[4];
 const flag=width===1;
 const decode=(value:unknown):number=>flag?(typeof value==="boolean"?Number(value):NaN):(typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<2**width?value:NaN);
 const now=decode(current[key]),before=previous===null?null:decode(previous[key]);
 const available=Number.isFinite(now)&&(before===null||Number.isFinite(before));
 const changed=available&&before!==null?now^before:0;
 const signed=width>1&&now>=2**(width-1)?now-2**width:now;
 const changedCount=changed.toString(2).split("1").length-1;
 const comparison=before===null
  ?(fa?"تصویر اولیه؛ چرخه قبلی وجود ندارد.":"Initial snapshot; no preceding clock.")
  :(fa?"مقدار قبلی (هگز): ":"Previous value (hex): ")+hex(before,width)+
    (changedCount===0?(fa?" · بدون تغییر":" · unchanged"):(fa?" · بیت‌های تغییرکرده: ":" · changed bits: ")+changedCount);
 return <details className="cpuRegisterDetail" data-testid="cpu-register-detail">
  <summary>{fa?"بررسی بیت‌های ثبات و پرچم‌ها":"Inspect register and flag bits"}</summary>
  <label><span>{fa?"ثبات یا پرچم":"Register or flag"}</span><select data-testid="cpu-register-select" dir="ltr" value={selected} onChange={event=>setSelected(event.target.value as Field)}>{fields.map(([label,field,bits])=><option key={field} value={field}>{label} · {bits} bit</option>)}</select></label>
  {!available?<p role="status">{fa?"مقدار معتبر در رد اجرا موجود نیست.":"Valid trace value unavailable."}</p>:<>
   <div className="cpuBitValues" dir="ltr">
    <strong data-testid="cpu-register-hex">{name} = {hex(now,width)}</strong>
    <span data-testid="cpu-register-dec">{now} ({fa?"بدون علامت":"unsigned"})</span>
    {width>1&&<span data-testid="cpu-register-signed">{signed} ({fa?"علامت‌دار":"signed"})</span>}
   </div>
   <div className="cpuBitGrid" dir="ltr" data-testid="cpu-register-bits">
    {Array.from({length:width},(_,i)=>width-1-i).map(bit=>{
     const value=(now>>bit)&1,old=before===null?null:(before>>bit)&1,different=old!==null&&old!==value;
     return <div key={bit} data-bit={bit} data-changed={different?"true":"false"} className={different?"cpuBitChanged":""} aria-label={fa?"بیت "+bit+": "+value+(different?"، قبلی "+old:""):"Bit "+bit+": "+value+(different?", previous "+old:"")}>
      <small>{bit}</small><strong>{value}</strong>{different&&<small>{old}→{value}</small>}
     </div>;
    })}
   </div>
   <p className="hint" data-testid="cpu-register-comparison">{comparison}</p>
   <p className="hint">{fa?"نمایش علامت‌دار فقط تفسیر مکمل دو از الگوی بیت است. مقایسه همیشه با چرخه قبل در رد ثبت‌شده است، نه آخرین چرخه‌ای که مشاهده کردید.":"Signed is only a two's-complement interpretation of the bit pattern. Comparison is always with the preceding recorded clock, not the last viewed clock."}</p>
  </>}
 </details>;
}
