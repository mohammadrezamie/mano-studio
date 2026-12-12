import type {DraftRecoveryProblem} from "./sessionDraft";

export function SourceRecoveryNotice({kind,lang,problem,desktopBlocked=false}:{
 kind:"rtl"|"asm"|"cpu";lang:"en"|"fa";problem:DraftRecoveryProblem;desktopBlocked?:boolean;
}){
 if(!problem&&!desktopBlocked)return null;
 const text=desktopBlocked
  ? lang==="fa"
   ? "سقف تبدیل یا اجرا، ذخیرهٔ فایل و بازیابی پیش‌نویس ۱ مِبی‌بایت است. متن دست‌نخورده مانده؛ پیش از بستن برنامه آن را کپی کنید یا به بخش‌های کوچک‌تر تقسیم کنید."
   : "Translation or execution, saving, and draft recovery are limited to 1 MiB. Copy the text before closing, or split it into smaller files."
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
