import {useEffect,useRef,useState} from "react";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Request={kind:"read";address:number;enabled:boolean}|{kind:"write";address:number;value:number;enabled:boolean};
type Frame={bank:number;local:number;cs_n:number[];pieces:number[];value:number|null;before:number;after:number};
type Trace={depth:number;width:number;size:number;frames:Frame[]};
type Cam={comparisons:(number|null)[];matches:number[];first:number|null};
const hex=(n:number,d:number)=>n.toString(16).toUpperCase().padStart(d,"0");
const bounded=(s:string,max:number)=>/^[0-9A-F]{1,8}$/i.test(s.trim())&&parseInt(s,16)<=max?parseInt(s,16):null;
function parse(source:string,size:number,width:number){
 const rows=source.split(/\r?\n/),requests:Request[]=[];
 for(let i=0;i<rows.length;i++){
  const t=rows[i].trim().toUpperCase().split(/\s+/);if(!t[0])continue;
  const kind=t[0].replace(/^!/,""),enabled=!t[0].startsWith("!"),address=bounded(t[1]??"",size-1);
  if(address===null||requests.length>=256)return {requests:[],error:i+1};
  if(kind==="R"&&t.length===2)requests.push({kind:"read",address,enabled});
  else if(kind==="W"&&t.length===3){const value=bounded(t[2],2**width-1);if(value===null)return {requests:[],error:i+1};requests.push({kind:"write",address,enabled,value});}
  else return {requests:[],error:i+1};
 }
 return {requests,error:null};
}
export function MemoryLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [addressBits,setAddressBits]=useState(4),[chipBits,setChipBits]=useState(8),[banks,setBanks]=useState(2),[lanes,setLanes]=useState(2),[interleaved,setInterleaved]=useState(true);
 const [source,setSource]=useState("W 003 ABCD\n!W 003 0000\n!R 003\nR 003"),[trace,setTrace]=useState<Trace|null>(null),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [words,setWords]=useState(["A1","B1","","AF","","","",""]),[key,setKey]=useState("A0"),[mask,setMask]=useState("F0"),[cam,setCam]=useState<Cam|null>(null),[camBusy,setCamBusy]=useState(false),[camError,setCamError]=useState(false);
 const revision=useRef(0),camRevision=useRef(0),lock=useRef(false),camLock=useRef(false);
 useEffect(()=>()=>{revision.current++;camRevision.current++;},[]);
 const depth=2**addressBits,width=chipBits*lanes,size=depth*banks,parsed=parse(source,size,width);
 const camWords=words.map(w=>w.trim()?bounded(w,255):null),k=bounded(key,255),m=bounded(mask,255);
 const validCam=k!==null&&m!==null&&words.every((w,i)=>!w.trim()||camWords[i]!==null);
 function reset(){revision.current++;setTrace(null);setIndex(0);setError(false);}
 function resetCam(){camRevision.current++;setCam(null);setCamError(false);}
 async function run(){
  if(!invoke||busy||lock.current||parsed.error!==null||!parsed.requests.length)return;
  lock.current=true;const id=++revision.current;setBusy(true);setError(false);setTrace(null);setIndex(0);
  try{
   const t=await invoke<Trace>("trace_memory",{addressBits,chipBits,banks,lanes,interleaved,requests:parsed.requests});
   if(id!==revision.current)return;
   if(!t||t.depth!==depth||t.width!==width||t.size!==size||!Array.isArray(t.frames)||t.frames.length!==parsed.requests.length)throw Error("Invalid memory trace");
   // Validate returned selection and chip widths, including disabled cycles.
   for(let i=0;i<t.frames.length;i++){
    const f=t.frames[i],r=parsed.requests[i],bank=interleaved?r.address%banks:Math.floor(r.address/depth),local=interleaved?Math.floor(r.address/banks):r.address%depth;
    const word=(v:number)=>Number.isInteger(v)&&v>=0&&v<2**width;
    if(!f||f.bank!==bank||f.local!==local||!Array.isArray(f.cs_n)||f.cs_n.length!==banks||f.cs_n.some((v,j)=>v!==Number(!r.enabled||j!==bank))||!Array.isArray(f.pieces)||f.pieces.length!==lanes||f.pieces.some(v=>!Number.isInteger(v)||v<0||v>=2**chipBits)||!word(f.before)||!word(f.after))throw Error("Invalid memory selection");
    const reconstructed=f.pieces.reduce((v,p,j)=>v+p*2**(j*chipBits),0);
    if(reconstructed!==(r.kind==="write"?r.value:f.before)||f.after!==(r.kind==="write"&&r.enabled?r.value:f.before)||f.value!==(r.kind==="read"&&r.enabled?f.after:null))throw Error("Invalid memory value");
   }
   setTrace(t);
  }catch{if(id===revision.current)setError(true);}finally{lock.current=false;if(id===revision.current)setBusy(false);}
 }
 async function search(){
  if(!invoke||camBusy||camLock.current||!validCam||k===null||m===null)return;
  camLock.current=true;const id=++camRevision.current;setCamBusy(true);setCamError(false);setCam(null);
  try{
   const t=await invoke<Cam>("search_cam",{words:camWords,key:k,mask:m});
   if(id!==camRevision.current)return;
   const expected=camWords.map(w=>w===null?null:(w^k)&m),matches=expected.flatMap((v,i)=>v===0?[i]:[]);
   if(!t||JSON.stringify(t.comparisons)!==JSON.stringify(expected)||JSON.stringify(t.matches)!==JSON.stringify(matches)||t.first!==(matches[0]??null))throw Error("Invalid CAM result");
   setCam(t);
  }catch{if(id===camRevision.current)setCamError(true);}finally{camLock.current=false;if(id===camRevision.current)setCamBusy(false);}
 }
 const f=trace?.frames[index];
 const options=(values:number[])=>values.map(v=><option key={v} value={v}>{v}</option>);
 return <section className="interactiveLesson" data-testid="memory-lab">
  <h2>{fa?"ساخت حافظه با تراشه‌های RAM":"RAM chip organization"}</h2>
  <p>{fa?"ترکیب تراشه‌ها در عمق و عرض. در هر آزمایش، حافظه از صفر آغاز می‌شود. CS فعال پایین است؛ ! پیش از R یا W چرخه غیرفعال را نشان می‌دهد.":"Compose chips in depth and width. RAM starts at zero for each experiment. CS is active low; ! before R or W disables that access."}</p>
  <div className="cpuDebugControls">
   <label>{fa?"بیت آدرس تراشه":"Chip address bits"}<select data-testid="memory-address-bits" value={addressBits} disabled={busy} onChange={e=>{reset();setAddressBits(Number(e.target.value));}}>{options([4,8])}</select></label>
   <label>{fa?"عرض تراشه":"Chip word bits"}<select data-testid="memory-chip-bits" value={chipBits} disabled={busy} onChange={e=>{reset();setChipBits(Number(e.target.value));}}>{options([4,8])}</select></label>
   <label>{fa?"بانک":"Banks"}<select data-testid="memory-banks" value={banks} disabled={busy} onChange={e=>{reset();setBanks(Number(e.target.value));}}>{options([1,2,4])}</select></label>
   <label>{fa?"تراشه در هر بانک":"Chips per bank"}<select data-testid="memory-lanes" value={lanes} disabled={busy} onChange={e=>{reset();setLanes(Number(e.target.value));}}>{options([1,2,4])}</select></label>
   <label><input type="checkbox" checked={interleaved} disabled={busy} data-testid="memory-interleaved" onChange={e=>{reset();setInterleaved(e.target.checked);}}/> {fa?"نگاشت درهم‌تنیده":"Interleaved mapping"}</label>
  </div>
  <p dir="ltr" data-testid="memory-capacity">{size} × {width} bit · {banks*lanes} chips · {depth} × {chipBits} bit/chip</p>
  <label>{fa?"درخواست‌های حافظه (هگز)":"Memory requests (hex)"}<textarea data-testid="memory-source" dir="ltr" rows={4} maxLength={8192} disabled={busy} value={source} onChange={e=>{reset();setSource(e.target.value);}}/></label>
  {parsed.error!==null&&<p role="alert">{fa?"درخواست نامعتبر در خط ":"Invalid request on line "}{parsed.error}</p>}
  <button className="primary" data-testid="memory-run" disabled={!invoke||busy||parsed.error!==null||!parsed.requests.length} onClick={()=>void run()}>{fa?"اجرای حافظه":"Run memory"}</button>
  {busy&&<p role="status">{fa?"در حال اجرا…":"Running…"}</p>}{error&&<p role="alert">{fa?"رد معتبر حافظه دریافت نشد.":"No valid memory trace received."}</p>}
  {trace&&f&&<div className="cpuTraceDebugger">
   <div className="seqControls"><button data-testid="memory-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبل":"Previous"}</button><span dir="ltr" data-testid="memory-position">{index+1} / {trace.frames.length}</span><button data-testid="memory-next" disabled={index===trace.frames.length-1} onClick={()=>setIndex(i=>i+1)}>{fa?"بعد":"Next"}</button></div>
   <p data-testid="memory-selection" dir="ltr">Bank {f.bank} · Local {hex(f.local,2)} · CS̅ = {f.cs_n.join(" ")}</p>
   <div className="cpuTraceTable"><table data-testid="memory-chips"><thead><tr><th>Bank / CS̅</th>{Array.from({length:lanes},(_,j)=><th key={j} dir="ltr">Chip {j}</th>)}</tr></thead><tbody>{Array.from({length:banks},(_,i)=><tr key={i} data-current={f.cs_n[i]===0}><td dir="ltr">{i} / {f.cs_n[i]}</td>{Array.from({length:lanes},(_,j)=><td key={j} dir="ltr">{f.cs_n[i]===0?hex(f.pieces[j],chipBits/4):"—"}</td>)}</tr>)}</tbody></table></div>
   <p data-testid="memory-value" dir="ltr">{f.value===null?"—":hex(f.value,width/4)} · {hex(f.before,width/4)} → {hex(f.after,width/4)}</p>
  </div>}
  <h2>{fa?"حافظه انجمنی (CAM)":"Content-addressable memory (CAM)"}</h2>
  <p>{fa?"هشت ردیف ۸ بیتی؛ ردیف خالی نامعتبر است. بیت یک در ماسک مقایسه می‌شود. خروجی همه ردیف‌های منطبق و اولین ردیف با اولویت کمترین شماره است.":"Eight 8-bit rows; empty rows are invalid. Mask bits set to one participate in comparison. All matching rows and the lowest-index priority match are reported."}</p>
  <div className="cpuDebugControls"><label>Key <input data-testid="cam-key" dir="ltr" maxLength={2} disabled={camBusy} value={key} onChange={e=>{resetCam();setKey(e.target.value);}}/></label><label>Mask <input data-testid="cam-mask" dir="ltr" maxLength={2} disabled={camBusy} value={mask} onChange={e=>{resetCam();setMask(e.target.value);}}/></label></div>
  <div className="cpuTraceTable"><table data-testid="cam-table"><thead><tr><th>{fa?"ردیف":"Row"}</th><th>{fa?"کلمه (هگز)":"Word (hex)"}</th><th dir="ltr">(Word XOR Key) AND Mask</th><th>{fa?"تطبیق":"Match"}</th></tr></thead><tbody>{words.map((w,i)=><tr key={i} data-current={cam?.matches.includes(i)}><td>{i}</td><td><input aria-label={"CAM "+i} data-testid={"cam-word-"+i} dir="ltr" maxLength={2} disabled={camBusy} value={w} onChange={e=>{resetCam();setWords(old=>old.map((v,j)=>j===i?e.target.value:v));}}/></td><td dir="ltr">{cam&&cam.comparisons[i]!==null?hex(cam.comparisons[i]!,2):"—"}</td><td>{cam?Number(cam.matches.includes(i)):"—"}</td></tr>)}</tbody></table></div>
  <button className="primary" data-testid="cam-search" disabled={!invoke||camBusy||!validCam} onClick={()=>void search()}>{fa?"جستجوی انجمنی":"Search CAM"}</button>
  {camError&&<p role="alert">{fa?"نتیجه معتبر دریافت نشد.":"No valid CAM result received."}</p>}
  {cam&&<p role="status" data-testid="cam-result" dir="ltr">Matches: {cam.matches.join(", ")||"—"} · First: {cam.first??"—"}</p>}
  {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ برای موتور بومی لازم است.":"Native execution requires the desktop application."}</p>}
 </section>;
}
