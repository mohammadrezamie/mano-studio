// Deterministic teaching bus: little-endian RAM/ROM and a generic GPIO peripheral.
// No CPU, electrical timing, interrupts, or physical device access.
import {parseAddressMap,decodeAddress} from "./address-map-model.js";
export const busMapSource="ROM 0000 0100 R\nRAM 1000 0100 RW\nGPIO 2000 0010 RW";
export const busExample="R32 0000\nW32 1000 12345678\nR8 1001\nR16 1002\nW32 2008 0000000F\nW32 2004 000000A5\nR32 2000\nW8 0000 FF\nR32 3000";
const map=parseAddressMap(busMapSource,16);
export function parseBusProgram(source){
 if(typeof source!=="string"||source.length>8192)return {requests:[],error:0};
 const requests=[];
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim().toUpperCase();if(!line)continue;
  const m=/^(R|W)(8|16|32)\s+([0-9A-F]{1,4})(?:\s+([0-9A-F]{1,8}))?$/.exec(line);
  if(!m||requests.length>=256)return {requests:[],error:i+1};
  const operation=m[1],size=Number(m[2])/8,address=parseInt(m[3],16),value=m[4]===undefined?null:parseInt(m[4],16);
  if(operation==="R"?value!==null:value===null||value>=2**(size*8))return {requests:[],error:i+1};
  requests.push({operation,size,address,value});
 }
 return {requests,error:requests.length?null:0};
}
export function runBus(requests,input){
 if(!Array.isArray(requests)||requests.length>256||!Number.isInteger(input)||input<0||input>255)throw new RangeError("BUS_INPUT");
 for(const r of requests)if(!r||!["R","W"].includes(r.operation)||![1,2,4].includes(r.size)||!Number.isInteger(r.address)||r.address<0||r.address>65535||(r.operation==="R"?r.value!==null:!Number.isInteger(r.value)||r.value<0||r.value>=2**(r.size*8)))throw new RangeError("BUS_REQUEST");
 const rom=Uint8Array.from({length:256},(_,i)=>i),ram=new Uint8Array(256);let output=0,direction=0;
 const frames=[];
 const pins=()=>((output&direction)|(input&(255^direction)))&255;
 const read=(bytes,offset,size)=>Array.from(bytes.slice(offset,offset+size)).reduce((n,b,i)=>n+b*256**i,0);
 for(const r of requests){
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
  frames.push({...r,status,device,offset,readValue,before,after,bytes:r.operation==="R"&&readValue!==null?Array.from({length:r.size},(_,i)=>Math.floor(readValue/256**i)%256):bytes,output,direction,pins:pins()});
 }
 return {frames,ram:Array.from(ram),output,direction,pins:pins()};
}
