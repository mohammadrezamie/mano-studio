//! Bounded IPC for the independent Chapter 12 teaching model.
use mano_core::cache::{self,Config,Replacement,WritePolicy,Request,Error};
use serde_json::{json,Value};
use mano_core::cpu_cache::{self,Event,Kind};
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

#[derive(serde::Deserialize)]
#[serde(rename_all="snake_case")]
enum CpuEventKind{Fetch,Read,Write}
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CpuEvent{clock:u16,kind:CpuEventKind,address:u16,word:u16}
#[tauri::command]
pub fn replay_cpu_cache(ways:u8,replacement:String,policy:String,image:Vec<(u16,u16)>,events:Vec<CpuEvent>)->Result<Value,&'static str>{
 let replacement=match replacement.as_str(){"lru"=>Replacement::Lru,"fifo"=>Replacement::Fifo,_=>return Err("CACHE_CONFIG")};
 let policy=match policy.as_str(){"back"=>WritePolicy::Back,"through"=>WritePolicy::Through,_=>return Err("CACHE_CONFIG")};
 if image.len()>4096||events.len()>cpu_cache::MAX_EVENTS{return Err("CPU_CACHE_LIMIT");}
 let events:Vec<Event>=events.into_iter().map(|e|Event{clock:e.clock,kind:match e.kind{CpuEventKind::Fetch=>Kind::Fetch,CpuEventKind::Read=>Kind::Read,CpuEventKind::Write=>Kind::Write},address:e.address,word:e.word}).collect();
 let trace=cpu_cache::replay(Config{ways,replacement,policy},&image,&events).map_err(|e|match e{
  cpu_cache::Error::Image=>"CPU_CACHE_IMAGE",cpu_cache::Error::Event=>"CPU_CACHE_EVENT",cpu_cache::Error::Value=>"CPU_CACHE_VALUE",cpu_cache::Error::Cache(_)=>"CACHE_CONFIG"
 })?;
 // One accessed line and optional evicted dirty line cross IPC; no full snapshots.
 let frames:Vec<_>=trace.frames.iter().zip(events).enumerate().map(|(i,(f,e))|{
  let slot=usize::from(f.set.expect("CPU access has set"))*usize::from(ways)+usize::from(f.way.expect("CPU access has way"));
  let writeback_words=if f.written_back{Some(trace.frames[i-1].lines[slot].data)}else{None};
  json!({
  "clock":e.clock,"kind":match e.kind{Kind::Fetch=>"fetch",Kind::Read=>"read",Kind::Write=>"write"},
  "address":e.address,"word":f.value,"hit":f.hit,"tag":f.tag,"set":f.set,"offset":f.offset,"way":f.way,
  "line_words":f.lines[slot].data,"writeback_words":writeback_words,
  "evicted_block":f.evicted_block,"written_back":f.written_back,"ram_reads":f.ram_reads,"ram_writes":f.ram_writes,
  "totals":{"hits":f.totals.hits,"misses":f.totals.misses,"reads":f.totals.reads,"writes":f.totals.writes}
 })}).collect();
 Ok(json!({"ways":ways,"replacement":match replacement{Replacement::Lru=>"lru",Replacement::Fifo=>"fifo"},"policy":match policy{WritePolicy::Back=>"back",WritePolicy::Through=>"through"},"frames":frames}))
}

#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 fn cpu_cache_ipc_is_compact_and_bound_to_recorded_words(){
  let events=vec![CpuEvent{clock:2,kind:CpuEventKind::Fetch,address:4095,word:0x7001},CpuEvent{clock:4,kind:CpuEventKind::Write,address:4095,word:0xcafe},CpuEvent{clock:5,kind:CpuEventKind::Read,address:4095,word:0xcafe}];
  let v=replay_cpu_cache(1,"lru".into(),"back".into(),vec![(4095,0x7001)],events).unwrap();
  assert_eq!(v["frames"][0]["clock"],2);assert_eq!(v["frames"][0]["tag"],127);assert_eq!(v["frames"][0]["set"],7);assert_eq!(v["frames"][0]["offset"],3);
  assert_eq!(v["frames"][2]["word"],0xcafe);assert_eq!(v["frames"][2]["totals"]["hits"],2);assert!(v.get("ram").is_none());assert!(v["frames"][0].get("lines").is_none());
  assert_eq!(replay_cpu_cache(1,"lru".into(),"back".into(),vec![],vec![CpuEvent{clock:1,kind:CpuEventKind::Read,address:0,word:1}]).err(),Some("CPU_CACHE_VALUE"));
 }
 #[test]
 fn cpu_cache_ipc_exposes_exact_line_and_evicted_words_without_snapshots(){
  let events=vec![CpuEvent{clock:1,kind:CpuEventKind::Read,address:0xfff,word:0x1234},CpuEvent{clock:2,kind:CpuEventKind::Write,address:0xffe,word:0xabcd},CpuEvent{clock:3,kind:CpuEventKind::Read,address:0x7ff,word:0x5678}];
  let v=replay_cpu_cache(1,"lru".into(),"back".into(),vec![(0xffc,1),(0xffd,2),(0xffe,3),(0xfff,0x1234),(0x7ff,0x5678)],events).unwrap();
  assert_eq!(v["frames"][0]["line_words"],json!([1,2,3,0x1234]));
  assert_eq!(v["frames"][1]["line_words"],json!([1,2,0xabcd,0x1234]));
  assert_eq!(v["frames"][2]["writeback_words"],json!([1,2,0xabcd,0x1234]));
  assert_eq!(v["frames"][2]["line_words"],json!([0,0,0,0x5678]));
  assert!(v["frames"][0]["writeback_words"].is_null());
  assert!(v["frames"][1]["writeback_words"].is_null());
  assert!(v.get("ram").is_none());assert!(v["frames"][2].get("lines").is_none());
 }
 #[test]
 fn native_cache_dirty_eviction_and_flush_are_real_ram_writes(){
  let v=trace_cache(1,"lru".into(),"back".into(),vec![Input::Write{address:0,value:0x1234},Input::Read{address:32},Input::Write{address:33,value:0xabcd},Input::Flush]).unwrap();
  assert_eq!(v["frames"][1]["ram_writes"],4);assert_eq!(v["frames"][1]["evicted_block"],0);
  assert_eq!(v["frames"][3]["ram_writes"],4);assert_eq!(v["ram"][0],0x1234);assert_eq!(v["ram"][33],0xabcd);
  assert_eq!(trace_cache(3,"lru".into(),"back".into(),vec![]).err(),Some("CACHE_CONFIG"));
 }
}
