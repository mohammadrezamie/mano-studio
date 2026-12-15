// Physical instruction bit positions and reconstructed operand bits (RV32I v2.1).
import {decodeCpuWord} from "./cpu-disassembler-model.js";
const extract=(w,h,l)=>(w>>>l)&(2**(h-l+1)-1);
const binary=(v,n)=>v.toString(2).padStart(n,"0");
const sx=(v,n)=>(v<<(32-n))>>(32-n);
/** @typedef {[string,number,number]} Field */
/** @typedef {[number,number,number]} Segment */
/** @param {number} word @param {number} pc */
export function inspectCpuEncoding(word,pc=0){
 const decoded=decodeCpuWord(word,pc),format=decoded.format;
 /** @type {Field[]} */ let fields=[];
 /** @type {Segment[]} */ let segments=[];
 let width=0,kind="none";
 /** @type {Field} */ const op=["opcode",6,0];
 /** @type {Field} */ const rd=["rd",11,7];
 /** @type {Field} */ const f3=["funct3",14,12];
 /** @type {Field} */ const rs1=["rs1",19,15];
 /** @type {Field} */ const rs2=["rs2",24,20];
 switch(format){
  case "R":fields=[["funct7",31,25],rs2,rs1,f3,rd,op];break;
  case "I":
   if(decoded.funct7!==null){fields=[["funct7",31,25],["shamt",24,20],rs1,f3,rd,op];segments=[[24,20,0]];width=5;kind="shift";}
   else{fields=[["imm[11:0]",31,20],rs1,f3,rd,op];segments=[[31,20,0]];width=12;kind="signed";}
   break;
  case "S":fields=[["imm[11:5]",31,25],rs2,rs1,f3,["imm[4:0]",11,7],op];segments=[[31,25,5],[11,7,0]];width=12;kind="signed";break;
  case "B":fields=[["imm[12]",31,31],["imm[10:5]",30,25],rs2,rs1,f3,["imm[4:1]",11,8],["imm[11]",7,7],op];segments=[[31,31,12],[7,7,11],[30,25,5],[11,8,1]];width=13;kind="branch";break;
  case "U":fields=[["imm[31:12]",31,12],rd,op];segments=[[31,12,12]];width=32;kind="upper";break;
  case "J":fields=[["imm[20]",31,31],["imm[10:1]",30,21],["imm[11]",20,20],["imm[19:12]",19,12],rd,op];segments=[[31,31,20],[19,12,12],[20,20,11],[30,21,1]];width=21;kind="jump";break;
  case "CSR":fields=[["csr",31,20],(decoded.funct3??0)>=5?["zimm",19,15]:rs1,f3,rd,op];if((decoded.funct3??0)>=5){segments=[[19,15,0]];width=5;kind="zero";}break;
  case "SYSTEM":fields=[["system",31,20],rs1,f3,rd,op];break;
  case "FENCE":fields=[["fm",31,28],["pred",27,24],["succ",23,20],rs1,f3,rd,op];break;
  default:fields=[["unclassified",31,7],op];
 }
 const groups=fields.map(([name,hi,lo])=>{const value=extract(word,hi,lo);return {name,hi,lo,width:hi-lo+1,value,bits:binary(value,hi-lo+1)};});
 const mapping=Array.from({length:width},(_,i)=>({destination:width-1-i,source:/** @type {number|null} */(null),bit:0}));
 for(const [hi,lo,destination] of segments)for(let bit=lo;bit<=hi;bit++){const dest=destination+bit-lo;mapping[width-1-dest]={destination:dest,source:bit,bit:(word>>>bit)&1};}
 const bits=mapping.map(b=>b.bit).join(""),raw=width?parseInt(bits,2):null;
 const value=raw===null?null:kind==="signed"||kind==="branch"||kind==="jump"?sx(raw,width):raw>>>0;
 return {format,word,pc,groups,immediate:{kind,width,bits,mapping,raw,value,extended:value===null?null:value>>>0},assembly:decoded.assembly,reason:decoded.reason};
}
