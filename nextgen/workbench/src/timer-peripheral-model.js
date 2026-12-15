// Generic memory-mapped teaching timer; explicit clock ticks, no wall-clock or CPU IRQ delivery.
import {parseAddressMap,decodeAddress} from "./address-map-model.js";
export const timerExample="W 4004 0003\nW 4008 0002\nW 4000 0007\nT 5\nT 1\nR 4010\nW 4010 1\nT 6\nR 400C";
const map=parseAddressMap("TIMER 4000 0020 RW",16);
export function parseTimerProgram(source){
 if(typeof source!=="string"||source.length>8192)return {requests:[],error:0};
 const requests=[];let total=0;
 for(const [i,raw] of source.split(/\r?\n/).entries()){
  const line=raw.split("#")[0].trim().toUpperCase();if(!line)continue;
  const tick=/^T\s+([0-9]{1,4})$/.exec(line),access=/^(R|W)\s+([0-9A-F]{1,4})(?:\s+([0-9A-F]{1,8}))?$/.exec(line);
  if(requests.length>=256)return {requests:[],error:i+1};
  if(tick){const count=Number(tick[1]);total+=count;if(count<1||count>4096||total>65536)return {requests:[],error:i+1};requests.push({kind:"T",count});}
  else if(access&&(access[1]==="R"?access[3]===undefined:access[3]!==undefined))requests.push({kind:access[1],address:parseInt(access[2],16),value:access[3]===undefined?null:parseInt(access[3],16)});
  else return {requests:[],error:i+1};
 }
 return {requests,error:requests.length?null:0};
}
// Each session owns its state. Invalid host requests are rejected before consuming budget.
export function createTimerSession(){
 let budget=0,commands=0;
 let control=0,period=4,divider=1,counter=0,phase=0,pending=false,cycles=0;
 const snapshot=()=>({control,period,divider,counter,phase,pending,irq:pending&&Boolean(control&4),cycles});
 function step(request){
  if(commands>=256)throw new RangeError("TIMER_LIMIT");
  if(!request||!["T","R","W"].includes(request.kind))throw new RangeError("TIMER_REQUEST");
  if(request.kind==="T"){
   if(!Number.isInteger(request.count)||request.count<1||request.count>4096||budget+request.count>65536)throw new RangeError("TIMER_TICKS");
   budget+=request.count;
  }else if(!Number.isInteger(request.address)||request.address<0||request.address>65535||(request.kind==="R"?request.value!==null:!Number.isInteger(request.value)||request.value<0||request.value>0xffffffff))throw new RangeError("TIMER_REQUEST");
  commands++;
  const before=snapshot();let status="ok",readValue=null,events=0;
  if(request.kind==="T"){
   for(let i=0;i<request.count;i++){
    cycles++;if(!(control&1))continue;
    if(++phase<divider)continue;
    phase=0;counter++;
    if(counter===period){events++;pending=true;counter=0;if(!(control&2))control&=~1;}
   }
  }else{
   const q=decodeAddress(map,request.address,request.kind),offset=q.offset,v=request.value;
   status=q.status;
   if(request.address%4)status="unaligned";
   else if(status==="ok"){
    if(![0,4,8,12,16].includes(offset))status="reserved";
    else if(request.kind==="R")readValue=offset===0?control:offset===4?period:offset===8?divider:offset===12?counter:Number(pending);
    else if(offset===12)status="readonly";
    else if(offset===0){
     if(v>7)status="value";
     else control=v;
    }else if(offset===16){
     if(v>1)status="value";
     else if(v===1)pending=false;
    }else if(control&1)status="enabled";
    else if(v<1||v>(offset===4?65535:256))status="value";
    else{if(offset===4)period=v;else divider=v;counter=0;phase=0;}
   }
  }
  return {request:{...request},before,after:snapshot(),status,readValue,events};
 }
 return {step,snapshot};
}
export function runTimer(requests){
 if(!Array.isArray(requests)||requests.length>256)throw new RangeError("TIMER_LIMIT");
 const session=createTimerSession();
 const frames=requests.map(r=>session.step(r));
 return {frames,final:session.snapshot()};
}
