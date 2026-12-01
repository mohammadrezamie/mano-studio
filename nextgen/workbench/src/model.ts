import {simulate,halfAdder} from "../../prototype/engine.mjs";
export {wirePath} from "../../prototype/vendor/logicflow/wire-path.mjs";
export const pins = {INPUT:0,AND:2,OR:2,XOR:2,NAND:2,NOR:2,XNOR:2,NOT:1,PROBE:1} as const;
export type Kind = keyof typeof pins;
export type Part = {id:string;type:Kind;x:number;y:number;value?:number};
export type Wire = {from:string;to:string;pin:number};
export type Circuit = {nodes:Part[];wires:Wire[]};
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
