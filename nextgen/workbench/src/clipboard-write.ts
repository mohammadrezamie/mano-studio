import {useSyncExternalStore} from "react";

const listeners=new Set<()=>void>();
let pending=false;
const snapshot=()=>pending;
function subscribe(listener:()=>void){
 listeners.add(listener);
 return ()=>{listeners.delete(listener);};
}
function setPending(value:boolean){
 pending=value;
 for(const listener of listeners)listener();
}

export function useClipboardWritePending(){
 return useSyncExternalStore(subscribe,snapshot);
}
export function clipboardWaitMessage(lang:"en"|"fa"){
 return lang==="fa"?"تا پایان کپی قبلی صبر کنید.":"Wait for the previous copy to finish.";
}

/** Start from the direct user gesture, never queue a clipboard write. */
export function beginClipboardWrite(content:string):Promise<boolean>|null{
 if(pending)return null;
 setPending(true);
 // Hold the window-wide permit even if the initiating result is replaced
 // or its panel unmounts. Only settlement of the real write can release it.
 return (async()=>{
  try{
   if(typeof navigator.clipboard?.writeText!=="function")return false;
   await navigator.clipboard.writeText(content);
   return true;
  }catch{return false;}
  finally{setPending(false);}
 })();
}
