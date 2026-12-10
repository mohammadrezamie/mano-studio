import {useState} from "react";
import {parseTraceAddress} from "./trace-navigation.js";
export type InitialConfig={ac:number;e:boolean;input:number;fgi:boolean;fgo:boolean};
export type LiveCursor={session:number;revision:number};
function hexValue(text:string,digits:number):number|null{
 const value=text.trim();
 return new RegExp("^[0-9a-f]{1,"+digits+"}$","i").test(value)?Number.parseInt(value,16):null;
}
export function CpuLiveControls({lang,blocked,cursor,stop,index,count,budget,onStart,onAdvance,onEnd,onLatest}:{lang:"en"|"fa";blocked:boolean;cursor:LiveCursor|null;stop:string|null;index:number;count:number;budget:number;onStart:(config:InitialConfig)=>void;onAdvance:(budget:number,breakpoint:number|null,boundary:boolean)=>void;onEnd:()=>void;onLatest:()=>void}){
 const fa=lang==="fa";
 const [ac,setAc]=useState("0000"),[input,setInput]=useState("00"),[e,setE]=useState(false),[fgi,setFgi]=useState(false),[fgo,setFgo]=useState(true),[breakAt,setBreakAt]=useState("");
 const acValue=hexValue(ac,4),inputValue=hexValue(input,2),breakpoint=parseTraceAddress(breakAt);
 const invalidBreak=!!breakAt.trim()&&breakpoint===null;
 const atLatest=index===count,canAdvance=!!cursor&&["READY","PAUSED","INSTRUCTION","BREAKPOINT"].includes(stop??"")&&atLatest&&!blocked;
 return <details className="cpuTraceDebugger" data-testid="cpu-live-controls">
  <summary>{fa?"اجرای زنده و توقف پیش از دستور":"Live execution & pre-fetch breakpoint"}</summary>
  <p className="hint">{fa?"نشست واقعی در موتور بومی؛ حداکثر ۴۰۹۶ سیکل. مقدارهای اولیه فقط هنگام شروع نشست اعمال می‌شوند. مرور تاریخچه وضعیت زنده را تغییر نمی‌دهد.":"Real native session; maximum 4,096 clocks. Initial values apply only when starting a session. Reviewing history does not change live state."}</p>
  <div className="cpuDebugControls">
   <label>AC (HEX)<input data-testid="cpu-live-ac" dir="ltr" value={ac} onChange={event=>setAc(event.target.value)} aria-invalid={acValue===null} disabled={blocked}/></label>
   <label>INPR (HEX)<input data-testid="cpu-live-input" dir="ltr" value={input} onChange={event=>setInput(event.target.value)} aria-invalid={inputValue===null} disabled={blocked}/></label>
   <label><input type="checkbox" checked={e} onChange={event=>setE(event.target.checked)} disabled={blocked} data-testid="cpu-live-e"/> E</label>
   <label><input type="checkbox" checked={fgi} onChange={event=>setFgi(event.target.checked)} disabled={blocked} data-testid="cpu-live-fgi"/> FGI</label>
   <label><input type="checkbox" checked={fgo} onChange={event=>setFgo(event.target.checked)} disabled={blocked} data-testid="cpu-live-fgo"/> FGO</label>
   <button className="primary" data-testid="cpu-live-start" disabled={blocked||acValue===null||inputValue===null} onClick={()=>{if(acValue!==null&&inputValue!==null)onStart({ac:acValue,e,input:inputValue,fgi,fgo});}}>{fa?"شروع نشست جدید":"Start new session"}</button>
  </div>
  {(acValue===null||inputValue===null)&&<p role="status">{fa?"AC حداکثر ۴ رقم هگز و INPR حداکثر ۲ رقم هگز است.":"AC accepts up to four hex digits; INPR up to two."}</p>}
  {cursor&&<>
   <div className="cpuDebugControls">
    <label>{fa?"آدرس توقف پیش از واکشی":"Stop before fetch (hex)"}<input data-testid="cpu-live-break" dir="ltr" value={breakAt} onChange={event=>setBreakAt(event.target.value)} aria-invalid={invalidBreak} disabled={blocked} placeholder="100"/></label>
    <button data-testid="cpu-live-clock" disabled={!canAdvance} onClick={()=>onAdvance(1,null,false)}>{fa?"اجرای یک سیکل":"Execute one clock"}</button>
    <button data-testid="cpu-live-instruction" disabled={!canAdvance} onClick={()=>onAdvance(7,null,true)}>{fa?"اجرای یک دستور":"Execute one instruction"}</button>
    <button data-testid="cpu-live-continue" disabled={!canAdvance||invalidBreak} onClick={()=>onAdvance(budget,breakpoint,false)}>{fa?"ادامه اجرا":"Continue execution"} ({budget})</button>
    <button data-testid="cpu-live-end" disabled={blocked} onClick={onEnd}>{fa?"پایان نشست":"End session"}</button>
   </div>
   {invalidBreak&&<p role="status">{fa?"آدرس توقف باید بین 000 و FFF باشد.":"Breakpoint must be 000–FFF."}</p>}
   <p data-testid="cpu-live-status" role="status" dir={fa?"rtl":"ltr"}>{fa?"سیکل‌های ثبت‌شده نشست: ":"Session recorded clocks: "}{count} / 4096</p>
   {!atLatest&&<div className="cpuDebugControls"><p className="hint">{fa?"در تاریخچه هستید؛ برای اجرای بیشتر به آخر نشست برگردید.":"Viewing history; return to the latest snapshot to execute more."}</p><button data-testid="cpu-live-latest" onClick={onLatest}>{fa?"بازگشت به آخرین وضعیت":"Return to live endpoint"}</button></div>}
   {stop==="BREAKPOINT"&&<p className="hint">{fa?"توقف قبل از T0 است؛ ادامه از همین آدرس یک‌بار عبور می‌کند.":"Stopped before T0; Continue bypasses this address once."}</p>}
   <p className="hint">{fa?"تک‌مرحله‌ای بدون توقف آدرسی اجرا می‌شود. ادامه تا سقف هر بخش یا اولین توقف، هر کدام زودتر باشد.":"Single-step ignores the breakpoint. Continue runs until the batch limit or first stop, whichever comes first."}</p>
  </>}
 </details>;
}
