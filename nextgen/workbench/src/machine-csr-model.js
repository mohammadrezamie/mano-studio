// Restricted M-only teaching state. No privilege transitions or vectored mode.
export const machineCsr=Object.freeze({mstatus:0x300,mie:0x304,mtvec:0x305,mscratch:0x340,mepc:0x341,mcause:0x342,mtval:0x343,mip:0x344});
export const csrOps=Object.freeze({CSRRW:1,CSRRS:2,CSRRC:3,CSRRWI:5,CSRRSI:6,CSRRCI:7});
const u=n=>n>>>0;
export function createMachineState(){
 let mstatus=0x1800,mie=0,mtvec=0,mscratch=0,mepc=0,mcause=0,mtval=0;
 const snapshot=irq=>({mstatus,mie,mtvec,mscratch,mepc,mcause,mtval,mip:irq?0x800:0});
 function access(address,f3,source,sourceField,irq){
  const name=Object.keys(machineCsr).find(k=>machineCsr[k]===address);
  if(!name||![1,2,3,5,6,7].includes(f3))return null;
  const old=snapshot(irq)[name],kind=f3&3;
  if(kind===1||sourceField!==0){
   const value=u(kind===1?source:kind===2?old|source:old&~source);
   switch(name){
    case "mstatus":mstatus=0x1800|(value&0x88);break;
    case "mie":mie=value&0x800;break;
    case "mtvec":mtvec=u(value&~3);break;
    case "mscratch":mscratch=value;break;
    case "mepc":mepc=u(value&~3);break;
    case "mcause":mcause=value;break;
    case "mtval":mtval=value;break;
    case "mip":break; // MEIP is controlled by the external controller.
   }
  }
  return old;
 }
 function enter(pc,cause,value){
  mepc=u(pc&~3);mcause=u(cause);mtval=u(value);
  mstatus=0x1800|((mstatus&8)?128:0);
  return mtvec;
 }
 function leave(){mstatus=0x1880|((mstatus&128)?8:0);return mepc;}
 return {snapshot,access,enter,leave,pending:irq=>Boolean(irq&&(mstatus&8)&&(mie&0x800))};
}
