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
export function adjacentClock(boundaries,index,direction){
 if(direction>0)return boundaries.find(clock=>clock>index)??null;
 for(let i=boundaries.length-1;i>=0;i--)if(boundaries[i]<index)return boundaries[i];
 return null;
}
export function replayMatches(event,markers){
 if(event.kind==="fetch")return markers.fetch!==null&&event.address===markers.fetch;
 return markers.watch!==null&&event.address===markers.watch&&(markers.mode==="both"||markers.mode===event.kind);
}
export function matchingClock(events,index,direction,markers){
 const matches=events.filter(event=>replayMatches(event,markers)).map(event=>event.clock);
 return adjacentClock(matches,index,direction);
}
