import type {TraceEvent} from "./trace-navigation.js";
import type {ReplayResult,ReplayConfig,ReplayFrame} from "./cpu-cache-observation.js";
type CacheLine={block:number;words:number[];dirty:boolean;set:number;way:number};
type Change<T>={event:number;value:T};
export type CacheDataIndex={initial:Uint16Array;blocks:Map<number,{ram:Change<number[]>[];logical:Change<number[]>[];line:Change<CacheLine|null>[]} >;frames:ReplayFrame[]};
export type CacheBlockView={base:number;offset:number;set:number|null;way:number|null;dirty:boolean;rows:{address:number;logical:number;ram:number;cache:number|null;stale:boolean}[]};
export function indexCacheData(image:readonly [number,number][],events:readonly TraceEvent[],reply:ReplayResult,config:ReplayConfig):CacheDataIndex|null;
export function cacheBlockAt(index:CacheDataIndex|null,address:number,clock:number):CacheBlockView|null;
export function parseCacheAddress(text:string):number|null;
