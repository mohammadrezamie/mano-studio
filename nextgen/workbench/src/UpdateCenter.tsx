import {beginClipboardWrite,clipboardWaitMessage,useClipboardWritePending} from "./clipboard-write";
import {readPreference,writePreference} from "./preferences";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {KeyboardEvent} from "react";
import {readyToCheck,validOffer,validCheckReply,validProgress,manualDownloadGuide} from "./update-reply.js";
import {CheckCircle2,Copy,Download,RefreshCw,ShieldCheck,X} from "lucide-react";
import "./update-manual-guide.css";

type UpdateStatus={app_version:string;installed_channel:string;target:string;supported:boolean;updater_configured:boolean;package_qualified:boolean;automatic_checks_enabled:boolean;package_evidence?:string};
type UpdateCandidate={version:string;notes:string;published_at:string|null;size_bytes:number;sha256:string};
type CheckResult={ok:boolean;code:string;message:string;current_version:string;channel:string;available:boolean;update:UpdateCandidate|null};
type ActionResult={ok:boolean;code:string;message:string};
type Progress={phase:string;downloaded:number;total:number};
type TauriWindow=Window&{__TAURI__?:{core?:{invoke?:<T>(command:string,args?:Record<string,unknown>)=>Promise<T>};event?:{listen?:<T>(event:string,handler:(event:{payload:T})=>void)=>Promise<()=>void>}}};
const copy={
 en:{title:"Update Center",close:"Close Update Center",installed:"Installed version",channel:"Release channel",target:"Package target",lastChecked:"Last successful check",never:"Not checked yet",check:"Check for updates",checking:"Checking…",install:"Install and restart",installing:"Preparing installer…",cancel:"Cancel download",stable:"Stable",beta:"Beta",preview:"Preview",browserOnly:"Update checks are available only in the installed desktop application.",unsupported:"This package is not a supported Windows x64 NSIS installation. Updates are disabled for this target.",keyMissing:"Secure updates are disabled in this build because the owner-controlled Minisign public key has not been provisioned. No network request was made.",packageUnqualified:"Updates remain disabled until installed package identity and channel isolation are verified.",channelSwitch:"Changing channels requires a verified backup and rollback path. This build only checks its installed channel.",noUpdate:"You are already using the latest qualified version for this channel.",available:"A new version is available.",notes:"Release notes",size:"Download size",sha:"SHA-256",safety:"The installer is re-checked against the selected channel, signed version, exact asset URL, digest and package size before it can run.",confirm:"Install version {version} now? Save your work first. Mano Studio will close while the verified installer runs.",cancelled:"Cancellation requested.",download:"Downloading",verify:"Verifying signature and digest",launch:"Launching installer",failed:"Update could not be completed.",desktop:"Desktop application",notReady:"The update service is not configured for this preview build.",codes:{SIGNING_KEY_NOT_CONFIGURED:"The owner-controlled update verification key is not configured.",UNSUPPORTED_TARGET:"Only installed Windows x64 NSIS builds are supported.",CHANNEL_SWITCH_REQUIRES_BACKUP:"Channel switching is not enabled until backup and rollback are ready.",UPDATE_AVAILABLE:"A new version is available.",UP_TO_DATE:"No update is available.",NETWORK_OR_SIGNATURE:"The feed could not be checked or was rejected.",UPDATE_CHANGED:"The candidate changed. Check again before installing.",UPDATE_SIGNATURE_INVALID:"The installer signature or signed version did not verify.",UPDATE_DIGEST_MISMATCH:"The installer digest did not match.",DOWNLOAD_CANCELLED:"The download was cancelled.",UPDATE_NOT_DOWNLOADING:"The update is no longer in its download phase.",CANCEL_NOT_AVAILABLE:"Verification or installation has started, so the download can no longer be cancelled.",CANCEL_ALREADY_REQUESTED:"Cancellation has already been requested.",NO_UPDATE_RUNNING:"There is no active download to cancel.",UPDATE_NO_LONGER_AVAILABLE:"The offered update is no longer available. Check again before installing.",UPDATE_BUSY:"An update operation is already in progress.",INVALID_CHANNEL:"Only the installed Stable or Beta channel can be checked.",INVALID_RELEASE:"The release feed or installer details did not pass validation.",FEED_FAILED:"The update feed could not be checked. Try again later.",DOWNLOAD_FAILED:"The installer could not be downloaded or verified. No update was installed.",INSTALL_FAILED:"The verified installer could not be started. The current version was not changed.",GENERIC_ERROR:"The update operation could not be completed. Try checking again."}},
 fa:{title:"مرکز به‌روزرسانی",close:"بستن مرکز به‌روزرسانی",installed:"نسخه نصب‌شده",channel:"کانال انتشار",target:"نوع بسته",lastChecked:"آخرین بررسی موفق",never:"هنوز بررسی نشده",check:"بررسی به‌روزرسانی",checking:"در حال بررسی…",install:"نصب و راه‌اندازی مجدد",installing:"آماده‌سازی نصب‌کننده…",cancel:"لغو دانلود",stable:"پایدار",beta:"بتا",preview:"پیش‌نمایش",browserOnly:"بررسی به‌روزرسانی فقط در نسخه دسکتاپ نصب‌شده در دسترس است.",unsupported:"این بسته، نصب ویندوز ۶۴ بیتی NSIS پشتیبانی‌شده نیست؛ به‌روزرسانی غیرفعال است.",keyMissing:"به‌روزرسانی امن در این ساخت غیرفعال است؛ کلید عمومی امضای Minisign که باید توسط مالک پروژه تأمین شود هنوز تنظیم نشده است. هیچ درخواست شبکه‌ای ارسال نشد.",packageUnqualified:"تا تأیید هویت بستهٔ نصب‌شده و جداسازی کانال‌ها، به‌روزرسانی غیرفعال است.",channelSwitch:"تغییر کانال به نسخه پشتیبان و مسیر بازگشت تأییدشده نیاز دارد. این ساخت فقط کانال نصب‌شده را بررسی می‌کند.",noUpdate:"در حال حاضر آخرین نسخه تأییدشده این کانال را دارید.",available:"نسخه جدیدی در دسترس است.",notes:"یادداشت‌های انتشار",size:"حجم دانلود",sha:"اثر انگشت SHA-256",safety:"پیش از اجرا، کانال، نسخه امضاشده، نشانی دقیق فایل، هش و اندازه بسته دوباره اعتبارسنجی می‌شوند.",confirm:"نسخه {version} نصب شود؟ ابتدا کارتان را ذخیره کنید. هنگام اجرای نصب‌کننده تأییدشده، مانو استودیو بسته می‌شود.",cancelled:"درخواست لغو ثبت شد.",download:"در حال دانلود",verify:"بررسی امضا و هش",launch:"اجرای نصب‌کننده",failed:"به‌روزرسانی انجام نشد.",desktop:"برنامه دسکتاپ",notReady:"سرویس به‌روزرسانی برای این نسخه پیش‌نمایش پیکربندی نشده است.",codes:{SIGNING_KEY_NOT_CONFIGURED:"کلید تأیید به‌روزرسانی که باید توسط مالک پروژه تأمین شود تنظیم نشده است.",UNSUPPORTED_TARGET:"فقط نسخه نصب‌شده ویندوز ۶۴ بیتی NSIS پشتیبانی می‌شود.",CHANNEL_SWITCH_REQUIRES_BACKUP:"تغییر کانال تا آماده‌شدن پشتیبان و بازیابی فعال نیست.",UPDATE_AVAILABLE:"نسخه جدیدی در دسترس است.",UP_TO_DATE:"نسخه جدیدی موجود نیست.",NETWORK_OR_SIGNATURE:"بررسی فید ناموفق بود یا پاسخ آن رد شد.",UPDATE_CHANGED:"نسخه پیشنهادی تغییر کرده است؛ پیش از نصب دوباره بررسی کنید.",UPDATE_SIGNATURE_INVALID:"امضای نصب‌کننده یا نسخه امضاشده تأیید نشد.",UPDATE_DIGEST_MISMATCH:"هش نصب‌کننده مطابقت ندارد.",DOWNLOAD_CANCELLED:"دانلود لغو شد.",UPDATE_NOT_DOWNLOADING:"به‌روزرسانی دیگر در مرحله دانلود نیست.",CANCEL_NOT_AVAILABLE:"بررسی امضا یا نصب آغاز شده است و دیگر نمی‌توان دانلود را لغو کرد.",CANCEL_ALREADY_REQUESTED:"درخواست لغو قبلاً ثبت شده است.",NO_UPDATE_RUNNING:"دانلود فعالی برای لغو وجود ندارد.",UPDATE_NO_LONGER_AVAILABLE:"به‌روزرسانی پیشنهادی دیگر در دسترس نیست؛ دوباره بررسی کنید.",UPDATE_BUSY:"عملیات به‌روزرسانی دیگری در حال اجراست.",INVALID_CHANNEL:"فقط کانال نصب‌شده پایدار یا بتا قابل بررسی است.",INVALID_RELEASE:"اطلاعات انتشار یا فایل نصب با سیاست اعتبارسنجی مطابقت ندارد.",FEED_FAILED:"دریافت یا بررسی فید به‌روزرسانی ناموفق بود. بعداً دوباره تلاش کنید.",DOWNLOAD_FAILED:"دانلود یا بررسی فایل نصب‌کننده ناموفق بود؛ نسخه فعلی تغییری نکرد.",INSTALL_FAILED:"اجرای نصب‌کننده تأییدشده ناموفق بود؛ نسخه فعلی حفظ شد.",GENERIC_ERROR:"عملیات به‌روزرسانی انجام نشد. دوباره بررسی کنید."}}
};
function formatBytes(n:number,lang:"en"|"fa"){return new Intl.NumberFormat(lang==="fa"?"fa-IR":"en-US",{maximumFractionDigits:1}).format(n/1024/1024)+(lang==="fa"?" مگابایت":" MB");}
function errorText(code:string,fallback:string,lang:"en"|"fa"){
 const codes=copy[lang].codes as Record<string,string>;
 if(codes[code])return codes[code];
 if(code==="UPDATE_INSTALL_FAILED")return codes.INSTALL_FAILED;
 if(code.startsWith("MANIFEST_")||code.startsWith("UPDATE_")||code==="INSTALLED_VERSION")return codes.INVALID_RELEASE;
 if(code.startsWith("DOWNLOAD_"))return codes.DOWNLOAD_FAILED;
 if(["FEED_URL","UPDATER_CONFIG","NETWORK_OR_SIGNATURE"].includes(code))return codes.FEED_FAILED;
 return codes.GENERIC_ERROR||fallback;
}
export function UpdateCenter({lang,onClose}:{lang:"en"|"fa";onClose:()=>void}){
 const t=copy[lang];
 const api=(window as TauriWindow).__TAURI__;
 const invoke=api?.core?.invoke;
 const [status,setStatus]=useState<UpdateStatus|null>(null);
 const [channel,setChannel]=useState<"stable"|"beta">("stable");
 const [result,setResult]=useState<CheckResult|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [progress,setProgress]=useState<Progress|null>(null);
 const [lastChecked,setLastChecked]=useState("");
 const canCheck=readyToCheck(status,channel);
 const manual=manualDownloadGuide(status);
 const manualUrlRef=useRef<HTMLInputElement>(null);
 const [manualCopy,setManualCopy]=useState<"idle"|"pending"|"copied"|"manual">("idle");
 const clipboardPending=useClipboardWritePending();
 async function copyManualUrl(button:HTMLButtonElement){
  if(!manual||busy)return;
  const write=beginClipboardWrite(manual.url);
  if(!write)return;
  setManualCopy("pending");
  if(await write)setManualCopy("copied");
  else{
   setManualCopy("manual");
   if(button.ownerDocument.activeElement===button){manualUrlRef.current?.focus();manualUrlRef.current?.select();}
  }
 }
 const installTotal=useRef<number|null>(null);
 const installProgress=useRef<Progress|null>(null);
 const [loadingStatus,setLoadingStatus]=useState(Boolean(invoke));
 // Old lastChecked recorded attempts, including failures. Do not migrate it as success.
 const successKey=status&&(status.installed_channel==="stable"||status.installed_channel==="beta")?"mano.update.lastSuccess.v1."+status.installed_channel+"."+status.app_version:null;
 useEffect(()=>{
  const saved=successKey?readPreference(successKey):null;
  setLastChecked(saved&&Number.isFinite(Date.parse(saved))?saved:"");
 },[successKey]);
 const dialogRef=useRef<HTMLElement>(null),closeRef=useRef<HTMLButtonElement>(null),phaseRef=useRef<HTMLHeadingElement>(null);
 const installSequence=useRef(0),cancelInFlight=useRef(false);
 const [cancelling,setCancelling]=useState(false),[cancelRequested,setCancelRequested]=useState(false);
 useLayoutEffect(()=>{closeRef.current?.focus();},[]);
 useLayoutEffect(()=>{
  const dialog=dialogRef.current,focused=document.activeElement;
  if(!dialog)return;
  if(!focused||!dialog.contains(focused)||(focused instanceof HTMLButtonElement&&focused.disabled)||(focused instanceof HTMLSelectElement&&focused.disabled)){
   if(busy)phaseRef.current?.focus();else closeRef.current?.focus();
  }
 },[busy,progress?.phase,cancelling,cancelRequested]);
 function close(){if(!busy)onClose();}
 function keyboard(event:KeyboardEvent<HTMLElement>){
  if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key!=="Tab")return;
  const items=Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), select:not(:disabled), input:not(:disabled), summary")).filter(el=>el.getClientRects().length>0);
  const first=items[0],last=items.at(-1),focused=event.currentTarget.ownerDocument.activeElement;
  if(!first){event.preventDefault();phaseRef.current?.focus();return;}
  if(event.shiftKey&&(focused===first||!items.includes(focused as HTMLElement))){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&(focused===last||!items.includes(focused as HTMLElement))){event.preventDefault();first.focus();}
 }
 useEffect(()=>{
  let alive=true,unlisten:(()=>void)|undefined;
  if(!invoke)return;
  void invoke<UpdateStatus>("update_center_status").then(value=>{
   if(!alive)return;
   if(!value||typeof value.app_version!=="string"||typeof value.installed_channel!=="string"||typeof value.target!=="string"){setError(copy[lang].codes.INVALID_RELEASE);return;}
   setStatus(value);
   if(value.installed_channel==="stable"||value.installed_channel==="beta")setChannel(value.installed_channel);
  }).catch(()=>{if(alive)setError(copy[lang].codes.GENERIC_ERROR);}).finally(()=>{if(alive)setLoadingStatus(false);});
  const listen=api?.event?.listen;
  if(listen)void listen<Progress>("mano-update-progress",event=>{
   if(!alive||!validProgress(event.payload,installTotal.current))return;
   const previous=installProgress.current,next=event.payload;
   const phases=["download","verifying","installing"];
   if(previous&&(next.downloaded<previous.downloaded||phases.indexOf(next.phase)<phases.indexOf(previous.phase)))return;
   installProgress.current=next;setProgress(next);
  }).then(stop=>{if(alive)unlisten=stop;else stop();}).catch(()=>{if(alive)setError(copy[lang].codes.GENERIC_ERROR);});
  return()=>{alive=false;unlisten?.();};
 },[lang]);
 async function check(){
  if(!invoke||!status||!canCheck||busy||!successKey)return;
  setBusy(true);setError("");setNotice("");setResult(null);setProgress(null);
  try{
   const response=await invoke<CheckResult>("check_for_update",{channel});
   if(response?.ok!==true){
    setError(errorText(typeof response?.code==="string"?response.code:"GENERIC_ERROR","",lang));
    return;
   }
   if(!validCheckReply(status,response)){
    setError(t.codes.INVALID_RELEASE);return;
   }
   const stamp=new Date().toISOString();setLastChecked(stamp);writePreference(successKey,stamp);
   setResult(response);
  }catch{setError(t.codes.GENERIC_ERROR);}
  finally{setBusy(false);}
 }
 async function install(){
  if(!invoke||!status||!canCheck||busy||!result?.update||result.ok!==true||result.available!==true||!validOffer(result.update,channel,status.app_version))return;
  if(!window.confirm(t.confirm.replace("{version}",result.update.version)))return;
  setBusy(true);setError("");setNotice("");
  installSequence.current++;cancelInFlight.current=false;setCancelling(false);setCancelRequested(false);
  installTotal.current=result.update.size_bytes;
  installProgress.current={phase:"download",downloaded:0,total:result.update.size_bytes};
  setProgress(installProgress.current);
  try{
   const response=await invoke<ActionResult>("install_update",{channel,expectedVersion:result.update.version,expectedSha256:result.update.sha256,expectedSizeBytes:result.update.size_bytes});
   if(!response.ok){
    if(response.code==="UPDATE_CHANGED"||response.code==="UPDATE_NO_LONGER_AVAILABLE"){setResult(null);setProgress(null);}
    setError(errorText(response.code,response.message,lang));
   }else setNotice(response.message);
  }catch{setError(t.codes.GENERIC_ERROR);}
  finally{installTotal.current=null;installProgress.current=null;installSequence.current++;cancelInFlight.current=false;setCancelling(false);setCancelRequested(false);setBusy(false);}
 }
 async function cancel(){
  if(!invoke||installTotal.current===null||installProgress.current?.phase!=="download"||cancelRequested||cancelInFlight.current)return;
  const sequence=installSequence.current;cancelInFlight.current=true;setCancelling(true);
  try{
   const response=await invoke<ActionResult>("cancel_update");
   if(sequence!==installSequence.current)return;
   if(!response.ok)setError(errorText(response.code,response.message,lang));
   else{setCancelRequested(true);setNotice(t.cancelled);}
  }catch{if(sequence===installSequence.current)setError(t.codes.GENERIC_ERROR);}
  finally{if(sequence===installSequence.current){cancelInFlight.current=false;setCancelling(false);}}
 }
 const progressText=progress?.phase==="download"?t.download:progress?.phase==="verifying"?t.verify:progress?.phase==="installing"?t.launch:"";
 const desktopAvailable=Boolean(invoke);
 // Registration is descriptive evidence only. It must not activate any
 // network or installer gate, even when the executable is registered.
 const fa=lang==="fa";
 const observed=status?.package_evidence;
 const registration=observed==="nsis-registered"?(fa?"نصب NSIS ثبت شده":"NSIS registration observed"):
   observed==="unregistered"?(fa?"نسخه بدون ثبت نصب":"Unregistered executable"):
   observed==="unsupported"?(fa?"بررسی ثبت نصب پشتیبانی نمی‌شود":"Registration observation unsupported"):
   observed==="unverified"?(fa?"ثبت نصب تأیید نشده":"Registration unverified"):(fa?"اطلاعات ثبت نصب در دسترس نیست":"Registration evidence unavailable");
 const condition=(value:boolean)=>value?(fa?"تأیید شده":"Confirmed"):(fa?"تأیید نشده":"Not confirmed");
 return <div className="overlay updateOverlay">
  <section ref={dialogRef} className="glass dialog updateDialog" role="dialog" aria-modal="true" aria-label={t.title} aria-busy={busy} onKeyDown={keyboard}>
   <header className="updateHeader"><div><span className="eyebrow">MANO STUDIO · GEN 2</span><h2 ref={phaseRef} tabIndex={-1}>{t.title}</h2></div><button ref={closeRef} className="icon" aria-label={t.close} disabled={busy} onClick={close}><X size={18}/></button></header>
   {desktopAvailable&&status?<div className="updateMeta">
    <div><span>{t.installed}</span><strong dir="ltr">{status.app_version}</strong></div>
    <div><span>{t.channel}</span><strong>{status.installed_channel==="stable"?t.stable:status.installed_channel==="beta"?t.beta:t.preview}</strong></div>
    <div><span>{t.target}</span><strong dir="ltr">{status.target}</strong></div>
   </div>:<p className="updateNotice" role="status">{!desktopAvailable?t.browserOnly:loadingStatus?(fa?"در حال خواندن وضعیت نصب…":"Reading installed package status…"):(fa?"وضعیت نصب در دسترس نیست؛ بررسی به‌روزرسانی غیرفعال است.":"Installed package status is unavailable; update checks are disabled.")}</p>}
   {desktopAvailable&&status&&<details className="updateDigest" data-testid="update-readiness">
    <summary>{fa?"جزئیات آمادگی و امنیت به‌روزرسانی":"Update readiness and security details"}</summary>
    <div className="updateMeta">
     <div><span>{fa?"شواهد ثبت نصب":"Installation registration evidence"}</span><strong data-testid="update-registration">{registration}</strong></div>
     <div><span>{fa?"پیکربندی کلید بررسی":"Verification key configuration"}</span><strong data-testid="update-key-ready">{condition(status.updater_configured===true)}</strong></div>
     <div><span>{fa?"تأیید مستقل بسته انتشار":"Independent package qualification"}</span><strong data-testid="update-package-ready">{condition(status.package_qualified===true)}</strong></div>
     <div><span>{fa?"اجازه بررسی خودکار":"Automatic check permission"}</span><strong data-testid="update-auto-ready">{condition(status.automatic_checks_enabled===true)}</strong></div>
    </div>
    <p className="updateNotice">{fa?"ثبت نصب و پیکربندی کلید به‌تنهایی اصالت ناشر یا مجوز نصب را ثابت نمی‌کنند. بررسی شبکه و نصب فقط با گیت‌های بومی مجاز است.":"Registration and key configuration alone do not prove publisher authenticity or authorize installation. Native readiness gates remain authoritative."}</p>
   </details>}
   {desktopAvailable&&status&&!status.supported&&<p className="updateNotice" role="status">{t.unsupported}</p>}
   {desktopAvailable&&status&&status.supported&&!status.updater_configured&&<p className="updateNotice" role="status"><ShieldCheck size={17}/>{t.keyMissing}</p>}
   {desktopAvailable&&status&&status.supported&&status.updater_configured&&status.installed_channel==="preview"&&<p className="updateNotice">{t.notReady}</p>}
   {desktopAvailable&&status&&status.supported&&status.updater_configured&&!status.package_qualified&&<p className="updateNotice" role="status">{t.packageUnqualified}</p>}
   {desktopAvailable&&manual&&<section className="updateManualGuide" data-testid="update-manual-guide" data-channel={manual.channel} aria-label={fa?"دانلود دستی":"Manual downloads"}>
    <h3>{fa?"دانلود دستی":"Manual downloads"} · {manual.channel==="stable"?t.stable:t.beta}</h3>
    <p>{fa?"نصب خودکار در این نسخه فعال نیست. صفحه رسمی دانلود را در مرورگر باز کنید و بسته کامل آفلاین کانال نصب‌شده را انتخاب کنید. پیش از نصب کارتان را ذخیره کنید، از فایل‌ها و تنظیمات پشتیبان بگیرید و SHA-256 بسته را بررسی کنید. حفاظت ویندوز را غیرفعال نکنید. در این پنجره هیچ نسخه جدیدی بررسی نشده است.":"Automatic installation is not enabled for this build. Open the official download page in your browser and choose the recommended full offline Setup for your installed channel. Save your work, back up files and settings, verify the SHA-256 digest and keep Windows protections enabled. No update was checked here."}</p>
    <label>{fa?"صفحه رسمی دانلود":"Official download page"}<input ref={manualUrlRef} data-testid="update-manual-url" dir="ltr" readOnly spellCheck={false} value={manual.url} onFocus={e=>e.currentTarget.select()}/></label>
    <div className="updateManualActions"><button type="button" className="secondary" data-testid="update-manual-copy" disabled={busy} aria-disabled={clipboardPending||undefined} onClick={event=>void copyManualUrl(event.currentTarget)}><Copy size={15}/>{fa?"کپی نشانی":"Copy address"}</button><span role="status" data-testid="update-manual-copy-status">{manualCopy==="pending"?(fa?"در حال کپی…":"Copying…"):clipboardPending?clipboardWaitMessage(lang):manualCopy==="copied"?(fa?"نشانی کپی شد.":"Address copied."):manualCopy==="manual"?(fa?"نشانی را دستی کپی کنید.":"Copy the selected address manually."):""}</span></div>
   </section>}
   <label className="updateChannel">{t.channel}<select value={channel} disabled={!status||status.installed_channel==="preview"||busy} onChange={e=>{const value=e.target.value as "stable"|"beta";setChannel(value);writePreference("mano.update.channel",value);setResult(null);setError("");setNotice("");}}><option value="stable">{t.stable}</option><option value="beta">{t.beta}</option></select></label>
   {status&&status.installed_channel!=="preview"&&channel!==status.installed_channel&&<p className="updateNotice">{t.channelSwitch}</p>}
   <div className="updateCheckRow"><span>{t.lastChecked}: {lastChecked?new Date(lastChecked).toLocaleString(lang==="fa"?"fa-IR":"en-US"):t.never}</span><button className="primary" onClick={()=>void check()} disabled={!canCheck||busy}><RefreshCw size={15}/>{busy?t.checking:t.check}</button></div>
   {result&&result.ok&&!result.available&&<p className="updateNotice" role="status"><CheckCircle2 size={17}/>{t.noUpdate}</p>}
   {result?.update&&<div className="updateCandidate">
    <div className="updateCandidateHead"><div><span className="eyebrow">{t.available}</span><strong dir="ltr">{result.update.version}</strong></div><span>{formatBytes(result.update.size_bytes,lang)}</span></div>
    {result.update.notes&&<div className="updateNotes"><b>{t.notes}</b><pre>{result.update.notes}</pre></div>}
    <details className="updateDigest"><summary>{t.sha}</summary><code>{result.update.sha256}</code></details>
    <button className="primary" onClick={()=>void install()} disabled={!canCheck||busy}><Download size={15}/>{busy?t.installing:t.install}</button>
   </div>}
   {progress&&<div className="updateProgress"><div><span>{progressText}</span><span dir="ltr">{formatBytes(progress.downloaded,lang)} / {formatBytes(progress.total,lang)}</span></div><progress aria-label={progressText} max={progress.total||1} value={progress.downloaded}/><button className="secondary" onClick={()=>void cancel()} disabled={!busy||progress?.phase!=="download"||cancelling||cancelRequested}>{cancelling?(fa?"در حال درخواست لغو…":"Requesting cancellation…"):cancelRequested?t.cancelled:t.cancel}</button></div>}
   {error&&<p className="updateNotice" role="alert">{error}</p>}
   {notice&&<p className="updateNotice" role="status">{notice}</p>}
   <p className="updateSafety"><ShieldCheck size={16}/>{t.safety}</p>
   {busy&&<p className="hint" role="status">{fa?"این پنجره تا پایان عملیات باز می‌ماند. دانلود را می‌توانید پیش از مرحله بررسی امضا لغو کنید.":"This window stays open until the operation finishes. A download can be cancelled before signature verification."}</p>}
   <div className="updateFooter"><span>{t.desktop}</span><button disabled={busy} onClick={close}>{t.close}</button></div>
  </section>
 </div>;
}
