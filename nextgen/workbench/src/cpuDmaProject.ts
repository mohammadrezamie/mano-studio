/** Version 1 replay recipe for the fixed, instruction-boundary CPU/DMA topology.
 * It contains inputs, not executable host code, trusted results or live snapshots.
 */
export const CPU_DMA_PROJECT_LIMIT=64*1024;
export type CpuDmaDirection={kind:"to_memory";words:number[]}|{kind:"from_memory";count:number};
export type CpuDmaRecipe={source:string;start:number;mode:"burst"|"interleaved";direction:CpuDmaDirection;schedule:("C"|"D")[];watch:number[]};
export type CpuDmaDraft={source:string;start:string;mode:string;direction:string;payload:string;schedule:string;watch:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,k:string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const word=(n:unknown,max=65535):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const array=(v:unknown,max:number,limit:number):v is number[]=>Array.isArray(v)&&v.length>=1&&v.length<=limit&&v.every(n=>word(n,max));
const fail=():never=>{throw Error("PROJECT_FORMAT");};
export function readCpuDmaPayload(v:unknown):CpuDmaRecipe{
 if(!record(v)||!keys(v,["source","start","mode","direction","schedule","watch"])||typeof v.source!=="string"||!v.source.trim()||v.source.includes("\u0000")||/[\uD800-\uDFFF]/u.test(v.source)||new TextEncoder().encode(v.source).length>16384||!word(v.start,4095)||(v.mode!=="burst"&&v.mode!=="interleaved")||!Array.isArray(v.schedule)||v.schedule.length<1||v.schedule.length>128||!v.schedule.every(a=>a==="C"||a==="D")||!array(v.watch,4095,16)||!record(v.direction))return fail();
 const d=v.direction;let direction:CpuDmaDirection;
 if(d.kind==="to_memory"&&keys(d,["kind","words"])&&array(d.words,65535,64))direction={kind:"to_memory",words:[...d.words]};
 else if(d.kind==="from_memory"&&keys(d,["kind","count"])&&word(d.count,64)&&d.count>=1)direction={kind:"from_memory",count:d.count};
 else return fail();
 if(v.start+(direction.kind==="to_memory"?direction.words.length:direction.count)>4096)return fail();
 return {source:v.source,start:v.start,mode:v.mode,direction,schedule:[...v.schedule],watch:[...v.watch]};
}
const hex=(n:number,d:number)=>n.toString(16).toUpperCase().padStart(d,"0");
const words=(s:string,max:number,count:number)=>{const a=s.trim().split(/\s+/);return a.length<=count&&a.every(v=>/^[0-9a-f]{1,4}$/i.test(v)&&parseInt(v,16)<=max)?a.map(v=>parseInt(v,16)):null;};
export function draftToCpuDmaRecipe(d:CpuDmaDraft):CpuDmaRecipe|null{
 const start=words(d.start,4095,1),watch=words(d.watch,4095,16);
 const direction=d.direction==="to_memory"?{kind:d.direction,words:words(d.payload,65535,64)}:{kind:d.direction,count:/^\d{1,2}$/.test(d.payload.trim())?Number(d.payload):0};
 try{return readCpuDmaPayload({source:d.source,start:start?.[0],mode:d.mode,direction,schedule:d.schedule.trim().toUpperCase().split(/\s+/),watch});}catch{return null;}
}
export function cpuDmaRecipeToDraft(r:CpuDmaRecipe):CpuDmaDraft{
 return {source:r.source,start:hex(r.start,3),mode:r.mode,direction:r.direction.kind,payload:r.direction.kind==="to_memory"?r.direction.words.map(n=>hex(n,4)).join(" "):String(r.direction.count),schedule:r.schedule.join(" "),watch:r.watch.map(n=>hex(n,3)).join(" ")};
}
export function writeCpuDmaProject(recipe:CpuDmaRecipe):string{
 const text=JSON.stringify({format:"mano-project",version:1,kind:"cpu-dma",payload:readCpuDmaPayload(recipe)},null,2)+"\n";
 if(new TextEncoder().encode(text).length>CPU_DMA_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
 return text;
}
