import {useRef,useState} from "react";
import {Search} from "lucide-react";
import {matchesDiscovery} from "./discovery-search.js";

type Section=readonly [string,string,string,string,string];
export function AcademyNavigation({lang,sections,onJump}:{lang:"en"|"fa";sections:readonly Section[];onJump:(id:string)=>void}){
 const fa=lang==="fa",[query,setQuery]=useState("");
 const input=useRef<HTMLInputElement>(null);
 const found=sections.filter(([,number,title,description,keywords])=>matchesDiscovery(query,[number,title,description,keywords]));
 const clear=()=>{setQuery("");input.current?.focus();};
 return <div className="academyDiscovery">
  <div className="academyDiscoveryHeader"><div><h2>{fa?"پیدا کردن درس و آزمایش":"Find a lesson or lab"}</h2><p className="hint">{fa?"موضوع، دستور یا شماره فصل را جست‌وجو کنید. وضعیت آزمایش‌ها حفظ می‌شود.":"Search by topic, instruction or chapter. Your lab state stays intact."}</p></div>
   <div className="academySearchControls"><label className="homeSearch"><Search size={17} aria-hidden="true"/><input ref={input} data-testid="academy-search" type="search" aria-label={fa?"جستجوی درس و آزمایش":"Search lessons and labs"} placeholder={fa?"مثلاً DMA، مکمل دو":"e.g. DMA, two's complement"} value={query} onChange={e=>setQuery(e.currentTarget.value)} onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==="Escape"&&query){e.preventDefault();e.stopPropagation();clear();}else if(e.key==="Enter"&&found.length===1){e.preventDefault();onJump(found[0][0]);}}}/></label>
   {query&&<button type="button" data-testid="academy-search-clear" onClick={clear}>{fa?"پاک کردن":"Clear"}</button>}</div>
  </div>
  <p className="hint" role="status" data-testid="academy-search-count">{fa?found.length.toLocaleString("fa-IR")+" از "+sections.length.toLocaleString("fa-IR")+" بخش":found.length+" of "+sections.length+" sections"}</p>
  <nav className="academyNav" aria-label={fa?"دسترسی سریع آموزش":"Academy quick navigation"} data-testid="academy-nav">{found.map(([id,n,title,description])=><button key={id} data-testid={"jump-"+id} onClick={()=>onJump(id)}><span className="academyNavNumber" dir="ltr">{n}</span><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true" className="academyNavArrow">{fa?"←":"→"}</span></button>)}</nav>
  {!found.length&&<p className="hint">{fa?"نتیجه‌ای پیدا نشد. عبارت کوتاه‌تر یا نام انگلیسی ابزار را امتحان کنید.":"No match. Try a shorter term or an alternate tool name."}</p>}
 </div>;
}
