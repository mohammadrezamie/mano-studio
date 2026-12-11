use mano_core::multiprocessor as mp;
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request{master:u8,address:u16,write:Option<u16>}
#[tauri::command]
pub fn trace_fabric(fabric:String,policy:String,requests:Vec<Request>)->Result<Value,&'static str>{
 let kind=match fabric.as_str(){"bus"=>mp::Fabric::Bus,"crossbar"=>mp::Fabric::Crossbar,_=>return Err("MP_CONFIG")};
 let p=match policy.as_str(){"fixed"=>mp::Policy::Fixed,"rotating"=>mp::Policy::Rotating,_=>return Err("MP_CONFIG")};
 if requests.len()>128{return Err("MP_LIMIT");}
 let r:Vec<_>=requests.into_iter().map(|r|mp::Request{master:r.master,address:r.address,write:r.write}).collect();
 let t=mp::fabric(kind,p,&r)?;
 Ok(json!({"frames":t.cycles.iter().map(|c|json!({"pending":c.pending,"waiting":c.waiting,"priority":c.priority,"transfers":c.transfers.iter().map(|t|json!({"master":t.request.master,"bank":t.bank,"address":t.request.address,"write":t.request.write,"old":t.old,"value":t.value})).collect::<Vec<_>>()})).collect::<Vec<_>>(),"ram":t.ram.to_vec(),"served":t.served,"waited":t.waited}))
}
#[tauri::command]
pub fn trace_synchronization(locked:bool,repeats:u8,initial:u16,schedule:Vec<u8>)->Result<Value,&'static str>{
 let t=mp::synchronize(locked,repeats,initial,&schedule)?;
 Ok(json!({"frames":t.frames.iter().map(|f|json!({"processor":f.processor,"event":format!("{:?}",f.event),"shared":f.shared,"owner":f.owner,"workers":f.workers.iter().map(|w|json!({"phase":format!("{:?}",w.phase),"local":w.local,"remaining":w.remaining})).collect::<Vec<_>>()})).collect::<Vec<_>>(),"final_value":t.final_value,"expected":t.expected,"complete":t.complete}))
}
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum Access{Read{cpu:u8,address:u8},Write{cpu:u8,address:u8,value:u16},Evict{cpu:u8}}
#[tauri::command]
pub fn trace_coherence(accesses:Vec<Access>)->Result<Value,&'static str>{
 if accesses.len()>256{return Err("MP_LIMIT");}
 let a:Vec<_>=accesses.into_iter().map(|a|match a{Access::Read{cpu,address}=>mp::Access::Read{cpu,address},Access::Write{cpu,address,value}=>mp::Access::Write{cpu,address,value},Access::Evict{cpu}=>mp::Access::Evict{cpu}}).collect();
 let t=mp::coherence(&a)?;
 Ok(json!({"frames":t.iter().map(|f|json!({"bus":format!("{:?}",f.bus),"value":f.value,"lines":f.lines.iter().map(|l|json!({"state":format!("{:?}",l.state),"address":l.address,"value":l.value})).collect::<Vec<_>>(),"ram":f.ram,"writebacks":f.writebacks,"invalidated":f.invalidated})).collect::<Vec<_>>()}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn native_multiprocessor(){
 let f=trace_fabric("crossbar".into(),"rotating".into(),vec![Request{master:0,address:0,write:Some(7)},Request{master:1,address:16,write:Some(9)}]).unwrap();
 assert_eq!(f["frames"][0]["transfers"].as_array().unwrap().len(),2);
 let t=trace_synchronization(false,1,0,vec![0,1,0,1,0,1]).unwrap();assert_eq!(t["final_value"],1);assert_eq!(t["expected"],2);
 let c=trace_coherence(vec![Access::Write{cpu:0,address:0,value:7},Access::Read{cpu:1,address:0}]).unwrap();assert_eq!(c["frames"][1]["value"],7);assert_eq!(c["frames"][1]["lines"][0]["state"],"Shared");
 }
}
