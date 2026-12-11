import {useEffect,useRef,useState} from "react";
type Kind="constant"|"register"|"add"|"and"|"xor"|"not"|"mux"|"zero"|"probe";
type Part={id:string;kind:Kind;width:number;initial:number|null};
type Link={from:string;output:number;to:string;input:number};
type Frame={edge:number;outputs:Record<string,number[]>};
type Endpoint={id:string;port:number};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__?.core?.invoke;
const kinds:Kind[]=["constant","register","add","and","xor","not","mux","zero","probe"];
const names:Record<Kind,string>={constant:"Constant",register:"Register",add:"Adder",and:"AND",xor:"XOR",not:"NOT",mux:"MUX",zero:"Zero detector",probe:"Probe"};
const persian:Record<Kind,string>={constant:"ثابت",register:"ثبات",add:"جمع‌کننده",and:"AND",xor:"XOR",not:"NOT",mux:"مالتی‌پلکسر",zero:"تشخیص صفر",probe:"نمایشگر"};
const inputs=(p:Part):[string,number][]=>p.kind==="constant"?[]:p.kind==="register"?[["D",p.width],["EN",1]]:p.kind==="mux"?[["A",p.width],["B",p.width],["SEL",1]]:["add","and","xor"].includes(p.kind)?[["A",p.width],["B",p.width]]:[["IN",p.width]];
const outputs=(p:Part):[string,number][]=>p.kind==="probe"?[]:p.kind==="add"?[["SUM",p.width],["C",1]]:p.kind==="zero"?[["Z",1]]:[["OUT",p.width]];
const observed=(p:Part)=>p.kind==="probe"?[["IN",p.width] as [string,number]]:outputs(p);
const hex=(v:number,w:number)=>v.toString(16).toUpperCase().padStart(Math.ceil(w/4),"0");
const initial=(kind:Kind)=>kind==="constant"||kind==="register";
const part=(id:string,kind:Kind,width:number,value:number|null=null):Part=>({id,kind,width,initial:value});
const wire=(from:string,output:number,to:string,input:number):Link=>({from,output,to,input});
const counter=()=>({parts:[part("Q","register",4,14),part("One","constant",4,1),part("En","constant",1,1),part("Sum","add",4),part("Display","probe",4)],links:[wire("Q",0,"Sum",0),wire("One",0,"Sum",1),wire("Sum",0,"Q",0),wire("En",0,"Q",1),wire("Q",0,"Display",0)]});
const swap=()=>({parts:[part("A","register",8,0x12),part("B","register",8,0x34),part("En","constant",1,1)],links:[wire("A",0,"B",0),wire("B",0,"A",0),wire("En",0,"A",1),wire("En",0,"B",1)]});
const validFrames=(raw:unknown,parts:Part[],steps:number):raw is {frames:Frame[]}=>{
 if(!raw||typeof raw!=="object"||!("frames" in raw)||!Array.isArray(raw.frames)||raw.frames.length!==steps+1)return false;
 return raw.frames.every((f,i)=>f&&f.edge===i&&f.outputs&&typeof f.outputs==="object"&&!Array.isArray(f.outputs)&&Object.keys(f.outputs).length===parts.length&&parts.every(p=>{
  const v=f.outputs[p.id],ports=observed(p);
  return Object.hasOwn(f.outputs,p.id)&&Array.isArray(v)&&v.length===ports.length&&ports.every(([,w],j)=>Number.isInteger(v[j])&&v[j]>=0&&v[j]<2**w);
 }));
};
export function ArchitectureLab({lang}:{lang:"en"|"fa"}){
 const fa=lang==="fa",[graph,setGraph]=useState(counter),[steps,setSteps]=useState("4"),[kind,setKind]=useState<Kind>("register"),[width,setWidth]=useState(4),[source,setSource]=useState<Endpoint|null>(null),[frames,setFrames]=useState<Frame[]>([]),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false),rev=useRef(0);useEffect(()=>()=>{rev.current++;},[]);
 const {parts,links}=graph,byId=new Map(parts.map(p=>[p.id,p]));
 const current=frames[index],validSteps=/^\d{1,3}$/.test(steps)&&Number(steps)<=128;
 const complete=parts.length>0&&parts.every(p=>inputs(p).every((_,i)=>links.some(l=>l.to===p.id&&l.input===i)));
 function edit(next:typeof graph){rev.current++;setGraph(next);setFrames([]);setIndex(0);setError("");setSource(null);}
 function add(){if(parts.length>=64)return;let i=1;while(byId.has("P"+i))i++;edit({...graph,parts:[...parts,part("P"+i,kind,width,initial(kind)?0:null)]});}
 function remove(id:string){edit({parts:parts.filter(p=>p.id!==id),links:links.filter(l=>l.from!==id&&l.to!==id)});}
 function connect(to:Part,input:number){
  if(!source||busy)return;const from=byId.get(source.id);if(!from||outputs(from)[source.port]?.[1]!==inputs(to)[input]?.[1])return;
  const existing=links.find(l=>l.to===to.id&&l.input===input);if(existing||links.length>=192)return;
  edit({...graph,links:[...links,wire(from.id,source.port,to.id,input)]});
 }
 async function run(){if(!invoke||!complete||!validSteps||lock.current)return;
  lock.current=true;const id=++rev.current;setBusy(true);setError("");setFrames([]);setIndex(0);
  try{const t=await invoke<unknown>("trace_architecture",{parts,links,steps:Number(steps)});if(id!==rev.current)return;if(!validFrames(t,parts,Number(steps)))throw Error("ARCH_RESPONSE");setFrames(t.frames);}
  catch(e){if(id===rev.current)setError(e&&typeof e==="object"&&"code" in e&&typeof e.code==="string"&&/^ARCH_[A-Z_]+$/.test(e.code)?e.code:e instanceof Error&&e.message==="ARCH_RESPONSE"?"ARCH_RESPONSE":"ARCH_EXECUTION");}
  finally{lock.current=false;if(id===rev.current)setBusy(false);}
 }
 return <section className="interactiveLesson architectureWorkspace" data-testid="architecture-lab">
 <h2>{fa?"طراح آزاد مسیر داده":"Word datapath designer"}</h2>
 <p>{fa?"قطعات ۱، ۴، ۸ و ۱۶ بیتی را به هم وصل کنید. ثبات‌ها در هر لبه به‌طور همزمان به‌روزرسانی می‌شوند. این مدل آموزشی ایده‌آل است، نه مدار الکتریکی یا اتصال آزاد CPU و DMA.":"Connect 1-, 4-, 8- and 16-bit components. Registers update simultaneously on each edge. This ideal teaching model is not electrical simulation or arbitrary CPU/DMA wiring."}</p>
 <div className="seqControls">
 <button data-testid="arch-counter" disabled={busy} onClick={()=>edit(counter())}>{fa?"شمارنده نمونه":"Counter example"}</button>
 <button data-testid="arch-swap" disabled={busy} onClick={()=>edit(swap())}>{fa?"تبادل ثبات‌ها":"Register swap"}</button>
 <button data-testid="arch-empty" disabled={busy} onClick={()=>edit({parts:[],links:[]})}>{fa?"مدار خالی":"Empty graph"}</button>
 </div>
 <div className="seqControls"><label>{fa?"قطعه":"Component"}<select data-testid="arch-kind" value={kind} disabled={busy} onChange={e=>setKind(e.target.value as Kind)}>{kinds.map(k=><option key={k} value={k}>{fa?persian[k]:names[k]}</option>)}</select></label>
 <label>{fa?"پهنای بیت":"Bit width"}<select data-testid="arch-width" value={width} disabled={busy} onChange={e=>setWidth(Number(e.target.value))}>{[1,4,8,16].map(w=><option key={w}>{w}</option>)}</select></label>
 <button data-testid="arch-add" disabled={busy||parts.length>=64} onClick={add}>{fa?"افزودن":"Add component"}</button></div>
 <p className="hint">{fa?"یک خروجی و سپس ورودی هم‌پهنای آزاد را انتخاب کنید. اتصال قبلی باید ابتدا حذف شود.":"Select an output, then an unused input with the same width. Remove an existing link before replacing it."}</p>
 <p data-testid="arch-selection" role="status" dir="ltr">{source?source.id+"."+outputs(byId.get(source.id)!)[source.port][0]:"—"}</p>
 <div className="architectureParts" data-testid="arch-parts">{parts.map(p=><article key={p.id} className="architecturePart">
 <div className="architectureHeading"><strong dir="ltr">{p.id} · {p.width}b</strong><button disabled={busy} aria-label={(fa?"حذف ":"Remove ")+p.id} onClick={()=>remove(p.id)}>×</button></div>
 <small>{fa?persian[p.kind]:names[p.kind]}</small>
 {initial(p.kind)&&<label>{fa?"مقدار اولیه":"Initial value"}<input aria-label={p.id+" initial"} type="number" min={0} max={2**p.width-1} value={p.initial??0} disabled={busy} onChange={e=>{const v=Number(e.target.value);if(Number.isInteger(v)&&v>=0&&v<2**p.width)edit({...graph,parts:parts.map(x=>x.id===p.id?{...x,initial:v}:x)});}}/></label>}
 <div className="architecturePorts" dir="ltr">{inputs(p).map(([name,w],i)=>{const driver=links.find(l=>l.to===p.id&&l.input===i);return <button key={i} data-testid={"arch-in-"+p.id+"-"+i} disabled={busy||!!driver||!source||outputs(byId.get(source.id)!)[source.port][1]!==w} onClick={()=>connect(p,i)}>{name} · {w}b {driver?"✓":""}</button>;})}
 {outputs(p).map(([name,w],i)=><button key={"o"+i} data-testid={"arch-out-"+p.id+"-"+i} aria-pressed={source?.id===p.id&&source.port===i} disabled={busy} onClick={()=>setSource({id:p.id,port:i})}>{name} · {w}b</button>)}</div>
 {current&&<p data-testid={"arch-value-"+p.id} dir="ltr">{observed(p).map(([name,w],i)=>name+" "+hex(current.outputs[p.id][i],w)).join(" · ")}</p>}
 </article>)}</div>
 <div className="architectureLinks" dir="ltr" data-testid="arch-links">{links.map((l,i)=><div key={i}><code>{l.from}.{outputs(byId.get(l.from)!)[l.output][0]} → {l.to}.{inputs(byId.get(l.to)!)[l.input][0]}</code><button data-testid={"arch-unlink-"+i} disabled={busy} onClick={()=>edit({...graph,links:links.filter((_,j)=>i!==j)})} aria-label={"Remove link "+(i+1)}>×</button></div>)}</div>
 <label>{fa?"تعداد لبه ساعت":"Clock edges"}<input data-testid="arch-steps" dir="ltr" value={steps} maxLength={3} disabled={busy} onChange={e=>{setSteps(e.target.value);setFrames([]);setIndex(0);setError("");}}/></label>
 <button className="primary" data-testid="arch-run" disabled={!invoke||busy||!complete||!validSteps} onClick={()=>void run()}>{fa?"اجرای مسیر داده":"Run datapath"}</button>
 {!complete&&<p className="hint">{fa?"تمام ورودی‌ها باید متصل باشند.":"All inputs must be connected."}</p>}{error&&<p role="alert" data-testid="arch-error" dir="ltr">{error}</p>}
 {current&&<div className="cpuTraceDebugger"><div className="seqControls"><button disabled={index===0} onClick={()=>setIndex(index-1)}>{fa?"قبل":"Previous"}</button><span data-testid="arch-position" dir="ltr">{index} / {frames.length-1}</span><button data-testid="arch-next" disabled={index===frames.length-1} onClick={()=>setIndex(index+1)}>{fa?"بعد":"Next"}</button><button data-testid="arch-last" disabled={index===frames.length-1} onClick={()=>setIndex(frames.length-1)}>{fa?"پایان":"Last"}</button></div>
 <p className="hint">{fa?"لبه صفر وضعیت اولیه است. مقادیر پس از تثبیت ترکیبی نمایش داده می‌شوند.":"Edge zero is the initial state. Values are displayed after combinational settling."}</p></div>}
 </section>;
}
