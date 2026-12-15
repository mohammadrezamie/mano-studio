// Deterministic teaching bus: little-endian RAM/ROM and a generic GPIO peripheral.
// Explicit timer ticks and pending IRQ; no CPU interrupt delivery or electrical timing.
import {parseAddressMap,decodeAddress} from "./address-map-model.js";
import {createTimerSession} from "./timer-peripheral-model.js";
import {irqSnapshot,irqAccess} from "./level-irq-model.js";
export const busMapSource="ROM 0000 0100 R\nRAM 1000 0100 RW\nGPIO 2000 0010 RW\nTIMER 4000 0020 RW\nIRQ 5000 0020 RW";
export const busExample="R32 0000\nW32 1000 12345678\nR8 1001\nR16 1002\nW32 2008 0000000F\nW32 2004 000000A5\nR32 2000\nW8 0000 FF\nR32 3000";
export const sharedBusExample="W32 1000 12345678\nW32 2008 FF\nW32 2004 A5\nW32 4004 3\nW32 4008 2\nW32 4000 7\nT 5\nR32 400C\nT 1\nR32 4010\nW32 4010 1\nR32 1000\nR32 2000";
export const irqBusExample="W32 5000 F\nW32 4004 1\nW32 4000 7\nT 1\nR32 500C\nW32 5010 1\nR32 500C\nW32 4010 1\nW32 5010 1\nR32 5008";
const map=parseAddressMap(busMapSource,16);
export function parseBusProgram(source){
 if(typeof source!=="string"||source.length>8192)return {requests:[],error:0};
 const requests=[];let ticks=0;
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim().toUpperCase();if(!line)continue;
  const tick=/^T\s+([0-9]{1,4})$/.exec(line);
  if(tick){const count=Number(tick[1]);ticks+=count;if(requests.length>=256||count<1||count>4096||ticks>65536)return {requests:[],error:i+1};requests.push({operation:"T",size:0,address:null,value:null,count});continue;}
  const m=/^(R|W)(8|16|32)\s+([0-9A-F]{1,4})(?:\s+([0-9A-F]{1,8}))?$/.exec(line);
  if(!m||requests.length>=256)return {requests:[],error:i+1};
  const operation=m[1],size=Number(m[2])/8,address=parseInt(m[3],16),value=m[4]===undefined?null:parseInt(m[4],16);
  if(operation==="R"?value!==null:value===null||value>=2**(size*8))return {requests:[],error:i+1};
  requests.push({operation,size,address,value});
 }
 return {requests,error:requests.length?null:0};
}
// Incremental sessions allow a CPU to choose its next request from the previous result.
export function createBusSession(input,externalLevels=0){
 if(!Number.isInteger(input)||input<0||input>255)throw new RangeError("BUS_INPUT");
 if(!Number.isInteger(externalLevels)||externalLevels<0||externalLevels>7)throw new RangeError("BUS_IRQ_INPUT");
 let budget=0,commands=0;
 const timerSession=createTimerSession();let timer=timerSession.snapshot();
 let irqState={mask:0,active:0};
 const controller=()=>irqSnapshot(irqState,(externalLevels<<1)|Number(timer.irq));
 const rom=Uint8Array.from({length:256},(_,i)=>i),ram=new Uint8Array(256);let output=0,direction=0;
 const pins=()=>((output&direction)|(input&(255^direction)))&255;
 const read=(bytes,offset,size)=>Array.from(bytes.slice(offset,offset+size)).reduce((n,b,i)=>n+b*256**i,0);
 function step(r){
  if(commands>=256)throw new RangeError("BUS_INPUT");
  if(r?.operation==="T"){
   if(r.size!==0||r.address!==null||r.value!==null||!Number.isInteger(r.count)||r.count<1||r.count>4096||budget+r.count>65536)throw new RangeError("BUS_TICKS");
   budget+=r.count;
  }else if(!r||!["R","W"].includes(r.operation)||![1,2,4].includes(r.size)||!Number.isInteger(r.address)||r.address<0||r.address>65535||(r.operation==="R"?r.value!==null:!Number.isInteger(r.value)||r.value<0||r.value>=2**(r.size*8)))throw new RangeError("BUS_REQUEST");
  commands++;
  let tf;
  if(r.operation==="T")tf=timerSession.step({kind:"T",count:r.count});
  else if(r.size===4&&r.address>=0x4000&&r.address<0x4020&&r.address%4===0)tf=timerSession.step({kind:r.operation,address:r.address,value:r.value});
  if(r.operation==="T"){
   timer=tf.after;return {...r,status:"ok",device:"TIMER",offset:null,readValue:null,before:null,after:null,bytes:[],output,direction,pins:pins(),timer:{...timer},timerEvents:tf.events,controller:controller()};
  }
  const first=decodeAddress(map,r.address,r.operation);
  let status=first.status,device=first.device,offset=first.offset,readValue=null,before=null,after=null;
  const bytes=r.operation==="W"?Array.from({length:r.size},(_,i)=>Math.floor(r.value/256**i)%256):[];
  // A transfer must be aligned and fit entirely in the first region. No partial side effects.
  if(r.address%r.size!==0)status="unaligned";
  else if(r.address+r.size>65536)status="boundary";
  else if(first.status==="ok"&&Array.from({length:r.size},(_,i)=>decodeAddress(map,r.address+i,r.operation)).some(q=>q.status!=="ok"||q.device!==device))status="boundary";
  if(status==="ok"){
   if(device==="ROM"||device==="RAM"){
    const storage=device==="ROM"?rom:ram;
    before=read(storage,offset,r.size);
    if(r.operation==="W")storage.set(bytes,offset);
    after=read(storage,offset,r.size);
    if(r.operation==="R")readValue=after;
   }else if(device==="IRQ"){
    if(r.size!==4)status="device-width";
    else{
     const q=irqAccess(irqState,controller().levels,r.operation,offset,r.value);
     status=q.status;readValue=q.readValue;
     irqState={mask:q.after.mask,active:q.after.active};
     if(status==="ok"){
      const get=s=>offset===0?s.mask:offset===4?s.levels:offset===8?s.eligible:s.active;
      before=get(q.before);after=get(q.after);
     }
    }
   }else if(device==="TIMER"){
    if(r.size!==4)status="device-width";
    else{
     status=tf.status;timer=tf.after;readValue=tf.readValue;
     if(status==="readonly")status="device-readonly";
     if(status==="value")status="timer-value";
     if(status==="enabled")status="timer-enabled";
     if(status==="ok"){
      const get=s=>offset===0?s.control:offset===4?s.period:offset===8?s.divider:offset===12?s.counter:Number(s.pending);
      before=get(tf.before);after=get(tf.after);
     }
    }
   }else if(device==="GPIO"){
    // GPIO register accesses must be 32-bit; offsets 0=input/pins,4=output,8=direction.
    if(r.size!==4)status="device-width";
    else if(![0,4,8].includes(offset))status="reserved";
    else if(offset===0&&r.operation==="W")status="device-readonly";
    else if(r.operation==="W"&&r.value>255)status="device-value";
    else{
     const get=()=>offset===0?pins():offset===4?output:direction;
     before=get();
     if(r.operation==="W"){if(offset===4)output=r.value;else direction=r.value;}
     after=get();if(r.operation==="R")readValue=after;
    }
   }
  }
  return {...r,status,device,offset,readValue,before,after,bytes:r.operation==="R"&&readValue!==null?Array.from({length:r.size},(_,i)=>Math.floor(readValue/256**i)%256):bytes,output,direction,pins:pins(),timer:{...timer},timerEvents:0,controller:controller()};
 }
 const snapshot=()=>({ram:Array.from(ram),output,direction,pins:pins(),timer:{...timer},controller:controller()});
 return {step,snapshot};
}
export function runBus(requests,input,externalLevels=0){
 if(!Array.isArray(requests)||requests.length>256)throw new RangeError("BUS_INPUT");
 const session=createBusSession(input,externalLevels);
 const frames=requests.map(r=>session.step(r));
 return {frames,...session.snapshot()};
}
