import {useCallback,useLayoutEffect,useRef,useState} from "react";

/** Checkpoint changed lab inputs in this tab, retaining the normal exit flush. */
export function useLabDraftCheckpoint<T>(key:string,snapshot:T,serialize:(snapshot:T)=>string){
 const [recoveryUnavailable,setRecoveryUnavailable]=useState(false);
 const last=useRef(snapshot),dirty=useRef(false),timer=useRef<number|undefined>(undefined);
 const cancel=useCallback(()=>{
  window.clearTimeout(timer.current);
  timer.current=undefined;
 },[]);
 const checkpoint=useCallback((notify=true)=>{
  cancel();
  if(!dirty.current)return;
  let unavailable=false;
  try{
   window.sessionStorage.setItem(key,serialize(last.current));
   dirty.current=false;
  }catch{
   unavailable=true;
   // A storage or validation failure must not recover older inputs instead.
   try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
  }
  if(notify)setRecoveryUnavailable(unavailable);
 },[cancel,key,serialize]);
 useLayoutEffect(()=>{
  if(Object.is(last.current,snapshot))return;
  last.current=snapshot;
  dirty.current=true;
  cancel();
  timer.current=window.setTimeout(checkpoint,350);
 },[cancel,checkpoint,snapshot]);
 useLayoutEffect(()=>{
  const flush=()=>checkpoint(false);
  window.addEventListener("pagehide",flush);
  return ()=>{
   window.removeEventListener("pagehide",flush);
   cancel();
  };
 },[cancel,checkpoint]);
 return recoveryUnavailable;
}
