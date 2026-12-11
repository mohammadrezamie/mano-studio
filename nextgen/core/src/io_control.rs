//! Ideal asynchronous handshake and four-device priority interrupt controller.
//! Independent Chapter 11 educational models, not Basic Computer interrupt hardware.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Mode{Source,Destination}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Action{Offer(u8),Accept,Request,Provide(u8),Receive,ReleaseData,ReleaseReady}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct HandshakeFrame{pub action:Action,pub valid:bool,pub ready:bool,pub bus:Option<u8>,pub captured:Option<u8>,pub phase:u8,pub rejected:bool}
pub fn handshake(mode:Mode,actions:&[Action])->Result<Vec<HandshakeFrame>, &'static str>{
 if actions.len()>256{return Err("IO_LIMIT");}
 let(mut valid,mut ready,mut bus,mut phase)=(false,false,None,0u8);
 let mut frames=Vec::with_capacity(actions.len());
 for &action in actions{
  let accepted=matches!((mode,phase,action),
   (Mode::Source,0,Action::Offer(_))|(Mode::Source,1,Action::Accept)|(Mode::Source,2,Action::ReleaseData)|(Mode::Source,3,Action::ReleaseReady)|
   (Mode::Destination,0,Action::Request)|(Mode::Destination,1,Action::Provide(_))|(Mode::Destination,2,Action::Receive)|(Mode::Destination,3,Action::ReleaseData));
  let mut captured=None;
  if accepted{
   match action{Action::Offer(v)|Action::Provide(v)=>{valid=true;bus=Some(v);},Action::Request=>ready=true,Action::Accept=>{ready=true;captured=bus;},Action::Receive=>{ready=false;captured=bus;},Action::ReleaseData=>{valid=false;bus=None;},Action::ReleaseReady=>ready=false}
   phase=(phase+1)%4;
  }
  frames.push(HandshakeFrame{action,valid,ready,bus,captured,phase,rejected:!accepted});
 }
 Ok(frames)
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum IrqAction{Request(u8),Mask(u8),Enable(bool),Ack,Eoi}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Selection{pub eligible:u8,pub winner:Option<u8>,pub vector:Option<u16>,pub grants:[(bool,bool,bool);4]}
pub fn select(pending:u8,mask:u8,enabled:bool,service:Option<u8>)->Selection{
 let limit=service.map(|v|if v<4{(1u8<<v)-1}else{0}).unwrap_or(15);
 let eligible=if enabled{pending&mask&limit&15}else{0};
 let winner=(0..4u8).find(|&v|eligible&(1<<v)!=0);
 let mut incoming=eligible!=0;let mut grants=[(false,false,false);4];
 for i in 0..4{let accepted=incoming&&eligible&(1<<i)!=0;let outgoing=incoming&&!accepted;grants[i]=(incoming,accepted,outgoing);incoming=outgoing;}
 Selection{eligible,winner,vector:winner.map(|v|0x100+4*u16::from(v)),grants}
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct IrqFrame{pub pending:u8,pub mask:u8,pub enabled:bool,pub service:Vec<u8>,pub selection:Selection,pub ack:Option<u8>,pub ended:Option<u8>,pub rejected:bool}
pub fn interrupts(actions:&[IrqAction])->Result<Vec<IrqFrame>, &'static str>{
 if actions.len()>256{return Err("IO_LIMIT");}
 if actions.iter().any(|a|matches!(a,IrqAction::Request(v) if *v>=4)||matches!(a,IrqAction::Mask(v) if *v>=16)){return Err("IRQ_RANGE");}
 let(mut pending,mut mask,mut enabled)=(0u8,15u8,true);let mut service=Vec::new();let mut frames=Vec::with_capacity(actions.len());
 for &a in actions{
  let(mut ack,mut ended,mut rejected)=(None,None,false);
  match a{IrqAction::Request(v)=>pending|=1<<v,IrqAction::Mask(v)=>mask=v,IrqAction::Enable(v)=>enabled=v,
   IrqAction::Ack=>{ack=select(pending,mask,enabled,service.last().copied()).winner;if let Some(v)=ack{pending&=!(1<<v);service.push(v);}else{rejected=true;}},
   IrqAction::Eoi=>{ended=service.pop();rejected=ended.is_none();}}
  frames.push(IrqFrame{pending,mask,enabled,selection:select(pending,mask,enabled,service.last().copied()),service:service.clone(),ack,ended,rejected});
 }
 Ok(frames)
}
