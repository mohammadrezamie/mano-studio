import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {createRecoveryCopy,readRecoveryCopy,changeRecoveryCopy,recoveryBytes,sameRecoverySource} from "./source-recovery-copy.js";
import type {RecoveryKind,RecoveryDraft,RecoveryRead,RecoveryChange} from "./source-recovery-copy.js";
import "./source-recovery-copy.css";
type Action="save"|"restore"|"discard";
type Pending<M extends string|number>={action:Action;observed:string|null;draft:RecoveryDraft<M>};
type Props<M extends string|number>={kind:RecoveryKind;lang:"en"|"fa";active:boolean;disabled:boolean;overLimit:boolean;draft:RecoveryDraft<M>;modes:readonly M[];onRestore:(draft:RecoveryDraft<M>)=>void};
const unavailable={status:"unavailable",raw:null,copy:null} as const;
export function SourceRecoveryCopy<M extends string|number>({kind,lang,active,disabled,overLimit,draft,modes,onRestore}:Props<M>){
 const fa=lang==="fa",id="recovery-copy-"+kind;
 const [view,setView]=useState<RecoveryRead<M>>({status:"missing",raw:null,copy:null});
 const [pending,setPending]=useState<Pending<M>|null>(null),[message,setMessage]=useState("");
 const trigger=useRef<HTMLButtonElement|null>(null),summaryRef=useRef<HTMLElement|null>(null),restoreFocus=useRef(false);
 const storedBytes=useMemo(()=>view.copy?recoveryBytes(view.copy.source):0,[view.copy]);
 useLayoutEffect(()=>{if(!pending&&restoreFocus.current){restoreFocus.current=false;const target=trigger.current;if(target?.isConnected&&!target.disabled)target.focus();else summaryRef.current?.focus();}},[pending]);
 function read():RecoveryRead<M>{try{return readRecoveryCopy(window.localStorage,kind,modes);}catch{return unavailable;}}
 function refresh(){const next=read();setView(next);return next;}
 function reset(){setPending(null);setMessage("");}
 useEffect(()=>{if(!active||disabled)reset();},[active,disabled]);
 function feedback(result:RecoveryChange){
  if(result==="conflict")setMessage(fa?"نسخه بازیابی از زمان بررسی تغییر کرده است؛ دوباره آن را بررسی کنید.":"The recovery copy changed since review; review it again.");
  else if(result==="invalid")setMessage(fa?"نسخه یا متن نامعتبر است؛ هیچ داده‌ای جایگزین نشد.":"Invalid recovery copy or source; nothing was replaced.");
  else if(result==="unavailable")setMessage(fa?"ذخیره‌سازی محلی قابل‌استفاده نیست. از ذخیره فایل استفاده کنید.":"Local storage is unavailable. Use Save source instead.");
 }
 function request(action:Action,button:HTMLButtonElement){
  if(!active||disabled)return;
  trigger.current=button;
  const observed=refresh();
  if(observed.status==="unavailable"){feedback("unavailable");return;}
  if(action==="save"&&(overLimit||observed.status==="invalid")){feedback("invalid");return;}
  if(action==="restore"&&!observed.copy||action==="discard"&&observed.raw===null)return;
  setMessage("");setPending({action,observed:observed.raw,draft:{...draft}});
 }
 function cancel(){restoreFocus.current=true;setPending(null);}
 function confirm(){
  if(!pending||!active||disabled)return;
  const p=pending;restoreFocus.current=true;setPending(null);
  const observed=refresh();
  if(observed.status==="unavailable"){feedback("unavailable");return;}
  if(observed.raw!==p.observed||p.action!=="discard"&&!sameRecoverySource(p.draft,draft)){feedback("conflict");return;}
  if(p.action==="restore"){
   if(!observed.copy){feedback("invalid");return;}
   // Existing workspace invalidation owns result/trace cancellation.
   onRestore(observed.copy);
   setMessage(fa?"متن، حالت و نام فایل بازیابی شد؛ برای نتیجه جدید دوباره اجرا کنید.":"Source, mode and filename restored. Run again for a new result.");
   return;
  }
  let result:RecoveryChange;
  try{
   const next=p.action==="save"?createRecoveryCopy(kind,p.draft,modes,Date.now()):null;
   if(p.action==="save"&&!next){feedback("invalid");return;}
   result=changeRecoveryCopy(window.localStorage,kind,modes,p.observed,next);
  }catch{result="unavailable";}
  refresh();
  if(result==="ok")setMessage(p.action==="save"?(fa?"نسخه بازیابی محلی ذخیره شد.":"Local recovery copy saved."):(fa?"نسخه بازیابی حذف شد؛ متن فعال دست‌نخورده است.":"Recovery copy removed; the active source is unchanged."));
  else feedback(result);
 }
 return <details className="sourceRecoveryCopy" data-testid={id} onToggle={e=>{reset();if(e.currentTarget.open)refresh();}}>
  <summary ref={summaryRef}>{fa?"نسخه بازیابی پس از بستن برنامه":"Recovery across app restarts"}</summary>
  <div className="sourceRecoveryBody">
   <p className="hint">{fa?"با انتخاب شما، یک نسخه از متن و حالت فعلی فقط در حافظه محلی همین پروفایل نگه داشته می‌شود. بازیابی خودکار نیست؛ پاک‌سازی داده‌های برنامه ممکن است آن را حذف کند. جایگزین ذخیره فایل نیست.":"Keep one explicit copy of your source and mode in this local profile. Restore is never automatic; clearing app data may remove it. This is not a substitute for saving a file."}</p>
   {view.status==="ready"&&view.copy?<div className="sourceRecoveryStored" data-testid={id+"-stored"}>
    <div><strong>{fa?"نسخه موجود":"Stored copy"}</strong><time dir="ltr" dateTime={new Date(view.copy.savedAt).toISOString()}>{new Date(view.copy.savedAt).toLocaleString(lang==="fa"?"fa-IR":"en")}</time></div>
    <div><bdi>{view.copy.sourceName||(fa?"بدون نام":"Untitled")}</bdi><span dir="ltr">{view.copy.mode} · {storedBytes.toLocaleString("en")} B</span></div>
    <span className="hint" data-testid={id+"-match"}>{sameRecoverySource(view.copy,draft)?(fa?"مطابق متن فعال":"Matches active source"):(fa?"متفاوت از متن فعال":"Different from active source")}</span>
    <pre dir="ltr" aria-label={fa?"پیش‌نمایش متن بازیابی":"Recovery source preview"}>{view.copy.source.slice(0,400)|| (fa?"متن خالی":"Empty source")}{view.copy.source.length>400?"…":""}</pre>
   </div>:<p data-testid={id+"-state"} className="hint">{view.status==="missing"?(fa?"نسخه بازیابی موجود نیست.":"No recovery copy yet."):view.status==="invalid"?(fa?"نسخه ذخیره‌شده قابل خواندن نیست؛ پیش از ایجاد نسخه جدید، حذف آن را تأیید کنید.":"Stored copy is unreadable. Confirm its removal before creating a new copy."):(fa?"حافظه محلی در دسترس نیست.":"Local storage is unavailable.")}</p>}
   <div className="sourceRecoveryActions">
    <button type="button" data-testid={id+"-save"} disabled={disabled||overLimit||view.status==="invalid"||view.status==="unavailable"||!!pending} onClick={e=>request("save",e.currentTarget)}>{view.copy?(fa?"به‌روزرسانی نسخه":"Update recovery copy"):(fa?"نگهداری نسخه":"Keep recovery copy")}</button>
    <button type="button" data-testid={id+"-restore"} disabled={disabled||!view.copy||!!pending} onClick={e=>request("restore",e.currentTarget)}>{fa?"بازیابی متن":"Restore source"}</button>
    <button type="button" data-testid={id+"-refresh"} disabled={disabled||!!pending} onClick={()=>{setMessage("");refresh();}}>{fa?"بررسی مجدد":"Refresh"}</button>
    <button type="button" data-testid={id+"-discard"} disabled={disabled||view.raw===null||!!pending} onClick={e=>request("discard",e.currentTarget)}>{fa?"حذف نسخه":"Remove copy"}</button>
   </div>
   {pending&&<div className="rtlReplacePrompt" role="group" data-testid={id+"-confirm-group"} aria-label={fa?"تأیید نسخه بازیابی":"Confirm recovery action"} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();cancel();}}}>
    <p>{pending.action==="restore"?(fa?"متن و حالت فعال با نسخه محلی جایگزین می‌شوند و نتیجه قبلی پاک می‌شود.":"Replace the active source and mode with the local copy? The old result will be cleared."):pending.action==="discard"?(fa?"فقط نسخه بازیابی حذف می‌شود، نه فایل اصلی یا متن فعال.":"Remove only the local copy, not the original file or active source."):(fa?"متن فعلی به‌عنوان تنها نسخه بازیابی این ویرایشگر نگه داشته می‌شود.":"Keep the current source as this editor's single recovery copy?")}</p>
    <button type="button" autoFocus data-testid={id+"-cancel"} onClick={cancel}>{fa?"انصراف":"Cancel"}</button>
    <button type="button" className="primary" data-testid={id+"-confirm"} onClick={confirm}>{fa?"تأیید":"Confirm"}</button>
   </div>}
   {message&&<p role="status" data-testid={id+"-message"}>{message}</p>}
  </div>
 </details>;
}
