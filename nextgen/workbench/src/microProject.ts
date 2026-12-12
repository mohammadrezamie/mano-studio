// Versioned editable recipe, not a live machine snapshot or a trusted result.
import {parseImage,decode} from "./microprogram-image.js";
export const MICRO_PROJECT_LIMIT=192*1024;
export type MicroRegisters={car:string;sbr:string;ac:string;dr:string;ar:string;pc:string};
export type MicroProject={symbolic:string;control:string;memory:string;registers:MicroRegisters;steps:string;watch:string};
const keys=["car","sbr","ac","dr","ar","pc"] as const;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,k:readonly string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const text=(v:unknown,limit:number):v is string=>typeof v==="string"&&!v.includes("\0")&&!/[\uD800-\uDFFF]/u.test(v)&&new TextEncoder().encode(v).length<=limit;
// Invalid editor drafts may be saved deliberately; execution validation remains native.
// Store no result, no runtime object, no arbitrary executable host code.
export function readMicroPayload(v:unknown):MicroProject{
 if(!record(v)||!exact(v,["symbolic","control","memory","registers","steps","watch"])||!text(v.symbolic,65536)||!text(v.control,65536)||!text(v.memory,65536)||!text(v.steps,16)||!text(v.watch,256)||!record(v.registers)||!exact(v.registers,keys))throw Error("PROJECT_FORMAT");
 const r=v.registers; if(!keys.every(k=>text(r[k],16)))throw Error("PROJECT_FORMAT");
 return {symbolic:v.symbolic,control:v.control,memory:v.memory,steps:v.steps,watch:v.watch,registers:{car:r.car as string,sbr:r.sbr as string,ac:r.ac as string,dr:r.dr as string,ar:r.ar as string,pc:r.pc as string}};
}
export function writeMicroProject(v:MicroProject){
 const s=JSON.stringify({format:"mano-project",version:1,kind:"microprogram",payload:readMicroPayload(v)},null,2)+"\n";
 if(new TextEncoder().encode(s).length>MICRO_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
 return s;
}
export function executionInputs(v:MicroProject){
 const control=parseImage(v.control,128,1048576),memory=parseImage(v.memory,2048,65536);
 if(!control.length)throw Error("MICRO_EMPTY");
 // Check the field combinations before IPC as a convenience; Rust remains authoritative.
 for(const [,word] of control){
  const [f1,f2,f3]=decode(word);
  if(f3===7)throw Error("MICRO_RESERVED");
  const dest=[[null,0,0,0,0,2,2,4],[null,0,0,0,1,1,1,1],[null,0,0,0,0,3,3,null]];
  const used=[dest[0][f1],dest[1][f2],dest[2][f3]].filter(x=>x!==null);
  if(new Set(used).size!==used.length)throw Error("MICRO_CONFLICT");
  if(f1===7&&f2===4)throw Error("MICRO_MEMORY_CONFLICT");
 }
 const limits={car:127,sbr:127,ac:65535,dr:65535,ar:2047,pc:2047};
 const initial=Object.fromEntries(keys.map(k=>{const s=v.registers[k];if(!/^[0-9a-f]{1,4}$/i.test(s)||parseInt(s,16)>limits[k])throw Error("MICRO_REGISTER");return [k,parseInt(s,16)];})) as Record<typeof keys[number],number>;
 const steps=Number(v.steps);if(!/^\d{1,3}$/.test(v.steps)||steps<1||steps>256)throw Error("MICRO_LIMIT");
 const watch=v.watch.trim()?v.watch.trim().split(/\s+/).map(s=>{if(!/^[0-9a-f]{1,3}$/i.test(s)||parseInt(s,16)>=2048)throw Error("MICRO_WATCH");return parseInt(s,16);}):[];
 if(watch.length>32||new Set(watch).size!==watch.length)throw Error("MICRO_WATCH");
 return {control,memory,initial,steps,watch};
}
