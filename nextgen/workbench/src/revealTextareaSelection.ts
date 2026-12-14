const REVEAL_LIMIT=1024*1024;
const geometryProperties=[
 "font-family","font-size","font-weight","font-style","font-stretch","font-kerning",
 "font-feature-settings","font-variation-settings","line-height","letter-spacing","word-spacing",
 "tab-size","white-space","overflow-wrap","word-break","direction","text-align","text-indent",
 "padding-top","padding-right","padding-bottom","padding-left",
] as const;

/** A browser selection does not necessarily reveal its caret. Measure the actual
 * wrapped text geometry rather than multiplying a source line by line height. */
export function revealTextareaSelection(element:HTMLTextAreaElement,start:number,end:number){
 element.focus();
 element.setSelectionRange(start,end);
 const {clientWidth,clientHeight,scrollHeight,scrollWidth,value,ownerDocument:doc}=element;
 if(!clientWidth||!clientHeight||value.length>REVEAL_LIMIT||
    (scrollHeight<=clientHeight&&scrollWidth<=clientWidth))return;
 const view=doc.defaultView;
 if(!view||!doc.body)return;
 const mirror=doc.createElement("div");
 const computed=view.getComputedStyle(element);
 mirror.setAttribute("aria-hidden","true");
 mirror.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;margin:0;border:0;";
 mirror.style.width=clientWidth+"px";
 for(const property of geometryProperties)mirror.style.setProperty(property,computed.getPropertyValue(property));
 if(element.wrap==="off")mirror.style.whiteSpace="pre";
 // The extra marker gives an empty trailing line a real layout box. The app
 // does not change the textarea, its selection, or the user's source bytes.
 const text=doc.createTextNode(value+"\u200b");
 mirror.append(text);
 doc.body.append(mirror);
 try{
  const range=doc.createRange();
  range.setStart(text,element.selectionStart);
  range.collapse(true);
  const marker=range.getClientRects()[0];
  if(!marker)return;
  const box=mirror.getBoundingClientRect();
  const top=marker.top-box.top,bottom=marker.bottom-box.top;
  const left=marker.left-box.left,right=marker.right-box.left;
  if(top<element.scrollTop||bottom>element.scrollTop+clientHeight){
   element.scrollTop=Math.max(0,top-clientHeight/3);
  }
  if(computed.direction==="ltr"&&(left<element.scrollLeft||right>element.scrollLeft+clientWidth)){
   element.scrollLeft=Math.max(0,left-clientWidth/3);
  }
 }finally{mirror.remove();}
}
