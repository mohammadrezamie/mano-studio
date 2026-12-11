/** Best-effort browser lifecycle signals; this is not a permanent file save. */
export function watchDraftLifecycle(checkpoint:(notify:boolean)=>void){
 const whileHidden=()=>{
  // Background WebViews or browsers may suspend timers before pagehide.
  if(document.visibilityState==="hidden")checkpoint(true);
 };
 const leaving=()=>checkpoint(false);
 document.addEventListener("visibilitychange",whileHidden);
 window.addEventListener("pagehide",leaving);
 return ()=>{
  document.removeEventListener("visibilitychange",whileHidden);
  window.removeEventListener("pagehide",leaving);
 };
}
