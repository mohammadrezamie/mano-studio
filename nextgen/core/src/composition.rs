//! Explicit signal-level adapter between settled combinational logic and a D flip-flop.
//! One ideal clock domain; no propagation delay, metastability, or feedback.
use std::collections::{BTreeMap,BTreeSet};
use crate::{fault,simulate,Fault,Gate,Node,Wire,sequential::{self,FlipFlop,Sample,MAX_SAMPLES}};

#[derive(Clone,Debug)]
pub struct InputSample{pub clock:bool,pub inputs:BTreeMap<String,u8>}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct CaptureFrame{pub clock:bool,pub d:bool,pub q:bool,pub rising:bool}

pub fn capture(nodes:&[Node],wires:&[Wire],net:&str,initial:bool,samples:&[InputSample])->Result<Vec<CaptureFrame>,Fault>{
 if nodes.len()>500||wires.len()>1000||samples.len()>MAX_SAMPLES{
  return Err(fault("COMPOSE_LIMIT","At most 500 nodes, 1000 wires and 256 samples"));
 }
 if !nodes.iter().any(|n|n.id==net){return Err(fault("COMPOSE_NET",net));}
 simulate(nodes,wires)?;
 let input_ids:BTreeSet<_>=nodes.iter().filter(|n|n.gate==Gate::Input).map(|n|n.id.as_str()).collect();
 let mut settled=nodes.to_vec();
 let mut d_samples=Vec::with_capacity(samples.len());
 for row in samples{
  if row.inputs.len()!=input_ids.len()||row.inputs.keys().any(|id|!input_ids.contains(id.as_str())){
   return Err(fault("COMPOSE_INPUTS","Each sample must specify exactly the circuit inputs"));
  }
  for n in &mut settled{if n.gate==Gate::Input{n.value=row.inputs.get(&n.id).copied();}}
  let v=simulate(&settled,wires)?;
  let d=match v.get(net).copied().flatten(){Some(0)=>false,Some(1)=>true,_=>return Err(fault("COMPOSE_UNKNOWN","D input must be a settled binary signal"))};
  d_samples.push(Sample{clock:row.clock,a:d,b:false});
 }
 sequential::trace(FlipFlop::D,initial,&d_samples)?.into_iter().map(|f|
  Ok(CaptureFrame{clock:f.sample.clock,d:f.sample.a,q:f.q.ok_or_else(||fault("COMPOSE_UNKNOWN","D output is unknown"))?,rising:f.rising})
 ).collect()
}
