// Local teaching model for fixed logical and signed shift catalogue examples, not CPU timing.
export const shiftLessons=Object.freeze({
 "logical-shift-left":Object.freeze({direction:"left",count:3}),
 "logical-shift-right":Object.freeze({direction:"right",count:2}),
 "logical-shift-zero":Object.freeze({direction:"left",count:0}),
 "logical-shift-full":Object.freeze({direction:"right",count:16}),
 "arithmetic-shift-right":Object.freeze({direction:"arithmetic",count:1}),
 "arithmetic-shift-full":Object.freeze({direction:"arithmetic",count:16}),
 "rotate-carry-left":Object.freeze({direction:"rotate-left",count:3}),
 "rotate-carry-full":Object.freeze({direction:"rotate-right",count:17}),
});
export function parseShiftHex(input){
 if(typeof input!=="string")return null;
 const s=input.trim().replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
 return /^[0-9a-f]{1,4}$/i.test(s)?Number.parseInt(s,16):null;
}
export const isCarryRotation=direction=>direction==="rotate-left"||direction==="rotate-right";
export function shiftLessonTrace(ac,e,direction,count){
 if(!Number.isInteger(ac)||ac<0||ac>65535||(e!==0&&e!==1)||!["left","right","arithmetic","rotate-left","rotate-right"].includes(direction)||!Number.isInteger(count)||count<0||count>(isCarryRotation(direction)?17:16))return null;
 const frames=[{op:null,ac,e}];
 const append=op=>{frames.push({op,ac,e});};
 if(count===0){
  ac^=65535;append("CMA");ac^=65535;append("CMA");return frames;
 }
 for(let step=0;step<count;step++){
  if(!isCarryRotation(direction)){e=0;append("CLE");}
  if(direction==="arithmetic"){
   append("SPA"); // Sign zero skips the CME instruction, not the CIR.
   if(ac&0x8000){e=1;append("CME");}
  }
  if(direction==="left"||direction==="rotate-left"){
   const oldAc=ac;ac=(ac<<1|e)&65535;e=oldAc>>>15;append("CIL");
  }else{
   const oldAc=ac;ac=ac>>>1|e<<15;e=oldAc&1;append("CIR");
  }
 }
 return frames;
}
