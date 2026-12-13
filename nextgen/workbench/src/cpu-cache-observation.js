// Validate the observed bus stream and native cache reply; no JS cache simulator.
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function prepareCpuCache(image,events,last){
 if(!integer(last,0,4096)||!Array.isArray(image)||image.length>4096||!Array.isArray(events)||events.length>8192)return null;
 const ram=new Uint16Array(4096),seen=new Set(),copy=[];
 for(const pair of image){
  if(!Array.isArray(pair)||pair.length!==2||!integer(pair[0],0,4095)||!integer(pair[1],0,65535)||seen.has(pair[0]))return null;
  seen.add(pair[0]);ram[pair[0]]=pair[1];copy.push([pair[0],pair[1]]);
 }
 let prior=null;const stream=[];
 for(const event of events){
  if(!event||!integer(event.clock,1,last)||!["fetch","read","write"].includes(event.kind)||!integer(event.address,0,4095)||!integer(event.word,0,65535))return null;
  if(prior&&(event.clock<prior.clock||event.clock===prior.clock&&(prior.kind==="write"||event.kind!=="write")))return null;
  if(event.kind==="write")ram[event.address]=event.word;
  else if(ram[event.address]!==event.word)return null;
  const clean={clock:event.clock,kind:event.kind,address:event.address,word:event.word};stream.push(clean);prior=clean;
 }
 return {image:copy,events:stream};
}
export function eventPrefixCount(events,clock){
 let lo=0,hi=events.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(events[mid].clock<=clock)lo=mid+1;else hi=mid;}
 return lo;
}
export function validCpuCacheReply(reply,events,config){
 if(!reply||!config||![1,2,4,8].includes(config.ways)||!["lru","fifo"].includes(config.replacement)||!["back","through"].includes(config.policy)||reply.ways!==config.ways||reply.replacement!==config.replacement||reply.policy!==config.policy||!Array.isArray(reply.frames)||reply.frames.length!==events.length)return false;
 const sets=8/config.ways,totals={hits:0,misses:0,reads:0,writes:0};
 for(let i=0;i<events.length;i++){
  const e=events[i],f=reply.frames[i],block=Math.floor(e.address/4);
  if(!f||f.clock!==e.clock||f.kind!==e.kind||f.address!==e.address||f.word!==e.word||typeof f.hit!=="boolean"||f.tag!==Math.floor(block/sets)||f.set!==block%sets||f.offset!==e.address%4||!integer(f.way,0,config.ways-1)||typeof f.written_back!=="boolean")return false;
  if(f.evicted_block!==null&&(!integer(f.evicted_block,0,1023)||f.evicted_block===block||f.evicted_block%sets!==f.set))return false;
  if(f.hit&&(f.evicted_block!==null||f.written_back)||f.written_back&&(f.evicted_block===null||config.policy!=="back"))return false;
  const reads=f.hit?0:4,writes=(f.written_back?4:0)+(config.policy==="through"&&e.kind==="write"?1:0);
  if(f.ram_reads!==reads||f.ram_writes!==writes)return false;
  totals[f.hit?"hits":"misses"]++;totals.reads+=reads;totals.writes+=writes;
  if(!f.totals||Object.keys(totals).some(key=>f.totals[key]!==totals[key]))return false;
 }
 return indexCacheResidency(reply.frames,config)!==null;
}

