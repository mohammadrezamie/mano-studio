/** Read a Qt instruction-boundary snapshot, never rebuild or execute its CPU. */
const maxAddress=0xFFF;
const maxWord=0xFFFF;
export const cpuRegisterWidths={
 PC:3,AR:3,AC:4,DR:4,IR:4,TR:4,INPR:2,OUTR:2,E:1,FGI:1,FGO:1,IEN:1,R:1,I:1,SC:1,
} as const;
export type CpuRegister=keyof typeof cpuRegisterWidths;
export const cpuRegisterOrder=Object.keys(cpuRegisterWidths) as CpuRegister[];
export type SavedCpuCheckpoint={
 source:string;
 registers:Record<CpuRegister,number>&{HALTED:boolean};
 memory:ReadonlyMap<number,number>;
 steps:number;
 breakpoints:ReadonlySet<number>;
};
const record=(o:unknown):o is Record<string,unknown>=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const exact=(o:Record<string,unknown>,keys:readonly string[])=>Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const numberBetween=(n:unknown,max:number):n is number=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max;
const invalid=():never=>{throw Error("PROJECT_FORMAT");};

// JSON.parse collapses 1.0 and 1e0 to integers. Qt's exact int/float
// distinction affects version, registers, addresses, words and counts.
function validateIntegerTokens(json:string){
 const tokens=/"(?:[^"\\]|\\.)*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/gs;
 for(const token of json.matchAll(tokens)){
  const s=token[0];if(s[0]!=='"'&&/[.eE]/.test(s))invalid();
 }
}
export function readCpuCheckpoint(value:unknown,json:string):SavedCpuCheckpoint{
 if(!record(value)||!exact(value,["source","registers","memory","steps","breakpoints"]))return invalid();
 const {source,registers,memory,steps,breakpoints}=value;
 if(typeof source!=="string"||!source.trim()||source.length>500_000||new TextEncoder().encode(source).length>500_000)return invalid();
 for(const c of source){const code=c.codePointAt(0)!;if(code>=0xD800&&code<=0xDFFF)return invalid();}
 if(!record(registers)||!exact(registers,[...cpuRegisterOrder,"HALTED"])||typeof registers.HALTED!=="boolean"||registers.SC!==0)return invalid();
 const values={} as Record<CpuRegister,number>;
 for(const key of cpuRegisterOrder){
  const n=registers[key];
  const max=cpuRegisterWidths[key]===1&&key!=="SC"?1:16**cpuRegisterWidths[key]-1;
  if(!numberBetween(n,max))return invalid();
  values[key]=n;
 }
 if(!Array.isArray(memory)||memory.length>maxAddress+1||!numberBetween(steps,10_000)||
    !Array.isArray(breakpoints)||breakpoints.length>maxAddress+1)return invalid();
 const words=new Map<number,number>(),stops=new Set<number>();
 for(const row of memory){
  if(!Array.isArray(row)||row.length!==2||!numberBetween(row[0],maxAddress)||!numberBetween(row[1],maxWord)||row[1]===0||words.has(row[0]))return invalid();
  words.set(row[0],row[1]);
 }
 for(const address of breakpoints){
  if(!numberBetween(address,maxAddress)||stops.has(address))return invalid();
  stops.add(address);
 }
 validateIntegerTokens(json);
 return {source,registers:{...values,HALTED:registers.HALTED},memory:words,steps,breakpoints:stops};
}
const asciiDigits=(s:string)=>s.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)-(d>="۰"?0x6F0:0x660)));
export function parseSavedCpuAddress(s:string):number|null{
 const normalized=asciiDigits(s.trim()).replace(/^0x/i,"");
 return /^[0-9a-f]{1,3}$/i.test(normalized)?Number.parseInt(normalized,16):null;
}
