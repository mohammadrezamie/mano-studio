// RV32I v2.1 educational subset. Separate immutable instruction image,
// 16-bit teaching data bus, no privilege, traps, CSR or real CPU timing.
import {createBusSession} from "./mmio-bus-model.js";
export const rvExample="000010B7\n02A00113\n0020A023\n0000A183\n00118213\n000022B7\n0FF00313\n0062A423\n0042A223\n0002A383";
const u=n=>n>>>0;
const sx=(n,b)=>n<<(32-b)>>(32-b);
export function parseRvWords(source){
 if(typeof source!=="string"||source.length>4096)return {words:[],error:0};
 const words=[];
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim();
  if(!line)continue;
  if(!/^[a-fA-F0-9]{8}$/.test(line)||words.length>=128)return {words:[],error:i+1};
  words.push(parseInt(line,16));
 }
 return {words,error:words.length?null:0};
}
export function decodeRv(w){
 if(!Number.isInteger(w)||w<0||w>0xffffffff)return null;
 const op=w&127,rd=(w>>>7)&31,f=(w>>>12)&7,rs1=(w>>>15)&31,rs2=(w>>>20)&31,f7=w>>>25;
 const i=sx(w>>>20,12),s=sx(((w>>>25)<<5)|rd,12);
 const b=sx(((w>>>31)<<12)|(((w>>>7)&1)<<11)|(((w>>>25)&63)<<5)|(((w>>>8)&15)<<1),13);
 const j=sx(((w>>>31)<<20)|(((w>>>12)&255)<<12)|(((w>>>20)&1)<<11)|(((w>>>21)&1023)<<1),21);
 const d=(name,imm=0)=>({name,rd,rs1,rs2,imm});
 if(op===0x37)return d("LUI",u(w&0xfffff000));
 if(op===0x17)return d("AUIPC",u(w&0xfffff000));
 if(op===0x13){
  const names={0:"ADDI",2:"SLTI",3:"SLTIU",4:"XORI",6:"ORI",7:"ANDI"};
  if(names[f])return d(names[f],i);
  if(f===1&&f7===0)return d("SLLI",rs2);
  if(f===5&&(f7===0||f7===32))return d(f7===0?"SRLI":"SRAI",rs2);
 }
 if(op===0x33){
  const names=["ADD","SLL","SLT","SLTU","XOR","SRL","OR","AND"];
  if(f7===0)return d(names[f]);
  if(f7===32&&(f===0||f===5))return d(f===0?"SUB":"SRA");
 }
 if(op===3){const names={0:"LB",1:"LH",2:"LW",4:"LBU",5:"LHU"};if(names[f])return d(names[f],i);}
 if(op===0x23){const names=["SB","SH","SW"];if(f<3)return d(names[f],s);}
 if(op===0x63){const names={0:"BEQ",1:"BNE",4:"BLT",5:"BGE",6:"BLTU",7:"BGEU"};if(names[f])return d(names[f],b);}
 if(op===0x6f)return d("JAL",j);
 if(op===0x67&&f===0)return d("JALR",i);
 return null;
}
export function runRv(words,input=0x5a,externalLevels=0,maxSteps=128){
 if(!Array.isArray(words)||!words.length||words.length>128||words.some(w=>!Number.isInteger(w)||w<0||w>0xffffffff)||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>128)throw new RangeError("RV_INPUT");
 const image=[...words],bus=createBusSession(input,externalLevels),regs=new Uint32Array(32),frames=[];
 let pc=0,status="step-limit";
 for(let step=0;step<maxSteps;step++){
  if(pc===image.length*4){status="image-end";break;}
  if(pc%4||pc/4>=image.length){status="fetch-fault";break;}
  const word=image[pc/4],d=decodeRv(word),oldPc=pc,before=Array.from(regs);
  let next=u(pc+4),value=null,transfer=null,fault=null,clock=null;
  if(!d)fault="unsupported";
  else{
   const a=regs[d.rs1],b=regs[d.rs2],i=d.imm,n=d.name;
   switch(n){
    case "LUI":value=i;break;
    case "AUIPC":value=pc+i;break;
    case "ADD":value=a+b;break;case "ADDI":value=a+i;break;case "SUB":value=a-b;break;
    case "AND":value=a&b;break;case "ANDI":value=a&i;break;case "OR":value=a|b;break;case "ORI":value=a|i;break;case "XOR":value=a^b;break;case "XORI":value=a^i;break;
    case "SLT":value=Number((a|0)<(b|0));break;case "SLTI":value=Number((a|0)<i);break;
    case "SLTU":value=Number(a<b);break;case "SLTIU":value=Number(a<u(i));break;
    case "SLL":value=a<<(b&31);break;case "SLLI":value=a<<i;break;
    case "SRL":value=a>>>(b&31);break;case "SRLI":value=a>>>i;break;
    case "SRA":value=a>>(b&31);break;case "SRAI":value=a>>i;break;
    case "JAL":value=next;next=u(pc+i);break;
    case "JALR":value=next;next=u((a+i)&~1);break;
    case "BEQ":case "BNE":case "BLT":case "BGE":case "BLTU":case "BGEU":{
     const take=n==="BEQ"?a===b:n==="BNE"?a!==b:n==="BLT"?(a|0)<(b|0):n==="BGE"?(a|0)>=(b|0):n==="BLTU"?a<b:a>=b;
     if(take)next=u(pc+i);break;
    }
    default:{
     const size=({LB:1,LBU:1,LH:2,LHU:2,LW:4,SB:1,SH:2,SW:4})[n],address=u(a+i),store=n[0]==="S";
     if(address>65535||address+size>65536)fault="data-range";
     else if(address%size)fault="data-alignment";
     else{
      transfer=bus.step({operation:store?"W":"R",size,address,value:store?b%2**(size*8):null});
      if(transfer.status!=="ok")fault="data-access";
      else if(!store)value=n==="LB"?sx(transfer.readValue,8):n==="LH"?sx(transfer.readValue,16):transfer.readValue;
     }
    }
   }
   if(!fault&&next%4)fault="instruction-alignment";
   if(!fault){if(value!==null&&d.rd!==0)regs[d.rd]=u(value);pc=next;clock=bus.step({operation:"T",size:0,address:null,value:null,count:1});}
  }
  frames.push({pc:oldPc,word,name:d?.name??"?",decoded:d,before,after:Array.from(regs),nextPc:pc,transfer,clock,fault,bus:bus.snapshot()});
  if(fault){status=fault;break;}
  if(pc===image.length*4){status="image-end";break;}
 }
 return {frames,status,pc,registers:Array.from(regs),bus:bus.snapshot()};
}
