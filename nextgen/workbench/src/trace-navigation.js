/** Index native recorded clocks without emulating instructions or altering the trace. */
export function parseTraceAddress(text){
 const value=text.trim();
 return /^(?:0x)?[0-9a-f]{1,3}$/i.test(value)?Number.parseInt(value,16):null;
}
export function indexCpuTrace(trace){
 const instructions=[],events=[],boundaries=[0];
 let row=null;
 for(let i=0;i<trace.frames.length;i++){
  const frame=trace.frames[i],clock=i+1;
  if(frame.timing===0||row===null){
   row={start:clock,end:clock,address:null,word:null,sourceLine:null,complete:false};
   if(frame.interrupt)row.interrupt=true;
   instructions.push(row);
  }
  row.end=clock;
  if(frame.memory_read){
   const [address,word]=frame.memory_read;
   const kind=frame.timing===1&&!frame.interrupt?"fetch":"read";
   events.push({clock,kind,address,word});
   if(kind==="fetch"){row.address=address;row.word=word;row.sourceLine=frame.source_line??null;}
  }
  if(frame.memory_write){const [address,word]=frame.memory_write;events.push({clock,kind:"write",address,word});}
  if(frame.registers.sc===0){row.complete=true;boundaries.push(clock);row=null;}
 }
 const last=trace.frames.length;
 if(boundaries.at(-1)!==last)boundaries.push(last);
 return {instructions,events,boundaries,last};
}
/** First row with clock >= target, or > target when strict. Rows are in recorded order. */
function clockBound(rows,index,clock,strict=false){
 let lo=0,hi=rows.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1,value=clock(rows[mid]);
  if(value<index||(strict&&value===index))lo=mid+1;else hi=mid;
 }
 return lo;
}
const numberClock=clock=>clock;
const endClock=row=>row.end;
const eventClock=row=>row.clock;
export function adjacentClock(boundaries,index,direction){
 const next=direction>0;
 return boundaries[clockBound(boundaries,index,numberClock,next)-(next?0:1)]??null;
}
export function hasReplayClock(clocks,index){
 return clocks[clockBound(clocks,index,numberClock)]===index;
}
export function selectedInstructionRow(instructions,index){
 const row=clockBound(instructions,index,endClock);
 return instructions[row]&&instructions[row].start<=index?row:-1;
}
export function firstEventRowAt(events,index){
 const row=clockBound(events,index,eventClock);
 return events[row]?.clock===index?row:-1;
}
export function replayMatches(event,markers){
 if(event.kind==="fetch")return markers.fetch!==null&&event.address===markers.fetch;
 return markers.watch!==null&&event.address===markers.watch&&(markers.mode==="both"||markers.mode===event.kind);
}
/** Build once per immutable trace and marker configuration, not once per seek. */
export function replayClockIndex(events,markers){
 if(markers.fetch===null&&markers.watch===null)return [];
 const clocks=[];
 for(const event of events){
  if(replayMatches(event,markers)&&clocks.at(-1)!==event.clock)clocks.push(event.clock);
 }
 return clocks;
}
export function matchingClock(events,index,direction,markers){
 return adjacentClock(replayClockIndex(events,markers),index,direction);
}
