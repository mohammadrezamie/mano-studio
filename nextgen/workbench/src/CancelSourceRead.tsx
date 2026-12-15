import type {RefObject} from "react";
import {X} from "lucide-react";

export function sourceReadCancelled(lang:"en"|"fa"):string{
 return lang==="fa"?"خواندن فایل لغو شد؛ متن فعلی تغییر نکرد.":"File read cancelled; current source unchanged.";
}

export function restoreSourceReadFocus(cancel:HTMLButtonElement|null,picker:HTMLButtonElement|null){
 // Only the disappearing control owns recovery; leave focus moved by the user alone.
 if(cancel&&picker&&cancel.ownerDocument.activeElement===cancel)picker.focus({preventScroll:true});
}

export function CancelSourceRead({scope,lang,onCancel,buttonRef,testId}:{scope:"rtl"|"reverse"|"cpu"|"micro"|"cpu-dma";testId?:string;lang:"en"|"fa";onCancel:()=>void;buttonRef:RefObject<HTMLButtonElement|null>}){
 return <button ref={buttonRef} type="button" data-testid={testId??scope+"-cancel-source-read"} onClick={onCancel} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onCancel();}
 }}><X size={15} aria-hidden="true"/>{lang==="fa"?"لغو خواندن فایل":"Cancel file read"}</button>;
}
