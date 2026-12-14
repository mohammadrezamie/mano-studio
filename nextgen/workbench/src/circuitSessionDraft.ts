import {useMemo} from "react";
import {readLabCheckpoint,useLabDraftCheckpoint,type LabDraftRead} from "./draftCheckpoint";
import type {ExampleKind} from "./circuitExamples";
import type {Circuit} from "./model";
import {PROJECT_LIMIT,readProject,writeProject} from "./project";

type CircuitDraft={doc:Circuit;baseline:Circuit;example:ExampleKind};
const KEY="mano.classroom.session-draft.v1.circuit";
const EXAMPLES:readonly ExampleKind[]=["half","full","mux","decoder","blank","custom"];
// The two project strings are escaped again in the envelope; cap it before parsing.
const MAX_RECORD_CODE_UNITS=4*PROJECT_LIMIT+128;

export function readCircuitDraft():LabDraftRead<CircuitDraft>{
 return readLabCheckpoint(KEY,raw=>{
  if(raw.length>MAX_RECORD_CODE_UNITS)return null;
  const {version,doc,baseline,example}=JSON.parse(raw);
  if(version!==1||typeof doc!=="string"||typeof baseline!=="string"||
     doc.length>PROJECT_LIMIT||baseline.length>PROJECT_LIMIT||!EXAMPLES.includes(example))return null;
  return {doc:readProject(doc),baseline:readProject(baseline),example};
 });
}

const serialize=(draft:CircuitDraft)=>JSON.stringify({version:1,example:draft.example,
 doc:writeProject(draft.doc),baseline:writeProject(draft.baseline)});

/** Reload recovery only; selection, evaluation, and Undo history remain transient. */
export function useRememberCircuitDraft(doc:Circuit,baseline:Circuit,example:ExampleKind,initial:LabDraftRead<CircuitDraft>){
 const snapshot=useMemo(()=>({doc,baseline,example}),[doc,baseline,example]);
 return useLabDraftCheckpoint(KEY,snapshot,serialize,initial);
}
