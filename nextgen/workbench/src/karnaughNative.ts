// The browser preview is read-only. Only the installed Rust engine computes this result.
import type {KarnaughCell,SavedKarnaughProject} from "./project";

export type NativeKarnaughGroup = {pattern:string;cells:number[]};
export type NativeKarnaughAnswer = {
 variables:number;form:"SOP"|"POS";groups:NativeKarnaughGroup[];expression:string;
};
type Invoke=(command:string,parameters:Record<string,unknown>)=>Promise<unknown>;
const validCells=(cells:unknown,size:number):cells is number[]=>Array.isArray(cells)&&cells.length>0&&cells.length<=size&&
 cells.every(x=>Number.isInteger(x)&&x>=0&&x<size)&&new Set(cells).size===cells.length;
const isRecord=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null;
function validate(raw:unknown,values:KarnaughCell[],form:SavedKarnaughProject["form"]):NativeKarnaughAnswer{
 const size=values.length,n=Math.log2(size),target=form==="SOP"?1:0;
 if(!isRecord(raw)||raw.variables!==n||raw.form!==form||typeof raw.expression!=="string"||
    raw.expression.length<1||raw.expression.length>260||!/^[A-D01'()+ ·]+$/.test(raw.expression)||
    !Array.isArray(raw.groups)||raw.groups.length>size)throw Error("KMAP_RESPONSE");
 const groups:NativeKarnaughGroup[]=[],covered=new Set<number>(),patterns=new Set<string>();
 for(const group of raw.groups){
  if(!isRecord(group)||typeof group.pattern!=="string"||group.pattern.length!==n||
     !/^[-01]+$/.test(group.pattern)||patterns.has(group.pattern)||!validCells(group.cells,size))throw Error("KMAP_RESPONSE");
  const pattern=group.pattern,cells=group.cells;
  const exact=values.map((_,index)=>index).filter(index=>[...index.toString(2).padStart(n,"0")]
    .every((bit,offset)=>pattern[offset]==="-"||pattern[offset]===bit));
  if(exact.some((cell,i)=>cell!==cells[i]||values[cell]===1-target)||exact.length!==cells.length||
     !exact.some(cell=>values[cell]===target))throw Error("KMAP_RESPONSE");
  patterns.add(pattern);exact.forEach(cell=>covered.add(cell));
  groups.push({pattern,cells:exact});
 }
 if(values.some((value,cell)=>value===target&&!covered.has(cell)))throw Error("KMAP_RESPONSE");
 // Check that the native text describes the very groups being highlighted.
 const terms=groups.map(group=>{
  const atoms=[...group.pattern].flatMap((bit,i)=>bit==="-"?[]:
    ["ABCD"[i]+(bit===(form==="SOP"?"0":"1")?"'":"")]);
  return atoms.length?(form==="SOP"?atoms.join(""):"("+atoms.join(" + ")+")"):(form==="SOP"?"1":"0");
 });
 const proof=terms.length?terms.join(form==="SOP"?" + ":" · "):(form==="SOP"?"0":"1");
 if(proof!==raw.expression)throw Error("KMAP_RESPONSE");
 return {variables:n,form,groups,expression:raw.expression};
}
export async function nativeKarnaugh(project:SavedKarnaughProject):Promise<NativeKarnaughAnswer>{
 const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__?.core?.invoke;
 if(!invoke)throw Error("KMAP_DESKTOP_REQUIRED");
 return validate(await invoke("minimize_karnaugh",{values:project.values,form:project.form}),project.values,project.form);
}
