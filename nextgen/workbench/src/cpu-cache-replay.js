/** Strict admission and reply validation for the native CPU/cache composition.
 * These checks do not execute instructions or implement a second cache.
 */
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const kinds=["fetch","read","write"];
const validConfig=c=>!!c&&[1,2,4,8].includes(c.ways)&&["fifo","lru"].includes(c.replacement)&&["back","through"].includes(c.policy);
export function prepareCpuCacheReplay(image,events,throughClock,recordedClocks){
 if(!integer(recordedClocks,0,4096)||!integer(throughClock,0,recordedClocks)||!Array.isArray(image)||image.length>4096||!Array.isArray(events)||events.length>recordedClocks)return null;
 const seen=new Set(),words=[],prefix=[];
 for(const pair of image){
  if(!Array.isArray(pair)||pair.length!==2||!integer(pair[0],0,4095)||!integer(pair[1],0,65535)||seen.has(pair[0]))return null;
  seen.add(pair[0]);words.push([pair[0],pair[1]]);
 }
 let previous=0;
 for(const e of events){
  if(!e||!kinds.includes(e.kind)||!integer(e.clock,previous+1,recordedClocks)||!integer(e.address,0,4095)||!integer(e.word,0,65535))return null;
  previous=e.clock;if(e.clock<=throughClock)prefix.push({clock:e.clock,kind:e.kind,address:e.address,word:e.word});
 }
 return {image:words,events:prefix,throughClock};
}
export function validateCpuCacheReply(reply,prepared,config){
 if(!validConfig(config)||!prepared||!Array.isArray(prepared.events)||!prepared.events.length||!reply||reply.ways!==config.ways||reply.replacement!==config.replacement||reply.policy!==config.policy||reply.through_clock!==prepared.throughClock||!Array.isArray(reply.frames)||reply.frames.length!==prepared.events.length)return false;
 const sets=8/config.ways;
 let hits=0,misses=0,reads=0,writes=0;
 for(let i=0;i<prepared.events.length;i++){
  const e=prepared.events[i],f=reply.frames[i];
  if(!f||f.clock!==e.clock||f.kind!==e.kind||f.address!==e.address||f.word!==e.word||f.value!==e.word||typeof f.hit!=="boolean"||typeof f.written_back!=="boolean")return false;
  const block=Math.floor(e.address/4),tag=Math.floor(block/sets),set=block%sets,offset=e.address%4;
  if(f.tag!==tag||f.set!==set||f.offset!==offset||!integer(f.way,0,config.ways-1)||f.ram_reads!==(f.hit?0:4))return false;
  if(f.evicted_block!==null&&(!integer(f.evicted_block,0,1023)||f.evicted_block===block||f.evicted_block%sets!==set||f.hit))return false;
  if(!f.line||typeof f.line.dirty!=="boolean"||!Array.isArray(f.line.data)||f.line.data.length!==4||!f.line.data.every(w=>integer(w,0,65535))||f.line.data[offset]!==e.word)return false;
  if(config.policy==="through"){
   if(f.line.dirty||f.written_back||f.ram_writes!==(e.kind==="write"?1:0))return false;
  }else{
   if(e.kind==="write"&&!f.line.dirty)return false;
   if(f.ram_writes!==(f.written_back?4:0)||f.written_back&&f.evicted_block===null)return false;
  }
  if(f.hit)hits++;else misses++;
  reads+=f.ram_reads;writes+=f.ram_writes;
  if(!f.totals||f.totals.hits!==hits||f.totals.misses!==misses||f.totals.reads!==reads||f.totals.writes!==writes)return false;
 }
 return true;
}
export function cpuCacheStats(frames){
 const byKind={fetch:{hits:0,misses:0},read:{hits:0,misses:0},write:{hits:0,misses:0}};
 for(const f of frames)byKind[f.kind][f.hit?"hits":"misses"]++;
 return {byKind,totals:frames.at(-1)?.totals??{hits:0,misses:0,reads:0,writes:0}};
}
export function cpuCacheWindow(length,index,maximum=24){
 if(!integer(length,1,4096)||!integer(index,0,length-1)||!integer(maximum,1,128))return {start:0,end:0};
 const start=Math.max(0,Math.min(index-Math.floor(maximum/2),length-maximum));
 return {start,end:Math.min(length,start+maximum)};
}

/** Only called with the already validated, strictly ordered event stream. */
export function cpuCachePrefixCount(events,clock){
 let lo=0,hi=events.length;
 while(lo<hi){const mid=lo+Math.floor((hi-lo)/2);if(events[mid].clock<=clock)lo=mid+1;else hi=mid;}
 return lo;
}
