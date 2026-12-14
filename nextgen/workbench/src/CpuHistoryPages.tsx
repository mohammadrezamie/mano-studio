import {useLayoutEffect,useRef,useState,type ReactNode} from "react";

const pageSize=64;
export function CpuHistoryPages<T>({lang,id,label,initiallyOpen=false,data,selected,header,render}:{lang:"en"|"fa";id:string;label:string;initiallyOpen?:boolean;data:readonly T[];selected:number;header:ReactNode;render:(row:T,position:number)=>ReactNode}){
 const fa=lang==="fa",[open,setOpen]=useState(initiallyOpen),[requestedPage,setPage]=useState(0);
 const viewport=useRef<HTMLDivElement>(null),pendingRow=useRef<number|null>(null);
 const pages=Math.max(1,Math.ceil(data.length/pageSize)),page=Math.min(pages-1,requestedPage),start=page*pageSize,end=Math.min(start+pageSize,data.length);
 useLayoutEffect(()=>{if(requestedPage!==page)setPage(page);},[page,requestedPage]);
 useLayoutEffect(()=>{if(viewport.current)viewport.current.scrollTop=0;},[page,open]);
 const selectedPage=selected<0?null:Math.floor(selected/pageSize);
 function locate(){
  if(selectedPage===null)return;
  setPage(selectedPage);
  if(viewport.current){
   const relativeRow=selected-selectedPage*pageSize;
   // On a page change, the layout effect resets scroll and the selected row
   // is located after React commits the new visible window.
   pendingRow.current=relativeRow;
   if(selectedPage===page){scrollToRow(relativeRow);pendingRow.current=null;}
  }
 }
 function scrollToRow(relativeRow:number){
  const scroller=viewport.current,table=scroller?.querySelector("table"),row=table?.tBodies[0]?.rows[relativeRow];
  if(scroller&&row)scroller.scrollTop+=row.getBoundingClientRect().top-scroller.getBoundingClientRect().top-(table?.tHead?.offsetHeight??0);
 }
 useLayoutEffect(()=>{
  if(pendingRow.current===null)return;
  scrollToRow(pendingRow.current);
  pendingRow.current=null;
 },[page]);
 return <details className="cpuHistoryPages" data-testid={id} open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>{label} ({data.length})</summary>
  {open&&<>
   {data.length===0?<p className="hint">{fa?"ردیفی ثبت نشده است.":"No rows were recorded."}</p>:<>
    {pages>1&&<div className="cpuDebugControls" role="group" aria-label={label}>
     <button type="button" aria-disabled={page===0} onClick={()=>{if(page>0)setPage(page-1);}} data-testid={id+"-prev"}>{fa?"صفحه قبل":"Previous page"}</button>
     <span role="status" dir="ltr" data-testid={id+"-page"}>{start+1}–{end} / {data.length}</span>
     <button type="button" aria-disabled={page===pages-1} onClick={()=>{if(page<pages-1)setPage(page+1);}} data-testid={id+"-next"}>{fa?"صفحه بعد":"Next page"}</button>
    </div>}
    <button type="button" aria-disabled={selectedPage===null} onClick={locate} data-testid={id+"-locate"}>{fa?"نمایش چرخه انتخاب‌شده":"Show selected clock"}</button>
    <div className="cpuTraceTable" ref={viewport} tabIndex={0} role="region" aria-label={label}>
     <table><thead>{header}</thead><tbody>{data.slice(start,end).map((row,position)=>render(row,start+position))}</tbody></table>
    </div>
   </>}
  </>}
 </details>;
}
