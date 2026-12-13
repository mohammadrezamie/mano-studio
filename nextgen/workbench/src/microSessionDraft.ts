import {MICRO_PROJECT_LIMIT,readMicroPayload,writeMicroProject,type MicroProject} from "./microProject";

const key="mano.classroom.session-draft.v1.microprogram";
type Recovery={project:MicroProject|null;problem:boolean};
const record=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const registers=["car","sbr","ac","dr","ar","pc"] as const;

export function equalMicroDraft(a:MicroProject,b:MicroProject):boolean{
 return a.symbolic===b.symbolic&&a.control===b.control&&a.memory===b.memory&&
  a.steps===b.steps&&a.watch===b.watch&&registers.every(key=>a.registers[key]===b.registers[key]);
}

/** Recover source only; never revive a control-word builder, trace or run result. */
export function readMicroDraft():Recovery{
 try{
  const raw=window.sessionStorage.getItem(key);
  if(raw===null)return {project:null,problem:false};
  if(raw.length>MICRO_PROJECT_LIMIT||new TextEncoder().encode(raw).length>MICRO_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
  const parsed:unknown=JSON.parse(raw);
  if(!record(parsed)||Object.keys(parsed).length!==4||parsed.format!=="mano-project"||
    parsed.version!==1||parsed.kind!=="microprogram")throw Error("PROJECT_FORMAT");
  return {project:readMicroPayload(parsed.payload),problem:false};
 }catch{
  try{window.sessionStorage.removeItem(key);}catch{/* Best-effort cleanup. */}
  return {project:null,problem:true};
 }
}

export function rememberMicroDraft(draft:MicroProject|null):boolean{
 try{
  if(draft)window.sessionStorage.setItem(key,writeMicroProject(draft));
  else window.sessionStorage.removeItem(key);
  return true;
 }catch{
  // Do not recover older text in place of the edits that could not be stored.
  try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
  return false;
 }
}
