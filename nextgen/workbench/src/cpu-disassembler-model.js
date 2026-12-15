import {rv32mNames} from "./rv32m-model.js";
// Lossless canonical disassembly for the bounded RV32I/Zicsr teaching assembler.
import {machineCsr,csrOps} from "./machine-csr-model.js";
import {assembleCpuWords} from "./cpu-assembler-model.js";
const sx=(n,b)=>(n<<(32-b))>>(32-b);
const reg=n=>"x"+n;
const hex=(n,d=8)=>(n>>>0).toString(16).toUpperCase().padStart(d,"0");
const mask=n=>["i","o","r","w"].filter((_,i)=>n&(8>>i)).join("");
/** @typedef {{pc:number,word:number,format:string,opcode:number,funct3:number|null,funct7:number|null,rd:number|null,rs1:number|null,rs2:number|null,immediate:number|null,target:number|null,assembly:string|null,reason:string|null,machineOnly:boolean}} DecodedWord */
/** @returns {DecodedWord} */
export function decodeCpuWord(word,pc=0){
 if(!Number.isInteger(word)||word<0||word>0xffffffff||!Number.isInteger(pc)||pc<0||pc>0xfffffffc||pc%4)throw new RangeError("DECODE_WORD");
 const opcode=word&127,rd=(word>>>7)&31,f3=(word>>>12)&7,r1=(word>>>15)&31,r2=(word>>>20)&31,f7=word>>>25,imm=sx(word>>>20,12);
 const row={pc,word,format:"?",opcode,funct3:null,funct7:null,rd:null,rs1:null,rs2:null,immediate:null,target:null,assembly:null,reason:"unsupported-encoding",machineOnly:false};
 const result=(format,assembly,fields={})=>({...row,format,assembly,reason:null,...fields});
 const i=(name,value=imm)=>result("I",name+" "+reg(rd)+", "+reg(r1)+", "+value,{rd,rs1:r1,funct3:f3,immediate:value});
 if(opcode===0x37||opcode===0x17)return result("U",(opcode===0x37?"lui":"auipc")+" "+reg(rd)+", 0x"+hex(word>>>12,5),{rd,immediate:word>>>12});
 if(opcode===0x13){
  const n=["addi","","slti","sltiu","xori","","ori","andi"][f3];
  if(n)return i(n);
  if(f3===1&&f7===0)return {...i("slli",r2),funct7:f7};
  if(f3===5&&(f7===0||f7===32))return {...i(f7===0?"srli":"srai",r2),funct7:f7};
 }
 if(opcode===0x33){
  const n=f7===1?rv32mNames[f3].toLowerCase():f7===0?["add","sll","slt","sltu","xor","srl","or","and"][f3]:f7===32?(f3===0?"sub":f3===5?"sra":""):"";
  if(n)return result("R",n+" "+[rd,r1,r2].map(reg).join(", "),{rd,rs1:r1,rs2:r2,funct3:f3,funct7:f7});
 }
 if(opcode===0x03||opcode===0x67){
  const n=opcode===3?["lb","lh","lw","","lbu","lhu"][f3]:f3===0?"jalr":"";
  if(n)return result("I",n+" "+reg(rd)+", "+imm+"("+reg(r1)+")",{rd,rs1:r1,funct3:f3,immediate:imm});
 }
 if(opcode===0x23&&f3<3){
  const offset=sx((f7<<5)|rd,12);
  return result("S",["sb","sh","sw"][f3]+" "+reg(r2)+", "+offset+"("+reg(r1)+")",{rs1:r1,rs2:r2,funct3:f3,immediate:offset});
 }
 if(opcode===0x63){
  const n=["beq","bne","","","blt","bge","bltu","bgeu"][f3];
  if(n){
   const offset=sx(((word>>>31)<<12)|(((word>>>7)&1)<<11)|(((word>>>25)&63)<<5)|(((word>>>8)&15)<<1),13);
   return result("B",offset%4?null:n+" "+reg(r1)+", "+reg(r2)+", "+offset,{rs1:r1,rs2:r2,funct3:f3,immediate:offset,target:(pc+offset)>>>0,reason:offset%4?"unaligned-direct-target":null});
  }
 }
 if(opcode===0x6f){
  const offset=sx(((word>>>31)<<20)|(((word>>>12)&255)<<12)|(((word>>>20)&1)<<11)|(((word>>>21)&1023)<<1),21);
  return result("J",offset%4?null:"jal "+reg(rd)+", "+offset,{rd,immediate:offset,target:(pc+offset)>>>0,reason:offset%4?"unaligned-direct-target":null});
 }
 if(opcode===0x0f&&f3===0){
  const pred=(word>>>24)&15,succ=(word>>>20)&15;
  const canonical=(word>>>28)===0&&rd===0&&r1===0&&pred!==0&&succ!==0;
  return result("FENCE",canonical?"fence "+mask(pred)+", "+mask(succ):null,{funct3:f3,reason:canonical?null:"noncanonical-fence"});
 }
 if(opcode===0x73){
  if(word===0x73||word===0x00100073||word===0x30200073)return result("SYSTEM",word===0x73?"ecall":word===0x00100073?"ebreak":"mret",{funct3:f3,machineOnly:word===0x30200073});
  const name=Object.keys(csrOps).find(k=>csrOps[k]===f3),csr=Object.keys(machineCsr).find(k=>machineCsr[k]===(word>>>20));
  if(name&&csr)return result("CSR",name.toLowerCase()+" "+reg(rd)+", "+csr+", "+(f3>=5?r1:reg(r1)),{rd,rs1:f3<5?r1:null,funct3:f3,immediate:f3>=5?r1:null,machineOnly:true});
 }
 return row;
}
/** @returns {{rows:DecodedWord[],source:string|null,roundtrip:boolean}} */
export function disassembleCpuWords(words){
 if(!Array.isArray(words)||words.length<1||words.length>128||Array.from(words).some(w=>!Number.isInteger(w)||w<0||w>0xffffffff))throw new RangeError("DECODE_IMAGE");
 const rows=words.map((w,i)=>decodeCpuWord(w,i*4));
 if(rows.some(r=>r.assembly===null))return {rows,source:null,roundtrip:false};
 const source=rows.map(r=>r.assembly).join("\n"),re=assembleCpuWords(source);
 const roundtrip=re.error===null&&re.words.length===words.length&&re.words.every((w,i)=>w===words[i]);
 return {rows,source:roundtrip?source:null,roundtrip};
}
