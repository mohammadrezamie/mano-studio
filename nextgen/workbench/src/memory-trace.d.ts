export function indexMemoryTrace(trace:{
 image:readonly (readonly [number,number])[];
 frames:readonly {memory_write:readonly [number,number]|null}[];
}):{wordAt(address:number,clock:number):number};
