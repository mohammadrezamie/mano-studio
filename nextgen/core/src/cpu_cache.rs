//! Replay recorded Basic Computer bus accesses through the existing cache engine.
//! This is an offline counterfactual cache, not a CPU timing or execution model.
use crate::cache::{self,Config,Request,Trace};
pub const MAX_CLOCK:u16=4096;
pub const MAX_EVENTS:usize=8192;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Kind{Fetch,Read,Write}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Event{pub clock:u16,pub kind:Kind,pub address:u16,pub word:u16}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Image,Event,Value,Cache(cache::Error)}
pub fn replay(config:Config,image:&[(u16,u16)],events:&[Event])->Result<Trace,Error>{
 if image.len()>4096{return Err(Error::Image);}
 if events.len()>MAX_EVENTS{return Err(Error::Event);}
 let mut ram=vec![0;4096];let mut seen=[false;4096];
 for &(address,word) in image{
  let i=usize::from(address);
  if i>=4096||seen[i]{return Err(Error::Image);}
  seen[i]=true;ram[i]=word;
 }
 let mut previous:Option<Event>=None;
 let mut requests=Vec::with_capacity(events.len());
 for &event in events{
  if event.clock==0||event.clock>MAX_CLOCK||event.address>=4096{return Err(Error::Event);}
  if let Some(p)=previous{
   if event.clock<p.clock||(event.clock==p.clock&&(p.kind==Kind::Write||event.kind!=Kind::Write)){return Err(Error::Event);}
  }
  previous=Some(event);
  requests.push(match event.kind{Kind::Write=>Request::Write(event.address,event.word),_=>Request::Read(event.address)});
 }
 let trace=cache::trace_cpu_image(config,&requests,ram).map_err(Error::Cache)?;
 if trace.frames.iter().zip(events).any(|(frame,event)|frame.value!=Some(event.word)){return Err(Error::Value);}
 Ok(trace)
}
