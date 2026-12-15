import {SourceRecoveryNotice} from "./SourceRecoveryNotice";
import type {ReplaceRecoveryResult} from "./sessionDraft";

export function LabDraftRecoveryNotice({lab,lang,unavailable,protectedCopy,active=true,onReplaced=()=>{}}:{
 lab:"circuit"|"flip"|"register"|"cpu-dma"|"microprogram";lang:"en"|"fa";unavailable:boolean;
 protectedCopy?:()=>()=>ReplaceRecoveryResult;active?:boolean;onReplaced?:()=>void;
}){
 if(protectedCopy)return <SourceRecoveryNotice kind={lab} lang={lang}
  problem="unreadable" active={active} replacementBlocked={false} prepareReplacement={protectedCopy} onReplaced={onReplaced}/>;
 if(!unavailable)return null;
 if(lab==="microprogram")return <p role="status" data-testid="lab-recovery-microprogram" className="hint">{lang==="fa"
  ?"نسخهٔ بازیابی ذخیره نشد. پیش از ترک آزمایشگاه، پروژه را ذخیره کنید."
  :"This tab could not keep a recovery copy. Save a project before leaving the lab."}</p>;
 if(lab==="cpu-dma")return <p className="hint" role="status" data-testid="lab-recovery-cpu-dma">{lang==="fa"
  ?"نسخهٔ بازیابی ذخیره نشد. قبل از ترک آزمایشگاه، ورودی‌ها را کپی کنید یا پروژهٔ معتبر را ذخیره کنید."
  :"Draft recovery is unavailable. Before leaving the lab, copy your inputs or save a valid project."}</p>;
 const text=lang==="fa"
  ? lab==="circuit"?"نسخهٔ بازیابی مدار ذخیره نشد. پیش از بارگذاری دوباره یا بستن برنامه، از مدار خروجی بگیرید.":"نسخهٔ بازیابی این آزمایش ذخیره نشد. برای حفظ ورودی‌های فعلی، این صفحه را باز نگه دارید."
  : lab==="circuit"?"This tab could not keep a recovery copy. Export the circuit before reloading or closing.":"This tab could not keep a recovery copy. Keep this tab open to retain your current inputs.";
 return <p className="hint" role="status" data-testid={"lab-recovery-"+lab}>{text}</p>;
}
