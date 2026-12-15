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
