// Isolated scratch-backed multiplication, using fixed disjoint code/data addresses.
// Native translation and a complete clock trace are required for verification.
import {buildGuidedAssembly} from "./guided-export.js";
import {parseShiftHex} from "./shift-lesson.js";
export const multiplyLessons=Object.freeze({
 "multiply":Object.freeze({factor:5}),
 "multiply-scratch-zero":Object.freeze({factor:0}),
 "multiply-scratch-full":Object.freeze({factor:65535}),
 "scratch-add":Object.freeze({factor:0xffff,operation:"add"}),
 "scratch-subtract":Object.freeze({factor:0xffff,operation:"subtract"})
});
const hex=n=>n.toString(16).toUpperCase().padStart(4,"0");
const word=n=>Number.isInteger(n)&&n>=0&&n<=65535;
const valid=(ac,e,factor)=>word(ac)&&(e===0||e===1)&&word(factor);
export function multiplyBlock(factor){
 if(!word(factor))return null;
 const block=["STA 300"];
 if(factor===0)return [...block,"CLA"];
 for(let bit=30-Math.clz32(factor);bit>=0;bit--){
  block.push("CLE","CIL");
  if((factor>>bit)&1)block.push("ADD 300");
 }
 return block;
}
export const scratchOperations=Object.freeze(["multiply","add","subtract"]);
export function scratchBlock(operand,operation){
 if(!word(operand)||!scratchOperations.includes(operation))return null;
 if(operation==="multiply")return multiplyBlock(operand);
 const delta=operation==="add"?operand:(65536-operand)%65536;
 const block=["STA 300","CLA"];
 if(delta!==0){
  block.push("CLE","INC");
  for(let bit=30-Math.clz32(delta);bit>=0;bit--){
   block.push("CIL");if((delta>>bit)&1)block.push("INC");
  }
 }
 block.push("ADD 300");
 return block;
}
export function scratchResult(ac,e,operand,operation){
 if(!valid(ac,e,operand)||!scratchOperations.includes(operation))return null;
 if(operation==="multiply")return multiplyResult(ac,e,operand);
 const wide=operation==="add"?ac+operand:ac-operand,low=(wide+65536)%65536;
 const delta=operation==="add"?operand:(65536-operand)%65536;
 return {wide,low,high:Math.floor(wide/65536),overflow:wide<0||wide>65535,carry:Number(ac+delta>65535)};
}
export function scratchTrace(ac,e,operand,operation){
 if(!valid(ac,e,operand)||!scratchOperations.includes(operation))return null;
 if(operation==="multiply")return multiplyTrace(ac,e,operand);
 let saved=0xa55a;
 const frames=[{op:null,ac,e,scratch:saved,processed:null}];
 for(const op of scratchBlock(operand,operation)){
  if(op==="STA 300")saved=ac;
  else if(op==="CLA")ac=0;
  else if(op==="CLE")e=0;
  else if(op==="INC")ac=(ac+1)%65536;
  else if(op==="CIL"){const wide=ac*2+e;e=Math.floor(wide/65536);ac=wide%65536;}
  else if(op==="ADD 300"){const wide=ac+saved;e=Math.floor(wide/65536);ac=wide%65536;}
  frames.push({op,ac,e,scratch:saved,processed:null});
 }
 return frames;
}
export function scratchPrediction(ac,e,operand,operation,guess,carry){
 const result=scratchResult(ac,e,operand,operation),answer=parseShiftHex(guess);
 if(!result||answer===null||(carry!==0&&carry!==1))return null;
 return {acCorrect:answer===result.low,eCorrect:carry===scratchTrace(ac,e,operand,operation).at(-1).e};
}
export function multiplyTrace(ac,e,factor){
 if(!valid(ac,e,factor))return null;
 const frames=[{op:null,ac,e,scratch:0xa55a,processed:null}];
 let saved=0xa55a,partial=1;
 for(const op of multiplyBlock(factor)){
  if(op==="STA 300")saved=ac;
  else if(op==="CLA"){ac=0;partial=0;}
  else if(op==="CLE")e=0;
  else if(op==="CIL"){const wide=ac*2+e;e=Math.floor(wide/65536);ac=wide%65536;partial*=2;}
  else if(op==="ADD 300"){const wide=ac+saved;e=Math.floor(wide/65536);ac=wide%65536;partial++;}
  frames.push({op,ac,e,scratch:saved,processed:partial});
 }
 return frames;
}
export function multiplyResult(ac,e,factor){
 if(!valid(ac,e,factor))return null;
 const wide=ac*factor;
 return {wide,low:wide%65536,high:Math.floor(wide/65536),overflow:wide>=65536};
}
export function multiplyPrediction(ac,e,factor,guess,carry){
 const result=multiplyResult(ac,e,factor),frames=multiplyTrace(ac,e,factor),answer=parseShiftHex(guess);
 if(!result||answer===null||(carry!==0&&carry!==1))return null;
 return {acCorrect:answer===result.low,eCorrect:carry===frames.at(-1).e};
}
const words=Object.freeze({"LDA 200":0x2200,"STA 300":0x3300,"ADD 300":0x1300,CLA:0x7800,CLE:0x7400,CME:0x7100,CIL:0x7040,INC:0x7020,HLT:0x7001});
export function multiplyExperiment(ac,e,factor){
 return scratchExperiment(ac,e,factor,"multiply");
}
export function scratchExperiment(ac,e,factor,operation){
 const frames=scratchTrace(ac,e,factor,operation);
 if(!frames)return null;
 const last=frames.at(-1),result=scratchResult(ac,e,factor,operation);
 if(last.ac!==result.low||last.scratch!==ac)throw Error("Scratch multiplication model mismatch");
 const block=scratchBlock(factor,operation),prefix=["LDA 200","CLE",...(e?["CME"]:[])],ops=[...prefix,...block,"HLT"];
 const image=[...ops.map((op,i)=>[256+i,words[op]]),[512,ac],[768,0xa55a]];
 const clocks=[],memory=new Map(image);
 let initialAc=0,initialE=0,step=0;
 for(const [index,op] of ops.entries()){
  const address=256+index,line=index+2,timing=op==="STA 300"?4:op==="ADD 300"||op==="LDA 200"?5:3;
  const final=op==="LDA 200"?{ac,e:initialE}:index<prefix.length?{ac:initialAc,e:op==="CME"?1:0}:op==="HLT"?{ac:initialAc,e:initialE}:frames[++step];
  for(let t=0;t<=timing;t++){
   const read=t===1?[address,words[op]]:t===4&&op==="LDA 200"?[512,ac]:t===4&&op==="ADD 300"?[768,memory.get(768)]:null;
   const write=t===4&&op==="STA 300"?[768,initialAc]:null;
   if(write)memory.set(...write);
   clocks.push({timing:t,sourceLine:t===0?null:line,pc:address+(t===0?0:1),sc:t===timing?0:t+1,
    ac:t===timing?final.ac:initialAc,e:t===timing?final.e:initialE,running:!(op==="HLT"&&t===timing),read,write});
  }
  initialAc=final.ac;initialE=final.e;
 }
 if(clocks.length>512||step!==block.length)throw Error("Unbounded scratch fixture");
 return {rtl:"AC ← AC "+({multiply:"×",add:"+",subtract:"-"}[operation])+" "+factor+" USING M[300]",assembly:block.join("\n"),guidance:"MANO_SEQUENCE_SCRATCH_WRAP16",
 program:["ORG 100",...ops,"ORG 200","HEX "+hex(ac),"ORG 300","HEX A55A","END"].join("\n"),image,clocks,steps:block.length,final:{ac:last.ac,e:last.e,scratch:last.scratch}};
}
const record=x=>typeof x==="object"&&x!==null&&!Array.isArray(x);
const samePair=(a,b)=>b===null?a===null:Array.isArray(a)&&a.length===2&&a[0]===b[0]&&a[1]===b[1];
export function verifyMultiplyExecution(ex,translation,trace){
 if(!ex||!record(translation)||translation.assembly!==ex.assembly||translation.guidance!==ex.guidance||!record(trace)||trace.stop!=="HALT"||
  !Array.isArray(trace.image)||trace.image.length!==ex.image.length||!Array.isArray(trace.frames)||trace.frames.length!==ex.clocks.length||
  !record(trace.initial)||trace.initial.pc!==256||trace.initial.ac!==0||trace.initial.e!==false||trace.initial.sc!==0||trace.initial.running!==true)return null;
 if(trace.device_events!==undefined&&(!Array.isArray(trace.device_events)||trace.device_events.length))return null;
 const image=new Map();
 for(const row of trace.image){if(!Array.isArray(row)||row.length!==2||!Number.isInteger(row[0])||!Number.isInteger(row[1])||image.has(row[0]))return null;image.set(...row);}
 if(ex.image.some(([a,w])=>image.get(a)!==w))return null;
 for(const [i,expected] of ex.clocks.entries()){
  const actual=trace.frames[i],r=actual?.registers;
  if(!record(actual)||!record(r)||actual.interrupt===true||actual.timing!==expected.timing||actual.source_line!==expected.sourceLine||
   !samePair(actual.memory_read,expected.read)||!samePair(actual.memory_write,expected.write)||
   r.ac!==expected.ac||r.e!==(expected.e===1)||r.pc!==expected.pc||r.sc!==expected.sc||r.running!==expected.running)return null;
  if(expected.write)image.set(...expected.write);
 }
 if(image.get(768)!==ex.final.scratch)return null;
 return {clocks:ex.clocks.length,...ex.final};
}
export function multiplyReplay(ex,lang){
 if(!ex)return null;
 return buildGuidedAssembly({language:lang,guidance:ex.guidance,assembly:ex.program,notes:lang==="fa"?
 ["آزمایش مستقل حساب؛ خانه ۳۰۰ عمداً بازنویسی می‌شود و E از آخرین عملیات تأثیر می‌گیرد.","RTL: "+ex.rtl,"سقف ۵۱۲ چرخه؛ فقط برای برنامه مستقل با چیدمان نشان‌داده‌شده."]:
 ["Standalone arithmetic; word 300 is deliberately overwritten and E follows the last operation.","RTL: "+ex.rtl,"512-clock limit; standalone program with the displayed layout only."]});
}
