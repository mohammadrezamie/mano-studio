import {native} from "./model";
export type Mode="auto"|"shorthand"|"timed"|"untimed";
export type Translation={assembly:string;lines:number[]};
export type Diagnostic={line:number;column:number;code:string;message:string};
type Invoke=<T>(command:string,args:unknown)=>Promise<T>;
const tauri=(window as Window & {__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__;
export async function translate(source:string,mode:Mode):Promise<Translation>{
 if(!native||!tauri?.core?.invoke)throw {line:1,column:1,code:"NATIVE_REQUIRED",message:"Open the installed desktop application to translate RTL."};
 return tauri.core.invoke<Translation>("translate_rtl",{source,mode});
}
export function diagnostic(e:unknown):Diagnostic{
 if(typeof e==="object"&&e!==null&&"line" in e&&"column" in e&&"code" in e&&"message" in e)return {line:Number(e.line),column:Number(e.column),code:String(e.code),message:String(e.message)};
 return {line:1,column:1,code:"RTL_INTERNAL",message:"The translation engine did not return a result."};
}
