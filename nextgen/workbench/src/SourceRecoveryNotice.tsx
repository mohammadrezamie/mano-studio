import type {DraftRecoveryProblem} from "./sessionDraft";

export function SourceRecoveryNotice({kind,lang,problem}:{
 kind:"rtl"|"asm"|"cpu";lang:"en"|"fa";problem:DraftRecoveryProblem;
}){
 if(!problem)return null;
 const text=problem==="limit"
  ? lang==="fa"
   ? "متن از سقف ۱ مِبی‌بایت برای بازیابی بیشتر است. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "Draft recovery is limited to 1 MiB. Copy the text somewhere safe before reloading or closing."
  : lang==="fa"
   ? "برنامه نتوانست نسخهٔ بازیابی این متن را نگه دارد. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "This tab could not keep a recovery copy. Copy the text somewhere safe before reloading or closing.";
 return <p className="hint" role="status" data-testid={"source-recovery-"+kind}>{text}</p>;
}
