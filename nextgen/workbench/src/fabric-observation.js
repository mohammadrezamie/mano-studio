// Validate the observed native transaction history; never choose an arbitration winner.
const uint=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const words=(v,n,max)=>Array.isArray(v)&&v.length===n&&v.every(x=>uint(x,max));
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function inspectFabricTrace(trace,requests,fabric){
 if(!["bus","crossbar"].includes(fabric)||!Array.isArray(requests)||requests.length<1||requests.length>128||!trace||!Array.isArray(trace.frames)||!trace.frames.length||trace.frames.length>requests.length||!words(trace.ram,64,65535)||!words(trace.served,4,32)||!words(trace.waited,4,128))return null;
 const queues=Array.from({length:4},()=>[]),ram=Array(64).fill(0),served=Array(4).fill(0),waited=Array(4).fill(0),prefix=[];
 for(const q of requests){
  if(!q||!uint(q.master,3)||!uint(q.address,63)||!(q.write===null||uint(q.write,65535)))return null;
  if(queues[q.master].length>=32)return null;
  queues[q.master].push(q);
 }
 for(const frame of trace.frames){
  const pending=queues.map(q=>q.length);
  if(!frame||!words(frame.pending,4,32)||!equal(frame.pending,pending)||!words(frame.priority,4,3)||!Array.isArray(frame.transfers)||frame.transfers.length<1||frame.transfers.length>(fabric==="bus"?1:4)||!Array.isArray(frame.waiting))return null;
  const granted=new Set(),banks=new Set();
  for(const t of frame.transfers){
   if(!t||!uint(t.master,3)||!uint(t.address,63)||!uint(t.bank,3)||t.bank!==Math.floor(t.address/16)||granted.has(t.master)||banks.has(t.bank))return null;
   const q=queues[t.master][0];
   if(!q||q.address!==t.address||q.write!==t.write||t.old!==ram[t.address]||t.value!==(q.write===null?t.old:q.write))return null;
   queues[t.master].shift();granted.add(t.master);banks.add(t.bank);served[t.master]++;ram[t.address]=t.value;
  }
  const waiting=pending.flatMap((n,i)=>n>0&&!granted.has(i)?[i]:[]);
  if(!equal(frame.waiting,waiting))return null;
  for(const i of waiting)waited[i]++;
  prefix.push({served:[...served],waited:[...waited],granted:granted.size,busyBanks:banks.size});
 }
 if(queues.some(q=>q.length)||!equal(ram,trace.ram)||!equal(served,trace.served)||!equal(waited,trace.waited))return null;
 return {cycles:trace.frames.length,transfers:requests.length,totalWait:waited.reduce((a,b)=>a+b,0),prefix};
}
export function fabricComparison(bus,crossbar){
 if(!bus||!crossbar||!uint(bus.cycles,128)||!uint(crossbar.cycles,128)||bus.cycles===0||crossbar.cycles===0||bus.transfers!==crossbar.transfers||!uint(bus.transfers,128)||bus.transfers===0)return null;
 return {busCycles:bus.cycles,crossbarCycles:crossbar.cycles,cycleDelta:bus.cycles-crossbar.cycles,busTransfersPerCycle:bus.transfers/bus.cycles,crossbarTransfersPerCycle:crossbar.transfers/crossbar.cycles};
}
