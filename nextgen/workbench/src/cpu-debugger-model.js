// Live execution is incremental; explicit rewind reconstructs a bounded deterministic prefix.
import {createCpuWordSession} from "./cpu-word-model.js";
export function parseDebugPoints(source,max,alignment=1){
 if(typeof source!=="string"||source.length>1024||!Number.isInteger(max)||max<0||![1,4].includes(alignment))return null;
 const items=source.trim()?source.trim().split(/[\s,]+/):[];
 if(items.length>32)return null;
 const result=[];
 for(const item of items){
  if(!/^(?:0x)?[0-9a-f]{1,4}$/i.test(item))return null;
  const n=parseInt(item,16);
  if(n>max||n%alignment!==0)return null;
  if(!result.includes(n))result.push(n);
 }
 return result;
}
export function createCpuDebugger(words,input=0,externalLevels=0,machineMode=false){
 let cpu=createCpuWordSession(words,input,externalLevels,machineMode);
 const image=words.slice(),imageBytes=image.length*4,initial=cpu.snapshot();
 /** @type {NonNullable<ReturnType<ReturnType<typeof createCpuWordSession>["step"]>>[]} */
 const frames=[];
 let reason="ready",breakpoints=[],watchpoints=[],watchHit=null;
 function configure(breaks,watches){
  if(!Array.isArray(breaks)||breaks.length>32||Array.from(breaks).some(n=>!Number.isInteger(n)||n<0||n>=imageBytes||n%4!==0)||!Array.isArray(watches)||watches.length>32||Array.from(watches).some(n=>!Number.isInteger(n)||n<0||n>65535))throw new RangeError("DEBUG_POINTS");
  breakpoints=[...new Set(breaks)];watchpoints=[...new Set(watches)];
 }
 function snapshot(){
  // Frames are detached even from the debugger's retained history.
  return {frames:/** @type {typeof frames} */ (JSON.parse(JSON.stringify(frames))),...cpu.snapshot(),initial:JSON.parse(JSON.stringify(initial)),reason,watchHit};
 }
 function advance(){
  const f=cpu.step();
  if(!f){reason="terminal";watchHit=null;return false;}
  frames.push(f);
  const a=f.access;
  watchHit=a?.status==="ok"?watchpoints.find(n=>n>=a.address&&n<a.address+a.size)??null:null;
  reason=f.after.status!=="ready"?"terminal":watchHit!==null?"watchpoint":"step";
  return true;
 }
 function step(){
  advance();return snapshot();
 }
 function resume(){
  // A resume from an actual breakpoint skips the current breakpoint once.
  // Subsequent visits to the same PC stop again, even for a self-loop.
  let skip=reason==="breakpoint";
  while(cpu.snapshot().status==="ready"){
   if(!skip&&breakpoints.includes(cpu.snapshot().pc)){reason="breakpoint";watchHit=null;break;}
   skip=false;
   if(!advance()||reason!=="step")break;
  }
  if(cpu.snapshot().status!=="ready")reason="terminal";
  return snapshot();
 }
 function rewind(target){
  if(!Number.isInteger(target)||target<0||target>frames.length)throw new RangeError("DEBUG_REWIND");
  if(target===frames.length)return snapshot();
  const candidate=createCpuWordSession(image,input,externalLevels,machineMode);
  for(let i=0;i<target;i++){
   const frame=candidate.step();
   if(!frame||JSON.stringify(frame)!==JSON.stringify(frames[i]))throw new Error("DEBUG_REPLAY_DIVERGENCE");
  }
  // Commit only after the entire retained prefix has been verified.
  cpu=candidate;frames.length=target;reason="rewound";watchHit=null;
  return snapshot();
 }
 // Restore a fresh debugger in one bounded pass, without cloning every intermediate prefix.
 function restorePrefix(target){
  if(frames.length!==0||reason!=="ready"||!Number.isInteger(target)||target<0||target>128)throw new RangeError("DEBUG_RESTORE");
  const candidate=createCpuWordSession(image,input,externalLevels,machineMode);
  const retained=[];
  for(let i=0;i<target;i++){
   const frame=candidate.step();
   if(!frame)throw new RangeError("DEBUG_RESTORE");
   retained.push(frame);
  }
  cpu=candidate;frames.push(...retained);watchHit=null;
  reason=cpu.snapshot().status!=="ready"?"terminal":target===0?"ready":"step";
  return snapshot();
 }
 return {configure,snapshot,step,resume,rewind,restorePrefix};
}

/** Compare two actual CPU snapshots without mutating either one. */
export function diffCpuStates(before,after){
 const registers=[],ram=[],csr=[],peripheral=[];
 for(let i=0;i<32;i++)if(before.registers[i]!==after.registers[i])registers.push({index:i,before:before.registers[i],after:after.registers[i]});
 for(let i=0;i<256;i++)if(before.bus.ram[i]!==after.bus.ram[i])ram.push({address:0x1000+i,before:before.bus.ram[i],after:after.bus.ram[i]});
 for(const key of Object.keys(after.machine??{}))if(before.machine?.[key]!==after.machine[key])csr.push({key,before:before.machine?.[key],after:after.machine[key]});
 for(const key of ["output","direction","pins"])if(before.bus[key]!==after.bus[key])peripheral.push({key:"GPIO."+key,before:before.bus[key],after:after.bus[key]});
 for(const group of ["timer","controller"])for(const key of Object.keys(after.bus[group]))if(before.bus[group][key]!==after.bus[group][key])peripheral.push({key:group+"."+key,before:before.bus[group][key],after:after.bus[group][key]});
 return {registers,ram,csr,peripheral};
}
