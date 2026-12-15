// Architecture-neutral, ideal byte-address decoder. No memory contents or bus timing.
export const sampleMap="ROM 0000 1000 R\nRAM 4000 2000 RW\nGPIO 8000 0100 RW\nUART 8100 0100 RW";
const widths=[12,16,24,32];
function limit(width){if(!widths.includes(width))throw new RangeError("MAP_WIDTH");return 2**width;}
function hexValue(text,max){if(!/^[0-9A-Fa-f]{1,9}$/.test(text))return null;const n=parseInt(text,16);return n<=max?n:null;}
export function parseAddressMap(source,width){
 const capacity=limit(width),regions=[],names=new Set();
 if(typeof source!=="string"||source.length>4096)return {regions:[],error:{line:0,code:"MAP_LIMIT"}};
 function fail(line,code){return {regions:[],error:{line,code}};}
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim();if(!line)continue;
  const [name,start,count,access,...extra]=line.split(/\s+/);
  if(extra.length||!name||!/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(name)||!["R","W","RW"].includes(access))return fail(i+1,"MAP_SYNTAX");
  if(names.has(name.toUpperCase()))return fail(i+1,"MAP_NAME");
  const base=hexValue(start??"",capacity-1),size=hexValue(count??"",capacity);
  if(base===null||size===null||size===0||!Number.isInteger(Math.log2(size))||base%size!==0||base+size>capacity)return fail(i+1,"MAP_ALIGNMENT");
  if(regions.length>=32)return fail(i+1,"MAP_LIMIT");
  names.add(name.toUpperCase());
  regions.push({name,base,size,end:base+size-1,mask:capacity-size,access});
 }
 if(!regions.length)return fail(0,"MAP_EMPTY");
 const overlaps=[];
 for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
  const a=regions[i],b=regions[j],start=Math.max(a.base,b.base),end=Math.min(a.end,b.end);
  if(start<=end)overlaps.push({a:a.name,b:b.name,start,end});
 }
 const sorted=[...regions].sort((a,b)=>a.base-b.base);
 let covered=0,end=-1;
 for(const region of sorted){if(region.end>end){covered+=region.end-Math.max(end,region.base-1);end=region.end;}}
 return {regions,overlaps,capacity,covered,error:null};
}
export function decodeAddress(map,address,operation){
 if(!map||map.error||!Number.isInteger(address)||address<0||address>=map.capacity||!["R","W"].includes(operation))throw new RangeError("MAP_REQUEST");
 const selected=map.regions.map(region=>({name:region.name,selected:Math.floor(address/region.size)*region.size===region.base,offset:address-region.base,access:region.access}));
 const matches=selected.filter(r=>r.selected);
 const status=matches.length===0?"unmapped":matches.length>1?"conflict":!matches[0].access.includes(operation)?"denied":"ok";
 return {status,selected:selected.map(r=>({...r,offset:r.selected?r.offset:null})),device:matches.length===1?matches[0].name:null,offset:matches.length===1?matches[0].offset:null};
}
export function parseMapAddress(text,width){return typeof text==="string"?hexValue(text.trim(),limit(width)-1):null;}
