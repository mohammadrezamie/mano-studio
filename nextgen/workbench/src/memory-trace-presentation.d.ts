export function cacheAddressFields(address:unknown,ways:unknown):{tag:string;set:string;offset:string;address:string}|null;
export function pagingAddressFields(address:unknown,frame:unknown):{vpn:string;offset:string;frame:string;physical:string}|null;
export function ratio(n:unknown,total:unknown):number|null;
type CacheLineSnapshot={tag:number|null;dirty:boolean;data:number[]};
type PageSnapshot={owners:(number|null)[];ram:number[][]};
export function changedCacheLines(before:CacheLineSnapshot[],after:CacheLineSnapshot[]):number[];
export function changedPageFrames(before:PageSnapshot,after:PageSnapshot):number[];