// Reconstruct only reported line transitions. The native engine still chooses
// victims and computes values; this index checks evidence against prior residency.
export function indexCacheResidency(frames,config){
 if(!Array.isArray(frames)||frames.length>8192||!config||![1,2,4,8].includes(config.ways)||!["back","through"].includes(config.policy)||!["lru","fifo"].includes(config.replacement))return null;
 const ways=config.ways,sets=8/ways,slots=Array.from({length:8},()=>null),histories=Array.from({length:8},()=>[]);
 const seen=new Set(),misses=[{first:0,revisit:0}];let first=0,revisit=0;
 for(let i=0;i<frames.length;i++){
  const f=frames[i];if(!f||!integer(f.address,0,4095)||!integer(f.clock,1,4096)||!integer(f.set,0,sets-1)||!integer(f.way,0,ways-1)||!["fetch","read","write"].includes(f.kind)||typeof f.hit!=="boolean")return null;
  const block=Math.floor(f.address/4),index=f.set*ways+f.way,old=slots[index];
  if(f.set!==block%sets||f.tag!==Math.floor(block/sets))return null;
  const resident=slots.slice(f.set*ways,(f.set+1)*ways).findIndex(s=>s?.block===block);
  if(f.hit!==(resident>=0)||f.hit&&resident!==f.way)return null;
  if(f.evicted_block!==(f.hit?null:old?.block??null)||f.written_back!==(!f.hit&&!!old?.dirty))return null;
  // Verify deterministic victim evidence without selecting or computing native data.
  if(!f.hit){
   const group=slots.slice(f.set*ways,(f.set+1)*ways),empty=group.indexOf(null);
   if(empty>=0){if(f.way!==empty)return null;}
   else {
    const rank=line=>config.replacement==="lru"?line.event:line.insertedEvent;
    if(group.some((line,way)=>rank(line)<rank(old)||(rank(line)===rank(old)&&way<f.way)))return null;
   }
  }
  if(!f.hit){if(seen.has(block))revisit++;else first++;}
  seen.add(block);
  const line={set:f.set,way:f.way,block,tag:f.tag,dirty:(f.hit&&!!old?.dirty)||(config.policy==="back"&&f.kind==="write"),lastClock:f.clock,event:i+1,insertedEvent:f.hit?old.insertedEvent:i+1,insertedClock:f.hit?old.insertedClock:f.clock};
  slots[index]=line;histories[index].push(line);misses.push({first,revisit});
 }
 return {ways,histories,misses,length:frames.length};
}
export function cacheResidencyAt(index,count){
 if(!index||!integer(count,0,index.length))return null;
 const lines=index.histories.map((history,i)=>{
  let lo=0,hi=history.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(history[mid].event<=count)lo=mid+1;else hi=mid;}
  return history[lo-1]??{set:Math.floor(i/index.ways),way:i%index.ways,block:null,tag:null,dirty:false,lastClock:null,event:0,insertedEvent:0,insertedClock:null};
 });
 return {lines,valid:lines.filter(l=>l.block!==null).length,dirty:lines.filter(l=>l.dirty).length,misses:index.misses[count]};
}

export function cpuCacheSummary(frames,count){
 const totals=count?frames[count-1].totals:{hits:0,misses:0,reads:0,writes:0};
 const kinds={fetch:{hits:0,misses:0},read:{hits:0,misses:0},write:{hits:0,misses:0}};
 const words=new Map(),blocks=new Set();
 for(let i=0;i<count;i++){
  const f=frames[i];kinds[f.kind][f.hit?"hits":"misses"]++;
  blocks.add(Math.floor(f.address/4));
  const row=words.get(f.address)??{address:f.address,accesses:0,misses:0,lastClock:0};
  row.accesses++;if(!f.hit)row.misses++;row.lastClock=f.clock;words.set(f.address,row);
 }
 return {totals,kinds,distinctWords:words.size,distinctBlocks:blocks.size,hotspots:[...words.values()].sort((a,b)=>b.accesses-a.accesses||b.misses-a.misses||a.address-b.address).slice(0,8)};
}

export function cacheExperimentConfigs(config,mode){
 if(!config||![1,2,4,8].includes(config.ways)||!["lru","fifo"].includes(config.replacement)||!["back","through"].includes(config.policy))return [];
 const selected={ways:config.ways,replacement:config.replacement,policy:config.policy};
 if(mode==="single")return [selected];
 if(mode==="mapping")return [1,2,4,8].map(ways=>({...selected,ways}));
 if(mode==="policy")return ["lru","fifo"].flatMap(replacement=>["back","through"].map(policy=>({...selected,replacement,policy})));
 return [];
}
// Validate and index each fixed-geometry run once; replay queries need no rescan.
export function indexCachePolicyComparison(runs){
 if(!Array.isArray(runs)||runs.length!==4||runs.some(r=>!r||!Array.isArray(r.frames)))return null;
 const first=runs[0],expected=cacheExperimentConfigs(first,"policy"),entries=[];
 if(expected.length!==4)return null;
 const reference=first.frames;
 for(const config of expected){
  const matches=runs.filter(r=>r.ways===config.ways&&r.replacement===config.replacement&&r.policy===config.policy);
  if(matches.length!==1)return null;
  const r=matches[0];
  if(r.frames.length!==reference.length||r.frames.some((f,i)=>!f||!reference[i]||["clock","kind","address","word"].some(k=>f[k]!==reference[i][k])))return null;
  const index=indexCacheResidency(r.frames,config);if(!index)return null;
  entries.push({config,frames:r.frames,index});
 }
 return entries;
}
export function cachePolicyComparisonAt(entries,clock){
 if(!entries||!integer(clock,0,4096))return null;
 return entries.map(({config,frames,index})=>{
  const n=eventPrefixCount(frames,clock),state=cacheResidencyAt(index,n);
  const totals=n?frames[n-1].totals:{hits:0,misses:0,reads:0,writes:0};
  return {...config,accesses:n,totals,dirty:state.dirty,firstMisses:state.misses.first,revisitMisses:state.misses.revisit};
 });
}
export function cachePolicyComparison(runs,clock){return cachePolicyComparisonAt(indexCachePolicyComparison(runs),clock);}
