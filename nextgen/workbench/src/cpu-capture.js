// Validation of the native one-shot reply, not instruction execution.
const STOP=new Set(["HALT","LIMIT","INTERRUPT_PENDING","UNSUPPORTED_WORD","INVALID_PC"]);
const TRACE_KEYS=new Set(["initial","image","frames","stop","device_events"]);
const FRAME_KEYS=new Set(["timing","interrupt","registers","memory_read","memory_write","rtl","source_line"]);
const FLAG_KEYS=["i","e","running","fgi","fgo","ien"];
const REGISTER_LIMITS={ar:0xfff,pc:0xfff,sc:0xf,dr:0xffff,ir:0xffff,ac:0xffff,input:0xff,output:0xff};
const REGISTER_KEYS=new Set([...Object.keys(REGISTER_LIMITS),...FLAG_KEYS,"r","tr"]);
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const bounded=(value,max)=>Number.isInteger(value)&&value>=0&&value<=max;
const safeKeys=(value,keys)=>Object.keys(value).every(key=>keys.has(key));
const wordPair=value=>Array.isArray(value)&&value.length===2&&bounded(value[0],0xfff)&&bounded(value[1],0xffff);
const snapshot=value=>record(value)&&safeKeys(value,REGISTER_KEYS)&&FLAG_KEYS.every(key=>typeof value[key]==="boolean")&&
 Object.keys(REGISTER_LIMITS).every(key=>bounded(value[key],REGISTER_LIMITS[key]))&&
 (value.r===undefined||typeof value.r==="boolean")&&(value.tr===undefined||bounded(value.tr,0xffff));
const sourceLine=value=>value===null||Number.isSafeInteger(value)&&value>=1&&value<=1_048_576;
const memoryEvent=value=>value===null||wordPair(value);
const frame=value=>record(value)&&safeKeys(value,FRAME_KEYS)&&bounded(value.timing,0xf)&&
 (value.interrupt===undefined||typeof value.interrupt==="boolean")&&
 typeof value.rtl==="string"&&value.rtl.length>0&&value.rtl.length<=512&&
 sourceLine(value.source_line)&&memoryEvent(value.memory_read)&&memoryEvent(value.memory_write)&&snapshot(value.registers);

export function isCpuCapture(value,budget){
 if(!bounded(budget,512)||budget===0||!record(value)||!safeKeys(value,TRACE_KEYS)||!STOP.has(value.stop)||
  !snapshot(value.initial)||!Array.isArray(value.image)||value.image.length>4096||
  !Array.isArray(value.frames)||value.frames.length>budget||
  (value.device_events!==undefined&&(!Array.isArray(value.device_events)||value.device_events.length!==0)))return false;
 const seen=new Set();
 for(const entry of value.image){
  if(!wordPair(entry)||seen.has(entry[0]))return false;
  seen.add(entry[0]);
 }
 for(const entry of value.frames)if(!frame(entry))return false;
 return true;
}
