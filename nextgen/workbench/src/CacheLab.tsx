import {useEffect,useMemo,useRef,useState} from "react";
import {cacheAddressFields,changedCacheLines} from "./memory-trace-presentation.js";
import {AddressFields,TracePosition,TraceRate,TraceChangeSummary} from "./MemoryTracePresentation";
type Ways=1|2|4|8;
type Replacement="lru"|"fifo";
type Policy="back"|"through";
type Request={kind:"read";address:number}|{kind:"write";address:number;value:number}|{kind:"flush"};
type Totals={hits:number;misses:number;reads:number;writes:number};
type Line={tag:number|null;data:number[];dirty:boolean;inserted:number;used:number};
type Frame={kind:Request["kind"];address:number|null;tag:number|null;set:number|null;offset:number|null;way:number|null;hit:boolean|null;value:number|null;evicted_block:number|null;written_back:boolean;ram_reads:number;ram_writes:number;lines:Line[];totals:Totals};
type Trace={ways:Ways;replacement:Replacement;policy:Policy;frames:Frame[];ram:number[]};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const hex=(n:number,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
const emptyTotals:Totals={hits:0,misses:0,reads:0,writes:0};
const examples=[
 ["Conflict","تداخل","R 000\nR 020\nR 000\nR 020\nR 001\nR 021"],
 ["Replacement","جایگزینی","R 000\nR 020\nR 000\nR 040"],
 ["Dirty eviction","بازنوشت","W 000 1234\nR 020\nW 021 ABCD\nFLUSH\nR 000"],
] as const;
function parse(source:string):{requests:Request[];error:number|null}{
 const rows=source.split(/\r?\n/);const requests:Request[]=[];
 if(source.length>8192)return {requests:[],error:1};
 for(let i=0;i<rows.length;i++){
  const row=rows[i].trim();if(!row)continue;
  const tokens=row.toUpperCase().split(/\s+/);
  const a=tokens[1]??"",v=tokens[2]??"";
  if(tokens.length===1&&tokens[0]==="FLUSH")requests.push({kind:"flush"});
  else if(/^[0-3]?[0-9A-F]{1,2}$/.test(a)&&parseInt(a,16)<1024){
   const address=parseInt(a,16);
   if(tokens[0]==="R"&&tokens.length===2)requests.push({kind:"read",address});
   else if(tokens[0]==="W"&&tokens.length===3&&/^[0-9A-F]{1,4}$/.test(v))requests.push({kind:"write",address,value:parseInt(v,16)});
   else return {requests:[],error:i+1};
  }else return {requests:[],error:i+1};
  if(requests.length>256)return {requests:[],error:i+1};
 }
 return {requests,error:null};
}
function word(x:number){return Number.isInteger(x)&&x>=0&&x<=65535;}
function valid(t:Trace,ways:Ways,replacement:Replacement,policy:Policy,requests:Request[]){
 if(!t||t.ways!==ways||t.replacement!==replacement||t.policy!==policy||!Array.isArray(t.frames)||t.frames.length!==requests.length||!Array.isArray(t.ram)||t.ram.length!==1024||!t.ram.every(word))return false;
 const sets=8/ways;let totals={...emptyTotals};
 for(let i=0;i<requests.length;i++){
  const f=t.frames[i],r=requests[i];
  if(!f||f.kind!==r.kind||!Array.isArray(f.lines)||f.lines.length!==8||!f.totals||!Number.isInteger(f.ram_reads)||!Number.isInteger(f.ram_writes)||f.ram_reads<0||f.ram_writes<0||f.ram_writes>32)return false;
  if(r.kind==="flush"){
   if(f.address!==null||f.hit!==null||f.value!==null||f.ram_reads!==0||f.lines.some(l=>l.dirty))return false;
  }else{
   const block=Math.floor(r.address/4),tag=Math.floor(block/sets),set=block%sets,offset=r.address%4;
   if(f.address!==r.address||f.tag!==tag||f.set!==set||f.offset!==offset||typeof f.hit!=="boolean"||typeof f.way!=="number"||!Number.isInteger(f.way)||f.way<0||f.way>=ways||f.ram_reads!==(f.hit?0:4)||f.value===null||!word(f.value))return false;
   if(r.kind==="write"&&f.value!==r.value)return false;
   const line=f.lines[set*ways+f.way];
   if(!line||line.tag!==tag||line.data?.[offset]!==f.value)return false;
   if(f.hit)totals.hits++;else totals.misses++;
  }
  for(const l of f.lines)if(!l||!Array.isArray(l.data)||l.data.length!==4||!l.data.every(word)||typeof l.dirty!=="boolean"||(l.tag!==null&&(!Number.isInteger(l.tag)||l.tag<0||l.tag>=256/sets))||(l.tag===null&&l.dirty)||(policy==="through"&&l.dirty))return false;
  totals.reads+=f.ram_reads;totals.writes+=f.ram_writes;
  if(Object.keys(totals).some(k=>totals[k as keyof Totals]!==f.totals[k as keyof Totals]))return false;
 }
 return true;
}
export function CacheLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [source,setSource]=useState<string>(examples[0][2]),[ways,setWays]=useState<Ways>(1),[replacement,setReplacement]=useState<Replacement>("lru"),[policy,setPolicy]=useState<Policy>("back");
 const [runs,setRuns]=useState<Trace[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(false),[ramAddress,setRamAddress]=useState("000");
 const revision=useRef(0),lock=useRef(false);useEffect(()=>()=>{revision.current++;},[]);
 const parsed=useMemo(()=>parse(source),[source]);
 function reset(){revision.current++;setRuns([]);setIndex(0);setError(false);setBusy(false);}
 async function run(compare:boolean){
  if(!invoke||busy||lock.current||parsed.error!==null||!parsed.requests.length)return;
  lock.current=true;const id=++revision.current;setBusy(true);setError(false);setRuns([]);setIndex(0);
  try{
   const configs:Ways[]=compare?[1,2,4,8]:[ways];
   const result:Trace[]=[];
   for(const w of configs){const t=await invoke<Trace>("trace_cache",{ways:w,replacement,policy,requests:parsed.requests});if(id!==revision.current)return;if(!valid(t,w,replacement,policy,parsed.requests))throw Error("Invalid cache trace");result.push(t);}
   if(id===revision.current)setRuns(result);
  }catch{if(id===revision.current)setError(true);}finally{lock.current=false;if(id===revision.current)setBusy(false);}
 }
 const trace=runs.find(t=>t.ways===ways)??runs[0],frame=trace&&index>0?trace.frames[index-1]:null,total=frame?.totals??emptyTotals;
 const addressFields=frame?.address!=null&&trace?cacheAddressFields(frame.address,trace.ways):null;
 const lines=frame?.lines??Array.from({length:8},():Line=>({tag:null,data:[0,0,0,0],dirty:false,inserted:0,used:0}));
 const priorLines=trace&&index>1?trace.frames[index-2].lines:Array.from({length:8},():Line=>({tag:null,data:[0,0,0,0],dirty:false,inserted:0,used:0}));
 const changed=frame?changedCacheLines(priorLines,frame.lines):[];
 const ramIndex=/^[0-3]?[0-9a-f]{1,2}$/i.test(ramAddress)?parseInt(ramAddress,16):null;
 const final=!!trace&&index===trace.frames.length;
 return <section className="interactiveLesson" data-testid="cache-lab">
  <div className="lessonBanner"><div><span className="eyebrow">{fa?"فصل ۱۲ · سازمان حافظه":"CHAPTER 12 · MEMORY ORGANIZATION"}</span><h2>{fa?"آزمایشگاه حافظه نهان":"Cache mapping & policy laboratory"}</h2><p>{fa?"حافظه اصلی ۱۰۲۴ کلمه ۱۶ بیتی، ۸ خط چهارکلمه‌ای و تخصیص در نوشتن. هر آزمایش از RAM صفر و کش خالی آغاز می‌شود. ترافیک بر حسب کلمه است، نه سیکل CPU.":"1024 words of 16-bit RAM, eight four-word lines, write allocation. Each experiment starts with zero RAM and an empty cache. Traffic is counted in words, not CPU cycles."}</p></div></div>
  <div className="seqControls">{examples.map(([en,f,text],i)=><button key={i} data-testid={"cache-case-"+i} disabled={busy} onClick={()=>{reset();setSource(text);}}>{fa?f:en}</button>)}</div>
  <div className="cpuDebugControls"><label>{fa?"تعداد راه":"Associativity"}<select data-testid="cache-ways" value={ways} disabled={busy} onChange={e=>{const w=Number(e.target.value) as Ways;if(runs.some(r=>r.ways===w))setWays(w);else{reset();setWays(w);}}}>{[1,2,4,8].map(w=><option key={w} value={w}>{w===1?(fa?"مستقیم":"Direct mapped"):w===8?(fa?"تمام‌انجمنی":"Fully associative"):w+"-way"}</option>)}</select></label>
   <label>{fa?"جایگزینی":"Replacement"}<select data-testid="cache-replacement" value={replacement} disabled={busy} onChange={e=>{reset();setReplacement(e.target.value as Replacement);}}><option value="lru">LRU</option><option value="fifo">FIFO</option></select></label>
   <label>{fa?"سیاست نوشتن":"Write policy"}<select data-testid="cache-policy" value={policy} disabled={busy} onChange={e=>{reset();setPolicy(e.target.value as Policy);}}><option value="back">{fa?"بازنوشت":"Write-back"}</option><option value="through">{fa?"نوشتن مستقیم":"Write-through"}</option></select></label></div>
  <label>{fa?"دنباله درخواست‌ها (هگز، یک درخواست در هر خط)":"Access sequence (hex, one request per line)"}<textarea data-testid="cache-source" dir="ltr" rows={6} value={source} maxLength={8192} disabled={busy} onChange={e=>{reset();setSource(e.target.value);}} spellCheck={false}/></label>
  <p className="hint" dir="ltr">R 000 · W 020 ABCD · FLUSH · 000–3FF · max 256</p>
  {parsed.error!==null&&<p role="alert" data-testid="cache-input-error">{fa?"درخواست نامعتبر یا بیش از حد در خط ":"Invalid or excessive request on line "}{parsed.error}</p>}
  <div className="seqControls"><button className="primary" data-testid="cache-run" disabled={!invoke||busy||parsed.error!==null||!parsed.requests.length} onClick={()=>void run(false)}>{fa?"اجرای آزمایش":"Run experiment"}</button><button data-testid="cache-compare" disabled={!invoke||busy||parsed.error!==null||!parsed.requests.length} onClick={()=>void run(true)}>{fa?"مقایسه هر چهار نگاشت":"Compare all four mappings"}</button></div>
  {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ برای موتور بومی لازم است.":"Native execution requires the desktop application."}</p>}{busy&&<p role="status">{fa?"در حال محاسبه…":"Calculating…"}</p>}{error&&<p role="alert" data-testid="cache-error">{fa?"رد معتبر حافظه دریافت نشد.":"No valid cache trace received."}</p>}
  {trace&&<div className="cpuTraceDebugger">
   {runs.length===4&&<div className="cpuTraceTable"><table data-testid="cache-comparison"><thead><tr><th>{fa?"راه":"Ways"}</th><th>Hit</th><th>Miss</th><th>{fa?"خواندن RAM":"RAM reads"}</th><th>{fa?"نوشتن RAM":"RAM writes"}</th></tr></thead><tbody>{runs.map(t=>{const v=index?t.frames[index-1].totals:emptyTotals;return <tr key={t.ways}><td><button data-testid={"cache-view-"+t.ways} onClick={()=>setWays(t.ways)}>{t.ways}</button></td><td>{v.hits}</td><td>{v.misses}</td><td>{v.reads}</td><td>{v.writes}</td></tr>;})}</tbody></table></div>}
   <div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(0)}>{fa?"ابتدا":"First"}</button><button data-testid="cache-prev" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>{fa?"قبل":"Previous"}</button><span data-testid="cache-position" dir="ltr">{index} / {trace.frames.length}</span><button data-testid="cache-next" disabled={final} onClick={()=>setIndex(i=>i+1)}>{fa?"بعد":"Next"}</button><button data-testid="cache-last" disabled={final} onClick={()=>setIndex(trace.frames.length)}>{fa?"پایان":"Last"}</button></div>
   <TracePosition lang={lang} prefix="cache" min={0} max={trace.frames.length} value={index} onChange={setIndex}/>
   <div className="memoryTraceRates"><TraceRate lang={lang} label={fa?"نسبت اصابت":"Cache hit rate"} count={total.hits} total={total.hits+total.misses} testId="cache-hit-rate"/><TraceRate lang={lang} label={fa?"نسبت عدم اصابت":"Cache miss rate"} count={total.misses} total={total.hits+total.misses} testId="cache-miss-rate"/></div>
   <div className="cpuReportMetrics">{([["Hit",total.hits],["Miss",total.misses],["RAM reads",total.reads],["RAM writes",total.writes]] as const).map(([label,v],i)=><div key={label}><small>{label}</small><strong data-testid={"cache-metric-"+i}>{v}</strong></div>)}</div>
   {addressFields&&<AddressFields lang={lang} testId="cache-address-fields" fields={[{label:"Tag",value:addressFields.tag},{label:"Set",value:addressFields.set},{label:"Offset",value:addressFields.offset}]}/>}
   {frame&&<p data-testid="cache-access" dir="ltr">{frame.kind.toUpperCase()} {frame.address===null?"":hex(frame.address,3)} · {frame.hit===null?"FLUSH":frame.hit?"HIT":"MISS"} {frame.tag!==null&&" · Tag "+hex(frame.tag,2)+" · Set "+frame.set+" · Offset "+frame.offset+" · Way "+frame.way}{frame.value!==null&&" · Value "+hex(frame.value)}{frame.evicted_block!==null&&" · Evicted block "+hex(frame.evicted_block,2)}{frame.written_back&&" · WRITE-BACK"}</p>}
   {frame&&<TraceChangeSummary lang={lang} label={fa?"خطوط تغییرکردهٔ کش":"Changed cache lines"} changed={changed.map(i=>"Set "+Math.floor(i/trace.ways)+" · Way "+i%trace.ways)} testId="cache-changed-lines"/>}
   <div className="cpuTraceTable" tabIndex={0}><table data-testid="cache-lines"><thead><tr><th>Set</th><th>Way</th><th>Tag</th><th>{fa?"معتبر":"Valid"}</th><th>Dirty</th><th>W0</th><th>W1</th><th>W2</th><th>W3</th></tr></thead><tbody>{lines.map((l,i)=><tr key={i} data-current={frame?.set===Math.floor(i/trace.ways)&&frame?.way===i%trace.ways}><td>{Math.floor(i/trace.ways)}</td><td>{i%trace.ways}</td><td>{l.tag===null?"—":hex(l.tag,2)}</td><td>{Number(l.tag!==null)}</td><td>{Number(l.dirty)}</td>{l.data.map((v,j)=><td key={j} dir="ltr">{l.tag===null?"—":hex(v)}</td>)}</tr>)}</tbody></table></div>
   <p className="hint">{fa?"نسبت‌ها فقط خواندن و نوشتن تا مرحله انتخاب‌شده را می‌شمارند؛ FLUSH دسترسی جدید نیست.":"Rates count only reads and writes through the selected step; FLUSH is not a new access."}</p>
   <p className="hint">{fa?"RAM نهایی فقط در انتهای رد نمایش داده می‌شود. خط کثیف تا تخلیه یا جایگزینی ممکن است با RAM تفاوت داشته باشد.":"Final backing RAM is shown only at the end of the trace. Dirty cached words can differ from RAM until flush or eviction."}</p>
   {final&&<label>{fa?"آدرس RAM نهایی":"Final RAM address"}<input data-testid="cache-ram-address" dir="ltr" value={ramAddress} maxLength={3} onChange={e=>setRamAddress(e.target.value)}/><output data-testid="cache-ram-value" dir="ltr">{ramIndex===null?"—":hex(trace.ram[ramIndex])}</output></label>}
  </div>}
 </section>;
}

export type CacheTrace=Trace;
export function validateCacheTrace(trace:unknown,ways:Ways,replacement:Replacement,policy:Policy,requests:Request[]):trace is CacheTrace{
 return valid(trace as Trace,ways,replacement,policy,requests);
}
