import {describeModule,moduleDraftDiagnostics,type ModuleRecipe} from "./module-composition.js";
type Props={recipe:ModuleRecipe;lang:"en"|"fa";label:(kind:string)=>string;onInspect:(id:string)=>void};
export function ModuleTopology({recipe,lang,label,onInspect}:Props){
 const fa=lang==="fa",diag=moduleDraftDiagnostics(recipe),nodes=new Map(recipe.instances.map((i,n)=>[i.id,{x:20+n%4*250,y:20+Math.floor(n/4)*176,instance:i}]));
 const height=Math.max(180,Math.ceil(nodes.size/4)*176+20);
 function ports(i:ModuleRecipe["instances"][number]){try{return describeModule(i);}catch{return {inputs:[],outputs:[]};}}
 return <div className="moduleTopology">
 <div className="seqControls"><strong>{fa?"نقشه اتصال ماژول‌ها":"Module connection map"}</strong><span dir="ltr">{nodes.size} / 32 · {recipe.links.length} / 192</span></div>
 {nodes.size===0?<p>{fa?"ماژول اضافه کنید تا نقشه ساخته شود.":"Add modules to build a map."}</p>:<div className="moduleTopologyScroll" dir="ltr"><svg data-testid="module-topology" viewBox={"0 0 1020 "+height} role="group" aria-label={fa?"نقشه ماژول‌ها":"Module topology"}>
 <defs><marker id="module-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker></defs>
 {diag.wires.map(({link:l,reason},index)=>{
  const a=nodes.get(l.from),b=nodes.get(l.to);if(!a||!b)return null;
  const output=ports(a.instance).outputs.findIndex(p=>p.name===l.output),input=ports(b.instance).inputs.findIndex(p=>p.name===l.input);
  const x1=a.x+198,y1=a.y+56+Math.max(0,output)*20,x2=b.x,y2=b.y+56+Math.max(0,input)*20;
  const path=x2>x1?"M "+x1+" "+y1+" C "+(x1+25)+" "+y1+" "+(x2-25)+" "+y2+" "+x2+" "+y2:"M "+x1+" "+y1+" H "+(x1+12)+" V "+(Math.min(a.y,b.y)+146)+" H "+(x2-12)+" V "+y2+" H "+x2;
  return <path key={index} data-testid={"module-map-wire-"+index} data-invalid={!!reason} className="moduleMapWire" d={path} fill="none" markerEnd="url(#module-arrow)"><title>{l.from}.{l.output} → {l.to}.{l.input}{reason?" · "+reason:""}</title></path>;
 })}
 {[...nodes.values()].map(({x,y,instance:i})=>{const p=ports(i),missing=diag.missing.filter(m=>m.id===i.id);return <g key={i.id} role="button" tabIndex={0} aria-label={(fa?"بررسی ":"Inspect ")+i.id} data-testid={"module-map-node-"+i.id} data-invalid={diag.invalid.includes(i.id)||missing.length>0} onClick={()=>onInspect(i.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onInspect(i.id);}}}>
 <rect x={x} y={y} width={198} height={130} rx={10} className="moduleMapNode"/>
 <text x={x+10} y={y+20} className="moduleMapId">{i.id}</text><text x={x+10} y={y+38} className="moduleMapKind">{label(i.kind)}</text>
 {p.inputs.map((q,n)=><g key={q.name}><circle cx={x} cy={y+56+n*20} r={4} data-missing={missing.some(m=>m.port===q.name)} className="moduleMapPin"/><text x={x+9} y={y+60+n*20} className="moduleMapPort">{q.name} · {q.width}</text></g>)}
 {p.outputs.map((q,n)=><g key={q.name}><circle cx={x+198} cy={y+56+n*20} r={4} className="moduleMapPin"/><text x={x+189} y={y+60+n*20} textAnchor="end" className="moduleMapPort">{q.name} · {q.width}</text></g>)}
 </g>;})}
 </svg></div>}
 </div>;
}
