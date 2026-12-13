// Separate session-only authoring recovery, never a native execution input.
import {moduleKinds,newModuleInstance} from "./module-composition.js";
export const MODULE_DRAFT_KEY="mano.classroom.session-draft.v1.module-composer";
export const MODULE_DRAFT_LIMIT=32768;
const check=(v)=>{if(!v)throw Error("MODULE_DRAFT_FORMAT");};
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const keys=(v,k)=>record(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const identifier=v=>typeof v==="string"&&/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(v);
const port=v=>typeof v==="string"&&/^[a-z][a-z0-9_]{0,31}$/.test(v);
// An empty numeric edit is NaN in the editor; encode it explicitly as null.
// Out-of-range finite values remain editable, never silently coerced to valid words.
const number=(v,decode)=>{if(decode&&v===null)return NaN;if(!decode&&Number.isNaN(v))return null;check(typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER);return v;};
export const emptyModuleDraft=()=>({version:1,clock:"single_edge",steps:4,instances:[],links:[]});
function normalize(recipe,decode){
 check(keys(recipe,["version","clock","steps","instances","links"])&&recipe.version===1&&recipe.clock==="single_edge"&&Array.isArray(recipe.instances)&&recipe.instances.length<=32&&Array.isArray(recipe.links)&&recipe.links.length<=192);
 const used=new Set();
 const instances=recipe.instances.map(i=>{
  check(keys(i,["id","kind","params"])&&identifier(i.id)&&!used.has(i.id)&&moduleKinds.includes(i.kind));
  used.add(i.id);
  const fields=Object.keys(newModuleInstance(i.kind,i.id).params).sort();
  check(keys(i.params,fields));
  return {id:i.id,kind:i.kind,params:Object.fromEntries(fields.map(k=>[k,number(i.params[k],decode)]))};
 });
 const links=recipe.links.map(l=>{
  check(keys(l,["from","output","to","input"])&&used.has(l.from)&&used.has(l.to)&&port(l.output)&&port(l.input));
  return {from:l.from,output:l.output,to:l.to,input:l.input};
 });
 return {version:1,clock:"single_edge",steps:number(recipe.steps,decode),instances,links};
}
export function encodeModuleDraft(recipe){
 const raw=JSON.stringify({format:"mano-module-draft",version:1,recipe:normalize(recipe,false)});
 check(raw.length<=MODULE_DRAFT_LIMIT);return raw;
}
export function decodeModuleDraft(raw){
 check(typeof raw==="string"&&raw.length<=MODULE_DRAFT_LIMIT);
 const v=JSON.parse(raw);
 check(keys(v,["format","version","recipe"])&&v.format==="mano-module-draft"&&v.version===1);
 // Require the canonical serialization; rejects duplicate keys, alternate types and extra fields.
 const result=normalize(v.recipe,true);
 check(encodeModuleDraft(result)===raw);
 return result;
}
export function restoreModuleDraft(storage){
 try{
  const raw=storage.getItem(MODULE_DRAFT_KEY);
  return raw===null?{recipe:emptyModuleDraft(),restored:false,problem:false}:{recipe:decodeModuleDraft(raw),restored:true,problem:false};
 }catch{
  try{storage.removeItem(MODULE_DRAFT_KEY);}catch{/* Optional recovery storage. */}
  return {recipe:emptyModuleDraft(),restored:false,problem:true};
 }
}
export function rememberModuleDraft(storage,recipe){
 try{storage.setItem(MODULE_DRAFT_KEY,encodeModuleDraft(recipe));return true;}catch{
  try{storage.removeItem(MODULE_DRAFT_KEY);}catch{/* Optional recovery storage. */}
  return false;
 }
}

/** A draft file is not a runnable project. Accept only the explicit .mano
 * authoring envelope, bounded bytes and fatal UTF-8 decoding. */
export function readModuleDraftFile(bytes,name){
 check(bytes instanceof ArrayBuffer&&bytes.byteLength<=MODULE_DRAFT_LIMIT&&typeof name==="string"&&/\.mano$/i.test(name));
 return decodeModuleDraft(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes));
}
