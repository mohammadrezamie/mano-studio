const uint=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function parseMemoryHierarchy(source){
 if(typeof source!=="string"||source.length>8192)return {requests:[],error:1,reason:"limit",pages:[]};
 const requests=[],pages=new Set(),rows=source.split(/\r?\n/);
 for(let i=0;i<rows.length;i++){
  const row=rows[i].trim();if(!row)continue;
  const t=row.toUpperCase().split(/\s+/);
  if((t[0]!=="R"&&t[0]!=="W")||!/^[0-9A-F]{1,2}$/.test(t[1]??""))return {requests:[],error:i+1,reason:"syntax",pages:[]};
  const address=parseInt(t[1],16);
  if(t[0]==="R"&&t.length===2)requests.push({kind:"read",address});
  else if(t[0]==="W"&&t.length===3&&/^[0-9A-F]{1,4}$/.test(t[2]))requests.push({kind:"write",address,value:parseInt(t[2],16)});
  else return {requests:[],error:i+1,reason:"syntax",pages:[]};
  pages.add(Math.floor(address/16));
  if(pages.size>4)return {requests:[],error:i+1,reason:"resident_limit",pages:[]};
  if(requests.length>256)return {requests:[],error:i+1,reason:"limit",pages:[]};
 }
 if(!requests.length)return {requests:[],error:1,reason:"empty",pages:[]};
 return {requests,error:null,reason:null,pages:[...pages]};
}
export function mapVirtualFramesToCache(trace,requests){
 if(!trace||!Array.isArray(trace.frames)||!Array.isArray(requests)||requests.length<1||requests.length>256||trace.frames.length!==requests.length)return null;
 const pageFrames=new Map(),framePages=new Map(),physicalAddresses=[],cacheRequests=[];
 for(let i=0;i<requests.length;i++){
  const r=requests[i],f=trace.frames[i];
  if(!r||!f||!uint(r.address,0,255)||!["read","write"].includes(r.kind)||!uint(f.frame,0,3))return null;
  const vpn=Math.floor(r.address/16),offset=r.address%16;
  if(f.address!==r.address||f.vpn!==vpn||f.offset!==offset||f.physical!==f.frame*16+offset||f.evicted!==null)return null;
  if(!Array.isArray(f.pages)||f.pages.length!==16||!Array.isArray(f.owners)||f.owners.length!==4||f.pages[vpn]?.frame!==f.frame||f.owners[f.frame]!==vpn)return null;
  if(r.kind==="write"&&!uint(r.value,0,65535))return null;
  const first=!pageFrames.has(vpn);
  if(f.fault!==first||typeof f.hit!=="boolean"||first&&f.hit||f.written_back!==false||f.write!==(r.kind==="write"))return null;
  if(!first&&pageFrames.get(vpn)!==f.frame)return null;
  if(framePages.has(f.frame)&&framePages.get(f.frame)!==vpn)return null;
  pageFrames.set(vpn,f.frame);framePages.set(f.frame,vpn);
  // All previously allocated pages must remain mapped, even when they are
  // not the current request. A future page must not already own a frame.
  for(let page=0;page<16;page++)if(!f.pages[page]||f.pages[page].frame!==(pageFrames.get(page)??null))return null;
  for(let frame=0;frame<4;frame++)if(f.owners[frame]!==(framePages.get(frame)??null))return null;
  physicalAddresses.push(f.physical);
  cacheRequests.push(r.kind==="write"?{kind:"write",address:f.physical,value:r.value}:{kind:"read",address:f.physical});
 }
 return {requests:cacheRequests,physicalAddresses,pageFrames:[...pageFrames].sort((a,b)=>a[0]-b[0])};
}
export function validateMemoryHierarchy(virtualTrace,cacheTrace,requests,config){
 const mapped=mapVirtualFramesToCache(virtualTrace,requests);
 if(!mapped||!cacheTrace||!Array.isArray(cacheTrace.frames)||cacheTrace.frames.length!==requests.length||cacheTrace.ways!==config.ways||cacheTrace.replacement!==config.replacement||cacheTrace.policy!==config.policy)return null;
 let tlbHits=0,pageFaults=0,cacheHits=0,cacheMisses=0,ramReads=0,ramWrites=0;
 const prefix=[];
 for(let i=0;i<requests.length;i++){
  const v=virtualTrace.frames[i],c=cacheTrace.frames[i],r=requests[i],address=mapped.physicalAddresses[i];
  if(!c||c.kind!==r.kind||c.address!==address||!uint(c.value,0,65535)||c.value!==v.value||typeof c.hit!=="boolean")return null;
  if(r.kind==="write"&&(v.value!==r.value||c.value!==r.value))return null;
  if(typeof v.hit!=="boolean"||typeof v.fault!=="boolean"||v.hit&&v.fault)return null;
  if(v.hit)tlbHits++;if(v.fault)pageFaults++;if(c.hit)cacheHits++;else cacheMisses++;
  if(c.ram_reads!==(c.hit?0:4)||!uint(c.ram_writes,0,32))return null;
  ramReads+=c.ram_reads;ramWrites+=c.ram_writes;
  prefix.push({tlbHits,pageFaults,cacheHits,cacheMisses,ramReads,ramWrites});
 }
 return {physicalAddresses:mapped.physicalAddresses,pageFrames:mapped.pageFrames,prefix,totals:prefix.at(-1)};
}
