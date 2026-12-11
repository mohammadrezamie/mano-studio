use mano_core::virtual_memory::{self,Policy,Request,Error};
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum Input{Read{address:u16},Write{address:u16,value:u16}}
#[tauri::command]
pub fn trace_virtual_memory(policy:String,tlb_size:u8,requests:Vec<Input>)->Result<Value,&'static str>{
 let mode=match policy.as_str(){"fifo"=>Policy::Fifo,"lru"=>Policy::Lru,_=>return Err("VM_CONFIG")};
 if requests.len()>256{return Err("VM_LIMIT");}
 let requests:Vec<_>=requests.into_iter().map(|r|match r{Input::Read{address}=>Request::Read(address),Input::Write{address,value}=>Request::Write(address,value)}).collect();
 let frames=virtual_memory::trace(mode,tlb_size,&requests).map_err(|e|match e{Error::Config=>"VM_CONFIG",Error::Address=>"VM_ADDRESS",Error::Limit=>"VM_LIMIT"})?;
 let frames:Vec<_>=frames.iter().map(|f|json!({
 "address":f.address,"vpn":f.vpn,"offset":f.offset,"physical":f.physical,"frame":f.frame,"hit":f.hit,"fault":f.fault,"value":f.value,"write":f.write,"evicted":f.evicted,"written_back":f.written_back,
 "pages":f.pages.iter().map(|p|json!({"frame":p.frame,"dirty":p.dirty,"loaded":p.loaded,"used":p.used})).collect::<Vec<_>>(),
 "owners":f.owners,"tlb":f.tlb,"ram":f.ram,
 "totals":{"accesses":f.totals.accesses,"hits":f.totals.hits,"faults":f.totals.faults,"page_ins":f.totals.page_ins,"page_outs":f.totals.page_outs}
 })).collect();
 Ok(json!({"policy":policy,"tlb_size":tlb_size,"frames":frames}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_vm_evicts_dirty_page_and_reloads_actual_word(){
 let t=trace_virtual_memory("fifo".into(),2,vec![Input::Write{address:0,value:0xcafe},Input::Read{address:16},Input::Read{address:32},Input::Read{address:48},Input::Read{address:64},Input::Read{address:0}]).unwrap();
 assert_eq!(t["frames"][4]["evicted"],0);assert_eq!(t["frames"][4]["written_back"],true);assert_eq!(t["frames"][5]["value"],0xcafe);
 assert_eq!(trace_virtual_memory("lru".into(),3,vec![]).err(),Some("VM_CONFIG"));
 }
}
