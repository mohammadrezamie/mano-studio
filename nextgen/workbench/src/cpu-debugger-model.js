// Interactive controller over the real incremental CPU. No prefix replay or speculative execution.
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
 const cpu=createCpuWordSession(words,input,externalLevels,machineMode),imageBytes=words.length*4;
 /** @type {NonNullable<ReturnType<ReturnType<typeof createCpuWordSession>["step"]>>[]} */
 const frames=[];
 let reason="ready",breakpoints=[],watchpoints=[],watchHit=null;
 function configure(breaks,watches){
  if(!Array.isArray(breaks)||breaks.length>32||Array.from(breaks).some(n=>!Number.isInteger(n)||n<0||n>=imageBytes||n%4!==0)||!Array.isArray(watches)||watches.length>32||Array.from(watches).some(n=>!Number.isInteger(n)||n<0||n>65535))throw new RangeError("DEBUG_POINTS");
  breakpoints=[...new Set(breaks)];watchpoints=[...new Set(watches)];
 }
 function snapshot(){
  // Frames are detached even from the debugger's retained history.
  return {frames:/** @type {typeof frames} */ (JSON.parse(JSON.stringify(frames))),...cpu.snapshot(),reason,watchHit};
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
 return {configure,snapshot,step,resume};
}
