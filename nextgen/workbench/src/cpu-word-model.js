// Bounded RV32I subset, separate instruction image and functional shared data bus.
import {createBusSession} from "./mmio-bus-model.js";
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
export function createCpuWordSession(words,input=0,externalLevels=0){
 if(!Array.isArray(words)||words.length<1||words.length>128||Array.from(words).some(w=>!Number.isInteger(w)||w<0||w>0xffffffff))throw new RangeError("CPU_IMAGE");
 const image=words.slice(),bus=createBusSession(input,externalLevels),regs=new Uint32Array(32);
 let pc=0,retired=0,status="ready";
 const snapshot=()=>({pc,retired,status,registers:Array.from(regs),bus:bus.snapshot()});
 function step(){
  if(status!=="ready")return null;
  const before=pc,word=image[pc/4],op=word&127,rd=(word>>>7)&31,f3=(word>>>12)&7,r1=(word>>>15)&31,r2=(word>>>20)&31,f7=word>>>25,a=regs[r1],b=regs[r2];
  let next=u(pc+4),value=null,write=null,access=null,mnemonic="?",fault=null;
  const put=v=>{value=u(v);write=rd;};
  const branch=delta=>{next=u(pc+delta);if(next%4)fault="instruction-alignment";};
  if(op===0x37){mnemonic="LUI";put(word&0xfffff000);}
  else if(op===0x13&&f3===0){mnemonic="ADDI";put(a+sx(word>>>20,12));}
  else if(op===0x33){
   if(f3===0&&f7===0){mnemonic="ADD";put(a+b);}
   else if(f3===0&&f7===32){mnemonic="SUB";put(a-b);}
   else if(f7===0&&[4,6,7].includes(f3)){mnemonic=f3===4?"XOR":f3===6?"OR":"AND";put(f3===4?a^b:f3===6?a|b:a&b);}
   else fault="unsupported-instruction";
  }else if(op===0x63&&(f3===0||f3===1)){
   mnemonic=f3===0?"BEQ":"BNE";
   const imm=sx(((word>>>31)<<12)|(((word>>>7)&1)<<11)|(((word>>>25)&63)<<5)|(((word>>>8)&15)<<1),13);
   if((a===b)===(f3===0))branch(imm);
  }else if(op===0x6f){
   mnemonic="JAL";put(pc+4);
   branch(sx(((word>>>31)<<20)|(((word>>>12)&255)<<12)|(((word>>>20)&1)<<11)|(((word>>>21)&1023)<<1),21));
  }else if(op===0x67&&f3===0){
   mnemonic="JALR";put(pc+4);next=u((a+sx(word>>>20,12))&~1);if(next%4)fault="instruction-alignment";
  }else if((op===0x03||op===0x23)&&f3===2){
   const load=op===0x03;
   mnemonic=load?"LW":"SW";
   const address=u(a+sx(load?word>>>20:((word>>>25)<<5)|((word>>>7)&31),12));
   if(address>0xffff)fault="data-address-range";
   else{
    access=bus.step({operation:load?"R":"W",size:4,address,value:load?null:b});
    if(access.status!=="ok")fault="data-access";
    else if(load)put(access.readValue);
   }
  }else fault="unsupported-instruction";
  if(fault){status=fault;return {pc:before,word,mnemonic,write:null,value:null,access,tick:null,after:snapshot()};}
  if(write!==null&&write!==0)regs[write]=value;
  pc=next;retired++;
  const tick=bus.step({operation:"T",size:0,address:null,value:null,count:1});
  if(pc===image.length*4)status="image-end";
  else if(pc>=image.length*4)status="instruction-address-range";
  else if(retired===128)status="step-limit";
  return {pc:before,word,mnemonic,write:write===0?null:write,value:write===0?null:value,access,tick,after:snapshot()};
 }
 return {step,snapshot};
}
export function runCpuWords(words,input=0,externalLevels=0){
 const cpu=createCpuWordSession(words,input,externalLevels),frames=[];
 let frame;
 while((frame=cpu.step())!==null)frames.push(frame);
 return {frames,...cpu.snapshot()};
}
