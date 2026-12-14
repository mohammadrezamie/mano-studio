// Independent unsigned arithmetic oracle and bounded teaching trace.
import {parseShiftHex} from "./shift-lesson.js";
import {buildRegisterExperiment} from "./shift-experiment.js";
import {buildGuidedAssembly} from "./guided-export.js";
export const divisionLessons=Object.freeze({
 "divide-unsigned":Object.freeze({op:"quotient",power:1}),
 "remainder-unsigned":Object.freeze({op:"remainder",power:3}),
 "divide-identity":Object.freeze({op:"quotient",power:0}),
 "remainder-high":Object.freeze({op:"remainder",power:15})
});
export const divisionOperations=Object.freeze(["quotient","remainder"]);
const valid=(ac,e,power)=>Number.isInteger(ac)&&ac>=0&&ac<=65535&&(e===0||e===1)&&Number.isInteger(power)&&power>=0&&power<=15;
export function divisionComparison(ac,e,power){
 if(!valid(ac,e,power))return null;
 const divisor=2**power,quotient=Math.floor(ac/divisor),remainder=ac%divisor;
 return {divisor,quotient,remainder,quotientE:power===0?e:Math.floor(ac/2**(power-1))%2,remainderE:power===0?e:0};
}
export function divisionPrediction(ac,e,power,op,guess,carry){
 const result=divisionComparison(ac,e,power),answer=parseShiftHex(guess);
 if(!result||!divisionOperations.includes(op)||answer===null||(carry!==0&&carry!==1))return null;
 return {acCorrect:answer===result[op],eCorrect:carry===result[op+"E"]};
}
export function divisionBlock(power,op){
 if(!valid(0,0,power)||!divisionOperations.includes(op))return null;
 if(power===0)return op==="quotient"?["CMA","CMA"]:["CLA"];
 const pair=(word,n)=>Array.from({length:n},()=>["CLE",word]).flat();
 return op==="quotient"?pair("CIR",power):[...pair("CIL",16-power),...pair("CIR",16-power)];
}
export function divisionTrace(ac,e,power,op){
 const block=divisionBlock(power,op);
 if(!valid(ac,e,power)||!block)return null;
 // Arithmetic representation of the full 17-bit state, independent of
 // the native converter's constant synthesis and direct quotient oracle.
 let ring=ac+65536*e;
 const frame=instruction=>({op:instruction,ac:ring%65536,e:Math.floor(ring/65536)});
 const frames=[frame(null)];
 for(const instruction of block){
  if(instruction==="CLE")ring%=65536;
  else if(instruction==="CLA")ring=65536*Math.floor(ring/65536);
  else if(instruction==="CMA")ring=65536*Math.floor(ring/65536)+65535-ring%65536;
  else if(instruction==="CIL")ring=(ring*2)%131072+Math.floor(ring/65536);
  else if(instruction==="CIR")ring=Math.floor(ring/2)+(ring%2)*65536;
  frames.push(frame(instruction));
 }
 return frames;
}
export function divisionExperiment(ac,e,power,op){
 const frames=divisionTrace(ac,e,power,op);
 if(!frames)return null;
 const result=divisionComparison(ac,e,power),last=frames.at(-1);
 if(last.ac!==result[op]||last.e!==result[op+"E"])throw Error("Division teaching model mismatch");
 const guidance=power===0?"MANO_SEQUENCE_UNSIGNED_PRESERVES_E":op==="quotient"?"MANO_SEQUENCE_UNSIGNED_SHIFT_E":"MANO_SEQUENCE_UNSIGNED_CLEARS_E";
 const rtl="AC ← AC "+(op==="quotient"?"÷":"%")+" "+result.divisor;
 return buildRegisterExperiment(ac,e,rtl,guidance,divisionBlock(power,op),frames);
}
export function divisionReplay(experiment,language){
 if(!experiment)return null;
 return buildGuidedAssembly({language,guidance:experiment.guidance,assembly:experiment.program,
 notes:language==="fa"?["تقسیم بدون علامت با مقسوم‌علیه توان دو؛ E باقیمانده کامل نیست.","RTL: "+experiment.rtl,"سقف رد اجرا ۵۱۲ چرخه؛ توالی یک دستور مستقل نیست."]:["Unsigned division by a power of two; E is not the complete remainder.","RTL: "+experiment.rtl,"Trace limit 512 clocks; this sequence is not one instruction."]});
}
