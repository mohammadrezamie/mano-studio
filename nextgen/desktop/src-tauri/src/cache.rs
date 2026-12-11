//! Bounded IPC for the independent Chapter 12 teaching model.
use mano_core::cache::{self,Config,Replacement,WritePolicy,Request,Error};
use serde_json::{json,Value};
#[derive(serde::Deserialize)]
#[serde(tag="kind",rename_all="snake_case",deny_unknown_fields)]
pub enum Input{Read{address:u16},Write{address:u16,value:u16},Flush}
#[tauri::command]
pub fn trace_cache(ways:u8,replacement:String,policy:String,requests:Vec<Input>)->Result<Value,&'static str>{
 let replacement=match replacement.as_str(){"lru"=>Replacement::Lru,"fifo"=>Replacement::Fifo,_=>return Err("CACHE_CONFIG")};
 let policy=match policy.as_str(){"back"=>WritePolicy::Back,"through"=>WritePolicy::Through,_=>return Err("CACHE_CONFIG")};
 if requests.len()>cache::MAX_REQUESTS{return Err("CACHE_LIMIT");}
 let requests:Vec<_>=requests.into_iter().map(|r|match r{Input::Read{address}=>Request::Read(address),Input::Write{address,value}=>Request::Write(address,value),Input::Flush=>Request::Flush}).collect();
 let trace=cache::trace(Config{ways,replacement,policy},&requests).map_err(|e|match e{Error::Config=>"CACHE_CONFIG",Error::Address=>"CACHE_ADDRESS",Error::Limit=>"CACHE_LIMIT"})?;
 let frames:Vec<_>=trace.frames.iter().map(|f|json!({
  "kind":match f.request{Request::Read(_)=>"read",Request::Write(_,_)=>"write",Request::Flush=>"flush"},
  "address":f.address,"tag":f.tag,"set":f.set,"offset":f.offset,"way":f.way,"hit":f.hit,"value":f.value,
  "evicted_block":f.evicted_block,"written_back":f.written_back,"ram_reads":f.ram_reads,"ram_writes":f.ram_writes,
  "lines":f.lines.iter().map(|l|json!({"tag":l.tag,"data":l.data,"dirty":l.dirty,"inserted":l.inserted,"used":l.used})).collect::<Vec<_>>(),
  "totals":{"hits":f.totals.hits,"misses":f.totals.misses,"reads":f.totals.reads,"writes":f.totals.writes}
 })).collect();
 Ok(json!({"ways":ways,"replacement":match replacement{Replacement::Lru=>"lru",Replacement::Fifo=>"fifo"},"policy":match policy{WritePolicy::Back=>"back",WritePolicy::Through=>"through"},"frames":frames,"ram":trace.ram}))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn native_cache_dirty_eviction_and_flush_are_real_ram_writes(){
  let v=trace_cache(1,"lru".into(),"back".into(),vec![Input::Write{address:0,value:0x1234},Input::Read{address:32},Input::Write{address:33,value:0xabcd},Input::Flush]).unwrap();
  assert_eq!(v["frames"][1]["ram_writes"],4);assert_eq!(v["frames"][1]["evicted_block"],0);
  assert_eq!(v["frames"][3]["ram_writes"],4);assert_eq!(v["ram"][0],0x1234);assert_eq!(v["ram"][33],0xabcd);
  assert_eq!(trace_cache(3,"lru".into(),"back".into(),vec![]).err(),Some("CACHE_CONFIG"));
 }
}
