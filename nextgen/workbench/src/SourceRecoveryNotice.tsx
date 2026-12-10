import type {DraftRecoveryProblem} from "./sessionDraft";

export function SourceRecoveryNotice({kind,lang,problem,fileBlocked=false}:{
 kind:"rtl"|"asm"|"cpu";lang:"en"|"fa";problem:DraftRecoveryProblem;fileBlocked?:boolean;
}){
 if(!problem&&!fileBlocked)return null;
 const text=fileBlocked
  ? lang==="fa"
   ? "ذخیرهٔ فایل و بازیابی پیش‌نویس تا ۱ مِبی‌بایت پشتیبانی می‌شوند. پیش از بستن برنامه متن را کپی کنید، یا برای ذخیره آن را به بخش‌های کوچک‌تر تقسیم کنید."
   : "Saving and draft recovery are limited to 1 MiB. Copy the text before closing, or split it into smaller files."
  : problem==="limit"
  ? lang==="fa"
   ? "متن از سقف ۱ مِبی‌بایت برای بازیابی بیشتر است. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "Draft recovery is limited to 1 MiB. Copy the text somewhere safe before reloading or closing."
  : lang==="fa"
   ? "برنامه نتوانست نسخهٔ بازیابی این متن را نگه دارد. پیش از بارگذاری دوباره یا بستن برنامه، یک نسخه از متن را نگه دارید."
   : "This tab could not keep a recovery copy. Copy the text somewhere safe before reloading or closing.";
 const id="source-recovery-"+kind;
 return <p className="hint" role="status" id={id} data-testid={id}>{text}</p>;
}
