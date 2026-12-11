export type History<T>={past:T[];present:T;future:T[]};
export const HISTORY_LIMIT:number;
export function beginHistory<T>(value:T):History<T>;
export function commitHistory<T>(history:History<T>,value:T,equal:(a:T,b:T)=>boolean):History<T>;
export function undoHistory<T>(history:History<T>):History<T>;
export function redoHistory<T>(history:History<T>):History<T>;
