import type {DataflowFrame} from "./CpuDataflow";
export type CpuSnapshot={ar:number;dr:number;ir:number;ac:number;pc:number;sc:number;i:boolean;e:boolean;running:boolean;fgi:boolean;fgo:boolean;ien:boolean;input:number;output:number;r?:boolean;tr?:number};
export type RecordedCpuCapture={image:[number,number][];initial:CpuSnapshot;frames:(DataflowFrame&{registers:CpuSnapshot})[];stop:string};
export function isCpuCapture(value:unknown,budget:number):value is RecordedCpuCapture;
