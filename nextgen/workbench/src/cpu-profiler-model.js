// Dynamic profile of the retained real execution prefix, not a timing estimator.
import {decodeCpuWord} from "./cpu-disassembler-model.js";
const branchOps=["BEQ","BNE","BLT","BGE","BLTU","BGEU"];
/** @param {number[]} words @param {ReturnType<ReturnType<typeof import("./cpu-debugger-model.js").createCpuDebugger>["snapshot"]>} trace */
export function profileCpuTrace(words,trace){
 if(!Array.isArray(words)||words.length<1||words.length>128||!Array.isArray(trace.frames)||trace.frames.length>128)throw new RangeError("CPU_PROFILE");
 const rows=words.map((word,i)=>({pc:i*4,word,assembly:decodeCpuWord(word,i*4).assembly,attempts:0,retired:0,faults:0,taken:0,notTaken:0,jumps:0}));
 const devices=new Map(),mnemonics=new Map(),edges=new Map();
 let retired=0,interrupts=0,exceptions=0,stops=0,reads=0,writes=0,readBytes=0,writeBytes=0,rejected=0;
 let before=trace.initial;
 for(const f of trace.frames){
  const done=f.after.retired===before.retired+1;
  if(f.word===null)interrupts++;
  else{
   const row=rows[f.pc/4];
   if(!row||row.word!==f.word)throw new Error("PROFILE_IMAGE_MISMATCH");
   row.attempts++;
   if(done){
    row.retired++;retired++;
    mnemonics.set(f.mnemonic,(mnemonics.get(f.mnemonic)??0)+1);
    if(branchOps.includes(f.mnemonic)){
     const a=before.registers[(f.word>>>15)&31],b=before.registers[(f.word>>>20)&31];
     // Use actual operand values, so an offset of +4 still distinguishes taken/not-taken.
     const taken=f.mnemonic==="BEQ"?a===b:f.mnemonic==="BNE"?a!==b:f.mnemonic==="BLT"?(a|0)<(b|0):f.mnemonic==="BGE"?(a|0)>=(b|0):f.mnemonic==="BLTU"?a<b:a>=b;
     if(taken)row.taken++;else row.notTaken++;
    }
    if(f.mnemonic==="JAL"||f.mnemonic==="JALR"||f.mnemonic==="MRET")row.jumps++;
    const key=f.pc+":"+f.after.pc,old=edges.get(key);
    if(old)old.count++;else edges.set(key,{from:f.pc,to:f.after.pc,count:1});
   }else{row.faults++;if("trap" in f)exceptions++;else stops++;}
  }
  if(f.access){
   const a=f.access,key=a.device??"UNMAPPED";
   const d=devices.get(key)??{device:key,reads:0,writes:0,readBytes:0,writeBytes:0,rejected:0};
   if(a.status!=="ok"){d.rejected++;rejected++;}
   else if(a.operation==="R"){d.reads++;d.readBytes+=a.size;reads++;readBytes+=a.size;}
   else if(a.operation==="W"){d.writes++;d.writeBytes+=a.size;writes++;writeBytes+=a.size;}
   devices.set(key,d);
  }
  before=f.after;
 }
 const covered=rows.filter(r=>r.retired>0).length;
 return {rows,covered,total:words.length,retired,events:trace.frames.length,interrupts,exceptions,stops,reads,writes,readBytes,writeBytes,rejected,devices:[...devices.values()],mnemonics:[...mnemonics].map(([name,count])=>({name,count})),edges:[...edges.values()]};
}
/** @param {number[]} ram @param {number[]} before */
export function inspectCpuRam(ram,before){
 if(![ram,before].every(a=>Array.isArray(a)&&a.length===256&&Array.from(a).every(v=>Number.isInteger(v)&&v>=0&&v<=255)))throw new RangeError("CPU_RAM");
 return Array.from({length:16},(_,i)=>({address:0x1000+i*16,cells:ram.slice(i*16,i*16+16).map((value,j)=>({address:0x1000+i*16+j,value,changed:value!==before[i*16+j]}))}));
}
