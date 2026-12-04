import {useEffect,useRef,useState} from "react";

type Draft<M extends string|number>={source:string;mode:M};
const MAX_DRAFT_BYTES=1024*1024;
const modeIsAllowed=<M extends string|number>(input:unknown,modes:readonly M[]):input is M=>
 modes.some(mode=>mode===input);

function readDraft<M extends string|number>(key:string,fallback:Draft<M>,modes:readonly M[]):Draft<M>{
 try{
  const raw=window.sessionStorage.getItem(key);
  if(!raw||raw.length>MAX_DRAFT_BYTES||new TextEncoder().encode(raw).length>MAX_DRAFT_BYTES)return fallback;
  const value=JSON.parse(raw);
  if(value?.version!==1||typeof value.source!=="string"||!modeIsAllowed(value.mode,modes))return fallback;
  return {source:value.source,mode:value.mode};
 }catch{return fallback;}
}

/** Best-effort recovery across reloads in this tab, not a document save. */
export function useSessionDraft<M extends string|number>(kind:"rtl"|"asm"|"cpu",sourceDefault:string,modeDefault:M,modes:readonly M[]){
 const key="mano.classroom.session-draft.v1."+kind;
 const [draft,setDraft]=useState(()=>readDraft(key,{source:sourceDefault,mode:modeDefault},modes));
 const latest=useRef(draft);
 function update(change:Partial<Draft<M>>){
  latest.current={...latest.current,...change};
  setDraft(latest.current);
 }
 useEffect(()=>{
  const remember=()=>{
   try{
    // Do not revive an older copy if the current source no longer fits.
    if(latest.current.source.length>MAX_DRAFT_BYTES){window.sessionStorage.removeItem(key);return;}
    const raw=JSON.stringify({version:1,...latest.current});
    if(raw.length>MAX_DRAFT_BYTES||new TextEncoder().encode(raw).length>MAX_DRAFT_BYTES){
     window.sessionStorage.removeItem(key);
    }else{
     window.sessionStorage.setItem(key,raw);
    }
   }catch{
    try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
   }
  };
  window.addEventListener("pagehide",remember);
  return ()=>window.removeEventListener("pagehide",remember);
 },[key]);
 return {source:draft.source,mode:draft.mode,setSource:(source:string)=>update({source}),setMode:(mode:M)=>update({mode})};
}
