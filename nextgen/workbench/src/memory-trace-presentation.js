// Derived presentation of validated native traces, never a cache or paging simulator.
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const bits=(value,width)=>width===0?"":value.toString(2).padStart(width,"0");
export function cacheAddressFields(address,ways){
 if(!integer(address,0,1023)||![1,2,4,8].includes(ways))return null;
 const sets=8/ways,setWidth=Math.log2(sets),tagWidth=8-setWidth;
 const block=Math.floor(address/4),tag=Math.floor(block/sets),set=block%sets,offset=address%4;
 return {tag:bits(tag,tagWidth),set:bits(set,setWidth),offset:bits(offset,2),address:bits(address,10)};
}
export function pagingAddressFields(address,frame){
 if(!integer(address,0,255)||!integer(frame,0,3))return null;
 const offset=address%16;
 return {vpn:bits(Math.floor(address/16),4),offset:bits(offset,4),frame:bits(frame,2),physical:bits(frame*16+offset,6)};
}
export function ratio(n,total){
 if(!integer(total,1,256)||!integer(n,0,total))return null;
 return n/total;
}
