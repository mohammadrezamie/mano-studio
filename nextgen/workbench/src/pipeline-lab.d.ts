export type PipelineRow={stages:(number|null)[];stall:boolean;structural:boolean;forwarded:[number,number,string][];flushed:number[];writes:[number,number][];prediction:[number,boolean,boolean,boolean]|null;retired:number|null;registers:number[]};
export type PipelineResult={program:{text:string}[];rows:PipelineRow[];registers:number[];memory:[number,number][];counters:[number,number][];retired:number;stalls:number;structuralStalls:number;flushes:number;branches:number;mispredictions:number;stop:string};
export type VectorResult={rows:{load:number[]|null;multiply:number[]|null;accumulate:number[]|null;product:number|null;before:number|null;after:number|null}[];output:number[][];jobs:number};
export const example:string;export const loopExample:string;
export function parseProgram(source:string):unknown[];
export function runPipeline(source:string,forwarding?:boolean,shared?:boolean,predictor?:string,memory?:Map<number,number>):PipelineResult;
export function parseMatrix(text:string):number[][];
export function runVector(mode:string,a:string,b:string,c?:string):VectorResult;
