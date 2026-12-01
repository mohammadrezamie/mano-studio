//! Ideal positive-edge-triggered flip-flops. Not a propagation-delay or
//! metastability simulator. Unknown SR state persists until a valid set/reset.
use super::{fault,Fault};
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum FlipFlop{D,T,Jk,Sr}
impl FlipFlop{
 pub fn parse(s:&str)->Option<Self>{match s{"D"=>Some(Self::D),"T"=>Some(Self::T),"JK"=>Some(Self::Jk),"SR"=>Some(Self::Sr),_=>None}}
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Sample{pub clock:bool,pub a:bool,pub b:bool}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Frame{pub sample:Sample,pub q:Option<bool>,pub rising:bool,pub forbidden:bool}
pub const MAX_SAMPLES:usize=256;
pub fn trace(kind:FlipFlop,initial:bool,samples:&[Sample])->Result<Vec<Frame>,Fault>{
 if samples.len()>MAX_SAMPLES{return Err(fault("SEQ_LIMIT","At most 256 samples"));}
 let mut clock=false;let mut q=Some(initial);let mut frames=Vec::with_capacity(samples.len());
 for &sample in samples{
  let rising=!clock&&sample.clock;
  let mut forbidden=false;
  if rising{
   q=match kind{
    FlipFlop::D=>Some(sample.a),
    FlipFlop::T=>q.map(|v|v^sample.a),
    FlipFlop::Jk=>match(sample.a,sample.b){(false,false)=>q,(false,true)=>Some(false),(true,false)=>Some(true),(true,true)=>q.map(|v|!v)},
    FlipFlop::Sr=>match(sample.a,sample.b){(false,false)=>q,(false,true)=>Some(false),(true,false)=>Some(true),(true,true)=>{forbidden=true;None}},
   };
  }
  clock=sample.clock;frames.push(Frame{sample,q,rising,forbidden});
 }
 Ok(frames)
}

mod register;
pub use register::{register_trace,RegisterKind,RegisterSample,RegisterFrame};
