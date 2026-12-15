import {useLayoutEffect,useRef,useState,type RefObject} from "react";

import {captureProjectReviewFocus,type ProjectReviewFocus} from "./projectReadFocus";

type ReadStatus="reading"|"read-cancelled"|"invalid";

/** Invalidates a pending file read without allowing its OS completion to own UI state. */
export function useAcademyProjectRead(open:RefObject<HTMLButtonElement|null>){
 const owner=useRef<symbol|null>(null),moveToCancel=useRef(false),restore=useRef(false);
 const cancelButton=useRef<HTMLButtonElement>(null),[reading,setReading]=useState(false);
 useLayoutEffect(()=>()=>{owner.current=null;},[]);
 useLayoutEffect(()=>{
  if(reading){
   if(moveToCancel.current)cancelButton.current?.focus({preventScroll:true});
   moveToCancel.current=false;
  }else if(restore.current){
   restore.current=false;open.current?.focus({preventScroll:true});
  }
 },[reading,open]);
 function end(token:symbol,restoreOwnedFocus:boolean){
  if(owner.current!==token)return;
  restore.current=restoreOwnedFocus&&cancelButton.current===open.current?.ownerDocument.activeElement;
  owner.current=null;setReading(false);
 }
 async function start<T>(file:File,decode:(bytes:ArrayBuffer)=>T,accept:(project:T,reviewFocus:ProjectReviewFocus)=>void,status:(state:ReadStatus|null)=>void){
  if(owner.current)return;
  const token=Symbol(),doc=open.current?.ownerDocument;
  moveToCancel.current=doc?.activeElement===open.current||doc?.activeElement===doc?.body;
  owner.current=token;setReading(true);status("reading");
  let failed=false;
  try{
   const bytes=await file.arrayBuffer();
   if(owner.current!==token)return;
   const next=decode(bytes);
   const reviewFocus=captureProjectReviewFocus(open.current,cancelButton.current);
   status(null);accept(next,reviewFocus);
  }catch{if(owner.current===token){failed=true;status("invalid");}}
  finally{end(token,failed);}
 }
 function cancel(status:(state:ReadStatus)=>void){
  const token=owner.current;if(!token)return;
  status("read-cancelled");end(token,true);
 }
 return {reading,isReading:()=>owner.current!==null,cancelButton,start,cancel};
}
