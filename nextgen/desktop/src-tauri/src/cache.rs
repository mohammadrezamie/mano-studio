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

// CPU replay is separate from the legacy zero-initialized 10-bit cache lab.
#[derive(Clone,Copy,serde::Deserialize)]
#[serde(rename_all="snake_case")]
pub enum ReplayKind{Fetch,Read,Write}
#[derive(Clone,Copy,serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReplayInput{clock:u16,kind:ReplayKind,address:u16,word:u16}
#[tauri::command]
pub fn trace_cpu_cache(ways:u8,replacement:String,policy:String,image:Vec<(u16,u16)>,events:Vec<ReplayInput>,clocks:u16)->Result<Value,&'static str>{
 use mano_core::cpu_cache::{self,Access,Kind,Error as E};
 let r=match replacement.as_str(){"lru"=>Replacement::Lru,"fifo"=>Replacement::Fifo,_=>return Err("CACHE_CONFIG")};
 let w=match policy.as_str(){"back"=>WritePolicy::Back,"through"=>WritePolicy::Through,_=>return Err("CACHE_CONFIG")};
 if events.len()>4096||image.len()>4096{return Err("CACHE_REPLAY_LIMIT");}
 let access:Vec<_>=events.into_iter().map(|e|Access{clock:e.clock,kind:match e.kind{ReplayKind::Fetch=>Kind::Fetch,ReplayKind::Read=>Kind::Read,ReplayKind::Write=>Kind::Write},address:e.address,word:e.word}).collect();
 let trace=cpu_cache::replay(Config{ways,replacement:r,policy:w},&image,&access,clocks).map_err(|e|match e{E::Limit=>"CACHE_REPLAY_LIMIT",E::Image=>"CACHE_REPLAY_IMAGE",E::Event=>"CACHE_REPLAY_EVENT",E::WordMismatch(_)=>"CACHE_REPLAY_WORD",E::Divergence=>"CACHE_REPLAY_DIVERGENCE",E::Cache(Error::Config)=>"CACHE_CONFIG",E::Cache(Error::Address)=>"CACHE_ADDRESS",E::Cache(Error::Limit)=>"CACHE_LIMIT"})?;
 let mut frames=Vec::with_capacity(access.len());
 for (event,frame) in access.iter().zip(&trace.frames){
  let (set,way)=match (frame.set,frame.way){(Some(s),Some(w))=>(s,w),_=>return Err("CACHE_REPLAY_DIVERGENCE")};
  let line=&frame.lines[usize::from(set)*usize::from(ways)+usize::from(way)];
  frames.push(json!({"clock":event.clock,"kind":match event.kind{Kind::Fetch=>"fetch",Kind::Read=>"read",Kind::Write=>"write"},"address":event.address,"word":event.word,"value":frame.value,"hit":frame.hit,"tag":frame.tag,"set":set,"offset":frame.offset,"way":way,"evicted_block":frame.evicted_block,"written_back":frame.written_back,"ram_reads":frame.ram_reads,"ram_writes":frame.ram_writes,"line":{"data":line.data,"dirty":line.dirty},"totals":{"hits":frame.totals.hits,"misses":frame.totals.misses,"reads":frame.totals.reads,"writes":frame.totals.writes}}));
 }
 Ok(json!({"ways":ways,"replacement":replacement,"policy":policy,"through_clock":clocks,"frames":frames}))
}
#[cfg(test)]
mod replay_tests{
 use super::*;
 #[test]
 fn replay_reply_keeps_fetch_identity_full_address_and_seeded_word(){
  let v=trace_cpu_cache(1,"lru".into(),"back".into(),vec![(0xfff,0x7001)],vec![ReplayInput{clock:2,kind:ReplayKind::Fetch,address:0xfff,word:0x7001}],4).unwrap();
  assert_eq!(v["through_clock"],4);assert_eq!(v["frames"][0]["kind"],"fetch");assert_eq!(v["frames"][0]["address"],4095);assert_eq!(v["frames"][0]["value"],0x7001);assert_eq!(v["frames"][0]["line"]["data"][3],0x7001);assert_eq!(v["frames"][0]["ram_reads"],4);assert_eq!(v["frames"][0]["tag"],127);
  assert_eq!(trace_cpu_cache(1,"lru".into(),"back".into(),vec![],vec![ReplayInput{clock:2,kind:ReplayKind::Fetch,address:0xfff,word:0x7001}],4).err(),Some("CACHE_REPLAY_WORD"));
 }
}
