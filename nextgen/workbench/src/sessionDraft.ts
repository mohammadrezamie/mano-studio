import {useEffect,useMemo,useRef,useState} from "react";
import {SOURCE_LIMIT_BYTES} from "./project";

type Draft<M extends string|number>={source:string;mode:M};
export type DraftRecoveryProblem="limit"|"unavailable"|null;
const MAX_DRAFT_BYTES=SOURCE_LIMIT_BYTES;
// A JSON escape can use six code units per source byte (e.g. a control character).
// Bound the record before parsing, separately from the UTF-8 source limit.
const MAX_RECORD_CODE_UNITS=MAX_DRAFT_BYTES*6+128;
const sourceFits=(source:string)=>
 source.length<=MAX_DRAFT_BYTES&&
 (source.length*3<=MAX_DRAFT_BYTES||new TextEncoder().encode(source).length<=MAX_DRAFT_BYTES);
const modeIsAllowed=<M extends string|number>(input:unknown,modes:readonly M[]):input is M=>
 modes.some(mode=>mode===input);

function readDraft<M extends string|number>(key:string,fallback:Draft<M>,modes:readonly M[]):Draft<M>{
 try{
  const raw=window.sessionStorage.getItem(key);
  if(!raw||raw.length>MAX_RECORD_CODE_UNITS)return fallback;
  const value=JSON.parse(raw);
  if(value?.version!==1||typeof value.source!=="string"||!modeIsAllowed(value.mode,modes)||!sourceFits(value.source))return fallback;
  // Textareas display LF even when a previously saved draft contains CRLF or CR.
  // Keep the restored state in those same coordinates for diagnostics and traces.
  return {source:value.source.replace(/\r\n?/g,"\n"),mode:value.mode};
 }catch{return fallback;}
}

/** Best-effort recovery in this tab, not a document save. */
export function useSessionDraft<M extends string|number>(kind:"rtl"|"asm"|"cpu",sourceDefault:string,modeDefault:M,modes:readonly M[]){
 const key="mano.classroom.session-draft.v1."+kind;
 const [draft,setDraft]=useState(()=>readDraft(key,{source:sourceDefault,mode:modeDefault},modes));
 const [recoveryProblem,setRecoveryProblem]=useState<DraftRecoveryProblem>(null);
 const latest=useRef(draft),dirty=useRef(false),timer=useRef<number|undefined>(undefined);
 function cancelPending(){
  window.clearTimeout(timer.current);
  timer.current=undefined;
 }
 function remember(notify=true){
  cancelPending();
  if(!dirty.current)return;
  let problem:DraftRecoveryProblem=null;
  try{
   // Do not revive an older copy if the current source no longer fits.
   if(sourceFits(latest.current.source))window.sessionStorage.setItem(key,JSON.stringify({version:1,...latest.current}));
   else{window.sessionStorage.removeItem(key);problem="limit";}
   dirty.current=false;
  }catch{
   problem="unavailable";
   try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
  }
  if(notify)setRecoveryProblem(problem);
 }
 function update(change:Partial<Draft<M>>){
  latest.current={...latest.current,...change};
  setDraft(latest.current);
  dirty.current=true;
  // Do not depend solely on an exit event, or encode large sources per keystroke.
  cancelPending();
  timer.current=window.setTimeout(remember,350);
 }
 useEffect(()=>{
  const flush=()=>remember(false);
  window.addEventListener("pagehide",flush);
  return ()=>{
   window.removeEventListener("pagehide",flush);
   cancelPending();
  };
 },[key]);
 const sourceOverLimit=useMemo(()=>!sourceFits(draft.source),[draft.source]);
 return {source:draft.source,mode:draft.mode,recoveryProblem,sourceOverLimit,setSource:(source:string)=>update({source}),setMode:(mode:M)=>update({mode})};
}
