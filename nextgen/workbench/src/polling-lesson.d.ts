export type PollingStage={clock:number;kind:"step"|"input"|"output_ack";pc:number;ir:number;ac:number;fgi:boolean;fgo:boolean;output:number;byte:number|null;write:number|null;running:boolean;en:string;fa:string};
export type PollingRegisters={pc:number;ir:number;ac:number;sc:number;fgi:boolean;fgo:boolean;output:number;input:number;running:boolean;e:boolean;ien:boolean;r?:boolean};
export type PollingTrace={image:[number,number][];initial:PollingRegisters;frames:{interrupt?:boolean;registers:PollingRegisters;memory_write:[number,number]|null}[];stop:string;device_events?:{clock:number;kind:"input"|"output_ack";byte:number;registers:PollingRegisters}[]};
export const pollingImage:readonly (readonly number[])[];
export const pollingStages:readonly PollingStage[];
export function pollingProgress(trace:PollingTrace|null):{status:"waiting"|"ready"|"different"|"complete";completed:number;next:PollingStage|null;total:number};
