// Four level-sensitive sources, fixed priority, non-nested service.
// IDs 1–4 (1 highest); ID 0 means no claim. No CPU exception delivery.
function valid(state,levels){
 if(!state||!Number.isInteger(state.mask)||state.mask<0||state.mask>15||!Number.isInteger(state.active)||state.active<0||state.active>4||!Number.isInteger(levels)||levels<0||levels>15)throw new RangeError("LEVEL_IRQ_STATE");
}
export function irqSnapshot(state,levels){
 valid(state,levels);
 const eligible=state.active===0?levels&state.mask:0;
 const winner=[1,2,3,4].find(id=>eligible&(1<<(id-1)))??0;
 return {mask:state.mask,active:state.active,levels,eligible,winner,irq:winner!==0};
}
export function irqAccess(state,levels,operation,offset,value){
 const before=irqSnapshot(state,levels);
 if(!["R","W"].includes(operation)||!Number.isInteger(offset)||offset<0||offset>=32||offset%4!==0||(operation==="R"?value!==null:!Number.isInteger(value)||value<0||value>0xffffffff))throw new RangeError("LEVEL_IRQ_REQUEST");
 let mask=state.mask,active=state.active,status="ok",readValue=null;
 if(![0,4,8,12,16,20].includes(offset))status="reserved";
 else if(operation==="R"){
  if(offset===16)status="irq-writeonly";
  else if(offset===12){readValue=before.winner;if(readValue!==0)active=readValue;}
  else readValue=offset===0?mask:offset===4?levels:offset===8?before.eligible:active;
 }else if(offset===0){
  if(value>15)status="irq-value";else mask=value;
 }else if(offset===16){
  if(active===0||value!==active)status="irq-completion";else active=0;
 }else status="device-readonly";
 return {status,readValue,before,after:irqSnapshot({mask,active},levels)};
}
