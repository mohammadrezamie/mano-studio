import {useCallback,useLayoutEffect,useRef} from "react";

/** Checkpoint changed lab inputs in this tab, retaining the normal exit flush. */
export function useLabDraftCheckpoint<T>(key:string,snapshot:T,serialize:(snapshot:T)=>string){
 const last=useRef(snapshot),dirty=useRef(false),timer=useRef<number|undefined>(undefined);
 const cancel=useCallback(()=>{
  window.clearTimeout(timer.current);
  timer.current=undefined;
 },[]);
 const checkpoint=useCallback(()=>{
  cancel();
  if(!dirty.current)return;
  try{
   window.sessionStorage.setItem(key,serialize(last.current));
   dirty.current=false;
  }catch{
   // A storage or validation failure must not recover older inputs instead.
   try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
  }
 },[cancel,key,serialize]);
 useLayoutEffect(()=>{
  if(Object.is(last.current,snapshot))return;
  last.current=snapshot;
  dirty.current=true;
  cancel();
  timer.current=window.setTimeout(checkpoint,350);
 },[cancel,checkpoint,snapshot]);
 useLayoutEffect(()=>{
  window.addEventListener("pagehide",checkpoint);
  return ()=>{
   window.removeEventListener("pagehide",checkpoint);
   cancel();
  };
 },[cancel,checkpoint]);
}
