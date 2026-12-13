// Observation summaries for already validated native synchronization and MSI snapshots.
const uint=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
export function observeSynchronization(trace,schedule,locked,repeats,initial){
 if(!trace||!Array.isArray(schedule)||schedule.length<1||schedule.length>256||!uint(repeats,8)||repeats===0||!uint(initial,65535)||typeof locked!=="boolean"||!Array.isArray(trace.frames)||trace.frames.length!==schedule.length||trace.expected!==((initial+2*repeats)&65535))return null;
 let shared=initial,owner=null,remaining=[repeats,repeats],waits=0,writes=0;
 let workers=Array.from({length:2},()=>({phase:locked?"Acquire":"Read",local:null,remaining:repeats}));
 const prefix=[];
 for(let i=0;i<schedule.length;i++){
  const p=schedule[i],f=trace.frames[i];
  if(!uint(p,1)||!f||f.processor!==p||!uint(f.shared,65535)||!Array.isArray(f.workers)||f.workers.length!==2)return null;
  if(!["Acquire","Wait","Read","Increment","Write","Release","Done"].includes(f.event))return null;
  const old=workers[p],next=f.workers[p],other=f.workers[1-p],oldOther=workers[1-p];
  if(!next||!other||!old||!oldOther||!["Acquire","Read","Increment","Write","Release","Done"].includes(next.phase)||!(next.local===null||uint(next.local,65535))||other.phase!==oldOther.phase||other.local!==oldOther.local||other.remaining!==oldOther.remaining)return null;
  if(old.phase!==(f.event==="Wait"?"Acquire":f.event))return null;
  if(f.event==="Read"&&next.local!==shared)return null;
  if(f.event==="Increment"&&(!uint(old.local,65535)||next.local!==((old.local+1)&65535)))return null;
  if(f.event!=="Read"&&f.event!=="Increment"&&next.local!==old.local)return null;
  if(!locked&&(f.owner!==null||["Acquire","Wait","Release"].includes(f.event)))return null;
  if(locked){
   if(f.event==="Acquire"){if(owner!==null||f.owner!==p)return null;}
   else if(f.event==="Release"){if(owner!==p||f.owner!==null)return null;}
   else if(f.owner!==owner)return null;
   if(["Read","Increment","Write"].includes(f.event)&&owner!==p)return null;
   if(f.event==="Wait"&&(owner===null||owner===p))return null;
  }
  if(f.event==="Write"){if(f.shared!==f.workers[p]?.local)return null;writes++;}
  else if(f.shared!==shared)return null;
  if(f.event==="Wait")waits++;
  const finishes=f.event===(locked?"Release":"Write");
  if(finishes){if(remaining[p]===0)return null;remaining[p]--;}
  if(f.workers.some((w,j)=>!w||w.remaining!==remaining[j]||(w.phase==="Done")!==(remaining[j]===0)))return null;
  const nextPhase=f.event==="Acquire"?"Read":f.event==="Wait"?"Acquire":f.event==="Read"?"Increment":f.event==="Increment"?"Write":f.event==="Write"&&locked?"Release":finishes?(remaining[p]===0?"Done":locked?"Acquire":"Read"):"Done";
  if(next.phase!==nextPhase)return null;
  shared=f.shared;owner=f.owner;workers=f.workers;
  prefix.push({waits,writes,completed:2*repeats-remaining[0]-remaining[1]});
 }
 const complete=remaining.every(n=>n===0);
 if(trace.complete!==complete||trace.final_value!==shared)return null;
 return {complete,final:shared,expected:trace.expected,waits,writes,prefix,
  outcome:!complete?"incomplete":shared===trace.expected?"matches":"differs"};
}
export function observeCoherence(trace,requests){
 if(!trace||!Array.isArray(trace.frames)||!Array.isArray(requests)||requests.length<1||requests.length>256||trace.frames.length!==requests.length)return null;
 const latest=Array(16).fill(0);let previousRam=Array(16).fill(0),previousLines=Array.from({length:2},()=>({state:"Invalid",address:null,value:0})),busTransactions=0,writebacks=0,invalidations=0;
 const prefix=[];
 for(let i=0;i<requests.length;i++){
  const q=requests[i],f=trace.frames[i];
  if(!q||!uint(q.cpu,1)||!f||!Array.isArray(f.lines)||f.lines.length!==2||!Array.isArray(f.ram)||f.ram.length!==16||!Array.isArray(f.writebacks))return null;
  if(q.kind==="evict"){
   if(f.value!==null||f.lines[q.cpu]?.state!=="Invalid")return null;
  }else{
   if(!["read","write"].includes(q.kind)||!uint(q.address,15))return null;
   if(q.kind==="write"){if(!uint(q.value,65535))return null;latest[q.address]=q.value;}
   const l=f.lines[q.cpu];
   if(!l||l.address!==q.address||l.state==="Invalid"||f.value!==latest[q.address]||l.value!==f.value||(q.kind==="write"&&l.state!=="Modified"))return null;
  }
  for(const l of f.lines)if(!l||!["Invalid","Shared","Modified"].includes(l.state)||!uint(l.value,65535)||(l.state==="Invalid"?l.address!==null:(!uint(l.address,15)||l.value!==latest[l.address])))return null;
  const flushed=previousLines.filter((l,j)=>l.state==="Modified"&&(f.lines[j].state!=="Modified"||f.lines[j].address!==l.address));
  if(new Set(f.writebacks).size!==f.writebacks.length||flushed.length!==f.writebacks.length||flushed.some(l=>!f.writebacks.includes(l.address)||f.ram[l.address]!==l.value))return null;
  const peer=previousLines[1-q.cpu];
  const invalidated=q.kind==="write"&&peer.state!=="Invalid"&&peer.address===q.address;
  if(f.invalidated!==invalidated||(invalidated&&f.lines[1-q.cpu].state!=="Invalid"))return null;
  const stale=[];
  for(let address=0;address<16;address++){
   if(f.ram[address]!==previousRam[address]&&!f.writebacks.includes(address))return null;
   if(f.ram[address]!==latest[address]){
    if(!f.lines.some(l=>l.state==="Modified"&&l.address===address&&l.value===latest[address]))return null;
    stale.push(address);
   }
  }
  if(f.bus!=="None")busTransactions++;
  writebacks+=f.writebacks.length;invalidations+=Number(f.invalidated);
  prefix.push({busTransactions,writebacks,invalidations,stale});
  previousRam=f.ram;previousLines=f.lines;
 }
 return {prefix};
}
