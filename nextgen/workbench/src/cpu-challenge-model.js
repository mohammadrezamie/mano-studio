// Guided experiments use actual bounded CPU execution, not simulated answer buttons.
import {assembleCpuWords} from "./cpu-assembler-model.js";
import {runCpuWords} from "./cpu-word-model.js";
/** @typedef {"register"|"ram"|"csr"|"direction"|"timer"|"controller"|"instruction"|"access"} ChallengeCheckKind */
/** @typedef {[ChallengeCheckKind,string|number,number]} ChallengeCheck */
/** @typedef {{input:number,externalLevels:number,checks:ChallengeCheck[]}} ChallengeCase */
/** @typedef {{id:string,title:string,titleFa:string,goal:string,goalFa:string,starter:string,machineMode:boolean,cases:ChallengeCase[]}} CpuChallenge */
/** @type {ReadonlyArray<CpuChallenge>} */
export const cpuChallenges=Object.freeze(/** @type {CpuChallenge[]} */ ([
 {id:"arithmetic",title:"Signed arithmetic",titleFa:"حساب علامت‌دار",goal:"Calculate -7 × 3 in x3 and its signed quotient and remainder in x4 and x5.",goalFa:"حاصل ضرب ۷- در ۳ را در x3 و خارج قسمت و باقی‌مانده علامت‌دار را در x4 و x5 قرار دهید.",starter:"addi x1,x0,-7\naddi x2,x0,3\n# Write three arithmetic instructions",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["register",3,0xffffffeb],["register",4,0xfffffffe],["register",5,0xffffffff]]}]},
 {id:"loop",title:"Counted sum",titleFa:"جمع با حلقه",goal:"Sum 1 through 5 in x3. Finish with x1=0.",goalFa:"اعداد ۱ تا ۵ را در x3 جمع کنید و در پایان x1 صفر باشد.",starter:"addi x1,x0,5\naddi x3,x0,0\n# Add a loop",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["register",3,15],["register",1,0]]}]},
 {id:"memory",title:"Little-endian RAM",titleFa:"حافظه کوچک‌انتها",goal:"Store 0x12345678 at RAM 0x1000 and load byte 0x56 into x3.",goalFa:"عدد 0x12345678 را در آدرس 0x1000 ذخیره کنید و بایت 0x56 را در x3 بخوانید.",starter:"lui x1,1\nlui x2,0x12345\naddi x2,x2,0x678\n# Store the word, then load one byte",machineMode:false,cases:[{input:0,externalLevels:0,checks:[["ram",0,0x78],["ram",1,0x56],["ram",2,0x34],["ram",3,0x12],["register",3,0x56]]}]},
 {id:"gpio",title:"GPIO mirror",titleFa:"بازتاب ورودی GPIO",goal:"Read input pins at 0x2000, invert the low eight bits into x3. Leave the direction unchanged.",goalFa:"پایه‌های ورودی 0x2000 را بخوانید، هشت بیت پایین را معکوس کنید و در x3 قرار دهید. جهت پایه‌ها تغییر نکند.",starter:"lui x1,2\n# Read the input, invert and mask",machineMode:false,cases:[0,0x55,0xa5,0xff].map(input=>({input,externalLevels:0,checks:[["register",3,input^255],["direction",0,0]]}))},
 {id:"trap",title:"Environment call handler",titleFa:"روال فراخوانی محیط",goal:"Handle ECALL, advance mepc by four, return, and reach x5=42.",goalFa:"ECALL را مدیریت کنید، mepc را چهار واحد افزایش دهید، بازگردید و x5 را برابر ۴۲ کنید.",starter:"addi x1,x0,20\ncsrrw x0,mtvec,x1\necall\naddi x5,x0,42\njal x0,done\n# Handler starts here\ndone:",machineMode:true,cases:[{input:0,externalLevels:0,checks:[["register",5,42],["csr","mcause",11],["csr","mepc",12]]}]},
{"id":"signed-load","title":"Signed and unsigned load","titleFa":"خواندن علامت‌دار و بدون علامت","goal":"Store byte 0x80 at 0x1001; read it with LB into x3 and LBU into x4.","goalFa":"بایت 0x80 را در 0x1001 ذخیره کنید و با LB در x3 و با LBU در x4 بخوانید.","starter":"lui x1,1\naddi x2,x0,128\n# Store and load","machineMode":false,"cases":[{"input":0,"externalLevels":0,"checks":[["ram",1,128],["register",3,4294967168],["register",4,128],["access","W8:1001",1],["instruction","LB",1],["instruction","LBU",1]]}]},
{"id":"subroutine","title":"Call and return","titleFa":"فراخوانی و بازگشت زیرروال","goal":"Call the product routine using JAL and return with JALR. Compute 6 × 7 in a0 and preserve ra=12.","goalFa":"زیرروال ضرب را با JAL فراخوانی کنید و با JALR بازگردید. حاصل ۶ در ۷ در a0 و ra برابر ۱۲ باشد.","starter":"addi a0,x0,6\naddi a1,x0,7\njal ra,product\njal x0,done\nproduct:\n# Compute and return\ndone:","machineMode":false,"cases":[{"input":0,"externalLevels":0,"checks":[["register",10,42],["register",1,12],["instruction","JAL",1],["instruction","JALR",1]]}]},
{"id":"popcount","title":"GPIO population count","titleFa":"شمارش بیت‌های ورودی","goal":"Count set bits in GPIO input in x3, without modifying pin direction.","goalFa":"تعداد بیت‌های یک ورودی GPIO را در x3 قرار دهید؛ جهت پایه‌ها تغییر نکند.","starter":"lui x1,2\nlw x2,0(x1)\n# Count bits in x2","machineMode":false,"cases":[{"input":0,"externalLevels":0,"checks":[["register",3,0],["direction",0,0],["access","R32:2000",1]]},{"input":1,"externalLevels":0,"checks":[["register",3,1],["direction",0,0],["access","R32:2000",1]]},{"input":85,"externalLevels":0,"checks":[["register",3,4],["direction",0,0],["access","R32:2000",1]]},{"input":167,"externalLevels":0,"checks":[["register",3,5],["direction",0,0],["access","R32:2000",1]]},{"input":255,"externalLevels":0,"checks":[["register",3,8],["direction",0,0],["access","R32:2000",1]]}]},
{"id":"timer","title":"One-shot timer polling","titleFa":"پایش تایمر تک‌مرحله‌ای","goal":"Set timer period to 3, enable one-shot mode, poll pending until x3=1, then clear pending using W1C.","goalFa":"دوره تایمر را ۳ کنید، حالت تک‌مرحله‌ای را فعال کنید، تا رسیدن x3 به ۱ وضعیت انتظار را بخوانید و سپس آن را پاک کنید.","starter":"lui x1,4\naddi x2,x0,3\nsw x2,4(x1)\n# Enable, poll and clear","machineMode":false,"cases":[{"input":0,"externalLevels":0,"checks":[["register",3,1],["timer","period",3],["timer","pending",0],["timer","control",0],["access","W32:4000",1],["access","R32:4010=1",1],["access","W32:4010=1",1]]}]},
{"id":"irq-claim","title":"External IRQ claim and completion","titleFa":"دریافت و پایان وقفه خارجی","goal":"Enable external IRQ IDs 2–4 (mask 14), read the winning ID into x3, then complete that ID. Active service must be zero.","goalFa":"وقفه‌های خارجی ۲ تا ۴ را با ماسک ۱۴ فعال کنید، شناسه برنده را در x3 بخوانید و همان شناسه را پایان دهید. سرویس فعال باید صفر باشد.","starter":"lui x1,5\naddi x2,x0,14\nsw x2,0(x1)\n# Claim and complete","machineMode":false,"cases":[{"input":0,"externalLevels":1,"checks":[["register",3,2],["controller","mask",14],["controller","active",0],["controller","winner",2],["access","R32:500C=2",1],["access","W32:5010=2",1]]},{"input":0,"externalLevels":2,"checks":[["register",3,3],["controller","mask",14],["controller","active",0],["controller","winner",3],["access","R32:500C=3",1],["access","W32:5010=3",1]]},{"input":0,"externalLevels":4,"checks":[["register",3,4],["controller","mask",14],["controller","active",0],["controller","winner",4],["access","R32:500C=4",1],["access","W32:5010=4",1]]},{"input":0,"externalLevels":7,"checks":[["register",3,2],["controller","mask",14],["controller","active",0],["controller","winner",2],["access","R32:500C=2",1],["access","W32:5010=2",1]]}]}
]));
export function evaluateCpuChallenge(id,source){
 const challenge=cpuChallenges.find(c=>c.id===id);
 if(!challenge)throw new RangeError("CPU_CHALLENGE");
 const compiled=assembleCpuWords(source);
 if(compiled.error)return {passed:false,error:compiled.error,cases:[]};
 const cases=challenge.cases.map(test=>{
  const result=runCpuWords(compiled.words,test.input,test.externalLevels,challenge.machineMode);
  const checks=test.checks.map(([kind,address,expected])=>{
   /** @type {number|null|undefined} */
   let actual;
   if(kind==="register")actual=result.registers[Number(address)];
   else if(kind==="ram")actual=result.bus.ram[Number(address)];
   else if(kind==="csr")actual=result.machine?.[String(address)];
   else if(kind==="direction")actual=result.bus.direction;
   else if(kind==="timer")actual=Number(result.bus.timer[String(address)]);
   else if(kind==="controller")actual=Number(result.bus.controller[String(address)]);
   else if(kind==="instruction")actual=Number(result.frames.some(f=>f.mnemonic===address&&f.tick!==null));
   else if(kind==="access")actual=Number(result.frames.some(f=>{
    const a=f.access;if(!a||a.status!=="ok")return false;
    const key=a.operation+(a.size*8)+":"+a.address.toString(16).toUpperCase();
    return key===address||key+"="+(a.operation==="R"?a.readValue:a.value)===address;
   }));
   else actual=null;
   return {kind,address,expected,actual:typeof actual==="number"&&Number.isFinite(actual)?actual:null,passed:actual===expected};
  });
  return {input:test.input,externalLevels:test.externalLevels,status:result.status,retired:result.retired,checks,passed:result.status==="image-end"&&checks.every(c=>c.passed)};
 });
 return {passed:cases.every(c=>c.passed),error:null,cases};
}
