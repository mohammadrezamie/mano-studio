// Bitwise guided teaching oracle. The native converter and trace remain authoritative.
import {parseShiftHex} from "./shift-lesson.js";
import {buildRegisterExperiment} from "./shift-experiment.js";
import {buildGuidedAssembly} from "./guided-export.js";
export const maskOperations=Object.freeze(["and","or","xor"]);
export const maskLessons=Object.freeze({
 "mask-and":Object.freeze({op:"and",mask:0x00ff}),
 "mask-or":Object.freeze({op:"or",mask:0x8001}),
 "mask-xor":Object.freeze({op:"xor",mask:0xaaaa})
});
const word=n=>Number.isInteger(n)&&n>=0&&n<=65535;
const valid=(ac,e,mask,op)=>word(ac)&&(e===0||e===1)&&word(mask)&&maskOperations.includes(op);
const hex=n=>n.toString(16).toUpperCase().padStart(4,"0");
export function maskComparison(ac,e,mask){
 if(!valid(ac,e,mask,"and"))return null;
 return [{op:"and",ac:ac&mask,e},{op:"or",ac:ac|mask,e},{op:"xor",ac:ac^mask,e}];
}
export function maskPrediction(ac,e,mask,op,guess,carry){
 const result=maskComparison(ac,e,mask)?.find(x=>x.op===op),answer=parseShiftHex(guess);
 if(!result||answer===null||(carry!==0&&carry!==1))return null;
 return {acCorrect:answer===result.ac,eCorrect:carry===result.e};
}
export function maskInstructionBlock(mask,op){
 if(!valid(0,0,mask,op))return null;
 const block=[];
 for(let bit=0;bit<16;bit++){
  block.push({op:"CIR",bit});
  const set=(mask>>bit&1)!==0;
  if(op==="and"&&!set)block.push({op:"CLE",bit});
  else if(op==="or"&&set)block.push({op:"CLE",bit},{op:"CME",bit});
  else if(op==="xor"&&set)block.push({op:"CME",bit});
 }
 block.push({op:"CIR",bit:null}); // Restore the original E position.
 return block;
}
export function maskTrace(ac,e,mask,op){
 const block=maskInstructionBlock(mask,op);
 if(!valid(ac,e,mask,op)||!block)return null;
 // Track physical ring positions by independent array permutation, not a
 // copy of the Rust execution code. Origin -1 means the original E bit.
 let ring=[e,...Array.from({length:16},(_,i)=>(ac>>(15-i))&1)];
 let origin=[-1,...Array.from({length:16},(_,i)=>15-i)];
 const frame=(instruction,bit)=>({op:instruction,bit,ac:ring.slice(1).reduce((n,b)=>n*2+b,0),e:ring[0],originE:origin[0]});
 const frames=[frame(null,null)];
 for(const step of block){
  if(step.op==="CIR"){ring=[ring[16],...ring.slice(0,16)];origin=[origin[16],...origin.slice(0,16)];}
  else if(step.op==="CLE")ring[0]=0;
  else if(step.op==="CME")ring[0]=1-ring[0];
  frames.push(frame(step.op,step.bit));
 }
 return frames;
}
export function maskExperiment(ac,e,mask,op){
 const frames=maskTrace(ac,e,mask,op);
 if(!frames)return null;
 const expected=maskComparison(ac,e,mask).find(x=>x.op===op),last=frames.at(-1);
 if(last.ac!==expected.ac||last.e!==expected.e||last.originE!==-1)throw Error("Mask teaching model mismatch");
 const symbol={and:"∧",or:"∨",xor:"⊕"}[op];
 return buildRegisterExperiment(ac,e,"AC ← AC "+symbol+" 0x"+hex(mask),"MANO_SEQUENCE_BITWISE_PRESERVES_E",frames.slice(1).map(f=>f.op),frames);
}
export function maskReplay(experiment,language){
 if(!experiment)return null;
 return buildGuidedAssembly({language,guidance:experiment.guidance,assembly:experiment.program,
  notes:language==="fa"?["آزمایش مستقل ماسک بیتی؛ E در پایان حفظ می‌شود، نه لزوماً در گام‌های میانی.","RTL: "+experiment.rtl,"سقف رد اجرا را روی ۵۱۲ چرخه بگذارید؛ توالی یک دستور مستقل نیست."]:
  ["Standalone bitwise mask experiment; E is preserved at completion, not necessarily at intermediate steps.","RTL: "+experiment.rtl,"Set trace limit to 512 clocks; this sequence is not one instruction."]});
}
