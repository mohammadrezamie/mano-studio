import type {ModuleRecipe} from "./module-composition.js";
import {ARCH_PROJECT_LIMIT,writeArchitectureProject,type ArchitectureProject,type Graph,type Layout} from "./architectureProject";
import {readSavedProject} from "./project";
import {readLabCheckpoint,type LabDraftRead} from "./draftCheckpoint";
export const ARCH_DRAFT_KEY="mano.classroom.session-draft.v1.architecture";
export type Snapshot={graph:Graph;layout:Layout;steps:string;recipe?:ModuleRecipe};
export type Recovered={snapshot:Snapshot;restored:boolean;checkpoint:LabDraftRead<Snapshot>};
export const validSteps=(steps:string)=>/^\d{1,3}$/.test(steps)&&Number(steps)<=128;
export const fromProject=(p:ArchitectureProject):Snapshot=>({graph:{parts:p.parts,links:p.links},layout:p.layout,steps:String(p.steps),...(p.recipe?{recipe:p.recipe}:{})});
export const toProject=(s:Snapshot):ArchitectureProject=>({...s.graph,layout:s.layout,steps:Number(s.steps),...(s.recipe?{recipe:{...s.recipe,steps:Number(s.steps)}}:{})});
export const fingerprint=(s:Snapshot)=>JSON.stringify({parts:s.graph.parts,links:s.graph.links,layout:s.graph.parts.map(p=>[p.id,s.layout[p.id]?.x,s.layout[p.id]?.y]),steps:s.steps,recipe:s.recipe?{...s.recipe,steps:Number(s.steps)}:null});
export const equalSnapshots=(a:Snapshot,b:Snapshot)=>fingerprint(a)===fingerprint(b);
function decodeArchitectureDraft(raw:string):Snapshot {
 if(raw.length>ARCH_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
 const next=readSavedProject(new TextEncoder().encode(raw).buffer,"architecture.mano");
 if(next.kind!=="architecture")throw Error("PROJECT_FORMAT");
 return fromProject(next.project);
}
/** Capture the exact recoverable revision covered by a Home replacement prompt. */
export function reviewArchitectureReplacement(project:ArchitectureProject):
 {kind:"ready"}|{kind:"confirm";raw:string}|{kind:"unavailable"}{
 try{
  const raw=window.sessionStorage.getItem(ARCH_DRAFT_KEY);
  if(raw===null||equalSnapshots(decodeArchitectureDraft(raw),fromProject(project)))return {kind:"ready"};
  return {kind:"confirm",raw};
 }catch{return {kind:"unavailable"};}
}
export function architectureDraftStillMatches(raw:string):boolean{
 try{return window.sessionStorage.getItem(ARCH_DRAFT_KEY)===raw;}
 catch{return false;}
}
export function restoreArchitectureDraft(fallback:Snapshot,explicit?:ArchitectureProject):Recovered{
 const checkpoint=readLabCheckpoint(ARCH_DRAFT_KEY,decodeArchitectureDraft);
 if(explicit)return {snapshot:fromProject(explicit),restored:false,checkpoint};
 return {snapshot:checkpoint.value??fallback,restored:checkpoint.value!==null,checkpoint};
}
/** Serializes workspace inputs, never a trace or invalid edge text. */
export function serializeArchitectureDraft(snapshot:Snapshot):string{
 if(!validSteps(snapshot.steps))throw Error("ARCH_DRAFT_EDGE_COUNT");
 return writeArchitectureProject(toProject(snapshot));
}
