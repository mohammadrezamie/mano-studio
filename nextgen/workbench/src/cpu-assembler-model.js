import {rv32mNames} from "./rv32m-model.js";
import {machineCsr,csrOps} from "./machine-csr-model.js";
// Fixed-width RV32I teaching assembler. No pseudo-ops, directives or relocations.
export const cpuAsmExample="lui x1, 1\naddi x2, x0, 42\nsw x2, 0(x1)\nlw x3, 0(x1)\nbeq x2, x3, gpio\naddi x4, x0, 99\ngpio: lui x5, 2\naddi x6, x0, 255\nsw x6, 8(x5)\nsw x3, 4(x5)\nlw x7, 0(x5)";
export const cpuAsmTimerExample="lui x1, 4\naddi x2, x0, 1\nsw x2, 4(x1)\naddi x3, x0, 7\nsw x3, 0(x1)\nlui x4, 5\nsw x2, 0(x4)\nlw x5, 16(x1)\nlw x6, 12(x4)\nsw x2, 16(x1)\nsw x6, 16(x4)";
const abi="zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6".split(" ");
const labelPattern=/^[A-Za-z_][A-Za-z0-9_]*$/;
/** @returns {never} */
const fail=code=>{throw new Error(code);};
function reg(s){
 const t=s.toLowerCase(),m=/^x(0|[1-9]|[12][0-9]|3[01])$/.exec(t),n=m?Number(m[1]):t==="fp"?8:abi.indexOf(t);
 if(n<0)fail("register");return n;
}
function number(s){
 if(!/^[+-]?(?:[0-9]+|0[xX][0-9a-fA-F]+)$/.test(s))fail("immediate");
 const negative=s.startsWith("-"),n=Number(s.replace(/^[+-]/,""))*(negative?-1:1);
 if(!Number.isSafeInteger(n))fail("range");return n;
}
function bounded(n,min,max){if(n<min||n>max)fail("range");return n;}
function target(s,labels,pc,min,max){
 const delta=labelPattern.test(s)?(labels.has(s)?labels.get(s)-pc:fail("undefined-label")):number(s);
 bounded(delta,min,max);if(delta%4!==0)fail("alignment");return delta;
}
function operands(s,n){const p=s.split(",").map(x=>x.trim());if(p.length!==n||p.some(x=>!x))fail("operands");return p;}
function mem(s){const m=/^([+-]?(?:[0-9]+|0[xX][0-9a-fA-F]+))\s*\(\s*([A-Za-z0-9]+)\s*\)$/.exec(s);if(!m)fail("operands");return [bounded(number(m[1]),-2048,2047),reg(m[2])];}
/** @returns {number} */
function encode(text,labels,pc){
 const m=/^([A-Za-z]+)(?:\s+(.+))?$/.exec(text);
 if(!m)fail("syntax");
 const op=m[1].toUpperCase(),s=m[2]??"";
 if(op==="ECALL"||op==="EBREAK"||op==="MRET"){if(s)fail("operands");return op==="ECALL"?0x73:op==="EBREAK"?0x00100073:0x30200073;}
 if(Object.hasOwn(csrOps,op)){
  const [d,c,a]=operands(s,3),name=c.toLowerCase(),address=Object.hasOwn(machineCsr,name)?machineCsr[name]:bounded(number(c),0,4095);
  if(!Object.values(machineCsr).includes(address))fail("csr");
  const source=csrOps[op]>=5?bounded(number(a),0,31):reg(a);
  return ((address<<20)|(source<<15)|(csrOps[op]<<12)|(reg(d)<<7)|0x73)>>>0;
 }
 if(op==="FENCE"){
  if(!s)return 0x0ff0000f;
  const [pred,succ]=operands(s,2);
  const mask=t=>{const q=t.toLowerCase();if(!/^[iorw]{1,4}$/.test(q)||new Set(q).size!==q.length)fail("operands");return [...q].reduce((n,c)=>n|({i:8,o:4,r:2,w:1}[c]),0);};
  return (mask(pred)<<24)|(mask(succ)<<20)|0x0f;
 }
 if(!s)fail("operands");
 if(op==="LUI"||op==="AUIPC"){const [d,i]=operands(s,2);return ((bounded(number(i),0,0xfffff)<<12)|(reg(d)<<7)|(op==="LUI"?0x37:0x17))>>>0;}
 const immediates={ADDI:0,SLTI:2,SLTIU:3,XORI:4,ORI:6,ANDI:7};
 if(Object.hasOwn(immediates,op)){const [d,a,i]=operands(s,3);return ((bounded(number(i),-2048,2047)<<20)|(reg(a)<<15)|(immediates[op]<<12)|(reg(d)<<7)|0x13)>>>0;}
 if(["SLLI","SRLI","SRAI"].includes(op)){
  const [d,a,i]=operands(s,3);return (((op==="SRAI"?32:0)<<25)|(bounded(number(i),0,31)<<20)|(reg(a)<<15)|((op==="SLLI"?1:5)<<12)|(reg(d)<<7)|0x13)>>>0;
 }
 if(rv32mNames.includes(op)){
  const [d,a,b]=operands(s,3);return ((1<<25)|(reg(b)<<20)|(reg(a)<<15)|(rv32mNames.indexOf(op)<<12)|(reg(d)<<7)|0x33)>>>0;
 }
 const registers={ADD:0,SUB:0,SLL:1,SLT:2,SLTU:3,XOR:4,SRL:5,SRA:5,OR:6,AND:7};
 if(Object.hasOwn(registers,op)){
  const [d,a,b]=operands(s,3),f3=registers[op];
  return (((op==="SUB"||op==="SRA"?32:0)<<25)|(reg(b)<<20)|(reg(a)<<15)|(f3<<12)|(reg(d)<<7)|0x33)>>>0;
 }
 const loads={LB:0,LH:1,LW:2,LBU:4,LHU:5},stores={SB:0,SH:1,SW:2};
 if(Object.hasOwn(loads,op)||Object.hasOwn(stores,op)||op==="JALR"){
  const [r,addr]=operands(s,2),[i,a]=mem(addr),b=reg(r),imm=i&4095;
  if(Object.hasOwn(stores,op))return (((imm>>>5)<<25)|(b<<20)|(a<<15)|(stores[op]<<12)|((imm&31)<<7)|0x23)>>>0;
  return ((imm<<20)|(a<<15)|((op==="JALR"?0:loads[op])<<12)|(b<<7)|(op==="JALR"?0x67:3))>>>0;
 }
 const branches={BEQ:0,BNE:1,BLT:4,BGE:5,BLTU:6,BGEU:7};
 if(Object.hasOwn(branches,op)){
  const [a,b,t]=operands(s,3),i=target(t,labels,pc,-4096,4094)&8191;
  return (((i>>>12)<<31)|(((i>>>5)&63)<<25)|(reg(b)<<20)|(reg(a)<<15)|(branches[op]<<12)|(((i>>>1)&15)<<8)|(((i>>>11)&1)<<7)|0x63)>>>0;
 }
 if(op==="JAL"){
  const [d,t]=operands(s,2),i=target(t,labels,pc,-1048576,1048574)&0x1fffff;
  return (((i>>>20)<<31)|(((i>>>1)&1023)<<21)|(((i>>>11)&1)<<20)|(((i>>>12)&255)<<12)|(reg(d)<<7)|0x6f)>>>0;
 }
 return fail("unsupported");
}
/** @typedef {{line:number,pc:number,source:string,word:number}} ListingRow */
/** @returns {{words:number[],listing:ListingRow[],error:{line:number,code:string}|null}} */
export function assembleCpuWords(source){
 const failure=(line,code)=>({words:[],listing:[],error:{line,code}});
 if(typeof source!=="string"||source.length>4096)return failure(0,"source-limit");
 const labels=new Map(),rows=[];
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  let line=raw.split("#")[0].trim();
  if(!line)continue;
  const m=/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);
  if(m){if(labels.has(m[1]))return failure(i+1,"duplicate-label");labels.set(m[1],rows.length*4);line=m[2].trim();}
  if(!line)continue;
  if(rows.length>=128)return failure(i+1,"image-limit");
  rows.push({line:i+1,pc:rows.length*4,source:line});
 }
 if(!rows.length)return failure(0,"empty");
 const listing=[];
 for(const row of rows){
  try{listing.push({...row,word:encode(row.source,labels,row.pc)});}
  catch(e){return failure(row.line,e.message);}
 }
 return {words:listing.map(r=>r.word),listing,error:null};
}
