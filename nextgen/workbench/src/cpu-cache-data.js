import {prepareCpuCache,validCpuCacheReply,eventPrefixCount} from "./cpu-cache-observation.js";
// Verify native four-word observations against initial RAM and recorded accesses.
// Record only changes to each block, not a full memory snapshot at each clock.
const dataInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const wordsOk=w=>Array.isArray(w)&&w.length===4&&w.every(n=>dataInt(n,0,65535))&&Object.keys(w).length===4;
const equalWords=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const blockWords=(ram,b)=>Array.from(ram.subarray(b*4,b*4+4));
function latestBlockChange(history,count,fallback){
 let lo=0,hi=history.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(history[mid].event<=count)lo=mid+1;else hi=mid;}
 return lo?history[lo-1].value:fallback;
}
export function indexCacheData(image,events,reply,config){
 const prepared=prepareCpuCache(image,events,4096);
 if(!prepared||!validCpuCacheReply(reply,prepared.events,config))return null;
 const initial=new Uint16Array(4096);
 for(const [a,w] of prepared.image)initial[a]=w;
 const ram=initial.slice(),logical=initial.slice(),slots=Array(8).fill(null),blocks=new Map();
 function record(block,kind,event,value){
  let h=blocks.get(block);
  if(!h){h={ram:[],logical:[],line:[],history:[]};blocks.set(block,h);}
  if(kind==="history")h.history.push({event,clock:value.clock,value});
  else h[kind].push({event,value});
 }
 for(let i=0;i<reply.frames.length;i++){
  const f=reply.frames[i],event=i+1,block=Math.floor(f.address/4),slot=f.set*config.ways+f.way,old=slots[slot];
  if(!wordsOk(f.line_words))return null;
  if(f.hit&&(!old||old.block!==block)||!f.hit&&(old?.block??null)!==f.evicted_block)return null;
  if(f.written_back){
   if(!old||!wordsOk(f.writeback_words)||!equalWords(f.writeback_words,old.words))return null;
   ram.set(f.writeback_words,old.block*4);
   record(old.block,"ram",event,[...f.writeback_words]);
  }else if(f.writeback_words!==null)return null;
  if(!f.hit&&old){
   record(old.block,"line",event,null);
   record(old.block,"history",event,{clock:f.clock,event,kind:"evict",address:null,hit:null,writeback:f.written_back});
  }
  const expected=f.hit?[...old.words]:blockWords(ram,block);
  if(f.kind==="write"){
   expected[f.offset]=f.word;logical[f.address]=f.word;
   record(block,"logical",event,blockWords(logical,block));
   if(config.policy==="through"){
    ram[f.address]=f.word;record(block,"ram",event,blockWords(ram,block));
   }
  }
  if(!equalWords(f.line_words,expected)||!equalWords(f.line_words,blockWords(logical,block)))return null;
  const line={block,words:[...f.line_words],dirty:(f.hit&&old.dirty)||config.policy==="back"&&f.kind==="write",set:f.set,way:f.way};
  slots[slot]=line;record(block,"line",event,line);
  record(block,"history",event,{clock:f.clock,event,kind:f.kind,address:f.address,hit:f.hit,writeback:false});
 }
 return {initial,blocks,frames:reply.frames};
}
export function cacheBlockAt(index,address,clock){
 if(!index||!dataInt(address,0,4095)||!dataInt(clock,0,4096))return null;
 const block=Math.floor(address/4),count=eventPrefixCount(index.frames,clock),h=index.blocks.get(block);
 const start=blockWords(index.initial,block),ram=latestBlockChange(h?.ram??[],count,start),logical=latestBlockChange(h?.logical??[],count,start),line=latestBlockChange(h?.line??[],count,null);
 return {base:block*4,offset:address%4,set:line?.set??null,way:line?.way??null,dirty:line?.dirty??false,
  rows:logical.map((word,i)=>({address:block*4+i,logical:word,ram:ram[i],cache:line?.words[i]??null,stale:ram[i]!==word}))};
}
export function parseCacheAddress(text){
 return typeof text==="string"&&/^[0-9a-f]{1,3}$/i.test(text)?parseInt(text,16):null;
}

export function cacheBlockTimeline(index,address,clock){
 if(!index||!dataInt(address,0,4095)||!dataInt(clock,0,4096))return null;
 const history=index.blocks.get(Math.floor(address/4))?.history??[];
 const before=eventPrefixCount(history,clock-1),through=eventPrefixCount(history,clock);
 // Strictly earlier/later clocks: multiple accesses at the selected clock
 // are visible together, and navigation never gets stuck on the same clock.
 return {previous:before?history[before-1].clock:null,next:history[through]?.clock??null,
  total:history.length,rows:history.slice(Math.max(0,before-3),Math.min(history.length,through+3)).map(change=>({...change.value}))};
}
