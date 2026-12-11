export type SignalSeries={key:string;label:string;width:number;values:number[]};
export function transitions(values:number[]):{edges:number[];rises:number;falls:number;flips:number};
export function adjacentChange(edges:number[],cursor:number,direction:1|-1):number|null;
export function traceWindow(length:number,cursor:number,size:number):{start:number;end:number};
export function signalText(value:number,width:number,radix:"bin"|"dec"|"hex"):string;
export function traceCsv(signals:SignalSeries[],frames:{edge:number}[],radix:"bin"|"dec"|"hex"):string;
export function cycleGroups(ids:string[],edges:[string,string][]):string[][];
