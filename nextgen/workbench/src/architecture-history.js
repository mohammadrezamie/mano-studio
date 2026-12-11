/** Bounded immutable transaction history. Callers must never mutate snapshots. */
export const HISTORY_LIMIT=64;
export function beginHistory(value){return {past:[],present:value,future:[]};}
export function commitHistory(history,value,equal){
 if(equal(history.present,value))return history;
 return {past:[...history.past,history.present].slice(-HISTORY_LIMIT),present:value,future:[]};
}
export function undoHistory(history){
 if(!history.past.length)return history;
 return {past:history.past.slice(0,-1),present:history.past.at(-1),future:[history.present,...history.future]};
}
export function redoHistory(history){
 if(!history.future.length)return history;
 return {past:[...history.past,history.present].slice(-HISTORY_LIMIT),present:history.future[0],future:history.future.slice(1)};
}
