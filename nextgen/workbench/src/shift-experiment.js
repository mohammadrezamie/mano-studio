// Independent presentation oracle. The native translator and CPU are the
// execution authority. No arbitrary assembly, memory writes or live debug slot.
import {shiftLessonTrace,parseShiftHex,isCarryRotation} from "./shift-lesson.js";
import {buildGuidedAssembly} from "./guided-export.js";
const words=Object.freeze({CLA:0x7800,CLE:0x7400,CMA:0x7200,CME:0x7100,CIR:0x7080,CIL:0x7040,SPA:0x7010,HLT:0x7001});
const hex=n=>n.toString(16).toUpperCase().padStart(4,"0");
export const shiftDirections=Object.freeze(["left","right","arithmetic","rotate-left","rotate-right"]);
export function shiftComparison(ac,e,count){
 if(!shiftLessonTrace(ac,e,"rotate-left",count))return null;
 return shiftDirections.filter(d=>count<=16||isCarryRotation(d)).map(direction=>{
  if(isCarryRotation(direction)){
   // Independent arithmetic on a 17-bit ring; no step interpreter.
   const ring=ac+65536*e,k=direction==="rotate-left"?count%17:(17-count%17)%17;
   const result=(ring*2**k)%131072+Math.floor(ring/2**(17-k));
   return {direction,ac:result%65536,e:Math.floor(result/65536)};
  }
  const signed=ac>=32768?ac-65536:ac;
  const result=direction==="left"?(ac*2**count)%65536:
   direction==="right"?Math.floor(ac/2**count):(Math.floor(signed/2**count)+65536)%65536;
  const carry=count===0?e:Math.floor(ac/2**(direction==="left"?16-count:count-1))%2;
  return {direction,ac:result,e:carry};
 });
}
export function shiftPrediction(ac,e,direction,count,guess,carry){
 const final=shiftComparison(ac,e,count)?.find(x=>x.direction===direction);
 const answer=parseShiftHex(guess);
 if(!final||answer===null||(carry!==0&&carry!==1))return null;
 return {acCorrect:answer===final.ac,eCorrect:carry===final.e,expectedAc:final.ac,expectedE:final.e};
}
export function shiftExperiment(ac,e,direction,count){
 const frames=shiftLessonTrace(ac,e,direction,count);
 if(!frames)return null;
 const operator=direction==="left"?"<<":direction==="right"?">>":direction==="rotate-left"?"RCL":direction==="rotate-right"?"RCR":"ASR";
 const block=count===0?["CMA","CMA"]:Array.from({length:count},()=>direction==="left"?["CLE","CIL"]:direction==="right"?["CLE","CIR"]:direction==="rotate-left"?["CIL"]:direction==="rotate-right"?["CIR"]:["CLE","SPA","CME","CIR"]).flat();
 const guidance=count===0?"MANO_SEQUENCE_WRAP16":direction==="arithmetic"?"MANO_SEQUENCE_ARITHMETIC_SHIFT_E":isCarryRotation(direction)?"MANO_SEQUENCE_ROTATE_E_AC":"MANO_SEQUENCE_SHIFT_E";
 return buildRegisterExperiment(ac,e,"AC ← AC "+operator+" "+count,guidance,block,frames);
}
// Shared bounded register-only experiment. Both callers supply deterministic
// instructions and independent data-state frames; the native trace is authoritative.
export function buildRegisterExperiment(ac,e,rtl,guidance,block,frames){
 const prefix=["LDA 200","CLE",...(e?["CME"]:[])];
 const ops=[...prefix,...block,"HLT"];
 const expectedImage=[...ops.map((op,i)=>[0x100+i,op==="LDA 200"?0x2200:words[op]]),[0x200,ac]];
 // A register-reference instruction occupies four clocks; LDA occupies six.
 // SPA advances the PC by two on a zero sign bit. The expected rows contain
 // only executed instructions, not the skipped CME.
 const boundaries=[{line:2,ac,e:0,pc:0x101,clock:6,running:true},
  {line:3,ac,e:0,pc:0x102,clock:10,running:true}];
 if(e)boundaries.push({line:4,ac,e:1,pc:0x103,clock:14,running:true});
 let pc=0x100+prefix.length,clock=boundaries.at(-1).clock;
 for(const frame of frames.slice(1)){
  const idx=pc-0x100;
  if(ops[idx]!==frame.op)throw Error("Inconsistent teaching sequence");
  const line=idx+2;
  pc+=frame.op==="SPA"&&!(frame.ac&0x8000)?2:1;
  clock+=4;
  boundaries.push({line,ac:frame.ac,e:frame.e,pc,clock,running:true});
 }
 const final=frames.at(-1);
 boundaries.push({line:ops.length+1,ac:final.ac,e:final.e,pc:pc+1,clock:clock+4,running:false});
 return {rtl,assembly:block.join("\n"),guidance,
  program:["ORG 100",...ops,"ORG 200","HEX "+hex(ac),"END"].join("\n"),
  image:expectedImage,boundaries,steps:frames.length-1,final:{ac:final.ac,e:final.e}};
}
const record=x=>typeof x==="object"&&x!==null&&!Array.isArray(x);
export function verifyShiftExecution(experiment,translation,trace){
 if(!experiment||!record(translation)||translation.assembly!==experiment.assembly||translation.guidance!==experiment.guidance||
   !record(trace)||trace.stop!=="HALT"||!Array.isArray(trace.frames)||!Array.isArray(trace.image)||
   trace.image.length!==experiment.image.length||trace.frames.length!==experiment.boundaries.at(-1).clock||
   !record(trace.initial)||trace.initial.pc!==0x100||trace.initial.ac!==0||trace.initial.e!==false||trace.initial.running!==true||trace.initial.sc!==0)return null;
 const image=new Map();
 for(const pair of trace.image){
  if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||!Number.isInteger(pair[1])||image.has(pair[0]))return null;
  image.set(pair[0],pair[1]);
 }
 if(experiment.image.some(([address,word])=>image.get(address)!==word))return null;
 if(trace.device_events!==undefined&&(!Array.isArray(trace.device_events)||trace.device_events.length))return null;
 let index=0;
 for(let i=0;i<trace.frames.length;i++){
  const f=trace.frames[i],b=experiment.boundaries[index];
  if(!record(f)||!record(f.registers)||f.memory_write!==null||f.interrupt===true||!b)return null;
  const end=i+1===b.clock;
  if(end){
   const regs=f.registers;
   if(f.source_line!==b.line||f.timing!==(index===0?5:3)||regs.ac!==b.ac||regs.e!==(b.e===1)||
      regs.pc!==b.pc||regs.sc!==0||regs.running!==b.running)return null;
   index++;
  }else if(f.registers.sc===0||f.registers.running!==true)return null;
 }
 if(index!==experiment.boundaries.length)return null;
 return {clocks:trace.frames.length,executed:experiment.steps,ac:experiment.final.ac,e:experiment.final.e};
}

// The executed body stays byte-for-byte identical; comments describe its scope.
export function shiftReplayProgram(experiment,language){
 if(!experiment)return null;
 return buildGuidedAssembly({language,guidance:experiment.guidance,assembly:experiment.program,
  notes:language==="fa"?[
   "آزمایش مستقل شیفت؛ کد آماده‌سازی AC/E و دستور توقف نیز در برنامه وجود دارند.",
   "RTL: "+experiment.rtl,
   "سقف رد اجرا را روی ۵۱۲ چرخه بگذارید؛ معادل یک دستور یا چرخه ساعت نیست."
  ]:[
   "Standalone shift experiment with AC/E initialization and HLT.",
   "RTL: "+experiment.rtl,
   "Set trace limit to 512 clocks; not equivalent to a single instruction or clock."
  ]});
}
