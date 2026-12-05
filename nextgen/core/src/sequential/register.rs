//! Ideal synchronous unsigned register and counter, width 1..16.
//! All transitions sample old state at a common positive clock edge.
//! Reset is synchronous and has priority over load and enable.
use super::{fault,Fault,MAX_SAMPLES};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum RegisterKind{Counter,ShiftLeft,ShiftRight}
impl RegisterKind{
 pub fn parse(s:&str)->Option<Self>{match s{"COUNTER"=>Some(Self::Counter),"LEFT"=>Some(Self::ShiftLeft),"RIGHT"=>Some(Self::ShiftRight),_=>None}}
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct RegisterSample{pub clock:bool,pub reset:bool,pub load:bool,pub enable:bool,pub data:u16,pub serial:bool,pub down:bool}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct RegisterFrame{pub value:u16,pub rising:bool,pub shifted_out:Option<bool>}
pub fn register_trace(kind:RegisterKind,width:u8,initial:u16,samples:&[RegisterSample])->Result<Vec<RegisterFrame>,Fault>{
 if !(1..=16).contains(&width){return Err(fault("REG_WIDTH","Width must be 1–16 bits"));}
 if samples.len()>MAX_SAMPLES{return Err(fault("SEQ_LIMIT","At most 256 samples"));}
 let mask=(u32::from(1u16)<<width)-1;
 if u32::from(initial)>mask||samples.iter().any(|s|u32::from(s.data)>mask){return Err(fault("REG_VALUE","Value exceeds register width"));}
 let mut clock=false;let mut value=initial;let mut frames=Vec::with_capacity(samples.len());
 for s in samples{
  let rising=!clock&&s.clock;
  let mut shifted_out=None;
  if rising{
   if s.reset{value=0;}
   else if s.load{value=s.data;}
   else if s.enable{
    value=match kind{
     RegisterKind::Counter=>if s.down{value.wrapping_sub(1)&mask as u16}else{value.wrapping_add(1)&mask as u16},
     RegisterKind::ShiftLeft=>{shifted_out=Some(value&(1u16<<(width-1))!=0);((u32::from(value)<<1|u32::from(s.serial))&mask) as u16},
     RegisterKind::ShiftRight=>{shifted_out=Some(value&1!=0);(value>>1)|((s.serial as u16)<<(width-1))},
    };
   }
  }
  clock=s.clock;frames.push(RegisterFrame{value,rising,shifted_out});
 }
 Ok(frames)
}
