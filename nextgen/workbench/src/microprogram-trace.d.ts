type Registers={car:number;sbr:number;ac:number;dr:number;ar:number;pc:number};
export function validateMicroTrace(trace:unknown,control:[number,number][],memory:[number,number][],start:Registers,steps:number,watch:number[]):boolean;
