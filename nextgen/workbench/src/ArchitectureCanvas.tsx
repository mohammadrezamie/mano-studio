import {useRef,useState,type PointerEvent,type KeyboardEvent} from "react";
import {CANVAS_WIDTH,CANVAS_HEIGHT,NODE_W,NODE_H,clampPoint,inputs,outputs,type Graph,type Layout,type Point,type Part} from "./architectureProject";
type Endpoint={id:string;port:number};
type Props={lang:"en"|"fa";graph:Graph;layout:Layout;source:Endpoint|null;disabled:boolean;frame?:{outputs:Record<string,number[]>};onSelect:(e:Endpoint|null)=>void;onConnect:(p:Part,i:number)=>void;onMove:(id:string,p:Point)=>void;onArrange:()=>void};
const pinY=(i:number)=>45+i*24;
export function ArchitectureCanvas({lang,graph,layout,source,disabled,frame,onSelect,onConnect,onMove,onArrange}:Props){
 const fa=lang==="fa",svg=useRef<SVGSVGElement>(null),drag=useRef<{id:string;pointer:number;start:Point;origin:Point}|null>(null);
 const [preview,setPreview]=useState<{id:string;point:Point}|null>(null),[zoom,setZoom]=useState(100);
 const byId=new Map(graph.parts.map(p=>[p.id,p]));
 const pos=(id:string)=>preview?.id===id?preview.point:layout[id];
 const extent={width:Math.min(CANVAS_WIDTH,Math.max(800,...graph.parts.map(p=>pos(p.id).x+NODE_W+45))),height:Math.min(CANVAS_HEIGHT,Math.max(300,...graph.parts.map(p=>pos(p.id).y+NODE_H+45)))};
 const coordinates=(e:PointerEvent<SVGGElement>)=>{const matrix=svg.current?.getScreenCTM();if(!matrix)return null;return new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());};
 function down(e:PointerEvent<SVGGElement>,id:string){if(disabled||e.button!==0||drag.current)return;const start=coordinates(e);if(!start)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);drag.current={id,pointer:e.pointerId,start,origin:{...layout[id]}};}
 function move(e:PointerEvent<SVGGElement>){const d=drag.current,p=coordinates(e);if(!d||d.pointer!==e.pointerId||!p)return;setPreview({id:d.id,point:clampPoint({x:d.origin.x+p.x-d.start.x,y:d.origin.y+p.y-d.start.y})});}
 function end(e:PointerEvent<SVGGElement>,commit:boolean){const d=drag.current;if(!d||d.pointer!==e.pointerId)return;const p=coordinates(e);drag.current=null;setPreview(null);if(commit&&!disabled&&p)onMove(d.id,clampPoint({x:d.origin.x+p.x-d.start.x,y:d.origin.y+p.y-d.start.y}));}
 function keyMove(e:KeyboardEvent<SVGGElement>,id:string){const delta:Record<string,Point>={ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1}};const d=delta[e.key];if(!d||disabled)return;e.preventDefault();const p=layout[id],n=e.shiftKey?1:20;onMove(id,clampPoint({x:p.x+d.x*n,y:p.y+d.y*n}));}
 function keyActivate(e:KeyboardEvent<SVGGElement>,action:()=>void){if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();action();}}
 const sourcePart=source?byId.get(source.id):undefined;
 return <section className="archSpatial" aria-label={fa?"بوم طراحی مسیر داده":"Datapath design canvas"}>
 <div className="architectureHeading"><h3>{fa?"بوم معماری":"Architecture canvas"}</h3><div className="seqControls">
 <button data-testid="arch-arrange" disabled={disabled} onClick={onArrange}>{fa?"چیدمان منظم":"Arrange"}</button>
 <label>{fa?"بزرگ‌نمایی":"Zoom"}<select data-testid="arch-zoom" value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[50,75,100,125,150].map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
 <button disabled={!source||disabled} onClick={()=>onSelect(null)}>{fa?"لغو انتخاب":"Cancel selection"}</button>
 </div></div>
 <p className="hint">{fa?"عنوان قطعه را بکشید یا با کلیدهای جهت حرکت دهید. خروجی سمت راست را انتخاب کنید و سپس ورودی هم‌پهنای سمت چپ را بزنید.":"Drag a component header or use arrow keys to move it. Select a right-hand output and then a matching left-hand input."}</p>
 <div className="archCanvasScroll" dir="ltr" data-testid="arch-canvas-scroll">
 <svg ref={svg} data-testid="arch-canvas" viewBox={"0 0 "+extent.width+" "+extent.height} width={extent.width*zoom/100} height={extent.height*zoom/100} onKeyDown={e=>{if(e.key==="Escape")onSelect(null);}}>
 <defs><pattern id="arch-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="currentColor" opacity=".14"/></pattern></defs>
 <rect width="100%" height="100%" fill="url(#arch-grid)" pointerEvents="none"/>
 {graph.links.map((l,i)=>{const a=pos(l.from),b=pos(l.to),w=outputs(byId.get(l.from)!)[l.output][1],x=a.x+NODE_W,y=a.y+pinY(l.output),tx=b.x,ty=b.y+pinY(l.input),bend=Math.max(42,Math.abs(tx-x)*.45);const value=frame?.outputs[l.from]?.[l.output];return <g key={i} className="archCanvasWire" data-testid={"arch-wire-"+i} data-width={w} data-value={value??""}><path d={"M"+x+" "+y+" C"+(x+bend)+" "+y+" "+(tx-bend)+" "+ty+" "+tx+" "+ty}/><title>{l.from+" → "+l.to+" · "+w+"b"+(value===undefined?"":" · "+value.toString(16).toUpperCase())}</title></g>;})}
 {graph.parts.map(p=>{const q=pos(p.id);return <g key={p.id} transform={"translate("+q.x+" "+q.y+")"} className="archCanvasPart" data-testid={"arch-node-"+p.id} data-x={q.x} data-y={q.y}>
 <rect width={NODE_W} height={NODE_H} rx="12"/>
 <g role="button" tabIndex={disabled?-1:0} aria-label={(fa?"حرکت ":"Move ")+p.id} data-testid={"arch-move-"+p.id} className="archDrag" onPointerDown={e=>down(e,p.id)} onPointerMove={move} onPointerUp={e=>end(e,true)} onPointerCancel={e=>end(e,false)} onLostPointerCapture={e=>end(e,false)} onKeyDown={e=>keyMove(e,p.id)}>
 <rect x="1" y="1" width={NODE_W-2} height="31" rx="10"/><text x="12" y="21">{p.id} · {p.width}b</text>
 </g><text x={NODE_W/2} y="115" className="archKind">{p.kind.replaceAll("_"," ").toUpperCase()}</text>
 {inputs(p).map(([name,w],i)=>{const occupied=graph.links.some(l=>l.to===p.id&&l.input===i),allowed=!disabled&&!occupied&&!!sourcePart&&outputs(sourcePart)[source!.port]?.[1]===w;const activate=()=>{if(allowed)onConnect(p,i);};return <g key={i} className="archCanvasPort" data-available={allowed} data-connected={occupied} role="button" tabIndex={allowed?0:-1} aria-disabled={!allowed} aria-label={p.id+" "+name+" "+w+" bit input"} data-testid={"arch-canvas-in-"+p.id+"-"+i} onClick={activate} onKeyDown={e=>keyActivate(e,activate)}><circle cx="0" cy={pinY(i)} r="9"/><text x="14" y={pinY(i)+4}>{name} {w}b</text></g>;})}
 {outputs(p).map(([name,w],i)=>{const active=source?.id===p.id&&source.port===i,activate=()=>{if(!disabled)onSelect(active?null:{id:p.id,port:i});};return <g key={"o"+i} className="archCanvasPort" data-selected={active} role="button" tabIndex={disabled?-1:0} aria-disabled={disabled} aria-pressed={active} aria-label={p.id+" "+name+" "+w+" bit output"} data-testid={"arch-canvas-out-"+p.id+"-"+i} onClick={activate} onKeyDown={e=>keyActivate(e,activate)}><circle cx={NODE_W} cy={pinY(i)} r="9"/><text x={NODE_W-14} y={pinY(i)+4} textAnchor="end">{name} {w}b</text></g>;})}
 </g>;})}
 </svg></div>
 </section>;
}
