import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {DraftRecoveryProblem,ReplaceRecoveryResult} from "./sessionDraft";

export function SourceRecoveryNotice({kind,lang,problem,desktopBlocked=false,active,replacementBlocked,prepareReplacement,onReplaced}:{
 kind:"rtl"|"asm"|"cpu"|"circuit"|"flip"|"register"|"microprogram"|"cpu-dma"|"architecture"|"module-authoring";lang:"en"|"fa";problem:DraftRecoveryProblem;desktopBlocked?:boolean;
 active:boolean;replacementBlocked:boolean;prepareReplacement:()=>()=>ReplaceRecoveryResult;onReplaced:()=>void;
}){
 const [confirming,setConfirming]=useState(false),[failure,setFailure]=useState<Exclude<ReplaceRecoveryResult,"saved">|null>(null);
 const replace=useRef<HTMLButtonElement>(null),keep=useRef<HTMLButtonElement>(null);
 const action=useRef<(()=>ReplaceRecoveryResult)|null>(null),returnFocus=useRef(false);
 const blocked=!active||replacementBlocked||desktopBlocked;
 useEffect(()=>{if(blocked){setConfirming(false);setFailure(null);action.current=null;returnFocus.current=false;}},[blocked]);
 useLayoutEffect(()=>{
  if(blocked)return;
  if(confirming)keep.current?.focus();
  else if(returnFocus.current)replace.current?.focus();
  returnFocus.current=false;
 },[confirming,blocked]);
 if(!problem&&!desktopBlocked)return null;
 const fa=lang==="fa",lab=kind!=="rtl"&&kind!=="asm"&&kind!=="cpu";
 const id=kind==="architecture"?"arch-recovery-problem":kind==="module-authoring"?"module-authoring-recovery":(lab?"lab-recovery-":"source-recovery-")+kind;
 const unreadable=lab?(fa
  ?"نسخهٔ بازیابی قبلی خوانده نشد و بدون تغییر مانده است. ورودی‌های فعلی خودکار ذخیره نمی‌شوند مگر اینکه نسخهٔ قبلی را جایگزین کنید."
  :"The previous recovery copy could not be restored and is unchanged. Current inputs will not be saved to tab recovery unless you replace that copy."):fa
  ?"نسخهٔ بازیابی قبلی این زبانه خوانده نشد. نمونه به‌جای آن نمایش داده شده و نسخهٔ قبلی دست‌نخورده است. تا آن را جایگزین نکنید، تغییرات جدید خودکار ذخیره نمی‌شوند؛ از «ذخیرهٔ ورودی» هم می‌توانید استفاده کنید."
  :"The previous tab recovery copy could not be read. An example was shown instead and the old copy is unchanged. New edits are not saved to tab recovery unless you replace that copy; you can also use Save source.";
 const limit=fa
  ?"سقف تبدیل یا اجرا، ذخیرهٔ فایل و بازیابی پیش‌نویس ۱ مِبی‌بایت است. متن دست‌نخورده مانده؛ پیش از بستن برنامه آن را کپی کنید یا به بخش‌های کوچک‌تر تقسیم کنید."
  :"Translation or execution, saving, and draft recovery are limited to 1 MiB. Copy the text before closing, or split it into smaller files.";
 const text=problem==="unreadable"
  ? unreadable+(desktopBlocked?" "+limit:"")
  : desktopBlocked ? limit
  : problem==="limit"
  ? fa
   ? "متن از سقف ۱ مِبی‌بایت برای بازیابی بیشتر است. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "Draft recovery is limited to 1 MiB. Copy the text somewhere safe before reloading or closing."
  : fa
   ? "برنامه نتوانست نسخهٔ بازیابی این متن را نگه دارد. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "This tab could not keep a recovery copy. Copy the text somewhere safe before reloading or closing.";
 const failureText=lab&&failure==="changed"
  ?fa?"ورودی‌ها یا نسخهٔ قبلی در زمان بررسی تغییر کرد. چیزی جایگزین نشد.":"The inputs or previous copy changed during review. Nothing was replaced."
  :lab&&failure==="unavailable"
  ?fa?"ذخیره ممکن نشد. ورودی‌های فعلی و نسخهٔ قبلی دست‌نخورده‌اند.":"The copy could not be saved. Both the current inputs and the previous copy are unchanged."
  :failure==="changed"
  ? fa?"متن یا نسخهٔ قبلی در زمان بررسی تغییر کرد. چیزی جایگزین نشد.":"The source or previous copy changed during review. Nothing was replaced."
  : failure==="limit"
  ? fa?"متن برای بازیابی بیش از حد بزرگ است. نسخهٔ قبلی دست‌نخورده است.":"The source exceeds the recovery limit. The previous copy is unchanged."
  : fa?"ذخیره ممکن نشد. متن فعال و نسخهٔ قبلی دست‌نخورده‌اند.":"The copy could not be saved. The active source and previous copy are unchanged.";
 function cancel(){returnFocus.current=true;action.current=null;setConfirming(false);}
 function confirm(){
  if(blocked||!action.current)return;
  const result=action.current();
  if(result==="saved"){action.current=null;setConfirming(false);onReplaced();return;}
  setFailure(result);cancel();
 }
 return <>
  <p className="hint" role="status" id={id} data-testid={id}>{text}</p>
  {problem==="unreadable"&&<div className="sourceRecoveryActions">
   {!confirming?<button type="button" ref={replace} data-testid={id+"-replace"} aria-describedby={id} disabled={blocked}
    onClick={()=>{action.current=prepareReplacement();setFailure(null);setConfirming(true);}}>
    {fa?"جایگزینی نسخهٔ بازیابی این زبانه":"Replace this tab’s recovery copy"}
   </button>:<div className="rtlReplacePrompt" role="group" aria-label={fa?"تأیید جایگزینی نسخهٔ بازیابی زبانه":"Confirm tab recovery replacement"} onKeyDown={event=>{
    if(event.key==="Escape"&&!event.nativeEvent.isComposing){event.preventDefault();event.stopPropagation();cancel();}
   }}>
    <p>{lab?(fa?"نسخهٔ بازیابی قبلی با ورودی‌های فعلی جایگزین شود؟ فایل‌های ذخیره‌شده تغییر نمی‌کنند.":"Replace the previous tab checkpoint with the current inputs? Saved files are not changed."):fa?"نسخهٔ بازیابی قبلی با متن فعلی جایگزین می‌شود. هیچ فایل یا نسخهٔ بازیابی دستی تغییر نمی‌کند.":"Replace the previous tab checkpoint with the current source? Saved files and explicit recovery copies are not changed."}</p>
    <button type="button" ref={keep} data-testid={id+"-cancel"} onClick={cancel}>{fa?"حفظ نسخهٔ قبلی":"Keep previous copy"}</button>
    <button type="button" data-testid={id+"-confirm"} disabled={blocked} onClick={confirm}>{fa?"جایگزینی نسخه":"Replace copy"}</button>
   </div>}
   {failure&&<p role="status" data-testid={id+"-failure"}>{failureText}</p>}
  </div>}
 </>;
}
