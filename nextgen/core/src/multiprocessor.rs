//! Chapter 13: deterministic ideal word transactions and sequentially consistent events.
//! No physical timing, electrical bus, real CPU instructions or weak-memory claims.
use crate::memory;
use std::collections::VecDeque;

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Policy { Fixed, Rotating }
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Fabric { Bus, Crossbar }
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Request { pub master:u8, pub address:u16, pub write:Option<u16> }
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Transfer { pub request:Request, pub bank:u8, pub old:u16, pub value:u16 }
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Cycle { pub pending:[usize;4], pub transfers:Vec<Transfer>, pub waiting:Vec<u8>, pub priority:[u8;4] }
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct FabricTrace { pub cycles:Vec<Cycle>, pub ram:[u16;64], pub served:[u16;4], pub waited:[u16;4] }

/// Each master supplies a FIFO; only its head competes. Independent banks may
/// complete together. Reuse the Chapter 12 bank decoder and physical chip trace.
pub fn fabric(kind:Fabric,policy:Policy,requests:&[Request])->Result<FabricTrace,&'static str>{
 if requests.len()>128{return Err("MP_LIMIT");}
 let config=memory::Config{address_bits:4,chip_bits:8,banks:4,lanes:2,interleaved:false};
 let mut queues:[VecDeque<Request>;4]=std::array::from_fn(|_|VecDeque::new());
 for &r in requests{
  if r.master>=4||r.address>=64{return Err("MP_RANGE");}
  let q=&mut queues[usize::from(r.master)];if q.len()>=32{return Err("MP_QUEUE");}q.push_back(r);
 }
 let(mut priority,mut served,mut waited)=([0u8;4],[0u16;4],[0u16;4]);
 let mut cycles=Vec::new();let mut ops=Vec::new();
 while queues.iter().any(|q|!q.is_empty()){
  let pending=std::array::from_fn(|i|queues[i].len());
  let mut banks=[None;4];
  for (i,q) in queues.iter().enumerate(){if let Some(r)=q.front(){banks[i]=Some(memory::decode(config,r.address,true).map_err(|_|"MP_MEMORY")?.bank);}}
  let mut transfers=Vec::new();let mut granted=[false;4];
  for slot in 0..if kind==Fabric::Bus{1}else{4}{
   let start=if policy==Policy::Rotating{priority[slot]}else{0};
   let winner=(0..4).map(|d|usize::from((start+d)%4)).find(|&m|banks[m].is_some()&&(kind==Fabric::Bus||banks[m]==Some(slot as u8)));
   if let Some(m)=winner{
    let request=queues[m].pop_front().ok_or("MP_INTERNAL")?;
    let bank=banks[m].ok_or("MP_INTERNAL")?;
    granted[m]=true;served[m]+=1;
    if policy==Policy::Rotating{priority[slot]=(m as u8+1)%4;}
    ops.push(match request.write{Some(value)=>memory::Request::Write{address:request.address,value:u32::from(value),enabled:true},None=>memory::Request::Read{address:request.address,enabled:true}});
    transfers.push(Transfer{request,bank,old:0,value:0});
   }
  }
  let waiting:Vec<u8>=(0..4).filter(|&m|pending[m]>0&&!granted[m]).map(|m|m as u8).collect();
  for &m in &waiting{waited[usize::from(m)]+=1;}
  cycles.push(Cycle{pending,transfers,waiting,priority});
 }
 let trace=memory::trace(config,&ops).map_err(|_|"MP_MEMORY")?;
 let mut ram=[0;64];
 for (t,f) in cycles.iter_mut().flat_map(|c|c.transfers.iter_mut()).zip(trace.frames){
  t.old=f.before as u16;t.value=f.after as u16;ram[usize::from(t.request.address)]=t.value;
 }
 Ok(FabricTrace{cycles,ram,served,waited})
}

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Phase{Acquire,Read,Increment,Write,Release,Done}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum SyncEvent{Acquire,Wait,Read,Increment,Write,Release,Done}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Worker{pub phase:Phase,pub local:Option<u16>,pub remaining:u8}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct SyncFrame{pub processor:u8,pub event:SyncEvent,pub shared:u16,pub owner:Option<u8>,pub workers:[Worker;2]}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct SyncTrace{pub frames:Vec<SyncFrame>,pub final_value:u16,pub expected:u16,pub complete:bool}
pub fn synchronize(locked:bool,repeats:u8,initial:u16,schedule:&[u8])->Result<SyncTrace,&'static str>{
 if !(1..=8).contains(&repeats)||schedule.iter().any(|&p|p>=2){return Err("MP_RANGE");}
 if schedule.len()>256{return Err("MP_LIMIT");}
 let begin=if locked{Phase::Acquire}else{Phase::Read};
 let mut workers=[Worker{phase:begin,local:None,remaining:repeats};2];
 let(mut shared,mut owner)=(initial,None);let mut frames=Vec::new();
 for &p in schedule{
  let w=&mut workers[usize::from(p)];
  let mut finish=false;
  let event=match w.phase{
   Phase::Acquire=>if owner.is_none(){owner=Some(p);w.phase=Phase::Read;SyncEvent::Acquire}else{SyncEvent::Wait},
   Phase::Read=>{w.local=Some(shared);w.phase=Phase::Increment;SyncEvent::Read},
   Phase::Increment=>{w.local=Some(w.local.ok_or("MP_INTERNAL")?.wrapping_add(1));w.phase=Phase::Write;SyncEvent::Increment},
   Phase::Write=>{shared=w.local.ok_or("MP_INTERNAL")?;if locked{w.phase=Phase::Release}else{finish=true;}SyncEvent::Write},
   Phase::Release=>{if owner!=Some(p){return Err("MP_INTERNAL");}owner=None;finish=true;SyncEvent::Release},
   Phase::Done=>SyncEvent::Done,
  };
  if finish{w.remaining-=1;w.phase=if w.remaining==0{Phase::Done}else{begin};}
  frames.push(SyncFrame{processor:p,event,shared,owner,workers});
 }
 Ok(SyncTrace{frames,final_value:shared,expected:initial.wrapping_add(2*u16::from(repeats)),complete:workers.iter().all(|w|w.phase==Phase::Done)})
}

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum State{Invalid,Shared,Modified}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Line{pub state:State,pub address:Option<u8>,pub value:u16}
impl Default for Line{fn default()->Self{Self{state:State::Invalid,address:None,value:0}}}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Access{Read{cpu:u8,address:u8},Write{cpu:u8,address:u8,value:u16},Evict{cpu:u8}}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum BusEvent{None,Read,ReadExclusive,Upgrade,Writeback}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct CoherenceFrame{pub access:Access,pub bus:BusEvent,pub value:Option<u16>,pub lines:[Line;2],pub ram:[u16;16],pub writebacks:Vec<u8>,pub invalidated:bool}
fn flush(line:&mut Line,ram:&mut [u16;16],writebacks:&mut Vec<u8>)->Result<(),&'static str>{
 if line.state==State::Modified{let a=line.address.ok_or("MP_INTERNAL")?;ram[usize::from(a)]=line.value;writebacks.push(a);}
 Ok(())
}
/// Two processors, one private one-word write-back line each, sixteen RAM words.
/// Atomic snooped MSI transactions; peer Modified supplies data by writeback.
/// Shared RAM may be stale while a Modified line owns the latest value.
pub fn coherence(accesses:&[Access])->Result<Vec<CoherenceFrame>,&'static str>{
 if accesses.len()>256{return Err("MP_LIMIT");}
 for &a in accesses{match a{Access::Read{cpu,address}|Access::Write{cpu,address,..} if cpu>=2||address>=16=>return Err("MP_RANGE"),Access::Evict{cpu} if cpu>=2=>return Err("MP_RANGE"),_=>{}}}
 let mut lines=[Line::default();2];let mut ram=[0;16];let mut frames=Vec::new();
 for &access in accesses{
  let mut writebacks=Vec::new();let mut invalidated=false;let mut bus=BusEvent::None;let mut value=None;
  match access{
   Access::Evict{cpu}=>{let l=&mut lines[usize::from(cpu)];flush(l,&mut ram,&mut writebacks)?;*l=Line::default();if !writebacks.is_empty(){bus=BusEvent::Writeback;}},
   Access::Read{cpu,address}|Access::Write{cpu,address,..}=>{
    let i=usize::from(cpu);let j=1-i;let a=usize::from(address);
    let write=if let Access::Write{value,..}=access{Some(value)}else{None};
    let hit=lines[i].state!=State::Invalid&&lines[i].address==Some(address);
    if !hit{flush(&mut lines[i],&mut ram,&mut writebacks)?;lines[i]=Line::default();}
    if write.is_none(){
     if !hit{
      bus=BusEvent::Read;
      if lines[j].address==Some(address)&&lines[j].state==State::Modified{flush(&mut lines[j],&mut ram,&mut writebacks)?;lines[j].state=State::Shared;}
      lines[i]=Line{state:State::Shared,address:Some(address),value:ram[a]};
     }
    }else{
     if !hit||lines[i].state!=State::Modified{
      bus=if hit{BusEvent::Upgrade}else{BusEvent::ReadExclusive};
      if lines[j].address==Some(address)&&lines[j].state!=State::Invalid{flush(&mut lines[j],&mut ram,&mut writebacks)?;lines[j]=Line::default();invalidated=true;}
     }
     lines[i]=Line{state:State::Modified,address:Some(address),value:write.ok_or("MP_INTERNAL")?};
    }
    value=Some(lines[i].value);
   }
  }
  frames.push(CoherenceFrame{access,bus,value,lines,ram,writebacks,invalidated});
 }
 Ok(frames)
}
