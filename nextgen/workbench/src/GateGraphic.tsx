import {pinCount,pinOffset} from "./model";
import type {Kind,WideArity} from "./model";

// Original ANSI-style functional symbols. Coordinates share the workbench's
// 100 × 56 footprint and validated netlist arity.
// These are ideal logic symbols, not physical package pinouts or certification.
export function GateGraphic({kind,selected,arity}:{kind:Kind;selected:boolean;arity?:WideArity}){
 const style=selected?"node selectedNode":"node";
 if(kind==="INPUT"||kind==="PROBE")return <rect className={style} width="100" height="56" rx="10" data-symbol={kind}/>;
 const inverted=["NAND","NOR","XNOR","NOT"].includes(kind);
 const and=kind==="AND"||kind==="NAND";
 const xor=kind==="XOR"||kind==="XNOR";
 const tip=inverted?74:81;
 const andTip=inverted?62:69;
 const body=and?`M 18 7 H ${andTip-21} A 21 21 0 0 1 ${andTip-21} 49 H 18 Z`:kind==="NOT"?"M 18 7 L 74 28 L 18 49 Z":`M 18 7 Q 61 6 ${tip} 28 Q 61 50 18 49 Q 35 28 18 7 Z`;
 const count=pinCount({type:kind,arity});
 const incoming=Array.from({length:count},(_,i)=>`M 0 ${pinOffset(count,i)} H ${and?18:28}`).join(" ");
 return <>
  <rect className="gateHitbox" width="100" height="56" fill="transparent" aria-hidden="true"/>
  <g className="gateGraphic" aria-hidden="true" data-symbol={kind}>
   {kind==="NOT"?<path className="gateLead" d="M 0 28 H 18 M 86 28 H 100"/>:<path className="gateLead" d={`${incoming} M ${(and?andTip:tip)+(inverted?12:0)} 28 H 100`}/>}
   <path className={style} d={body}/>
   {xor&&<path className="gateDetail" data-symbol-detail="xor-curve" d="M 10 7 Q 27 28 10 49"/>}
   {inverted&&<circle className={style} data-symbol-detail="inversion" cx={and?andTip+6:80} cy="28" r="6"/>}
  </g>
 </>;
}
