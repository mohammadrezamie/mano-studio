import {validatedModuleRecipe,type ModuleRecipe} from "./module-composition.js";
/** Editable architecture projects store topology and layout, never computed results. */
export type Kind="constant"|"register"|"add"|"and"|"xor"|"not"|"mux"|"zero"|"probe"|"alu"|"counter"|"shift_register"|"decoder"|"ram";
export type Part={id:string;kind:Kind;width:number;initial:number|null};
export type Link={from:string;output:number;to:string;input:number};
export type Graph={parts:Part[];links:Link[]};
export type Point={x:number;y:number};
export type Layout=Record<string,Point>;
export type ArchitectureProject=Graph&{layout:Layout;steps:number;recipe?:ModuleRecipe};
export const ARCH_PROJECT_LIMIT=128*1024;
export const CANVAS_WIDTH=1400,CANVAS_HEIGHT=2600,NODE_W=180,NODE_H=122;
export const kinds:Kind[]=["constant","register","add","and","xor","not","mux","zero","probe","alu","counter","shift_register","decoder","ram"];
export const inputs=(p:Part):[string,number][]=>p.kind==="constant"?[]:p.kind==="register"?[["D",p.width],["EN",1]]:p.kind==="mux"?[["A",p.width],["B",p.width],["SEL",1]]:p.kind==="alu"?[["A",p.width],["B",p.width],["OP",4]]:p.kind==="counter"?[["EN",1],["RST",1]]:p.kind==="shift_register"?[["SI",1],["EN",1],["DIR",1]]:p.kind==="decoder"?[["A",4]]:p.kind==="ram"?[["ADDR",4],["D",p.width],["WE",1]]:["add","and","xor"].includes(p.kind)?[["A",p.width],["B",p.width]]:[["IN",p.width]];
export const outputs=(p:Part):[string,number][]=>p.kind==="probe"?[]:p.kind==="add"?[["SUM",p.width],["C",1]]:p.kind==="alu"?[["Y",p.width],["C",1],["Z",1]]:p.kind==="decoder"?[["Y",16]]:p.kind==="zero"?[["Z",1]]:[["OUT",p.width]];
export const initial=(kind:Kind)=>kind==="constant"||kind==="register"||kind==="counter"||kind==="shift_register";
export function nextPartId(parts:Part[],prefix="P"):string{
 const ids=new Set(parts.map(p=>p.id));let i=1;while(ids.has(prefix+i))i++;return prefix+i;
}
export function renamePart(graph:Graph,layout:Layout,oldId:string,newId:string):{graph:Graph;layout:Layout}|null{
 if(!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(newId)||newId===oldId||graph.parts.some(p=>p.id===newId)||!graph.parts.some(p=>p.id===oldId))return null;
 const nextLayout:Layout=Object.create(null);for(const p of graph.parts)nextLayout[p.id===oldId?newId:p.id]=layout[p.id];
 return {graph:{parts:graph.parts.map(p=>p.id===oldId?{...p,id:newId}:p),links:graph.links.map(l=>({...l,from:l.from===oldId?newId:l.from,to:l.to===oldId?newId:l.to}))},layout:nextLayout};
}
export const gridPoint=(i:number):Point=>({x:40+i%5*250,y:40+Math.floor(i/5)*185});
export const clampPoint=(p:Point):Point=>({x:Math.max(20,Math.min(CANVAS_WIDTH-NODE_W-20,Math.round(p.x))),y:Math.max(20,Math.min(CANVAS_HEIGHT-NODE_H-20,Math.round(p.y)))});
export function syncLayout(parts:Part[],old:Layout={}):Layout{
 const result:Layout=Object.create(null);const used=Object.values(old);
 for(const p of parts){
  if(Object.hasOwn(old,p.id)){result[p.id]=old[p.id];continue;}
  let n=0;while(n<64&&used.some(q=>Math.abs(q.x-gridPoint(n).x)<NODE_W&&Math.abs(q.y-gridPoint(n).y)<NODE_H))n++;
  const pos=gridPoint(n<64?n:parts.indexOf(p));result[p.id]=pos;used.push(pos);
 }
 return result;
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,k:string[])=>Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=min&&v<=max;
const fail=():never=>{throw Error("PROJECT_FORMAT");};
export function readArchitecturePayload(v:unknown,recipeVersion=false):ArchitectureProject{
 if(!record(v)||!keys(v,recipeVersion?["parts","links","layout","steps","recipe"]:["parts","links","layout","steps"])||!Array.isArray(v.parts)||v.parts.length>64||!Array.isArray(v.links)||v.links.length>192||!record(v.layout)||!int(v.steps,0,128))return fail();
 const parts:Part[]=[],links:Link[]=[],ids=new Map<string,Part>(),layout:Layout=Object.create(null);
 for(const p of v.parts){
  if(!record(p)||!keys(p,["id","kind","width","initial"])||typeof p.id!=="string"||!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(p.id)||ids.has(p.id)||typeof p.kind!=="string"||!kinds.includes(p.kind as Kind)||!int(p.width,1,16)||![1,4,8,16].includes(p.width))return fail();
  const kind=p.kind as Kind;if(kind==="decoder"&&p.width!==4)return fail();if(initial(kind)?!int(p.initial,0,2**p.width-1):p.initial!==null)return fail();
  const entry:Part={id:p.id,kind,width:p.width,initial:p.initial as number|null};parts.push(entry);ids.set(entry.id,entry);
 }
 if(Object.keys(v.layout).length!==parts.length)return fail();
 for(const p of parts){
  if(!Object.hasOwn(v.layout,p.id))return fail();const pos=v.layout[p.id];
  if(!record(pos)||!keys(pos,["x","y"])||!int(pos.x,20,CANVAS_WIDTH-NODE_W-20)||!int(pos.y,20,CANVAS_HEIGHT-NODE_H-20))return fail();
  layout[p.id]={x:pos.x,y:pos.y};
 }
 const driven=new Set<string>();
 for(const l of v.links){
  if(!record(l)||!keys(l,["from","output","to","input"])||typeof l.from!=="string"||typeof l.to!=="string"||!int(l.output,0,2)||!int(l.input,0,2))return fail();
  const a=ids.get(l.from),b=ids.get(l.to);if(!a||!b)return fail();
  const out=outputs(a)[l.output],inp=inputs(b)[l.input],key=l.to+":"+l.input;
  if(!out||!inp||out[1]!==inp[1]||driven.has(key))return fail();driven.add(key);
  links.push({from:l.from,output:l.output,to:l.to,input:l.input});
 }
 // Incomplete or cyclic draft graphs are intentionally saveable; execution
 // remains fail-closed in the native graph engine.
 const graph={parts,links,layout,steps:v.steps};
 if(!recipeVersion)return graph;
 try{return {...graph,recipe:validatedModuleRecipe(v.recipe,graph)};}catch{return fail();}
}
export function writeArchitectureProject(project:ArchitectureProject):string{
 const version=project.recipe===undefined?1:2;
 const text=JSON.stringify({format:"mano-project",version,kind:"architecture",payload:readArchitecturePayload(project,version===2)},null,2)+"\n";
 if(new TextEncoder().encode(text).length>ARCH_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");return text;
}
