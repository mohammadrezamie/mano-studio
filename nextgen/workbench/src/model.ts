import {simulate,halfAdder,pinCount as calculatedPinCount} from "../../prototype/engine.mjs";
import type {CircuitExtent,CircuitOrigin} from "./circuitCanvas";
export {wirePath} from "../../prototype/vendor/logicflow/wire-path.mjs";
export const pins = {INPUT:0,AND:2,OR:2,XOR:2,NAND:2,NOR:2,XNOR:2,NOT:1,PROBE:1} as const;
export type Kind = keyof typeof pins;
export type WideArity = 3|4;
export type Part = {id:string;type:Kind;x:number;y:number;value?:number;arity?:WideArity;label?:string};
export const partName=(part:Pick<Part,"id"|"label">):string=>part.label??part.id;
export const pinCount=(part:Pick<Part,"type"|"arity">):number=>calculatedPinCount(part);
export const pinOffset=(count:number,index:number)=>56*(index+1)/(count+1);
export type Wire = {from:string;to:string;pin:number};
export type Circuit = {nodes:Part[];wires:Wire[];canvasOrigin?:CircuitOrigin;canvasExtent?:CircuitExtent};
export type Values = Record<string,number|null>;
type Invoke = <T>(cmd:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
export const native=typeof tauri?.core?.invoke==="function";
export const initial=():Circuit=>structuredClone(halfAdder()) as Circuit;
export async function evaluate(doc:Circuit):Promise<Values>{
  if(native) return tauri!.core!.invoke!<Values>("simulate_circuit",{nodes:doc.nodes,wires:doc.wires});
  return Object.fromEntries(simulate(doc.nodes,doc.wires)) as Values;
}
export function problem(error:unknown):string{
 if(error instanceof Error)return error.message;
 if(typeof error==="object"&&error!==null&&"code" in error)return String(error.code)+": "+("detail" in error?String(error.detail):"");
 return String(error);
}
export function fullAdder():Circuit{
 const nodes:Part[]=[{id:"A",type:"INPUT",x:42,y:62,value:0},{id:"B",type:"INPUT",x:42,y:176,value:0},{id:"Cin",type:"INPUT",x:42,y:310,value:0},{id:"X1",type:"XOR",x:228,y:75},{id:"G1",type:"AND",x:228,y:235},{id:"X2",type:"XOR",x:416,y:76},{id:"G2",type:"AND",x:416,y:238},{id:"G3",type:"OR",x:590,y:240},{id:"SUM",type:"PROBE",x:710,y:75},{id:"CARRY",type:"PROBE",x:710,y:240}];
 return {nodes,wires:[{from:"A",to:"X1",pin:0},{from:"B",to:"X1",pin:1},{from:"A",to:"G1",pin:0},{from:"B",to:"G1",pin:1},{from:"X1",to:"X2",pin:0},{from:"Cin",to:"X2",pin:1},{from:"X1",to:"G2",pin:0},{from:"Cin",to:"G2",pin:1},{from:"G1",to:"G3",pin:0},{from:"G2",to:"G3",pin:1},{from:"X2",to:"SUM",pin:0},{from:"G3",to:"CARRY",pin:0}]};
}

export type TruthTable={inputs:string[];probes:string[];rows:{inputs:number[];outputs:(number|null)[]}[]};
export async function makeTruthTable(doc:Circuit):Promise<TruthTable>{
 const inputs=doc.nodes.filter(n=>n.type==="INPUT").map(n=>n.id),probes=doc.nodes.filter(n=>n.type==="PROBE").map(n=>n.id);
 if(!inputs.length||!probes.length)throw Error("TABLE_EMPTY");
 if(inputs.length>8||probes.length>32||doc.nodes.length>500||doc.wires.length>1000)throw Error("TABLE_LIMIT");
 if(native)return tauri!.core!.invoke!<TruthTable>("circuit_truth_table",{nodes:doc.nodes,wires:doc.wires});
 simulate(doc.nodes,doc.wires);
 const rows:TruthTable["rows"]=[];
 const indices=new Map(inputs.map((id,i)=>[id,i]));
 for(let i=0;i<2**inputs.length;i++){
  const bits=inputs.map((_,j)=>(i>>(inputs.length-j-1))&1);
  const nodes=doc.nodes.map(n=>n.type==="INPUT"?{...n,value:bits[indices.get(n.id)!]}:n);
  const v=simulate(nodes,doc.wires);
  rows.push({inputs:bits,outputs:probes.map(p=>v.get(p)??null)});
 }
 return {inputs,probes,rows};
}

export type ExportFormat="asm"|"guided"|"rtl"|"mano"|"trace_json"|"trace_csv"|"audit_json"|"audit_csv";
const NATIVE_SAVE_BUSY="NATIVE_SAVE_BUSY";
let nativeSaveInProgress=false;
function nativeSaveBusy():Error{
 const persian=typeof document!=="undefined"&&document.documentElement.lang==="fa";
 return Error(persian?"اول ذخیرهٔ باز را تمام یا لغو کنید.":"Finish or cancel the open Save dialog first.");
}
export async function saveExportFile(content:string,fileName:string,format:ExportFormat):Promise<string|null>{
 if(!native)return null;
 // Independent workspaces share one native dialog. Do not queue a stale save.
 if(nativeSaveInProgress)throw nativeSaveBusy();
 nativeSaveInProgress=true;
 try{
  return await tauri!.core!.invoke!<string|null>("save_export_file",{content,fileName,format});
 }catch(error){
  if(error===NATIVE_SAVE_BUSY||error instanceof Error&&error.message===NATIVE_SAVE_BUSY)throw nativeSaveBusy();
  throw error;
 }finally{nativeSaveInProgress=false;}
}

// Stateless bounded native CPU trace; never replaces a live debug session.
export async function traceShiftProgram(source:string):Promise<unknown>{
 if(!native||!tauri?.core?.invoke)throw Error("NATIVE_REQUIRED");
 return tauri.core.invoke<unknown>("trace_cpu",{source,limit:512});
}
