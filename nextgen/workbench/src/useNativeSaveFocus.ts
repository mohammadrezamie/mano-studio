import {useLayoutEffect,useRef} from "react";

type Claim={button:HTMLButtonElement;settled:boolean;release:()=>void};

/** Recover focus lost when an async transfer temporarily disables its actual button. */
export function useAsyncButtonFocus(active:boolean,busy:boolean){
 const current=useRef<Claim|null>(null);
 useLayoutEffect(()=>()=>current.current?.release(),[]);
 useLayoutEffect(()=>{
  const claim=current.current;
  if(!claim)return;
  if(!active){claim.release();return;}
  if(busy||!claim.settled)return;
  const {button}=claim;
  const doc=button.ownerDocument;
  claim.release();
  // Never move focus to a hidden/outdated action or away from a user's new target.
  if(button.isConnected&&!button.disabled&&button.getClientRects().length&&
   (doc.activeElement===doc.body||doc.activeElement===doc.documentElement))button.focus({preventScroll:true});
 });
 return (button:HTMLButtonElement)=>{
  current.current?.release();
  const doc=button.ownerDocument;
  if(!active||doc.activeElement!==button)return (_restore?:boolean)=>{};
  const onFocus=(event:FocusEvent)=>{
   if(event.target!==button&&event.target!==doc.body&&event.target!==doc.documentElement)claim.release();
  };
  const onPointer=(event:PointerEvent)=>{
   if(event.target instanceof Node&&!button.contains(event.target))claim.release();
  };
  const claim:Claim={button,settled:false,release:()=>{
   doc.removeEventListener("focusin",onFocus,true);
   doc.removeEventListener("pointerdown",onPointer,true);
   if(current.current===claim)current.current=null;
  }};
  current.current=claim;
  doc.addEventListener("focusin",onFocus,true);
  doc.addEventListener("pointerdown",onPointer,true);
  return (restore=true)=>{if(restore)claim.settled=true;else claim.release();};
 };
}

export const useNativeSaveFocus=useAsyncButtonFocus;
