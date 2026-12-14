export type ScratchOperation="multiply"|"add"|"subtract";
export type MultiplyLesson={factor:number;operation?:ScratchOperation};
export type MultiplyFrame={op:string|null;ac:number;e:number;scratch:number;processed:number|null};
export type MultiplyExperiment={rtl:string;assembly:string;guidance:string;program:string;image:[number,number][];clocks:{timing:number;sourceLine:number|null;pc:number;sc:number;ac:number;e:number;running:boolean;read:[number,number]|null;write:[number,number]|null}[];steps:number;final:{ac:number;e:number;scratch:number}};
export const multiplyLessons:Readonly<Record<string,MultiplyLesson|undefined>>;
export function multiplyBlock(factor:number):string[]|null;
export function multiplyTrace(ac:number,e:number,factor:number):MultiplyFrame[]|null;
export function multiplyResult(ac:number,e:number,factor:number):{wide:number;low:number;high:number;overflow:boolean}|null;
export function multiplyPrediction(ac:number,e:number,factor:number,guess:unknown,carry:number):{acCorrect:boolean;eCorrect:boolean}|null;
export function multiplyExperiment(ac:number,e:number,factor:number):MultiplyExperiment|null;
export function verifyMultiplyExecution(ex:MultiplyExperiment,translation:unknown,trace:unknown):{clocks:number;ac:number;e:number;scratch:number}|null;
export function multiplyReplay(ex:MultiplyExperiment|null,lang:"en"|"fa"):string|null;

export const scratchOperations:readonly ScratchOperation[];
export function scratchBlock(operand:number,operation:ScratchOperation):string[]|null;
export function scratchResult(ac:number,e:number,operand:number,operation:ScratchOperation):{wide:number;low:number;high:number;overflow:boolean;carry?:number}|null;
export function scratchTrace(ac:number,e:number,operand:number,operation:ScratchOperation):MultiplyFrame[]|null;
export function scratchPrediction(ac:number,e:number,operand:number,operation:ScratchOperation,guess:unknown,carry:number):{acCorrect:boolean;eCorrect:boolean}|null;
export function scratchExperiment(ac:number,e:number,operand:number,operation:ScratchOperation):MultiplyExperiment|null;
