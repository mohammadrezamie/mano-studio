//! Analyze an already-recorded Basic Computer memory-bus prefix with the
//! existing ideal unified cache. This is observation, not CPU execution or timing.
use crate::cache::{self,Config,Request,Trace};
pub const MAX_CLOCKS:u16=4096;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Kind{Fetch,Read,Write}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Access{pub clock:u16,pub kind:Kind,pub address:u16,pub word:u16}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Limit,Image,Event,WordMismatch(u16),Cache(cache::Error),Divergence}

pub fn replay(config:Config,image:&[(u16,u16)],events:&[Access],through_clock:u16)->Result<Trace,Error>{
    if through_clock==0||through_clock>MAX_CLOCKS||events.is_empty()||events.len()>usize::from(through_clock)||image.len()>4096{return Err(Error::Limit);}
    let mut initial=Box::new([0u16;4096]);
    let mut seen=[false;4096];
    for &(address,word) in image{
        let a=usize::from(address);
        if a>=4096||seen[a]{return Err(Error::Image);}
        seen[a]=true;initial[a]=word;
    }
    let mut architectural=initial.clone();
    let mut requests=Vec::with_capacity(events.len());
    let mut previous=0;
    for &event in events{
        let a=usize::from(event.address);
        // The Basic Computer tick records at most one memory transaction.
        // Never reorder, infer, truncate or collapse the captured events.
        if a>=4096||event.clock<=previous||event.clock>through_clock{return Err(Error::Event);}
        previous=event.clock;
        match event.kind{
            Kind::Fetch|Kind::Read=>{
                if architectural[a]!=event.word{return Err(Error::WordMismatch(event.clock));}
                requests.push(Request::Read(event.address));
            },
            Kind::Write=>{
                architectural[a]=event.word;
                requests.push(Request::Write(event.address,event.word));
            }
        }
    }
    let trace=cache::trace_seeded_12bit(config,&requests,&initial).map_err(Error::Cache)?;
    for (event,frame) in events.iter().zip(&trace.frames){
        if frame.address!=Some(event.address)||frame.value!=Some(event.word){return Err(Error::Divergence);}
    }
    // A write-back line may legitimately be newer than backing RAM. Overlay
    // resident lines before comparing all 4096 architectural words.
    let mut effective=trace.ram.clone();
    let ways=usize::from(config.ways);
    let sets=8/ways;
    for (i,line) in trace.frames.last().ok_or(Error::Divergence)?.lines.iter().enumerate(){
        if let Some(tag)=line.tag{
            let base=(usize::from(tag)*sets+i/ways)*4;
            effective[base..base+4].copy_from_slice(&line.data);
        }
    }
    if effective.as_slice()!=architectural.as_slice(){return Err(Error::Divergence);}
    Ok(trace)
}
