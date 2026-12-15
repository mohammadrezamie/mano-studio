import {MICRO_PROJECT_LIMIT,readMicroPayload,type MicroProject} from "./microProject";
import {readLabCheckpoint} from "./draftCheckpoint";

export const MICRO_DRAFT_KEY="mano.classroom.session-draft.v1.microprogram";
const record=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const registers=["car","sbr","ac","dr","ar","pc"] as const;

export function equalMicroDraft(a:MicroProject,b:MicroProject):boolean{
 return a.symbolic===b.symbolic&&a.control===b.control&&a.memory===b.memory&&
  a.steps===b.steps&&a.watch===b.watch&&registers.every(key=>a.registers[key]===b.registers[key]);
}

/** Recover source only; never revive a control-word builder, trace or run result. */
export function readMicroDraft(){
 return readLabCheckpoint(MICRO_DRAFT_KEY,raw=>{
  if(raw.length>MICRO_PROJECT_LIMIT||new TextEncoder().encode(raw).length>MICRO_PROJECT_LIMIT)return null;
  const parsed:unknown=JSON.parse(raw);
  if(!record(parsed)||Object.keys(parsed).length!==4||parsed.format!=="mano-project"||
    parsed.version!==1||parsed.kind!=="microprogram")return null;
  return readMicroPayload(parsed.payload);
 });
}
