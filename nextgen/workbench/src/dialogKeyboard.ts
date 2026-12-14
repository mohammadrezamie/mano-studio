import type {KeyboardEvent} from "react";

// The app shell makes the background inert. Contain sequential focus in the
// currently rendered modal, including one-control and disabled-control states.
export function dialogKeyboard(event:KeyboardEvent<HTMLElement>,close:()=>void){
 if(event.key==="Escape"){
  event.preventDefault();event.stopPropagation();close();return;
 }
 if(event.key!=="Tab")return;
 const root=event.currentTarget;
 const items=Array.from(root.querySelectorAll<HTMLElement>(
  'button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
 )).filter(item=>item.tabIndex>=0&&!item.closest("[inert],[hidden]")&&item.getClientRects().length>0);
 const first=items[0],last=items.at(-1),active=root.ownerDocument.activeElement;
 if(!first){event.preventDefault();return;}
 if(event.shiftKey&&(active===first||!items.includes(active as HTMLElement))){
  event.preventDefault();last?.focus();
 }else if(!event.shiftKey&&(active===last||!items.includes(active as HTMLElement))){
  event.preventDefault();first.focus();
 }
}
