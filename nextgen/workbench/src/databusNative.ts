import type {SavedBusCheckpoint,SavedBusControls} from "./project";

type AluWord={word:number;carry:0|1|null;overflow:boolean|null;zero:boolean;negative:boolean};
type Bus={bits:string;drivers:number;word:number|null;arithmetic:AluWord|null};
type Write={address:number;before:number;after:number};
type Cycle={before:number[];after:number[];address:number;bus:Bus;write:Write|null};
export type DatabusReplay={cycles:Cycle[];registers:number[];ram:number[];staged:Bus;stagedCanClock:boolean};
type Invoke=(command:string,parameters:Record<string,unknown>)=>Promise<unknown>;

const word=(n:unknown):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=15;
const words=(value:unknown,count:number):value is number[]=>
 Array.isArray(value)&&value.length===count&&value.every(word);
const record=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==="object"&&!Array.isArray(o);
const same=(a:number[],b:number[])=>a.length===b.length&&a.every((n,i)=>n===b[i]);
const fail=():never=>{throw Error("BUS_RESPONSE");};
function checkedBus(value:unknown,controls:SavedBusControls):Bus{
 if(!record(value)||typeof value.bits!=="string"||!/^[01XZ]{4}$/.test(value.bits)||
    value.drivers!==controls.sources.length||!(value.word===null||word(value.word)))return fail();
 const binary=/^[01]{4}$/.test(value.bits), count=controls.sources.length;
 if((count===0&&value.bits!=="ZZZZ")||(count===1&&!binary)||(count>0&&value.bits.includes("Z"))||
    value.word!==(binary?Number.parseInt(value.bits,2):null))return fail();
 const raw=value.arithmetic;
 let arithmetic:AluWord|null=null;
 if(controls.sources.includes("ALU")){
  if(!record(raw)||!word(raw.word)||!(raw.carry===null||raw.carry===0||raw.carry===1)||
     !(raw.overflow===null||typeof raw.overflow==="boolean")||raw.zero!==(raw.word===0)||
     raw.negative!==(raw.word>=8)||(count===1&&raw.word!==value.word))return fail();
  arithmetic={word:raw.word,carry:raw.carry,overflow:raw.overflow,zero:raw.zero,negative:raw.negative};
 }else if(raw!==null)return fail();
 return {bits:value.bits,drivers:count,word:value.word,arithmetic};
}
function checkedReplay(value:unknown,saved:SavedBusCheckpoint):DatabusReplay{
 if(!record(value)||!Array.isArray(value.cycles)||value.cycles.length!==saved.events.length||
    !words(value.registers,3)||!words(value.ram,16)||typeof value.stagedCanClock!=="boolean")return fail();
 let registers=saved.registers;
 const ram=[...saved.ram];
 const cycles:Cycle[]=value.cycles.map((row:unknown,i:number)=>{
  if(!record(row)||!words(row.before,3)||!words(row.after,3)||!same(row.before,registers)||
     row.address!==registers[0])return fail();
  const address=registers[0],controls=saved.events[i],bus=checkedBus(row.bus,controls);
  if(!row.after.every((w,j)=>w===(controls.destinations.some(d=>d===["AR","R0","R1"][j])?bus.word:registers[j])))return fail();
  let write:Write|null=null;
  if(controls.destinations.includes("RAM")){
   if(!record(row.write)||row.write.address!==address||row.write.before!==ram[address]||
      !word(row.write.after)||row.write.after!==bus.word)return fail();
   write={address,before:ram[address],after:row.write.after};
   ram[address]=row.write.after;
  }else if(row.write!==null)return fail();
  registers=row.after;
  return {before:row.before,after:row.after,address,bus,write};
 });
 if(!same(registers,value.registers)||!same(ram,value.ram)||
    value.stagedCanClock!==(saved.controls.destinations.length===0||saved.controls.sources.length===1))return fail();
 return {cycles,registers,ram,staged:checkedBus(value.staged,saved.controls),stagedCanClock:value.stagedCanClock};
}

export async function nativeDatabus(checkpoint:SavedBusCheckpoint):Promise<DatabusReplay>{
 const invoke=(window as Window&{__TAURI__?:{core?:{invoke?:Invoke}}}).__TAURI__?.core?.invoke;
 if(!invoke)throw Error("BUS_DESKTOP_REQUIRED");
 return checkedReplay(await invoke("replay_databus",{checkpoint}),checkpoint);
}
