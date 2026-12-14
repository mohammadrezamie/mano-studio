import {useLayoutEffect,useRef,useState} from "react";
import {Copy} from "lucide-react";
import {beginClipboardWrite,clipboardWaitMessage,useClipboardWritePending} from "./clipboard-write";
import "./translation-copy.css";

type CopyState="idle"|"pending"|"copied"|"manual";
/** One explicit user action; no clipboard reads, background writes or raw-output fallback. */
export function CopyTranslation({id,lang,active,content,disabled,annotated}:{id:"rtl"|"reverse"|"shift"|"mask"|"division"|"multiply";lang:"en"|"fa";active:boolean;content:string;disabled:boolean;annotated:boolean}){
 const fa=lang==="fa";
 const [state,setState]=useState<CopyState>("idle");
 const generation=useRef(0);
 const clipboardPending=useClipboardWritePending();
 useLayoutEffect(()=>{
  generation.current++;
  setState("idle");
  return ()=>{generation.current++;};
 },[content,active,disabled]);
 async function copy(){
  if(!active||disabled)return;
  const write=beginClipboardWrite(content);
  if(!write)return;
  const request=++generation.current;
  setState("pending");
  const success=await write;
  if(request===generation.current)setState(success?"copied":"manual");
 }
 const label=annotated?(fa?"کپی خروجی همراه توضیحات":"Copy output with notes"):(fa?"کپی خروجی":"Copy output");
 const message=state==="pending"?(fa?"در حال کپی…":"Copying…"):clipboardPending?clipboardWaitMessage(lang):state==="copied"?(fa?"خروجی کپی شد.":"Output copied."):state==="manual"?(fa?"دسترسی به کلیپ‌بورد ممکن نیست. متن کامل زیر را انتخاب و کپی کنید.":"Clipboard unavailable. Select and copy the complete text below."):"";
 return <section className="translationCopy" aria-label={label}>
  <div className="translationCopyActions"><button type="button" data-testid={id+"-copy-output"} disabled={!active||disabled} aria-disabled={clipboardPending||undefined} onClick={()=>void copy()}><Copy size={16} aria-hidden="true"/>{label}</button><span className="hint" role="status" data-testid={id+"-copy-status"}>{message}</span></div>
  {state==="manual"&&!clipboardPending&&active&&!disabled&&<label className="translationCopyFallback"><span>{fa?"متن کامل خروجی برای کپی دستی":"Complete output for manual copy"}</span><textarea dir="ltr" spellCheck={false} readOnly data-testid={id+"-copy-fallback"} value={content} onFocus={e=>e.currentTarget.select()}/></label>}
 </section>;
}
