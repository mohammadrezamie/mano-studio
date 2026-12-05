import {useEffect,useLayoutEffect,useRef} from "react";
import type {ExampleKind} from "./circuitExamples";
import type {Circuit} from "./model";
import {PROJECT_LIMIT,readProject,writeProject} from "./project";

type CircuitDraft={doc:Circuit;baseline:Circuit;example:ExampleKind};
const KEY="mano.classroom.session-draft.v1.circuit";
const EXAMPLES:readonly ExampleKind[]=["half","full","mux","decoder","blank","custom"];
// The two project strings are escaped again in the envelope; cap it before parsing.
const MAX_RECORD_CODE_UNITS=4*PROJECT_LIMIT+128;

export function readCircuitDraft():CircuitDraft|null{
 try{
  const raw=window.sessionStorage.getItem(KEY);
  if(!raw||raw.length>MAX_RECORD_CODE_UNITS)return null;
  const {version,doc,baseline,example}=JSON.parse(raw);
  if(version!==1||typeof doc!=="string"||typeof baseline!=="string"||
     doc.length>PROJECT_LIMIT||baseline.length>PROJECT_LIMIT||!EXAMPLES.includes(example))return null;
  return {doc:readProject(doc),baseline:readProject(baseline),example};
 }catch{return null;}
}

/** Reload recovery only; selection, evaluation, and Undo history remain transient. */
export function useRememberCircuitDraft(doc:Circuit,baseline:Circuit,example:ExampleKind){
 const latest=useRef<CircuitDraft>({doc,baseline,example});
 useLayoutEffect(()=>{latest.current={doc,baseline,example};},[doc,baseline,example]);
 useEffect(()=>{
  const remember=()=>{
   try{
    const draft=latest.current;
    window.sessionStorage.setItem(KEY,JSON.stringify({version:1,example:draft.example,
     doc:writeProject(draft.doc),baseline:writeProject(draft.baseline)}));
   }catch{
    // Do not recover a stale circuit if the current one could not be stored.
    try{window.sessionStorage.removeItem(KEY);}catch{/* Storage is optional. */}
   }
  };
  window.addEventListener("pagehide",remember);
  return ()=>window.removeEventListener("pagehide",remember);
 },[]);
}
