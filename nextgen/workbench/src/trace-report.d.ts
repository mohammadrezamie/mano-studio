type Snapshot={pc:number;ar:number;ir:number;dr:number;ac:number;sc:number;e:boolean;i:boolean;running:boolean;fgi:boolean;fgo:boolean;ien:boolean;input:number;output:number;r?:boolean;tr?:number};
type Frame={timing:number;interrupt?:boolean;memory_read:[number,number]|null;memory_write:[number,number]|null;source_line:number|null;rtl:string;registers:Snapshot};
type DeviceEvent={clock:number;kind:"input"|"output_ack";byte:number;registers:Snapshot};
export type ReportTrace={initial:Snapshot;image:[number,number][];frames:Frame[];stop:string;device_events?:DeviceEvent[]};
export type ReportStats={clocks:number;instructions:number;interrupts:number;partial:boolean;fetches:number;dataReads:number;writes:number;deviceEvents:number;touched:number;changed:number};
export function traceReport(trace:ReportTrace,index:number):{stats:ReportStats;touched:{address:number;before:number;after:number;count:number;lastClock:number}[];frames:Frame[];deviceEvents:DeviceEvent[];selectedClock:number;recordedClocks:number;recordedStop:string;selection:"recorded_endpoint"|"historical_prefix"};
export function reportJson(trace:ReportTrace,index:number,source?:string|null):string;
export function reportCsv(trace:ReportTrace,index:number):string;
