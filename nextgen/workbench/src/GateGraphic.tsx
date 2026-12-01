import type {Kind} from "./model";

// Original ANSI-style functional symbols. Coordinates share the workbench's
// 100 × 56 footprint, unchanged input/output anchors and netlist arity.
// These are ideal logic symbols, not physical package pinouts or certification.
export function GateGraphic({kind,selected}:{kind:Kind;selected:boolean}){
 const style=selected?"node selectedNode":"node";
 if(kind==="INPUT"||kind==="PROBE")return <rect className={style} width="100" height="56" rx="10" data-symbol={kind}/>;
 const body=kind==="AND"?"M 18 7 H 48 A 21 21 0 0 1 48 49 H 18 Z":kind==="NOT"?"M 18 7 L 74 28 L 18 49 Z":"M 18 7 Q 61 6 81 28 Q 61 50 18 49 Q 35 28 18 7 Z";
 return <>
  <rect className="gateHitbox" width="100" height="56" fill="transparent" aria-hidden="true"/>
  <g className="gateGraphic" aria-hidden="true" data-symbol={kind}>
   {kind==="NOT"?<path className="gateLead" d="M 0 28 H 18 M 86 28 H 100"/>:<path className="gateLead" d={kind==="AND"?"M 0 18.6667 H 18 M 0 37.3333 H 18 M 69 28 H 100":"M 0 18.6667 H 26 M 0 37.3333 H 26 M 81 28 H 100"}/>}
   <path className={style} d={body}/>
   {kind==="XOR"&&<path className="gateDetail" data-symbol-detail="xor-curve" d="M 10 7 Q 27 28 10 49"/>}
   {kind==="NOT"&&<circle className={style} data-symbol-detail="inversion" cx="80" cy="28" r="6"/>}
  </g>
 </>;
}
