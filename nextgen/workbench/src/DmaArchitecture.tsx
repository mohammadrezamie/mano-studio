import {useState} from "react";
type Lang="en"|"fa";
type Action="C"|"D";
type Frame={action:Action;idle:boolean;before:{ac:number;pc:number};after:{ac:number;pc:number};ticks:{timing:number;rtl:string;read:[number,number]|null;write:[number,number]|null}[];transfers:{address:number;before:number;value:number;after:number;write:boolean}[];remaining:number;completion:boolean};
const hex=(n:number,d=4)=>n.toString(16).toUpperCase().padStart(d,"0");
export function DmaScheduleDesigner({lang,schedule,disabled,onChange}:{lang:Lang;schedule:string;disabled:boolean;onChange:(s:string)=>void}){
 const fa=lang==="fa",raw=schedule.trim(),parts=raw?raw.toUpperCase().split(/\s+/):[];
 const valid=parts.length<=128&&parts.every(v=>v==="C"||v==="D");
 const [selected,setSelected]=useState(0);
 const index=Math.min(selected,Math.max(0,parts.length-1));
 function update(next:string[],i:number){onChange(next.join(" "));setSelected(Math.max(0,Math.min(i,next.length-1)));}
 function append(a:Action){if(valid&&parts.length<128)update([...parts,a],parts.length);}
 function move(delta:number){const j=index+delta;if(!valid||j<0||j>=parts.length)return;const next=[...parts];[next[index],next[j]]=[next[j],next[index]];update(next,j);}
 return <section className="architectureSchedule" aria-label={fa?"طراح ترتیب اجرای سیستم":"System schedule designer"}>
 <div className="architectureHeading"><h3>{fa?"طراح بصری زمان‌بندی":"Visual schedule designer"}</h3><span dir="ltr">{parts.length} / 128</span></div>
 <p className="hint">{fa?"بلوک‌های دستور پردازنده و انتقال DMA را بچینید. ترتیب متن و بلوک‌ها یکی است.":"Arrange CPU instructions and DMA grants. The blocks and text represent the same schedule."}</p>
 <div className="seqControls">
 <button data-testid="dma-add-cpu" disabled={disabled||!valid||parts.length>=128} onClick={()=>append("C")}>+ CPU</button>
 <button data-testid="dma-add-dma" disabled={disabled||!valid||parts.length>=128} onClick={()=>append("D")}>+ DMA</button>
 <button data-testid="dma-move-earlier" disabled={disabled||!valid||index===0||!parts.length} onClick={()=>move(-1)}>{fa?"زودتر":"Earlier"}</button>
 <button data-testid="dma-move-later" disabled={disabled||!valid||index>=parts.length-1} onClick={()=>move(1)}>{fa?"دیرتر":"Later"}</button>
 <button data-testid="dma-remove-step" disabled={disabled||!valid||!parts.length} onClick={()=>update(parts.filter((_,i)=>i!==index),index)}>{fa?"حذف مرحله":"Remove step"}</button>
 </div>
 {valid?<div className="architectureTimeline" dir="ltr" data-testid="dma-schedule-blocks">{parts.map((a,i)=><button key={i} data-testid={"dma-block-"+i} data-owner={a} aria-pressed={i===index} disabled={disabled} onClick={()=>setSelected(i)}><small>{i+1}</small><strong>{a==="C"?"CPU":"DMA"}</strong></button>)}</div>:<p role="status">{fa?"ابتدا متن زمان‌بندی را اصلاح کنید.":"Correct the schedule text before editing blocks."}</p>}
 </section>;
}
export function DmaArchitectureTrace({lang,frame,index,total}:{lang:Lang;frame:Frame;index:number;total:number}){
 const fa=lang==="fa";
 // Each native clock/word transfer is selectable. No synthetic bus event.
 const [selected,setSelected]=useState(0);
 const count=frame.action==="C"?frame.ticks.length:frame.transfers.length;
 const detail=Math.min(selected,Math.max(0,count-1));
 const tick=frame.action==="C"?frame.ticks[detail]:undefined;
 const word=frame.action==="D"?frame.transfers[detail]:undefined;
 const access=tick?.read??tick?.write??(word?[word.address,word.value]:null);
 const read=!!tick?.read||!!word&&!word.write;
 const owner=frame.idle?"idle":frame.action==="C"?"cpu":"dma";
 const link=access?owner:"idle";
 return <section className="architectureTrace" data-testid="dma-architecture" aria-label={fa?"مسیر انتقال داده ثبت‌شده":"Recorded system dataflow"}>
 <div className="architectureHeading"><h3>{fa?"معماری و جریان داده":"Architecture and dataflow"}</h3><span dir="ltr" data-testid="dma-owner">{owner.toUpperCase()} · {index+1}/{total}</span></div>
 <div className="architectureDiagram" dir="ltr">
 <svg viewBox="0 0 640 230" role="img" aria-label={fa?"پردازنده و کنترلر DMA با حافظه مشترک":"CPU and DMA controller sharing RAM"}>
 <g className="archLink" data-active={link==="cpu"}><path d="M170 78 V120 H320 V150"/>{link==="cpu"&&<path className="archArrow" d={read?"M162 87 L170 78 L178 87":"M312 141 L320 150 L328 141"}/>}</g>
 <g className="archLink" data-active={link==="dma"}><path d="M470 78 V120 H320 V150"/>{link==="dma"&&<path className="archArrow" d={read?"M462 87 L470 78 L478 87":"M312 141 L320 150 L328 141"}/>}</g>
 <g className="archNode" data-active={owner==="cpu"}><rect x="45" y="12" width="250" height="66" rx="14"/><text x="170" y="36">Basic Computer</text><text x="170" y="59" className="archMinor">AC {hex(frame.after.ac)} · PC {hex(frame.after.pc,3)}</text></g>
 <g className="archNode" data-active={owner==="dma"}><rect x="345" y="12" width="250" height="66" rx="14"/><text x="470" y="36">DMA Controller</text><text x="470" y="59" className="archMinor">{frame.remaining} remaining</text></g>
 <g className="archNode" data-active={!!access}><rect x="195" y="150" width="250" height="66" rx="14"/><text x="320" y="174">Shared RAM</text><text x="320" y="198" className="archMinor">4096 × 16-bit words</text></g>
 </svg>
 </div>
 <div className="architectureTimeline" dir="ltr" aria-label={fa?"انتخاب ریزعملیات یا انتقال کلمه":"Select microcycle or word transfer"}>{Array.from({length:count},(_,i)=><button key={i} data-testid={"dma-detail-"+i} aria-pressed={detail===i} onClick={()=>setSelected(i)}><strong>{frame.action==="C"?"T"+frame.ticks[i].timing:"W"+(i+1)}</strong></button>)}</div>
 <p data-testid="dma-bus-event" dir="ltr">{access?(read?"READ":"WRITE")+" · M["+hex(access[0],3)+"] = "+hex(access[1]):frame.idle?"IDLE":"NO MEMORY ACCESS"}</p>
 {tick&&<code dir="ltr">{tick.rtl}</code>}
 <p className="hint">{fa?"مسیر فعال بر اساس انتقال ثبت‌شده موتور Rust است؛ مقادیر ثبات و تعداد باقی‌مانده مربوط به پایان مرحله هستند.":"The active path is based on the recorded Rust transfer; register and remaining-count values describe the end of the schedule step."}</p>
 </section>;
}
