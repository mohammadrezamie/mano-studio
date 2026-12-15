// Versioned, bounded, offline lab session. Imported machine state is reconstructed, never trusted.
import {parseCpuWords} from "./cpu-word-model.js";
import {assembleCpuWords} from "./cpu-assembler-model.js";
import {createCpuDebugger,parseDebugPoints} from "./cpu-debugger-model.js";
export const cpuProjectLimit=65536;
/** @typedef {{format:"mano-rv32-lab",version:1,source:string,assembly:string,mode:"words"|"asm",machineMode:boolean,breakText:string,watchText:string,input:number,externalLevels:number,events:number|null,selected:number}} CpuProject */
const fail=()=>{throw new RangeError("CPU_PROJECT");};
const withinBytes=text=>new TextEncoder().encode(text).length<=cpuProjectLimit;
/** @returns {CpuProject} */
export function validateCpuProject(p){
 if(!p||typeof p!=="object"||Array.isArray(p)||p.format!=="mano-rv32-lab"||p.version!==1)fail();
 const keys=["format","version","source","assembly","mode","machineMode","breakText","watchText","input","externalLevels","events","selected"];
 if(Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k)))fail();
 for(const k of ["source","assembly","breakText","watchText"])if(typeof p[k]!=="string"||p[k].length>(k.endsWith("Text")?1024:4096))fail();
 if(!["words","asm"].includes(p.mode)||typeof p.machineMode!=="boolean"||!Number.isInteger(p.input)||p.input<0||p.input>255||!Number.isInteger(p.externalLevels)||p.externalLevels<0||p.externalLevels>7)fail();
 if(p.events!==null&&(!Number.isInteger(p.events)||p.events<0||p.events>128))fail();
 if(!Number.isInteger(p.selected)||p.selected<0||p.selected>Math.max(0,(p.events??0)-1))fail();
 return {format:"mano-rv32-lab",version:1,source:p.source,assembly:p.assembly,mode:p.mode,machineMode:p.machineMode,breakText:p.breakText,watchText:p.watchText,input:p.input,externalLevels:p.externalLevels,events:p.events,selected:p.selected};
}
/** @param {CpuProject} p */
export function restoreCpuProject(p){
 const project=validateCpuProject(p);
 if(project.events===null)return {project,debugger:null,result:null};
 const parsed=project.mode==="words"?parseCpuWords(project.source):assembleCpuWords(project.assembly);
 if(parsed.error!==null)fail();
 const d=createCpuDebugger(parsed.words,project.input,project.externalLevels,project.machineMode);
 // Reconstruct exactly the requested event count, ignoring user break/watch settings.
 let result=d.snapshot();
 for(let i=0;i<project.events;i++){
  if(result.status!=="ready")fail();
  result=d.step();
 }
 // Do not reject unsaved invalid breakpoint drafts; the UI blocks execution until repaired.
 const breaks=parseDebugPoints(project.breakText,parsed.words.length*4-4,4),watches=parseDebugPoints(project.watchText,65535);
 if(breaks!==null&&watches!==null)d.configure(breaks,watches);
 return {project,debugger:d,result};
}
/** @param {CpuProject} p */
export function serializeCpuProject(p){
 const valid=restoreCpuProject(p).project;
 const text=JSON.stringify(valid,null,2);
 if(!withinBytes(text))fail();
 return text;
}
export function parseCpuProject(text){
 if(typeof text!=="string"||text.length>cpuProjectLimit||!withinBytes(text))fail();
 let p;
 try{p=JSON.parse(text);}catch{fail();}
 return restoreCpuProject(p);
}
