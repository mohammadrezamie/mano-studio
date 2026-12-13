export type SyncObservation={complete:boolean;final:number;expected:number;waits:number;writes:number;prefix:{waits:number;writes:number;completed:number}[];outcome:"incomplete"|"matches"|"differs"};
export type CoherenceObservation={prefix:{busTransactions:number;writebacks:number;invalidations:number;stale:number[]}[]};
export function observeSynchronization(trace:unknown,schedule:unknown,locked:boolean,repeats:number,initial:number):SyncObservation|null;
export function observeCoherence(trace:unknown,requests:unknown):CoherenceObservation|null;
