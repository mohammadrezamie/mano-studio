// Local recovery uses the same bounded project codec; never silently applies a saved draft.
import {serializeCpuProject,parseCpuProject} from "./cpu-project-model.js";
export const cpuRecoveryKey="mano.rv32.recovery.v1";
export function readCpuRecovery(storage){
 try{
  const raw=storage.getItem(cpuRecoveryKey);
  if(raw===null)return {state:"empty",restored:null};
  try{return {state:"available",restored:parseCpuProject(raw)};}
  catch{return {state:"invalid",restored:null};}
 }catch{return {state:"unavailable",restored:null};}
}
/** @param {{setItem:(key:string,value:string)=>void}} storage @param {import("./cpu-project-model.js").CpuProject} project */
export function writeCpuRecovery(storage,project){
 try{storage.setItem(cpuRecoveryKey,serializeCpuProject(project));return true;}catch{return false;}
}
export function clearCpuRecovery(storage){
 try{storage.removeItem(cpuRecoveryKey);return true;}catch{return false;}
}

/** Compare the observed stored value before changing it. This detects sequential competing writes, not an atomic cross-tab lock. */
export function updateCpuRecovery(storage,expected,project){
 try{
  if(storage.getItem(cpuRecoveryKey)!==expected)return {state:"conflict",raw:null};
  const raw=serializeCpuProject(project);
  if(storage.getItem(cpuRecoveryKey)!==expected)return {state:"conflict",raw:null};
  storage.setItem(cpuRecoveryKey,raw);
  return {state:"saved",raw};
 }catch{return {state:"unavailable",raw:null};}
}
