import {useRef,useState} from "react";
import {initial,native,problem} from "./model";
type Row={a:number;b:number;clock:boolean};
type Frame={clock:boolean;d:boolean;q:boolean;rising:boolean};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
const MAX_ROWS=16;
const example=():Row[]=>[{a:0,b:1,clock:false},{a:0,b:1,clock:true},{a:1,b:1,clock:true},{a:1,b:1,clock:false},{a:1,b:1,clock:true}];
export function CaptureLesson({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",[rows,setRows]=useState(example),[net,setNet]=useState<"SUM"|"CARRY">("SUM"),[q0,setQ0]=useState(false),[frames,setFrames]=useState<Frame[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[cursor,setCursor]=useState(0);
 const rev=useRef(0);
 function invalidate(){rev.current++;setFrames(null);setBusy(false);setError("");setCursor(0);}
 async function run(){if(!native||busy||!tauri?.core?.invoke)return;const id=++rev.current;setBusy(true);setError("");setFrames(null);setCursor(0);
 try{const doc=initial();const next=await tauri.core.invoke<Frame[]>("capture_circuit",{nodes:doc.nodes,wires:doc.wires,net,initial:q0,samples:rows.map(r=>({clock:r.clock,inputs:{A:r.a,B:r.b}}))});if(id===rev.current){if(!Array.isArray(next)||next.length!==rows.length||next.some((f,i)=>typeof f?.d!=="boolean"||typeof f?.q!=="boolean"||typeof f?.rising!=="boolean"||f.clock!==rows[i].clock))throw Error("Invalid composed trace");setFrames(next);}}
 catch(e){if(id===rev.current)setError(problem(e));}finally{if(id===rev.current)setBusy(false);}}
 const active=frames?.[cursor];
 const waveRows=frames?([["CLK",frames.map(f=>f.clock)],["D",frames.map(f=>f.d)],["Q",frames.map(f=>f.q)]] as const):[];
 const waveWidth=48+rows.length*32;
 const bitColor=(v:boolean|undefined)=>v===undefined?"var(--unknown)":v?"var(--high)":"var(--low)";
 return <section className="interactiveLesson" data-testid="capture-lesson"><span className="eyebrow">{fa?"فصل ۱ + ۲ · ترکیب مدل‌ها":"CHAPTERS 1 + 2 · COMPOSITION"}</span><h2>{fa?"از مدار منطقی تا ذخیره یک بیت":"From a logic circuit to stored state"}</h2><p>{fa?"خروجی نیم‌جمع‌کننده به D متصل است. مقدار Q فقط در لبه بالارونده نمونه‌برداری می‌شود. نمونه‌ها را تغییر دهید و رد واقعی را مقایسه کنید.":"A half-adder output drives D. Q samples only on rising edges. Edit the samples and inspect the computed trace."}</p>
 <svg viewBox="0 0 360 96" role="img" aria-label={fa?"اتصال نیم‌جمع‌کننده به فلیپ‌فلاپ":"Half adder connected to D flip-flop"} style={{direction:"ltr",maxWidth:520,width:"100%"}}><g fill="var(--surface2)" stroke="var(--accent)"><rect x="10" y="12" width="116" height="72" rx="8"/><rect x="206" y="12" width="98" height="72" rx="8"/></g><g fill="none" strokeWidth="2.5"><path stroke={bitColor(active?.d)} d="M126 42 H206"/><path stroke={bitColor(active?.q)} d="M304 42 H348"/><path stroke={bitColor(active?.clock)} d="M185 72 H206 L216 72 L206 78 M206 66 L216 72"/></g><g fill="var(--text)" fontSize="12" textAnchor="middle"><text x="68" y="34">HALF ADDER</text><text x="68" y="58">{net}</text><text x="255" y="35">D → Q</text><text x="255" y="58">FLIP-FLOP</text><text x="174" y="65">CLK</text><text x="332" y="34">Q={active?Number(active.q):"?"}</text></g></svg>
 <div className="seqControls"><label>{fa?"خروجی متصل":"Connected net"}<select data-testid="capture-net" value={net} onChange={e=>{invalidate();setNet(e.target.value as "SUM"|"CARRY");}}><option>SUM</option><option>CARRY</option></select></label><button aria-pressed={q0} onClick={()=>{invalidate();setQ0(!q0);}}>Q₀ = {Number(q0)}</button><button onClick={()=>{invalidate();setRows(example());setQ0(false);setNet("SUM");}}>{fa?"بازنشانی":"Reset"}</button><button className="primary" data-testid="capture-run" disabled={!native||busy} onClick={()=>void run()}>{busy?(fa?"در حال محاسبه":"Calculating"):(fa?"محاسبه رد مشترک":"Calculate composed trace")}</button></div>
 {!native&&<p className="hint">{fa?"محاسبه این اتصال در نسخه دسکتاپ فعال است.":"This composed trace is available in the desktop app."}</p>}
 {frames&&<div className="captureStepper"><button disabled={cursor===0} onClick={()=>setCursor(v=>Math.max(0,v-1))}>{fa?"گام قبل":"Previous"}</button><strong dir="ltr">{cursor+1}/{frames.length}</strong><button disabled={cursor===frames.length-1} onClick={()=>setCursor(v=>Math.min(frames.length-1,v+1))}>{fa?"گام بعد":"Next"}</button><span>{active?.rising?(fa?"لبه بالارونده · نمونه‌برداری":"Rising edge · capture"):(fa?"حفظ وضعیت":"Hold state")}</span></div>}
 <div className="seqControls"><button type="button" data-testid="capture-add" disabled={rows.length>=MAX_ROWS} onClick={()=>{invalidate();setRows(prev=>prev.length<MAX_ROWS?[...prev,{...prev[prev.length-1],clock:!prev[prev.length-1].clock}]:prev);}}>{fa?"افزودن نمونه ساعت":"Add clock sample"}</button><button type="button" data-testid="capture-remove" disabled={rows.length<=1} onClick={()=>{invalidate();setRows(prev=>prev.length>1?prev.slice(0,-1):prev);}}>{fa?"حذف نمونه آخر":"Remove last sample"}</button><span className="hint" dir="ltr">{rows.length}/{MAX_ROWS}</span></div>
 <div className="seqTableScroll"><table className="seqTable" dir="ltr"><thead><tr>{["#","A","B","CLK","D","Q","↑"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i} data-capture-active={frames&&cursor===i?"true":undefined}><th>{i+1}</th>{(["a","b","clock"] as const).map(k=><td key={k}><button aria-label={k.toUpperCase()+" "+(i+1)} aria-pressed={!!r[k]} onClick={()=>{invalidate();setRows(prev=>prev.map((row,j)=>j===i?{...row,[k]:k==="clock"?!row.clock:1-row[k]}:row));}}>{Number(r[k])}</button></td>)}<td>{frames?Number(frames[i].d):"—"}</td><td data-capture-q={i}>{frames?Number(frames[i].q):"—"}</td><td>{frames?.[i].rising?"↑":"—"}</td></tr>)}</tbody></table></div>
 {frames&&<div className="seqTableScroll" data-testid="capture-waveform"><h3>{fa?"نمودار زمانی محاسبه‌شده":"Calculated timing diagram"}</h3>
 <svg viewBox={`0 0 ${waveWidth} 142`} width={waveWidth} style={{display:"block",maxWidth:"none",direction:"ltr"}} role="img" aria-label={fa?"نمودار زمانی CLK، D و Q از رد واقعی":"CLK, D and Q timing diagram from the calculated trace"}>
 <rect x={40+cursor*32} y="14" width="32" height="118" fill="var(--accent)" opacity=".14"/>
 {frames.map((f,i)=><g key={i}><line x1={40+i*32} x2={40+i*32} y1="14" y2="132" stroke="var(--line)" strokeDasharray="2 3"/><text x={56+i*32} y="10" fontSize="10" textAnchor="middle" fill="var(--text)">{i+1}</text>{f.rising&&<line x1={40+i*32} x2={40+i*32} y1="15" y2="132" stroke="var(--accent)" strokeDasharray="4 2"/>}</g>)}
 {waveRows.map(([name,bits],row)=>{
  const y=25+row*36,level=(value:boolean)=>y+(value?0:20);
  let d=`M40 ${level(bits[0])}`;
  bits.forEach((value,i)=>{if(i>0)d+=` V${level(value)}`;d+=` H${72+i*32}`;});
  return <g key={name}><text x="4" y={y+14} fontSize="12" fill="var(--text)">{name}</text><path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5"/>{bits.map((bit,i)=><text key={i} x={56+i*32} y={level(bit)+(bit?12:-4)} fontSize="9" textAnchor="middle" fill="var(--text)">{Number(bit)}</text>)}</g>;
 })}
 </svg>
 <p className="hint">{fa?"خط‌چین رنگی لبه بالارونده ثبت‌شده است؛ ناحیه روشن نمونه انتخاب‌شده را نشان می‌دهد.":"Colored dashed lines mark recorded rising edges; the highlighted region is the selected sample."}</p></div>}
 {error&&<p role="alert">{error}</p>}<p className="hint">{fa?"مدل ایده‌آل تک‌ساعته؛ ابتدا مدار پایدار می‌شود، سپس لبه ساعت نمونه‌برداری می‌کند. تأخیر فیزیکی، بازخورد و اتصال آزاد هنوز پشتیبانی نمی‌شوند.":"Ideal single-clock model: settle the circuit, then sample the edge. Physical delay, feedback and arbitrary wiring are not yet supported."}</p></section>;
}
