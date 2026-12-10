import {useRef,useState} from "react";
import {Table2,ChevronDown} from "lucide-react";
import {makeTruthTable,problem} from "./model";
import type {Circuit,TruthTable} from "./model";
export function TruthPanel({lang,doc,onApply}:{lang:"fa"|"en";doc:Circuit;onApply:(inputs:string[],bits:number[])=>void}){
 const fa=lang==="fa";
 const [open,setOpen]=useState(false),[result,setResult]=useState<{key:string;table:TruthTable}|null>(null),[pending,setPending]=useState<string|null>(null),[error,setError]=useState<{key:string;text:string}|null>(null);
 const request=useRef(0);
 // Moving a node or changing a valid binary input does not change its truth
 // function. Topology changes invalidate the table immediately.
 const key=JSON.stringify([doc.nodes.map(n=>[n.id,n.type,n.arity]),doc.wires]);
 const table=result?.key===key?result.table:null;
 const active=doc.nodes.filter(n=>n.type==="INPUT").map(n=>n.value);
 const probeLabels=new Map(doc.nodes.filter(n=>n.type==="PROBE"&&n.label).map(n=>[n.id,n.label]));
 const ni=active.length,np=doc.nodes.filter(n=>n.type==="PROBE").length;
 const allowed=ni>=1&&ni<=8&&np>=1&&np<=32&&doc.nodes.length<=500&&doc.wires.length<=1000;
 async function generate(){
  const id=++request.current;setPending(key);setError(null);
  try{const t=await makeTruthTable(doc);if(id===request.current)setResult({key,table:t});}
  catch(e){if(id===request.current){setResult(null);setError({key,text:problem(e)});}}
  finally{if(id===request.current)setPending(null);}
 }
 return <div className="truthPanel">
 <button className="truthToggle" data-testid="truth-toggle" aria-expanded={open} aria-controls="truth-content" onClick={()=>setOpen(!open)}><Table2 size={17}/><span>{fa?"جدول درستی مدار":"Circuit truth table"}</span><span className="grow"/><ChevronDown size={16}/></button>
 {open&&<div id="truth-content" className="truthContent">
 <p className="hint">{fa?"همه ترکیب‌های ورودی مدار فعلی را محاسبه کنید؛ با انتخاب یک ردیف، همان ورودی‌ها روی مدار اعمال می‌شوند. علامت ؟ یعنی خروجی نامشخص.":"Evaluate every input combination of the current circuit. Apply any row to the canvas. ? means an unknown output."}</p>
 <div className="truthActions"><span className="hint" dir="ltr">{ni} IN · {np} OUT{allowed?" · "+2**ni+" rows":""}</span><button className="primary" data-testid="truth-generate" disabled={!allowed||pending===key} onClick={()=>void generate()}>{pending===key?(fa?"در حال محاسبه…":"Evaluating…"):(fa?"محاسبه جدول":"Generate table")}</button></div>
 {!allowed&&<p role="status" className="hint">{fa?"بین ۱ تا ۸ ورودی و ۱ تا ۳۲ پروب لازم است؛ حداکثر ۵۰۰ قطعه و ۱۰۰۰ سیم.":"Requires 1–8 inputs and 1–32 probes; at most 500 components and 1,000 wires."}</p>}
 {error?.key===key&&<p role="alert" className="rtlError">{error.text}</p>}
 {table?<div className="truthScroll" tabIndex={0} aria-label={fa?"نتایج جدول درستی":"Truth table results"}><table data-testid="truth-table"><thead><tr>{table.inputs.map(x=><th key={"in"+x} scope="col" dir="ltr">{x}</th>)}{table.probes.map(x=><th className="truthOut" key={"out"+x} scope="col" dir="ltr">{probeLabels.get(x)??x}</th>)}<th scope="col">{fa?"اعمال":"Apply"}</th></tr></thead><tbody>
 {table.rows.map((row,i)=>{const current=row.inputs.every((v,j)=>v===active[j]);return <tr key={i} data-truth-row={i} data-current={current}>{row.inputs.map((v,j)=><td key={"i"+j}>{v}</td>)}{row.outputs.map((v,j)=><td className="truthOut" key={"o"+j}>{v??"?"}</td>)}<td><button data-testid={"truth-apply-"+i} disabled={current} onClick={()=>onApply(table.inputs,row.inputs)} aria-label={(fa?"اعمال ردیف ":"Apply row ")+(i+1)}>{current?(fa?"فعلی":"Current"):(fa?"اعمال":"Apply")}</button></td></tr>;})}
 </tbody></table></div>:result&&<p role="status" className="hint">{fa?"ساختار مدار تغییر کرد؛ جدول را دوباره محاسبه کنید.":"Circuit topology changed; regenerate the table."}</p>}
 </div>}
 </div>;
}
