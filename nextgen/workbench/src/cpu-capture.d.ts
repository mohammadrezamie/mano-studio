import type {DataflowFrame} from "./CpuDataflow";
export type CpuSnapshot={ar:number;dr:number;ir:number;ac:number;pc:number;sc:number;i:boolean;e:boolean;running:boolean;fgi:boolean;fgo:boolean;ien:boolean;input:number;output:number;r?:boolean;tr?:number};
export type RecordedCpuCapture={image:[number,number][];initial:CpuSnapshot;frames:(DataflowFrame&{registers:CpuSnapshot})[];stop:string};
export function isCpuCapture(value:unknown,budget:number):value is RecordedCpuCapture;
export type CpuDeviceEvent={clock:number;kind:"input"|"output_ack";byte:number;registers:CpuSnapshot};
export type CpuLiveTrace=RecordedCpuCapture&{device_events?:CpuDeviceEvent[]};
type Cursor={session:number;revision:number;clocks:number;events:number};
type Expected={kind:"start"}|
 (Cursor&{kind:"advance";budget:number})|
 (Cursor&{kind:"device";stop:string;action:{kind:"input";byte:number}|{kind:"acknowledge_output"}});
export function isCpuLiveReply(value:unknown,expected:Expected):value is {session:number;revision:number;trace:CpuLiveTrace};
