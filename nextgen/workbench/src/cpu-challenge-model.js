// Guided experiments use actual bounded CPU execution, not simulated answer buttons.
import {assembleCpuWords} from "./cpu-assembler-model.js";
import {runCpuWords} from "./cpu-word-model.js";
export const cpuChallenges=Object.freeze([
 {id:"arithmetic",title:"Signed arithmetic",titleFa:"حساب علامت‌دار",goal:"Calculate -7 × 3 in x3 and its signed quotient and remainder in x4 and x5.",goalFa:"حاصل ضرب ۷- در ۳ را در x3 و خارج قسمت و باقی‌مانده علامت‌دار را در x4 و x5 قرار دهید.",starter:"addi x1,x0,-7\naddi x2,x0,3\n# Write three arithmetic instructions",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["register",3,0xffffffeb],["register",4,0xfffffffe],["register",5,0xffffffff]]}]},
 {id:"loop",title:"Counted sum",titleFa:"جمع با حلقه",goal:"Sum 1 through 5 in x3. Finish with x1=0.",goalFa:"اعداد ۱ تا ۵ را در x3 جمع کنید و در پایان x1 صفر باشد.",starter:"addi x1,x0,5\naddi x3,x0,0\n# Add a loop",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["register",3,15],["register",1,0]]}]},
 {id:"memory",title:"Little-endian RAM",titleFa:"حافظه کوچک‌انتها",goal:"Store 0x12345678 at RAM 0x1000 and load byte 0x56 into x3.",goalFa:"عدد 0x12345678 را در آدرس 0x1000 ذخیره کنید و بایت 0x56 را در x3 بخوانید.",starter:"lui x1,1\nlui x2,0x12345\naddi x2,x2,0x678\n# Store the word, then load one byte",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["ram",0,0x78],["ram",1,0x56],["ram",2,0x34],["ram",3,0x12],["register",3,0x56]]}]},
 {id:"gpio",title:"GPIO mirror",titleFa:"بازتاب ورودی GPIO",goal:"Read input pins at 0x2000, invert the low eight bits into x3. Leave the direction unchanged.",goalFa:"پایه‌های ورودی 0x2000 را بخوانید، هشت بیت پایین را معکوس کنید و در x3 قرار دهید. جهت پایه‌ها تغییر نکند.",starter:"lui x1,2\n# Read the input, invert and mask",machineMode:false,cases:[0,0x55,0xa5,0xff].map(input=>({input,externalLevels:0,checks:[["register",3,input^255],["direction",0,0]]}))},
 {id:"trap",title:"Environment call handler",titleFa:"روال فراخوانی محیط",goal:"Handle ECALL, advance mepc by four, return, and reach x5=42.",goalFa:"ECALL را مدیریت کنید، mepc را چهار واحد افزایش دهید، بازگردید و x5 را برابر ۴۲ کنید.",starter:"addi x1,x0,20\ncsrrw x0,mtvec,x1\necall\naddi x5,x0,42\njal x0,done\n# Handler starts here\ndone:",machineMode:true,cases:[{input:0,externalLevels:0,checks:[["register",5,42],["csr","mcause",11],["csr","mepc",12]]}]}
]);
export function evaluateCpuChallenge(id,source){
 const challenge=cpuChallenges.find(c=>c.id===id);
 if(!challenge)throw new RangeError("CPU_CHALLENGE");
 const compiled=assembleCpuWords(source);
 if(compiled.error)return {passed:false,error:compiled.error,cases:[]};
 const cases=challenge.cases.map(test=>{
  const result=runCpuWords(compiled.words,test.input,test.externalLevels,challenge.machineMode);
  const checks=test.checks.map(([kind,address,expected])=>{
   const actual=kind==="register"?result.registers[Number(address)]:kind==="ram"?result.bus.ram[Number(address)]:kind==="csr"?result.machine?.[String(address)]:result.bus.direction;
   return {kind,address,expected,actual:actual??null,passed:actual===expected};
  });
  return {input:test.input,externalLevels:test.externalLevels,status:result.status,retired:result.retired,checks,passed:result.status==="image-end"&&checks.every(c=>c.passed)};
 });
 return {passed:cases.every(c=>c.passed),error:null,cases};
}
