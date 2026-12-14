import type {ShiftDirection,ShiftFrame} from "./shift-lesson.js";
export const shiftDirections:readonly ShiftDirection[];
export type ShiftResult={direction:ShiftDirection;ac:number;e:number};
export type ShiftExperiment={rtl:string;assembly:string;guidance:string;program:string;image:[number,number][];boundaries:{line:number;ac:number;e:number;pc:number;clock:number;running:boolean}[];steps:number;final:{ac:number;e:number}};
export function shiftComparison(ac:number,e:number,count:number):ShiftResult[]|null;
export function shiftPrediction(ac:number,e:number,direction:ShiftDirection,count:number,guess:unknown,carry:number):{acCorrect:boolean;eCorrect:boolean;expectedAc:number;expectedE:number}|null;
export function shiftExperiment(ac:number,e:number,direction:ShiftDirection,count:number):ShiftExperiment|null;
export function verifyShiftExecution(experiment:ShiftExperiment,translation:unknown,trace:unknown):{clocks:number;executed:number;ac:number;e:number}|null;

export function shiftReplayProgram(experiment:ShiftExperiment|null,language:"en"|"fa"):string|null;

export function buildRegisterExperiment(ac:number,e:number,rtl:string,guidance:string,block:string[],frames:ShiftFrame[]):ShiftExperiment;
