import {useCallback,useLayoutEffect,useRef,useState} from "react";
import {watchDraftLifecycle} from "./draftLifecycle";
import type {ReplaceRecoveryResult} from "./sessionDraft";

type LabProblem="unavailable"|"unreadable"|null;
export type LabDraftRead<T>={value:T|null;problem:LabProblem;protectedRaw:string|undefined};

export function readLabCheckpoint<T>(key:string,decode:(raw:string)=>T|null):LabDraftRead<T>{
 let raw:string|null;
 try{raw=window.sessionStorage.getItem(key);}catch{return {value:null,problem:"unavailable",protectedRaw:undefined};}
 if(raw===null)return {value:null,problem:null,protectedRaw:undefined};
 try{
  const value=decode(raw);
  if(value!==null)return {value,problem:null,protectedRaw:undefined};
 }catch{/* Preserve the original bytes instead of treating parse failure as absence. */}
 return {value:null,problem:"unreadable",protectedRaw:raw};
}

/** Checkpoint changed lab inputs in this tab, retaining the normal exit flush. */
export function useLabDraftCheckpoint<T>(key:string,snapshot:T,
 serialize:(snapshot:T,explicit:boolean)=>string|null,initial:LabDraftRead<T>,
 {immediate=false,checkpointOnMount=false,equals=Object.is}:{immediate?:boolean;checkpointOnMount?:boolean;equals?:(a:T,b:T)=>boolean}={},
){
 const [problem,setProblem]=useState<LabProblem>(initial.problem);
 const protectedRaw=useRef<string|null|undefined>(initial.protectedRaw);
 const needsInspection=useRef(initial.problem==="unavailable");
 const last=useRef(snapshot),dirty=useRef(checkpointOnMount),start=useRef(checkpointOnMount),timer=useRef<number|undefined>(undefined);
 const cancel=useCallback(()=>{
  window.clearTimeout(timer.current);
  timer.current=undefined;
 },[]);
 const checkpoint=useCallback((notify=true)=>{
  cancel();
  if(!dirty.current)return;
  if(needsInspection.current){
   try{
    protectedRaw.current=window.sessionStorage.getItem(key)??undefined;
    needsInspection.current=false;
   }catch{if(notify)setProblem("unavailable");return;}
  }
  if(protectedRaw.current!==undefined){if(notify)setProblem("unreadable");return;}
  let nextProblem:LabProblem=null;
  try{
   const raw=serialize(last.current,false);
   if(raw===null)window.sessionStorage.removeItem(key);
   else window.sessionStorage.setItem(key,raw);
   dirty.current=false;
  }catch{
   nextProblem="unavailable";
   // Invalidate a stale, previously readable checkpoint, not a protected record.
   try{window.sessionStorage.removeItem(key);}catch{/* Storage is optional. */}
  }
  if(notify)setProblem(nextProblem);
 },[cancel,key,serialize]);
 function prepareReplacement():()=>ReplaceRecoveryResult{
  const snapshot=last.current,observed=protectedRaw.current;
  return ()=>{
   if(observed===undefined||protectedRaw.current!==observed||last.current!==snapshot)return "changed";
   try{
    const current=window.sessionStorage.getItem(key);
    if(current!==observed){
     // The old consent is stale. Any attempt against the new state needs a new review.
     protectedRaw.current=current;
     return "changed";
    }
    const raw=serialize(snapshot,true);
    if(raw===null)return "unavailable";
    window.sessionStorage.setItem(key,raw);
   }catch{return "unavailable";}
   cancel();protectedRaw.current=undefined;dirty.current=false;
   setProblem(null);
   return "saved";
  };
 }
 useLayoutEffect(()=>{
  if(equals(last.current,snapshot)&&!start.current)return;
  start.current=false;
  last.current=snapshot;
  dirty.current=true;
  cancel();
  // Academy labs unmount on route changes; store before the user can leave.
  if(immediate)checkpoint();
  else timer.current=window.setTimeout(checkpoint,350);
 },[cancel,checkpoint,equals,immediate,snapshot]);
 useLayoutEffect(()=>{
  const stop=watchDraftLifecycle(checkpoint);
  return ()=>{
   stop();
   cancel();
  };
 },[cancel,checkpoint]);
 return {problem,prepareReplacement};
}
