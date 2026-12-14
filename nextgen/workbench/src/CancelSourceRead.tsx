import {X} from "lucide-react";

export function sourceReadCancelled(lang:"en"|"fa"):string{
 return lang==="fa"?"خواندن فایل لغو شد؛ متن فعلی تغییر نکرد.":"File read cancelled; current source unchanged.";
}

export function CancelSourceRead({scope,lang,onCancel}:{scope:"rtl"|"reverse"|"cpu";lang:"en"|"fa";onCancel:()=>void}){
 return <button type="button" data-testid={scope+"-cancel-source-read"} onClick={onCancel} onKeyDown={event=>{
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onCancel();}
 }}><X size={15} aria-hidden="true"/>{lang==="fa"?"لغو خواندن فایل":"Cancel file read"}</button>;
}
