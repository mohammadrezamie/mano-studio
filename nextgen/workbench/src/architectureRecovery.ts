import type {ModuleRecipe} from "./module-composition.js";
import {ARCH_PROJECT_LIMIT,writeArchitectureProject,type ArchitectureProject,type Graph,type Layout} from "./architectureProject";
import {readSavedProject} from "./project";
export const ARCH_DRAFT_KEY="mano.classroom.session-draft.v1.architecture";
export type Snapshot={graph:Graph;layout:Layout;steps:string;recipe?:ModuleRecipe};
export type Recovered={snapshot:Snapshot;restored:boolean;problem:boolean};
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
function readArchitectureDraft():Snapshot|null{
 const raw=window.sessionStorage.getItem(ARCH_DRAFT_KEY);
 return raw===null?null:decodeArchitectureDraft(raw);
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
 if(explicit)return {snapshot:fromProject(explicit),restored:false,problem:false};
 try{
  const draft=readArchitectureDraft();
  return draft?{snapshot:draft,restored:true,problem:false}:{snapshot:fallback,restored:false,problem:false};
 }catch{
  try{window.sessionStorage.removeItem(ARCH_DRAFT_KEY);}catch{/* Optional recovery storage. */}
  return {snapshot:fallback,restored:false,problem:true};
 }
}
/** Session recovery is best effort; never store trace data or stale valid input
 * when the current edge text is invalid. File save remains explicit. */
export function rememberArchitectureDraft(s:Snapshot):boolean{
 try{
  if(!validSteps(s.steps)){window.sessionStorage.removeItem(ARCH_DRAFT_KEY);return false;}
  window.sessionStorage.setItem(ARCH_DRAFT_KEY,writeArchitectureProject(toProject(s)));return true;
 }catch{
  try{window.sessionStorage.removeItem(ARCH_DRAFT_KEY);}catch{/* Optional recovery storage. */}
  return false;
 }
}
