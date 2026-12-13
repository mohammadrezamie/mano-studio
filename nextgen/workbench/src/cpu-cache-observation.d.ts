import type {TraceEvent} from "./trace-navigation.js";
export type CacheWays=1|2|4|8;
export type ReplayConfig={ways:CacheWays;replacement:"lru"|"fifo";policy:"back"|"through"};
export type ReplayTotals={hits:number;misses:number;reads:number;writes:number};
export type ReplayFrame=TraceEvent&{hit:boolean;tag:number;set:number;offset:number;way:number;evicted_block:number|null;written_back:boolean;ram_reads:number;ram_writes:number;line_words:[number,number,number,number];writeback_words:[number,number,number,number]|null;totals:ReplayTotals};
export type ReplayResult=ReplayConfig&{frames:ReplayFrame[]};
export function prepareCpuCache(image:readonly [number,number][],events:readonly TraceEvent[],last:number):{image:[number,number][];events:TraceEvent[]}|null;
export function eventPrefixCount(events:readonly {clock:number}[],clock:number):number;
export function validCpuCacheReply(reply:unknown,events:readonly TraceEvent[],config:ReplayConfig):reply is ReplayResult;
export function cpuCacheSummary(frames:readonly ReplayFrame[],count:number):{totals:ReplayTotals;kinds:Record<TraceEvent["kind"],{hits:number;misses:number}>;distinctWords:number;distinctBlocks:number;hotspots:{address:number;accesses:number;misses:number;lastClock:number}[]};

export type ResidentLine={set:number;way:number;block:number|null;tag:number|null;dirty:boolean;lastClock:number|null;event:number;insertedEvent:number;insertedClock:number|null};
export type ResidencyIndex={ways:CacheWays;histories:ResidentLine[][];misses:{first:number;revisit:number}[];length:number};
export function indexCacheResidency(frames:readonly ReplayFrame[],config:ReplayConfig):ResidencyIndex|null;
export function cacheResidencyAt(index:ResidencyIndex|null,count:number):{lines:ResidentLine[];valid:number;dirty:number;misses:{first:number;revisit:number}}|null;

export type CacheExperimentMode="single"|"mapping"|"policy";
export function cacheExperimentConfigs(config:ReplayConfig,mode:CacheExperimentMode):ReplayConfig[];
export type PolicyComparisonRow=ReplayConfig&{accesses:number;totals:ReplayTotals;dirty:number;firstMisses:number;revisitMisses:number};
export function cachePolicyComparison(runs:readonly ReplayResult[],clock:number):PolicyComparisonRow[]|null;

export type PolicyComparisonIndex={config:ReplayConfig;frames:readonly ReplayFrame[];index:ResidencyIndex}[];
export function indexCachePolicyComparison(runs:readonly ReplayResult[]):PolicyComparisonIndex|null;
export function cachePolicyComparisonAt(index:PolicyComparisonIndex|null,clock:number):PolicyComparisonRow[]|null;
