import {indexCpuTrace} from "./trace-navigation.js";
const hex=(n,width)=>n.toString(16).toUpperCase().padStart(width,"0");
const fields=["pc","ar","ir","dr","ac","sc","e","i","running","fgi","fgo","ien","input","output","r","tr"];
function clockLimit(trace,index){
 if(!Number.isSafeInteger(index)||index<0||index>trace.frames.length)throw Error("Invalid trace boundary");
 return index;
}
const upperBound=(items,clock,key=x=>x)=>{
 let lo=0,hi=items.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(key(items[mid])<=clock)lo=mid+1;else hi=mid;}
 return lo;
};
const writeClock=entry=>entry.clock;

/** Summarize prefixes of one immutable native recording without replaying it on every seek. */
export function indexTraceReport(trace){
 const length=trace.frames.length,width=6;
 // Completed instructions, interrupts, fetches, reads, writes, partial flag.
 const counts=new Uint32Array((length+1)*width);
 const writes=new Map(),initial=new Map(trace.image);
 let current=null,abandoned=false;
 for(let i=0;i<length;i++){
  const frame=trace.frames[i],clock=i+1,offset=clock*width;
  counts.copyWithin(offset,offset-width,offset);
  if(frame.timing===0||current===null){
   if(current!==null)abandoned=true;
   current=!!frame.interrupt;
  }
  if(frame.memory_read)counts[offset+(frame.timing===1&&!frame.interrupt?2:3)]++;
  if(frame.memory_write){
   counts[offset+4]++;
   const [address,word]=frame.memory_write;
   let history=writes.get(address);
   if(!history){history={address,before:initial.get(address)??0,entries:[]};writes.set(address,history);}
   history.entries.push({clock,word});
  }
  if(frame.registers.sc===0){counts[offset+(current?1:0)]++;current=null;}
  counts[offset+5]=Number(abandoned||current!==null);
 }
 const addresses=Array.from(writes.values()).sort((a,b)=>a.address-b.address);
 const deviceClocks=(trace.device_events??[]).map(event=>event.clock).filter(Number.isFinite).sort((a,b)=>a-b);
 return {length,counts,addresses,deviceClocks};
}
export function previewTraceReport(index,clock){
 if(!Number.isSafeInteger(clock)||clock<0||clock>index.length)throw Error("Invalid trace boundary");
 const offset=clock*6,counts=index.counts,touched=[];
 let changed=0;
 for(const {address,before,entries} of index.addresses){
  if(entries[0].clock>clock)continue;
  const count=upperBound(entries,clock,writeClock),after=entries[count-1].word;
  touched.push({address,before,after,count,lastClock:entries[count-1].clock});
  if(before!==after)changed++;
 }
 return {
  stats:{clocks:clock,instructions:counts[offset],interrupts:counts[offset+1],partial:counts[offset+5]!==0,
   fetches:counts[offset+2],dataReads:counts[offset+3],writes:counts[offset+4],deviceEvents:upperBound(index.deviceClocks,clock),
   touched:touched.length,changed},
  touched,selection:clock===index.length?"recorded_endpoint":"historical_prefix",
 };
}
export function traceReport(trace,index){
 const end=clockLimit(trace,index),frames=trace.frames.slice(0,end),deviceEvents=(trace.device_events??[]).filter(event=>event.clock<=end);
 const indexed=indexCpuTrace({frames}),initial=new Map(trace.image),writes=new Map();
 for(let i=0;i<frames.length;i++){
  const write=frames[i].memory_write;if(!write)continue;
  const [address,word]=write;
  const existing=writes.get(address);
  writes.set(address,{address,before:initial.get(address)??0,after:word,count:(existing?.count??0)+1,lastClock:i+1});
 }
 const touched=Array.from(writes.values()).sort((a,b)=>a.address-b.address);
 const stats={clocks:end,instructions:indexed.instructions.filter(row=>row.complete&&!row.interrupt).length,interrupts:indexed.instructions.filter(row=>row.complete&&row.interrupt).length,partial:indexed.instructions.some(row=>!row.complete),fetches:indexed.events.filter(e=>e.kind==="fetch").length,dataReads:indexed.events.filter(e=>e.kind==="read").length,writes:indexed.events.filter(e=>e.kind==="write").length,deviceEvents:deviceEvents.length,touched:touched.length,changed:touched.filter(row=>row.before!==row.after).length};
 return {stats,touched,frames,deviceEvents,selectedClock:end,recordedClocks:trace.frames.length,recordedStop:trace.stop,selection:end===trace.frames.length?"recorded_endpoint":"historical_prefix"};
}
export function reportJson(trace,index,source){
 const r=traceReport(trace,index);
 const {frames,deviceEvents,...report}=r;
 return JSON.stringify({format:"mano-cpu-trace-report",version:1,source:source??null,...report,initial:trace.initial,image:trace.image,frames,device_events:deviceEvents})+"\n";
}
// Fixed schema, numeric/boolean values and internal event kinds only; source
// text never enters CSV, so spreadsheet formulas cannot originate from it.
export function reportCsv(trace,index){
 const r=traceReport(trace,index);
 const rows=[["clock","kind","timing","address","word","source_line",...fields,"selected_clock","recorded_clocks","recorded_stop","selection"]];
 const suffix=[r.selectedClock,r.recordedClocks,r.recordedStop,r.selection];
 const row=(clock,kind,timing,address,word,line,regs)=>rows.push([clock,kind,timing,address,word,line,...fields.map(key=>typeof regs[key]==="boolean"?Number(regs[key]):regs[key]??""),...suffix]);
 const events=new Map();
 for(const event of r.deviceEvents){const bucket=events.get(event.clock)??[];bucket.push(event);events.set(event.clock,bucket);}
 const device=clock=>{for(const event of events.get(clock)??[])row(clock,event.kind==="input"?"device_input":"output_ack","", "",event.byte,"",event.registers);};
 row(0,"initial","","","","",trace.initial);device(0);
 r.frames.forEach((f,i)=>{
  const clock=i+1,access=f.memory_read??f.memory_write;
  const kind=f.memory_write?"write":f.memory_read?(f.timing===1&&!f.interrupt?"fetch":"read"):"clock";
  row(clock,kind,(f.interrupt?"RT":"T")+f.timing,access?.[0]??"",access?.[1]??"",f.source_line??"",f.registers);device(clock);
 });
 // Quote every textual field and neutralize formula prefixes defensively.
 const cell=value=>{let s=String(value);if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return rows.map(values=>values.map(cell).join(",")).join("\r\n")+"\r\n";
}
