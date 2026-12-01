import {pins} from "./model";
import type {Circuit,Part,Wire,Kind} from "./model";

export const PROJECT_LIMIT=1024*1024;
const MAX_PARTS=500,MAX_WIRES=1000;
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(v);
function fail():never{throw Error("PROJECT_FORMAT");}
function position(v:unknown,max:number):v is number{return typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=max;}
export function readProject(text:string):Circuit{
 if(new TextEncoder().encode(text).length>PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
 const parsed:unknown=JSON.parse(text);
 // .mano is the native extension. Accept the transitional datmano envelope too.
 let raw:unknown=parsed;
 if(record(parsed)&&(parsed.format==="mano-project"||parsed.format==="datmano")){
  if(parsed.version!==1||parsed.kind!=="circuit"||!record(parsed.payload))fail();
  raw={format:"mano-circuit",version:1,nodes:parsed.payload.nodes,wires:parsed.payload.wires};
 }
 if(!record(raw)||raw.format!=="mano-circuit"||raw.version!==1||!Array.isArray(raw.nodes)||!Array.isArray(raw.wires))fail();
 if(raw.nodes.length>MAX_PARTS||raw.wires.length>MAX_WIRES)throw Error("PROJECT_LIMIT");
 const nodes:Part[]=[],wires:Wire[]=[],ids=new Set<string>();
 for(const n of raw.nodes){
  if(!record(n)||!id(n.id)||ids.has(n.id)||typeof n.type!=="string"||!Object.hasOwn(pins,n.type)||!position(n.x,820)||!position(n.y,384))fail();
  const type=n.type as Kind;
  if(type==="INPUT"&&n.value!==0&&n.value!==1)fail();
  ids.add(n.id);nodes.push({id:n.id,type,x:n.x,y:n.y,...(type==="INPUT"?{value:n.value as number}:{})});
 }
 for(const w of raw.wires){
  if(!record(w)||!id(w.from)||!id(w.to)||!ids.has(w.from)||!ids.has(w.to)||typeof w.pin!=="number"||!Number.isInteger(w.pin)||w.pin<0||w.pin>1)fail();
  wires.push({from:w.from,to:w.to,pin:w.pin});
 }
 return {nodes,wires};
}
export function writeProject(doc:Circuit):string{
 const text=JSON.stringify({format:"mano-project",version:1,kind:"circuit",payload:{nodes:doc.nodes,wires:doc.wires}},null,2)+"\n";
 readProject(text);
 return text;
}
