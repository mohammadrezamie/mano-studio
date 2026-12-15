// Bounded RV32I subset, separate instruction image and functional shared data bus.
import {createBusSession} from "./mmio-bus-model.js";
import {createMachineState,csrOps} from "./machine-csr-model.js";
import {executeRv32m,rv32mNames} from "./rv32m-model.js";
export const cpuWordExample="000010B7\n02A00113\n0020A023\n0000A183\n00310463\n06300213\n000022B7\n0FF00313\n0062A423\n0032A223\n0002A383";
export function parseCpuWords(source){
 if(typeof source!=="string"||source.length>4096)return {words:[],error:0};
 const words=[];
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim();
  if(!line)continue;
  if(!/^[0-9a-fA-F]{8}$/.test(line)||words.length>=128)return {words:[],error:i+1};
  words.push(parseInt(line,16));
 }
 return {words,error:words.length?null:0};
}
const u=n=>n>>>0;
const sx=(n,b)=>(n<<(32-b))>>(32-b);
export function createCpuWordSession(words,input=0,externalLevels=0,machineMode=false){
 if(typeof machineMode!=="boolean")throw new RangeError("CPU_MODE");
 if(!Array.isArray(words)||words.length<1||words.length>128||Array.from(words).some(w=>!Number.isInteger(w)||w<0||w>0xffffffff))throw new RangeError("CPU_IMAGE");
 const image=words.slice(),bus=createBusSession(input,externalLevels),regs=new Uint32Array(32);
 let pc=0,retired=0,status="ready",events=0;
 const machine=machineMode?createMachineState():null;
 const irq=()=>bus.snapshot().controller.irq;
 const snapshot=()=>({pc,retired,status,registers:Array.from(regs),bus:bus.snapshot(),...(machine?{machine:machine.snapshot(irq()),events}:{})});
 function trap(before,word,mnemonic,cause,mtval,access){
  pc=machine.enter(before,cause,mtval);
  if(pc>=image.length*4)status="trap-vector-range";
  else if(events===128)status="step-limit";
  return {pc:before,word,mnemonic,write:null,value:null,access,tick:null,trap:{cause:u(cause),mtval:u(mtval)},after:snapshot()};
 }
 function step(){
  if(status!=="ready")return null;
  events++;
  if(machine?.pending(irq()))return trap(pc,null,"IRQ",0x8000000b,0,null);
  const before=pc,word=image[pc/4],op=word&127,rd=(word>>>7)&31,f3=(word>>>12)&7,r1=(word>>>15)&31,r2=(word>>>20)&31,f7=word>>>25,a=regs[r1],b=regs[r2];
  let next=u(pc+4),value=null,write=null,access=null,mnemonic="?",fault=null,faultAddress=0;
  const put=v=>{value=u(v);write=rd;};
  const branch=delta=>{next=u(pc+delta);if(next%4)fault="instruction-alignment";};
  if(op===0x37||op===0x17){mnemonic=op===0x37?"LUI":"AUIPC";put((word&0xfffff000)+(op===0x17?pc:0));}
  else if(op===0x13){
   const imm=sx(word>>>20,12);
   switch(f3){
    case 0:mnemonic="ADDI";put(a+imm);break;
    case 2:mnemonic="SLTI";put(Number((a|0)<imm));break;
    case 3:mnemonic="SLTIU";put(Number(a<u(imm)));break;
    case 4:mnemonic="XORI";put(a^imm);break;
    case 6:mnemonic="ORI";put(a|imm);break;
    case 7:mnemonic="ANDI";put(a&imm);break;
    case 1:if(f7===0){mnemonic="SLLI";put(a<<r2);}else fault="unsupported-instruction";break;
    case 5:if(f7===0||f7===32){mnemonic=f7===0?"SRLI":"SRAI";put(f7===0?a>>>r2:a>>r2);}else fault="unsupported-instruction";break;
   }
  }else if(op===0x33){
   if(f7===1){mnemonic=rv32mNames[f3];put(executeRv32m(f3,a,b));}
   else if(f7===0){
    mnemonic=["ADD","SLL","SLT","SLTU","XOR","SRL","OR","AND"][f3];
    switch(f3){
     case 0:put(a+b);break;case 1:put(a<<(b&31));break;
     case 2:put(Number((a|0)<(b|0)));break;case 3:put(Number(a<b));break;
     case 4:put(a^b);break;case 5:put(a>>>(b&31));break;
     case 6:put(a|b);break;case 7:put(a&b);break;
    }
   }else if(f7===32&&(f3===0||f3===5)){mnemonic=f3===0?"SUB":"SRA";put(f3===0?a-b:a>>(b&31));}
   else fault="unsupported-instruction";
  }else if(op===0x63&&[0,1,4,5,6,7].includes(f3)){
   mnemonic=["BEQ","BNE","","","BLT","BGE","BLTU","BGEU"][f3];
   const imm=sx(((word>>>31)<<12)|(((word>>>7)&1)<<11)|(((word>>>25)&63)<<5)|(((word>>>8)&15)<<1),13);
   const taken=[a===b,a!==b,false,false,(a|0)<(b|0),(a|0)>=(b|0),a<b,a>=b][f3];
   if(taken)branch(imm);
  }else if(op===0x6f){
   mnemonic="JAL";put(pc+4);
   branch(sx(((word>>>31)<<20)|(((word>>>12)&255)<<12)|(((word>>>20)&1)<<11)|(((word>>>21)&1023)<<1),21));
  }else if(op===0x67&&f3===0){
   mnemonic="JALR";put(pc+4);next=u((a+sx(word>>>20,12))&~1);if(next%4)fault="instruction-alignment";
  }else if((op===0x03&&[0,1,2,4,5].includes(f3))||(op===0x23&&[0,1,2].includes(f3))){
   const load=op===0x03,size=2**(f3&3);
   mnemonic=load?["LB","LH","LW","","LBU","LHU"][f3]:["SB","SH","SW"][f3];
   const address=u(a+sx(load?word>>>20:((word>>>25)<<5)|((word>>>7)&31),12));
   faultAddress=address;
   if(address>0xffff)fault="data-address-range";
   else{
    access=bus.step({operation:load?"R":"W",size,address,value:load?null:b%2**(size*8)});
    if(access.status!=="ok")fault="data-access";
    else if(load)put(f3===0||f3===1?sx(access.readValue,size*8):access.readValue);
   }
  }else if(op===0x0f&&f3===0){
   // The synchronous single-hart bus completes all requests in program order.
   // Conservative FENCE includes reserved fm/pred/succ/rs1/rd configurations.
   mnemonic="FENCE";
  }else if(word===0x00000073||word===0x00100073){
   mnemonic=word===0x73?"ECALL":"EBREAK";
   fault=word===0x73?"environment-call":"breakpoint";
  }else if(machine&&word===0x30200073){
   mnemonic="MRET";next=machine.leave();
  }else if(machine&&op===0x73&&[1,2,3,5,6,7].includes(f3)){
   mnemonic=Object.keys(csrOps).find(k=>csrOps[k]===f3);
   const old=machine.access(word>>>20,f3,f3>=5?r1:a,r1,irq());
   if(old===null)fault="unsupported-instruction";else put(old);
  }else fault="unsupported-instruction";
  if(fault){
   if(machine){
    const store=op===0x23,misaligned=access?.status==="unaligned";
    const cause=fault==="environment-call"?11:fault==="breakpoint"?3:fault==="instruction-alignment"?0:fault==="unsupported-instruction"?2:misaligned?(store?6:4):(store?7:5);
    const mtval=cause===2?word:cause===0?next:cause===3?before:cause===11?0:faultAddress;
    return trap(before,word,mnemonic,cause,mtval,access);
   }
   status=fault;return {pc:before,word,mnemonic,write:null,value:null,access,tick:null,after:snapshot()};
  }
  if(write!==null&&write!==0)regs[write]=value;
  pc=next;retired++;
  const tick=bus.step({operation:"T",size:0,address:null,value:null,count:1});
  if(pc===image.length*4)status="image-end";
  else if(pc>=image.length*4)status="instruction-address-range";
  else if((machine?events:retired)===128)status="step-limit";
  return {pc:before,word,mnemonic,write:write===0?null:write,value:write===0?null:value,access,tick,after:snapshot()};
 }
 return {step,snapshot};
}
export function runCpuWords(words,input=0,externalLevels=0,machineMode=false){
 const cpu=createCpuWordSession(words,input,externalLevels,machineMode),frames=[];
 let frame;
 while((frame=cpu.step())!==null)frames.push(frame);
 return {frames,...cpu.snapshot()};
}
