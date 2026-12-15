// Validation of native capture and debugger replies, not instruction execution.
const STOP=new Set(["HALT","LIMIT","INTERRUPT_PENDING","UNSUPPORTED_WORD","INVALID_PC"]);
const LIVE_STOP=new Set([...STOP].filter(stop=>stop!=="LIMIT").concat("READY","PAUSED","INSTRUCTION","BREAKPOINT","WATCHPOINT","INTERRUPT_COMPLETE","CAPACITY"));
const REPLY_KEYS=new Set(["session","revision","trace"]);
const EVENT_KEYS=new Set(["clock","kind","byte","registers"]);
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

function traceShape(value,capacity,stops){
 if(!record(value)||!safeKeys(value,TRACE_KEYS)||!stops.has(value.stop)||
  !snapshot(value.initial)||!Array.isArray(value.image)||value.image.length>4096||
  !Array.isArray(value.frames)||value.frames.length>capacity)return false;
 const seen=new Set();
 for(const entry of value.image){
  if(!wordPair(entry)||seen.has(entry[0]))return false;
  seen.add(entry[0]);
 }
 for(const entry of value.frames)if(!frame(entry))return false;
 return true;
}

export function isCpuCapture(value,budget){
 return bounded(budget,512)&&budget!==0&&traceShape(value,budget,STOP)&&
  (value.device_events===undefined||(Array.isArray(value.device_events)&&value.device_events.length===0));
}

export function isCpuLiveReply(value,expected){
 if(!record(value)||!safeKeys(value,REPLY_KEYS)||!bounded(value.session,0xffffffff)||value.session===0||
  !bounded(value.revision,0xffffffff)||!traceShape(value.trace,4096,LIVE_STOP))return false;
 const {trace}=value,clocks=trace.frames.length;
 const events=trace.device_events===undefined?[]:trace.device_events;
 if(!Array.isArray(events)||events.length>8192)return false;
 let previousClock=0;
 for(const event of events){
  if(!record(event)||!safeKeys(event,EVENT_KEYS)||!bounded(event.clock,clocks)||event.clock<previousClock||
   (event.kind!=="input"&&event.kind!=="output_ack")||!bounded(event.byte,0xff)||!snapshot(event.registers))return false;
  previousClock=event.clock;
 }
 if(expected.kind==="start")return value.revision===0&&trace.stop==="READY"&&clocks===0&&events.length===0;
 if(value.session!==expected.session||value.revision!==expected.revision+1)return false;
 if(expected.kind==="advance")return trace.stop!=="READY"&&clocks>=expected.clocks&&
  clocks<=expected.clocks+expected.budget&&events.length===expected.events;
 const last=events.at(-1),kind=expected.action.kind==="input"?"input":"output_ack";
 return clocks===expected.clocks&&trace.stop===expected.stop&&events.length===expected.events+1&&last?.clock===clocks&&
  last.kind===kind&&(expected.action.kind!=="input"||last.byte===expected.action.byte);
}
