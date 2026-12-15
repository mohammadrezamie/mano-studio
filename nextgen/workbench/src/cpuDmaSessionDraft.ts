import type {CpuDmaDraft} from "./cpuDmaProject";
import {readLabCheckpoint} from "./draftCheckpoint";

export const CPU_DMA_DRAFT_KEY="mano.classroom.session-draft.v1.cpu-dma";
const maxRecordBytes=128*1024;
const limits={source:16384,start:4,mode:11,direction:11,payload:512,schedule:512,watch:128} as const;
const fields=Object.keys(limits) as (keyof CpuDmaDraft)[];
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const fits=(raw:string)=>raw.length<=maxRecordBytes&&new TextEncoder().encode(raw).length<=maxRecordBytes;

// Drafts retain unfinished input text. They are never used as execution results or file recipes.
function isDraft(v:unknown):v is CpuDmaDraft{
 return record(v)&&Object.keys(v).length===fields.length&&
  fields.every(field=>typeof v[field]==="string"&&v[field].length<=limits[field])&&
  (v.mode==="burst"||v.mode==="interleaved")&&(v.direction==="to_memory"||v.direction==="from_memory");
}
export function readCpuDmaDraft(){
 return readLabCheckpoint(CPU_DMA_DRAFT_KEY,raw=>{
  if(!fits(raw))return null;
  const parsed:unknown=JSON.parse(raw);
  return record(parsed)&&Object.keys(parsed).length===2&&parsed.version===1&&isDraft(parsed.draft)?parsed.draft:null;
 });
}
export const equalCpuDmaDrafts=(a:CpuDmaDraft,b:CpuDmaDraft)=>fields.every(field=>a[field]===b[field]);

export function serializeCpuDmaDraft(draft:CpuDmaDraft):string{
 if(!isDraft(draft))throw Error("DMA_DRAFT_FORMAT");
 const raw=JSON.stringify({version:1,draft});
 if(!fits(raw))throw Error("DMA_DRAFT_LIMIT");
 return raw;
}
