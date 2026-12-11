import {useEffect,useRef,useState} from "react";
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
type Mode="source"|"destination";
type HAction={kind:string;value?:number};
type HFrame={valid:boolean;ready:boolean;bus:number|null;captured:number|null;phase:number;rejected:boolean};
type IrqAction={kind:string;device?:number;value?:number|boolean};
type IFrame={pending:number;mask:number;enabled:boolean;service:number[];eligible:number;winner:number|null;vector:number|null;grants:[boolean,boolean,boolean][];ack:number|null;ended:number|null;rejected:boolean};
const hex=(n:number|null,d=2)=>n===null?"—":n.toString(16).toUpperCase().padStart(d,"0");
const sequences:Record<Mode,string[]>={source:["offer","accept","release_data","release_ready"],destination:["request","provide","receive","release_data"]};
function parseH(text:string):HAction[]|null{
 const out:HAction[]=[];
 for(const raw of text.split(/\r?\n/)){const row=raw.trim().toLowerCase();if(!row)continue;const [kind,value,...rest]=row.split(/\s+/);
 if(rest.length||out.length>=256)return null;
 if(kind==="offer"||kind==="provide"){if(!/^[0-9a-f]{1,2}$/.test(value??""))return null;out.push({kind,value:parseInt(value,16)});}
 else if(value===undefined&&["accept","request","receive","release_data","release_ready"].includes(kind))out.push({kind});
 else return null;
 }return out;
}
function parseI(text:string):IrqAction[]|null{
 const out:IrqAction[]=[];
 for(const raw of text.split(/\r?\n/)){const row=raw.trim().toLowerCase();if(!row)continue;const [kind,value,...rest]=row.split(/\s+/);
 if(rest.length||out.length>=256)return null;
 if(kind==="request"&&/^[0-3]$/.test(value??""))out.push({kind,device:Number(value)});
 else if(kind==="mask"&&/^[0-9a-f]$/.test(value??""))out.push({kind,value:parseInt(value,16)});
 else if(kind==="enable"&&/^[01]$/.test(value??""))out.push({kind,value:value==="1"});
 else if((kind==="ack"||kind==="eoi")&&value===undefined)out.push({kind});
 else return null;
 }return out;
}
function validH(frames:HFrame[],mode:Mode,actions:HAction[]){
 if(!Array.isArray(frames)||frames.length!==actions.length)return false;
 let phase=0,valid=false,ready=false,bus:number|null=null;
 for(let i=0;i<actions.length;i++){const a=actions[i],f=frames[i];const rejected=a.kind!==sequences[mode][phase];let captured:number|null=null;
 if(!rejected){switch(a.kind){case "offer":case "provide":valid=true;bus=a.value!;break;case "request":ready=true;break;case "accept":ready=true;captured=bus;break;case "receive":ready=false;captured=bus;break;case "release_data":valid=false;bus=null;break;case "release_ready":ready=false;break;}phase=(phase+1)%4;}
 if(!f||f.phase!==phase||f.valid!==valid||f.ready!==ready||f.bus!==bus||f.captured!==captured||f.rejected!==rejected)return false;
 }return true;
}
function validI(frames:IFrame[],actions:IrqAction[]){
 if(!Array.isArray(frames)||frames.length!==actions.length)return false;
 let pending=0,mask=15,enabled=true;const service:number[]=[];
 const eligible=()=>enabled?pending&mask&(service.length?(1<<service[service.length-1])-1:15):0;
 const winner=(bits:number)=>[0,1,2,3].find(v=>bits&(1<<v))??null;
 for(let i=0;i<actions.length;i++){const a=actions[i],f=frames[i];let ack:number|null=null,ended:number|null=null,rejected=false;
 switch(a.kind){case "request":pending|=1<<a.device!;break;case "mask":mask=Number(a.value);break;case "enable":enabled=Boolean(a.value);break;
 case "ack":ack=winner(eligible());if(ack===null)rejected=true;else{pending&=~(1<<ack);service.push(ack);}break;
 case "eoi":ended=service.pop()??null;rejected=ended===null;break;}
 const bits=eligible(),w=winner(bits);let incoming=bits!==0;
 const grants=[0,1,2,3].map(v=>{const accepted=incoming&&Boolean(bits&(1<<v)),out=incoming&&!accepted;const g=[incoming,accepted,out];incoming=out;return g;});
 if(!f||f.pending!==pending||f.mask!==mask||f.enabled!==enabled||JSON.stringify(f.service)!==JSON.stringify(service)||f.eligible!==bits||f.winner!==w||f.vector!==(w===null?null:256+4*w)||f.ack!==ack||f.ended!==ended||f.rejected!==rejected||JSON.stringify(f.grants)!==JSON.stringify(grants))return false;
 }return true;
}
const defaultH=(mode:Mode)=>mode==="source"?"offer AB\nrelease_ready\naccept\nrelease_data\nrelease_ready":"request\nprovide AB\nrelease_ready\nreceive\nrelease_data";
const defaultI="request 3\nack\nrequest 1\nack\nrequest 2\nack\nrequest 0\nack\neoi\neoi\nack\neoi\neoi";
export function IoControlLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",invoke=tauri?.core?.invoke;
 const [mode,setMode]=useState<Mode>("source"),[h,setH]=useState(defaultH("source")),[irq,setIrq]=useState(defaultI);
 const [hs,setHs]=useState<HFrame[]>([]),[is,setIs]=useState<IFrame[]>([]),[hi,setHi]=useState(0),[ii,setIi]=useState(0);
 const [busy,setBusy]=useState<"h"|"i"|null>(null),[error,setError]=useState<"h"|"i"|null>(null);
 const rev=useRef(0),lock=useRef(false);useEffect(()=>()=>{rev.current++;},[]);
 const ha=parseH(h),ia=parseI(irq);
 function resetH(){rev.current++;setHs([]);setHi(0);setError(null);}
 function resetI(){rev.current++;setIs([]);setIi(0);setError(null);}
 async function run(kind:"h"|"i"){
 if(!invoke||busy||lock.current||!(kind==="h"?ha?.length:ia?.length))return;
 lock.current=true;const id=++rev.current;setBusy(kind);setError(null);
 try{
 if(kind==="h"&&ha){setHs([]);setHi(0);const t=await invoke<{mode:Mode;frames:HFrame[]}>("trace_handshake",{mode,actions:ha});if(id!==rev.current)return;if(t?.mode!==mode||!validH(t.frames,mode,ha))throw Error("Invalid handshake trace");setHs(t.frames);}
 else if(ia){setIs([]);setIi(0);const t=await invoke<{frames:IFrame[]}>("trace_interrupts",{actions:ia});if(id!==rev.current)return;if(!t||!validI(t.frames,ia))throw Error("Invalid IRQ trace");setIs(t.frames);}
 }catch{if(id===rev.current)setError(kind);}finally{lock.current=false;if(id===rev.current)setBusy(null);}
 }
 const hf=hs[hi],f=is[ii];
 const controls=(prefix:string,index:number,total:number,set:(n:number)=>void)=><div className="seqControls"><button disabled={index===0} onClick={()=>set(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid={prefix+"-position"} dir="ltr">{index+1} / {total}</span><button data-testid={prefix+"-next"} disabled={index===total-1} onClick={()=>set(index+1)}>{fa?"بعد":"Next"}</button><button data-testid={prefix+"-last"} disabled={index===total-1} onClick={()=>set(total-1)}>{fa?"پایان":"Last"}</button></div>;
 return <section className="interactiveLesson" data-testid="io-control-lab">
 <h2>{fa?"انتقال ناهمگام (Handshake)":"Asynchronous handshake"}</h2><p>{fa?"چهار رویداد مرتب‌شده؛ نه سیکل ثابت ساعت. رویداد نامعتبر بدون تغییر وضعیت رد می‌شود.":"Four ordered events, not fixed clock cycles. An out-of-order action is rejected without changing state."}</p>
 <label>{fa?"آغازکننده":"Initiator"}<select data-testid="handshake-mode" value={mode} disabled={!!busy} onChange={e=>{const m=e.target.value as Mode;resetH();setMode(m);setH(defaultH(m));}}><option value="source">{fa?"مبدأ":"Source"}</option><option value="destination">{fa?"مقصد":"Destination"}</option></select></label>
 <label>{fa?"رویدادها (هگز)":"Events (hex)"}<textarea data-testid="handshake-source" dir="ltr" rows={5} maxLength={8192} disabled={!!busy} value={h} onChange={e=>{resetH();setH(e.target.value);}}/></label><p className="hint" dir="ltr">offer XX · accept · request · provide XX · receive · release_data · release_ready</p>
 <button className="primary" data-testid="handshake-run" disabled={!invoke||!!busy||!ha?.length} onClick={()=>void run("h")}>{fa?"اجرای انتقال":"Run handshake"}</button>
 {ha===null&&<p role="alert">{fa?"رویداد نامعتبر است.":"Invalid event."}</p>}{error==="h"&&<p role="alert">{fa?"رد معتبر دریافت نشد.":"No valid trace received."}</p>}
 {hf&&<div className="cpuTraceDebugger">{controls("handshake",hi,hs.length,setHi)}<p data-testid="handshake-event" dir="ltr">VALID {Number(hf.valid)} · READY {Number(hf.ready)} · BUS {hex(hf.bus)} · CAPTURE {hex(hf.captured)} · {hf.rejected?"REJECTED":"ACCEPTED"}</p><div className="cpuTraceTable"><table><thead><tr><th>Event</th><th>VALID</th><th>READY</th><th>Bus</th><th>Capture</th><th>{fa?"وضعیت":"Status"}</th></tr></thead><tbody>{hs.map((v,i)=><tr key={i} data-current={i===hi}><td><button onClick={()=>setHi(i)}>{ha?.[i]?.kind}</button></td><td>{Number(v.valid)}</td><td>{Number(v.ready)}</td><td>{hex(v.bus)}</td><td>{hex(v.captured)}</td><td>{v.rejected?"REJECTED":"OK"}</td></tr>)}</tbody></table></div></div>}
 <h2>{fa?"کنترلر وقفه با اولویت":"Priority interrupt controller"}</h2><p>{fa?"چهار دستگاه؛ صفر بالاترین اولویت است. ماسک یک اجازه می‌دهد. وقفه بالاتر می‌تواند تودرتو شود، ACK درخواست را پاک و EOI سرویس جاری را خاتمه می‌دهد. آدرس بردار نمونه آموزشی است؛ به پردازنده پایه متصل نیست.":"Four devices; zero has highest priority. A one mask bit enables a request. Higher priority may nest; ACK clears the selected request, EOI ends the current service. Vectors are teaching examples, not Basic Computer hardware."}</p>
 <label>{fa?"دنباله کنترل":"Control sequence"}<textarea data-testid="irq-source" dir="ltr" rows={8} maxLength={8192} disabled={!!busy} value={irq} onChange={e=>{resetI();setIrq(e.target.value);}}/></label><p className="hint" dir="ltr">request 0–3 · mask 0–F · enable 0/1 · ack · eoi</p>
 <button className="primary" data-testid="irq-run" disabled={!invoke||!!busy||!ia?.length} onClick={()=>void run("i")}>{fa?"اجرای کنترلر":"Run controller"}</button>
 {ia===null&&<p role="alert">{fa?"دستور نامعتبر است.":"Invalid command."}</p>}{error==="i"&&<p role="alert">{fa?"رد معتبر دریافت نشد.":"No valid trace received."}</p>}
 {f&&<div className="cpuTraceDebugger">{controls("irq",ii,is.length,setIi)}<p data-testid="irq-event" dir="ltr">Pending {hex(f.pending,1)} · Mask {hex(f.mask,1)} · Eligible {hex(f.eligible,1)} · IE {Number(f.enabled)} · {f.rejected?"REJECTED":"ACCEPTED"}</p><p data-testid="irq-service" dir="ltr">Service: {f.service.join(" → ")||"—"} · ACK {f.ack??"—"} · EOI {f.ended??"—"}</p><p data-testid="irq-winner" dir="ltr">Winner {f.winner??"—"} · Vector {hex(f.vector,4)}</p>
 <div className="cpuTraceTable"><table><thead><tr><th>IRQ</th><th>Pending</th><th>Mask</th><th>Grant in</th><th>Accepted</th><th>Grant out</th></tr></thead><tbody>{f.grants.map((g,i)=><tr key={i} data-current={g[1]}><td>{i}</td><td>{(f.pending>>i)&1}</td><td>{(f.mask>>i)&1}</td>{g.map((v,j)=><td key={j}>{Number(v)}</td>)}</tr>)}</tbody></table></div></div>}
 {!invoke&&<p className="hint">{fa?"نسخه دسکتاپ لازم است.":"Native execution requires the desktop application."}</p>}
 </section>;
}
