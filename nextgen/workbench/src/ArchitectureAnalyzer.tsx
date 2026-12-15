import {useEffect,useMemo,useRef,useState} from "react";
import {outputs,type Part} from "./architectureProject";
import {transitions,adjacentChange,traceWindow,signalText,traceCsv,type SignalSeries} from "./architecture-trace.js";
import {useNativeSaveFocus} from "./useNativeSaveFocus";
type Frame={edge:number;outputs:Record<string,number[]>};
type Radix="hex"|"bin"|"dec";
const exportMessages={
 en:{saved:"Saved.",cancelled:"Save cancelled.",failed:"Export failed."},
 fa:{saved:"ذخیره شد.",cancelled:"ذخیره لغو شد.",failed:"ذخیره ناموفق بود."},
};
type ExportStatus=keyof typeof exportMessages.en;
const MAX_SIGNALS=12;
export function ArchitectureAnalyzer({lang,parts,frames,cursor,onCursor,disabled,saveTrace}:{lang:"en"|"fa";parts:Part[];frames:Frame[];cursor:number;onCursor:(v:number)=>void;disabled:boolean;saveTrace:(content:string)=>Promise<string|null>}){
 const fa=lang==="fa";
 const signals=useMemo<SignalSeries[]>(()=>parts.flatMap(p=>(p.kind==="probe"?[["IN",p.width] as [string,number]]:outputs(p)).map(([label,width],i)=>({key:p.id+":"+i,label:p.id+"."+label,width,values:frames.map(f=>f.outputs[p.id][i])}))),[parts,frames]);
 const [selected,setSelected]=useState<string[]>(()=>signals.slice(0,Math.min(4,signals.length)).map(s=>s.key));
 const [radix,setRadix]=useState<Radix>("hex"),[size,setSize]=useState(16),[focus,setFocus]=useState(""),[status,setStatus]=useState<ExportStatus|null>(null),[saving,setSaving]=useState(false);
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;}},[]);
 const active=signals.filter(s=>selected.includes(s.key));
 const target=active.find(s=>s.key===focus)??active[0];
 const stats=useMemo(()=>new Map(signals.map(s=>[s.key,transitions(s.values)])),[signals]);
 const {start,end}=traceWindow(frames.length,cursor,size);
 const width=radix==="bin"?132:80,labelW=164,rowH=42,top=32,chartW=labelW+(end-start)*width;
 const prev=target?adjacentChange(stats.get(target.key)!.edges,cursor,-1):null,next=target?adjacentChange(stats.get(target.key)!.edges,cursor,1):null;
 const blocked=disabled||saving;
 const trackSaveFocus=useNativeSaveFocus(true,blocked);
 function toggle(key:string){setStatus(null);setSelected(old=>old.includes(key)?old.filter(k=>k!==key):old.length<MAX_SIGNALS?[...old,key]:old);}
 async function save(button:HTMLButtonElement){
  if(!active.length||lock.current||disabled)return;
  const settleFocus=trackSaveFocus(button);
  lock.current=true;setSaving(true);setStatus(null);
  try{
   const path=await saveTrace(traceCsv(active,frames,radix));
   if(alive.current)setStatus(path?"saved":"cancelled");
  }catch{if(alive.current)setStatus("failed");}
  finally{settleFocus();lock.current=false;if(alive.current)setSaving(false);}
 }
 return <section className="archAnalyzer" data-testid="arch-analyzer">
 <div className="architectureHeading"><h3>{fa?"تحلیلگر منطقی":"Logic analyzer"}</h3><span dir="ltr">{frames.length} {fa?"نمونه":"samples"}</span></div>
 <p className="hint">{fa?"نمونه‌های ثبت‌شده پس از تثبیت ترکیبی در هر لبه ساعت؛ نه تأخیر فیزیکی یا پالس‌های بین لبه‌ها.":"Recorded settled samples at each clock edge; not physical delay or inter-edge glitches."}</p>
 <details open><summary>{fa?"سیگنال‌های مورد بررسی":"Signals"} ({active.length}/{MAX_SIGNALS})</summary><div className="archSignalPicker" dir="ltr">{signals.map(s=><label key={s.key}><input type="checkbox" data-testid={"arch-signal-"+s.key} checked={selected.includes(s.key)} disabled={blocked||(!selected.includes(s.key)&&active.length>=MAX_SIGNALS)} onChange={()=>toggle(s.key)}/>{s.label} · {s.width}b</label>)}</div></details>
 <div className="seqControls">
 <label>{fa?"مبنا":"Radix"}<select data-testid="arch-trace-radix" value={radix} disabled={blocked} onChange={e=>{setRadix(e.target.value as Radix);setStatus(null);}}><option value="hex">HEX</option><option value="bin">BIN</option><option value="dec">DEC</option></select></label>
 <label>{fa?"اندازه پنجره":"Window"}<select value={size} onChange={e=>setSize(Number(e.target.value))}>{[8,16,32].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>{fa?"سیگنال تغییر":"Change signal"}<select data-testid="arch-change-signal" value={target?.key??""} disabled={!target||blocked} onChange={e=>setFocus(e.target.value)}>{active.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
 <button data-testid="arch-prev-change" disabled={blocked||prev===null} onClick={()=>{if(prev!==null)onCursor(prev);}}>{fa?"تغییر قبلی":"Previous change"}</button>
 <button data-testid="arch-next-change" disabled={blocked||next===null} onClick={()=>{if(next!==null)onCursor(next);}}>{fa?"تغییر بعدی":"Next change"}</button>
 </div>
 <div className="archCursor" dir="ltr"><label htmlFor="arch-edge-cursor">{fa?"لبه":"Edge"} {cursor}</label><input id="arch-edge-cursor" data-testid="arch-edge-cursor" type="range" min={0} max={frames.length-1} value={cursor} disabled={blocked||frames.length<2} onChange={e=>onCursor(Number(e.target.value))}/><span>{frames.length-1}</span></div>
 {active.length>0&&<div className="archWaveScroll" dir="ltr">
 <svg data-testid="arch-waveform" viewBox={"0 0 "+chartW+" "+(top+active.length*rowH+8)} width={chartW} height={top+active.length*rowH+8} role="img" aria-label={fa?"نمودار زمانی سیگنال‌های انتخاب‌شده":"Selected signal timing diagram"}>
 {Array.from({length:end-start},(_,i)=><g key={i}><line x1={labelW+i*width} x2={labelW+i*width} y1={top-9} y2={top+active.length*rowH} className="archWaveGrid"/><text x={labelW+i*width+width/2} y="18" textAnchor="middle">{start+i}</text></g>)}
 <rect x={labelW+(cursor-start)*width} y="0" width={width} height={top+active.length*rowH} className="archWaveCursor"/>
 {active.map((s,row)=>{const y=top+row*rowH;return <g key={s.key}>
 <text x="8" y={y+17}>{s.label}</text><text x="8" y={y+33} className="archWaveMinor">{s.width}b</text>
 {s.values.slice(start,end).map((v,i)=>{const x=labelW+i*width,change=start+i>0&&s.values[start+i-1]!==v,level=v?y+8:y+30;return <g key={i}>
 {s.width===1?<path d={"M"+x+" "+level+" H"+(x+width)+(change?" M"+x+" "+(v?y+30:y+8)+" V"+level:"")} className="archBitWave"/>:<><rect x={x+2} y={y+5} width={width-4} height="28" rx="4" className="archBusWord" data-change={change}/><text x={x+width/2} y={y+23} textAnchor="middle">{signalText(v,s.width,radix)}</text></>}
 </g>;})}</g>;})}
 </svg></div>}
 <div className="cpuTraceTable"><table dir="ltr"><thead><tr><th>Signal</th><th>{fa?"مقدار":"Value"}</th><th>{fa?"تغییر مقدار":"Changes"}</th><th>{fa?"تغییر بیت":"Bit flips"}</th></tr></thead><tbody>{active.map(s=><tr key={s.key} data-testid={"arch-stat-"+s.key}><th scope="row">{s.label}</th><td>{signalText(s.values[cursor],s.width,radix)}</td><td>{stats.get(s.key)!.edges.length}</td><td>{stats.get(s.key)!.flips}</td></tr>)}</tbody></table></div>
 <button data-testid="arch-trace-export" aria-describedby={status?"arch-export-status":undefined} disabled={blocked||!active.length} onClick={event=>void save(event.currentTarget)}>{saving?(fa?"در حال ذخیره CSV…":"Saving CSV…"):(fa?"خروجی CSV همه نمونه‌های انتخابی":"Export all samples of selected signals (CSV)")}</button>
 {status&&<p role="status" id="arch-export-status" data-testid="arch-export-status">{exportMessages[lang][status]}</p>}
 </section>;
}
