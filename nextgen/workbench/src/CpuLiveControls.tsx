import {useState} from "react";
import {parseTraceAddress} from "./trace-navigation.js";
export type InitialConfig={ac:number;e:boolean;input:number;fgi:boolean;fgo:boolean;interrupt_service?:boolean};
export type LiveCursor={session:number;revision:number};
export type LiveWatch={address:number;mode:"read"|"write"|"both"};
export type DeviceAction={kind:"input";byte:number}|{kind:"acknowledge_output"};
type DeviceRegisters={sc:number;running:boolean;fgi:boolean;fgo:boolean;input:number;output:number};
function hexValue(text:string,digits:number):number|null{
 const value=text.trim();
 return new RegExp("^[0-9a-f]{1,"+digits+"}$","i").test(value)?Number.parseInt(value,16):null;
}
export function CpuLiveControls({lang,blocked,cursor,stop,index,count,budget,registers,onStart,onAdvance,onDevice,onEnd,onLatest}:{lang:"en"|"fa";blocked:boolean;cursor:LiveCursor|null;stop:string|null;index:number;count:number;budget:number;registers:DeviceRegisters|null;onStart:(config:InitialConfig)=>void;onAdvance:(budget:number,breakpoint:number|null,boundary:boolean,watch:LiveWatch|null)=>void;onDevice:(action:DeviceAction)=>void;onEnd:()=>void;onLatest:()=>void}){
 const fa=lang==="fa";
 const [ac,setAc]=useState("0000"),[input,setInput]=useState("00"),[e,setE]=useState(false),[fgi,setFgi]=useState(false),[fgo,setFgo]=useState(true),[breakAt,setBreakAt]=useState("");
 const [interruptService,setInterruptService]=useState(false);
 const [watchAt,setWatchAt]=useState(""),[watchMode,setWatchMode]=useState<LiveWatch["mode"]>("both"),[deviceByte,setDeviceByte]=useState("00");
 const watchAddress=parseTraceAddress(watchAt),invalidWatch=!!watchAt.trim()&&watchAddress===null,deviceValue=hexValue(deviceByte,2);
 const acValue=hexValue(ac,4),inputValue=hexValue(input,2),breakpoint=parseTraceAddress(breakAt);
 const invalidBreak=!!breakAt.trim()&&breakpoint===null;
 const atLatest=index===count,canAdvance=!!cursor&&["READY","PAUSED","INSTRUCTION","BREAKPOINT","WATCHPOINT","INTERRUPT_COMPLETE"].includes(stop??"")&&atLatest&&!blocked;
 const canDevice=canAdvance&&registers?.sc===0&&registers.running;
 return <details className="cpuTraceDebugger" data-testid="cpu-live-controls">
  <summary>{fa?"اجرای زنده و توقف پیش از دستور":"Live execution & pre-fetch breakpoint"}</summary>
  <p className="hint">{fa?"نشست واقعی در موتور بومی؛ حداکثر ۴۰۹۶ سیکل. مقدارهای اولیه فقط هنگام شروع نشست اعمال می‌شوند. مرور تاریخچه وضعیت زنده را تغییر نمی‌دهد.":"Real native session; maximum 4,096 clocks. Initial values apply only when starting a session. Reviewing history does not change live state."}</p>
  <div className="cpuDebugControls">
   <label>AC (HEX)<input data-testid="cpu-live-ac" dir="ltr" value={ac} onChange={event=>setAc(event.target.value)} aria-invalid={acValue===null} disabled={blocked}/></label>
   <label>INPR (HEX)<input data-testid="cpu-live-input" dir="ltr" value={input} onChange={event=>setInput(event.target.value)} aria-invalid={inputValue===null} disabled={blocked}/></label>
   <label><input type="checkbox" checked={e} onChange={event=>setE(event.target.checked)} disabled={blocked} data-testid="cpu-live-e"/> E</label>
   <label><input type="checkbox" checked={fgi} onChange={event=>setFgi(event.target.checked)} disabled={blocked} data-testid="cpu-live-fgi"/> FGI</label>
   <label><input type="checkbox" checked={fgo} onChange={event=>setFgo(event.target.checked)} disabled={blocked} data-testid="cpu-live-fgo"/> FGO</label>
   <label><input type="checkbox" checked={interruptService} onChange={event=>setInterruptService(event.target.checked)} disabled={blocked} data-testid="cpu-live-interrupt"/> {fa?"چرخه وقفه مانو":"Mano interrupt cycles"}</label>
   <button className="primary" data-testid="cpu-live-start" disabled={blocked||acValue===null||inputValue===null} onClick={()=>{if(acValue!==null&&inputValue!==null)onStart({ac:acValue,e,input:inputValue,fgi,fgo,...(interruptService?{interrupt_service:true}:{})});}}>{fa?"شروع نشست جدید":"Start new session"}</button>
  </div>
  <p className="hint">{fa?"در حالت وقفه، R با پرچم‌های پیش از لبه ساعت در T3 به بعد ثبت می‌شود. در RT0 تا RT2 آدرس بازگشت در M[000] ذخیره و PC به 001 منتقل می‌شود. برنامه باید روتین سرویس خودش را داشته باشد.":"Interrupt mode samples pre-edge flags at T3 and later. RT0–RT2 save the return address at M[000] and transfer PC to 001. Your program must provide its own service routine."}</p>
  {(acValue===null||inputValue===null)&&<p role="status">{fa?"AC حداکثر ۴ رقم هگز و INPR حداکثر ۲ رقم هگز است.":"AC accepts up to four hex digits; INPR up to two."}</p>}
  {cursor&&<>
   <div className="cpuDebugControls">
    <label>{fa?"آدرس توقف پیش از واکشی":"Stop before fetch (hex)"}<input data-testid="cpu-live-break" dir="ltr" value={breakAt} onChange={event=>setBreakAt(event.target.value)} aria-invalid={invalidBreak} disabled={blocked} placeholder="100"/></label>
    <button data-testid="cpu-live-clock" disabled={!canAdvance} onClick={()=>onAdvance(1,null,false,null)}>{fa?"اجرای یک سیکل":"Execute one clock"}</button>
    <button data-testid="cpu-live-instruction" disabled={!canAdvance} onClick={()=>onAdvance(7,null,true,null)}>{fa?"اجرای یک دستور یا چرخه وقفه":"Execute one instruction / interrupt cycle"}</button>
    <button data-testid="cpu-live-continue" disabled={!canAdvance||invalidBreak||invalidWatch} onClick={()=>onAdvance(budget,breakpoint,false,watchAddress===null?null:{address:watchAddress,mode:watchMode})}>{fa?"ادامه اجرا":"Continue execution"} ({budget})</button>
    <button data-testid="cpu-live-end" disabled={blocked} onClick={onEnd}>{fa?"پایان نشست":"End session"}</button>
   </div>
   <div className="cpuDebugControls">
    <label>{fa?"توقف زنده دسترسی داده (هگز)":"Live data watch (hex)"}<input data-testid="cpu-live-watch" dir="ltr" value={watchAt} onChange={event=>setWatchAt(event.target.value)} aria-invalid={invalidWatch} disabled={blocked} placeholder="300"/></label>
    <label>{fa?"نوع دسترسی":"Access type"}<select data-testid="cpu-live-watch-mode" value={watchMode} onChange={event=>setWatchMode(event.target.value as LiveWatch["mode"])} disabled={blocked}><option value="both">{fa?"خواندن و نوشتن":"Read and write"}</option><option value="read">{fa?"خواندن":"Read"}</option><option value="write">{fa?"نوشتن":"Write"}</option></select></label>
   </div>
   {invalidWatch&&<p role="status">{fa?"آدرس پایش باید بین 000 و FFF باشد.":"Watch address must be 000–FFF."}</p>}
   {stop==="WATCHPOINT"&&<p className="hint" data-testid="cpu-live-watch-stop">{fa?"سیکل دسترسی انجام شده است؛ ادامه از سیکل بعدی است.":"The matching access has executed; resume from the next clock."}</p>}
   <h3>{fa?"تعامل دستگاه در مرز دستور":"Device interaction at instruction boundary"}</h3>
   <div className="cpuDebugControls">
    <label>{fa?"بایت ورودی (هگز)":"Input byte (hex)"}<input data-testid="cpu-device-byte" dir="ltr" value={deviceByte} onChange={event=>setDeviceByte(event.target.value)} aria-invalid={deviceValue===null} disabled={blocked}/></label>
    <button data-testid="cpu-device-input" disabled={!canDevice||registers?.fgi!==false||deviceValue===null} onClick={()=>deviceValue!==null&&onDevice({kind:"input",byte:deviceValue})}>{fa?"ارسال ورودی":"Send input"}</button>
    <button data-testid="cpu-device-ack" disabled={!canDevice||registers?.fgo!==false} onClick={()=>onDevice({kind:"acknowledge_output"})}>{fa?"خواندن و تأیید خروجی":"Read & acknowledge output"}</button>
   </div>
   <p className="hint">{fa?"بایت خوانده‌نشده جایگزین نمی‌شود. تأیید خروجی پرچم FGO را آماده می‌کند. رخداد دستگاه ساعت پردازنده نیست.":"Unread input cannot be overwritten. Output acknowledgment sets FGO ready. A device event is not a CPU clock."}</p>
   {invalidBreak&&<p role="status">{fa?"آدرس توقف باید بین 000 و FFF باشد.":"Breakpoint must be 000–FFF."}</p>}
   <p data-testid="cpu-live-status" role="status" dir={fa?"rtl":"ltr"}>{fa?"سیکل‌های ثبت‌شده نشست: ":"Session recorded clocks: "}{count} / 4096</p>
   {!atLatest&&<div className="cpuDebugControls"><p className="hint">{fa?"در تاریخچه هستید؛ برای اجرای بیشتر به آخر نشست برگردید.":"Viewing history; return to the latest snapshot to execute more."}</p><button data-testid="cpu-live-latest" onClick={onLatest}>{fa?"بازگشت به آخرین وضعیت":"Return to live endpoint"}</button></div>}
   {stop==="BREAKPOINT"&&<p className="hint">{fa?"توقف قبل از T0 است؛ ادامه از همین آدرس یک‌بار عبور می‌کند.":"Stopped before T0; Continue bypasses this address once."}</p>}
   <p className="hint">{fa?"اجرای تک‌مرحله‌ای توقف‌ها را نادیده می‌گیرد. ادامه پیش از واکشی آدرس یا پس از دسترسی داده/اشاره‌گر (نه واکشی دستور) یا در سقف هر بخش متوقف می‌شود.":"Single-step ignores both markers. Continue stops before a matching PC or after matching data/pointer access (not instruction fetch), or at the batch limit."}</p>
  </>}
 </details>;
}
