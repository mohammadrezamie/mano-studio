//! Explicit instruction-boundary adapter: a real Basic Computer and DMA share
//! the same 4096-word memory. C executes a complete CPU instruction (T0..T6);
//! D grants DMA one word or the remaining burst. Not hardware cycle stealing.
use crate::basic::{Computer,MicroComputer,Registers,Tick,MEMORY_WORDS};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Mode{Burst,Interleaved}
#[derive(Clone,Debug,PartialEq,Eq)]
pub enum Direction{ToMemory(Vec<u16>),FromMemory(u8)}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Descriptor{pub start:u16,pub direction:Direction,pub mode:Mode}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Action{Cpu,Dma}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Transfer{pub address:u16,pub before:u16,pub value:u16,pub after:u16,pub write:bool}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{pub action:Action,pub before:Registers,pub after:Registers,pub ticks:Vec<Tick>,pub transfers:Vec<Transfer>,pub remaining:usize,pub completion:bool,pub idle:bool,pub watched:Vec<u16>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Trace{pub frames:Vec<Frame>,pub output:Vec<u16>,pub remaining:usize,pub complete:bool,pub registers:Registers,pub watched:Vec<u16>}
pub fn trace(machine:Computer,descriptor:&Descriptor,schedule:&[Action],watch:&[u16])->Result<Trace,&'static str>{
 let count=match &descriptor.direction{Direction::ToMemory(words)=>words.len(),Direction::FromMemory(n)=>usize::from(*n)};
 if count==0||count>64||usize::from(descriptor.start)+count>MEMORY_WORDS{return Err("DMA_RANGE");}
 if schedule.len()>128||watch.len()>16{return Err("DMA_LIMIT");}
 if watch.iter().any(|&a|usize::from(a)>=MEMORY_WORDS){return Err("DMA_WATCH");}
 let mut cpu=MicroComputer::new(machine);let mut cursor=0;let mut output=Vec::new();let mut frames=Vec::with_capacity(schedule.len());
 let watched=|cpu:&MicroComputer|watch.iter().map(|&a|cpu.machine().memory[usize::from(a)]).collect::<Vec<_>>();
 for &action in schedule{
  let before=cpu.registers();let mut ticks=Vec::new();let mut transfers=Vec::new();let(mut completion,mut idle)=(false,false);
  match action{
   Action::Cpu=>{
    if !before.running{idle=true;}else{
     for _ in 0..7{
      let tick=cpu.tick().map_err(|_|"DMA_CPU_REJECTED")?;let end=tick.after.sc==0;ticks.push(tick);if end{break;}
     }
     if cpu.registers().sc!=0{return Err("DMA_BOUNDARY");}
    }
   },
   Action::Dma=>{
    if cursor==count{idle=true;}else{
     let end=if descriptor.mode==Mode::Burst{count}else{cursor+1};
     while cursor<end{
      let address=descriptor.start+cursor as u16;
      let write=match &descriptor.direction{Direction::ToMemory(words)=>Some(words[cursor]),Direction::FromMemory(_)=>None};
      let (old,after)=cpu.dma_word(address,write)?;
      let value=write.unwrap_or(old);if write.is_none(){output.push(value);}
      transfers.push(Transfer{address,before:old,value,after,write:write.is_some()});cursor+=1;
     }
     completion=cursor==count;
    }
   }
  }
  frames.push(Frame{action,before,after:cpu.registers(),ticks,transfers,remaining:count-cursor,completion,idle,watched:watched(&cpu)});
 }
 Ok(Trace{frames,output,remaining:count-cursor,complete:cursor==count,registers:cpu.registers(),watched:watched(&cpu)})
}
