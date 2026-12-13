import {useEffect,useState} from "react";
import type {ReactNode} from "react";
import agreement from "./evergreen-review.txt?raw";
import {readAgreement,storeAgreement} from "./evergreen-agreement.js";
import "./evergreen-review.css";
type Lang="en"|"fa";
type Channel="stable"|"beta";
const privacy="https://aka.ms/privacy";
const whitepaper="https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen";
export function EvergreenNotice({lang}:{lang:Lang}){
 const fa=lang==="fa";
 return <section className="evergreenNotice" data-testid="evergreen-notice">
  <h2>{fa?"حریم خصوصی و WebView2":"WebView2 and privacy"}</h2>
  <p>{fa?"مانو استودیو از Microsoft Edge WebView2 استفاده می‌کند. این مؤلفه شامل Microsoft Defender SmartScreen است و اطلاعات کاربران را طبق بیانیه حریم خصوصی مایکروسافت و سند حریم خصوصی Edge جمع‌آوری و به مایکروسافت ارسال می‌کند. مؤلفه مایکروسافت ممکن است مستقل از مانو به‌روزرسانی شود. محیط‌های اصلی مانو به اینترنت نیاز ندارند.":"Mano Studio uses Microsoft Edge WebView2. It includes Microsoft Defender SmartScreen and collects and sends end-user information to Microsoft as described in Microsoft's Privacy Statement and Edge Privacy Whitepaper. The runtime may update independently of Mano Studio. Mano Studio's core workspaces operate locally."}</p>
  <small dir="ltr">{privacy}</small><small dir="ltr">{whitepaper}</small>
 </section>;
}
function saved(channel:Channel){try{return readAgreement(window.localStorage,channel,agreement);}catch{return false;}}
function initialLang():Lang{try{return localStorage.getItem("mano.lang")==="fa"?"fa":"en";}catch{return "en";}}
export function ReviewAgreementGate({channel,required,children}:{channel:Channel;required:boolean;children:ReactNode}){
 const [accepted,setAccepted]=useState(()=>required&&saved(channel));
 const [lang,setLang]=useState<Lang>(initialLang);
 const [declined,setDeclined]=useState(false),[error,setError]=useState(false);
 const fa=lang==="fa";
 useEffect(()=>{if(required&&!accepted){document.documentElement.lang=lang;document.documentElement.dir=fa?"rtl":"ltr";}},[required,accepted,lang,fa]);
 function accept(){
  try{if(storeAgreement(window.localStorage,channel,agreement)){setAccepted(true);return;}}catch{}
  setError(true);
 }
 if(!required||accepted)return <>{children}</>;
 return <main className="evergreenReview" dir={fa?"rtl":"ltr"} data-testid="evergreen-gate">
  <section className="evergreenReviewCard">
   <div className="evergreenReviewHead"><div><span className="eyebrow">MANO STUDIO · {channel.toUpperCase()}</span><h1>{fa?"شرایط استفاده از مؤلفه مایکروسافت":"Microsoft component agreement"}</h1></div>
    <div className="evergreenLanguages"><button aria-pressed={!fa} onClick={()=>setLang("en")}>English</button><button aria-pressed={fa} onClick={()=>setLang("fa")}>فارسی</button></div></div>
   <p role="status">{fa?"این نسخه صرفاً برای بررسی مهندسی است. ادامه دادن در این نمونه به معنای تأیید حقوقی انتشار یا پذیرش تعهد ناشر نیست.":"Engineering review build only. Continuing this prototype is not publisher assent or release authorization."}</p>
   <EvergreenNotice lang={lang}/>
   {declined?<><p role="alert" data-testid="evergreen-declined">{fa?"شرایط را نپذیرفتید. محیط کار باز نشده و فایل‌ها و تنظیمات قبلی تغییر نکرده‌اند. می‌توانید برنامه را ببندید یا دوباره متن را بررسی کنید.":"You declined. The workspace has not opened and existing documents and preferences were not changed. Close the app or review the text again."}</p><button autoFocus onClick={()=>{setDeclined(false);setError(false);}}>{fa?"بررسی دوباره":"Review again"}</button></>:<>
    <h2>{fa?"متن کامل توافق‌نامه (نسخه بررسی)":"Full agreement (review copy)"}</h2>
    <pre className="evergreenTerms" tabIndex={0} dir="ltr" data-testid="evergreen-terms" aria-label={fa?"متن کامل توافق‌نامه":"Full agreement text"}>{agreement}</pre>
    {error&&<p role="alert">{fa?"ذخیره انتخاب ممکن نبود؛ محیط کار باز نشد.":"Your choice could not be saved; the workspace remains closed."}</p>}
    <div className="evergreenActions"><button autoFocus data-testid="evergreen-decline" onClick={()=>{setDeclined(true);setError(false);}}>{fa?"نمی‌پذیرم":"Decline"}</button><button className="primary" data-testid="evergreen-accept" onClick={accept}>{fa?"پذیرش برای ادامه بررسی":"Agree to continue review"}</button></div>
   </>}
  </section>
 </main>;
}
