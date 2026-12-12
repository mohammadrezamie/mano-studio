export const fields:string[][];
export function encode(values:number[]):number;
export function decode(word:number):number[];
export function parseImage(text:string,addressLimit:number,wordLimit:number):[number,number][];
export function hex(n:number,width?:number):string;
export const demoControl:string;
export const demoMemory:string;