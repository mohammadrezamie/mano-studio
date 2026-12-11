use mano_core::memory::{self,Config,Request,Error};
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum Input{Read{address:u16,enabled:bool},Write{address:u16,value:u32,enabled:bool}}
#[tauri::command]
pub fn trace_memory(address_bits:u8,chip_bits:u8,banks:u8,lanes:u8,interleaved:bool,requests:Vec<Input>)->Result<Value,&'static str>{
 if requests.len()>256{return Err("MEMORY_LIMIT");}
 let requests:Vec<_>=requests.into_iter().map(|r|match r{Input::Read{address,enabled}=>Request::Read{address,enabled},Input::Write{address,value,enabled}=>Request::Write{address,value,enabled}}).collect();
 let t=memory::trace(Config{address_bits,chip_bits,banks,lanes,interleaved},&requests).map_err(|e|match e{Error::Config=>"MEMORY_CONFIG",Error::Address=>"MEMORY_ADDRESS",Error::Word=>"MEMORY_WORD",Error::Limit=>"MEMORY_LIMIT"})?;
 let frames:Vec<_>=t.frames.iter().map(|f|json!({"bank":f.selection.bank,"local":f.selection.local,"cs_n":f.selection.cs_n,"pieces":f.pieces,"value":f.value,"before":f.before,"after":f.after})).collect();
 Ok(json!({"depth":t.depth,"width":t.width,"size":t.size,"frames":frames}))
}
#[tauri::command]
pub fn search_cam(words:[Option<u8>;8],key:u8,mask:u8)->Value{
 let r=memory::cam(words,key,mask);
 json!({"comparisons":r.comparisons,"matches":r.matches,"first":r.first})
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_memory_selects_physical_chips_and_cam_mask(){
  let t=trace_memory(4,8,2,2,true,vec![Input::Write{address:3,value:0xabcd,enabled:true},Input::Read{address:3,enabled:false},Input::Read{address:3,enabled:true}]).unwrap();
  assert_eq!(t["frames"][0]["bank"],1);assert_eq!(t["frames"][0]["local"],1);assert_eq!(t["frames"][0]["pieces"],json!([205,171]));
  assert!(t["frames"][1]["value"].is_null());assert_eq!(t["frames"][2]["value"],0xabcd);
  let t=search_cam([Some(0xa1),Some(0xb1),None,Some(0xaf),None,None,None,None],0xa0,0xf0);
  assert_eq!(t["matches"],json!([0,3]));assert_eq!(t["first"],0);
 }
}
