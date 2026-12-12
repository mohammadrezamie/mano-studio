//! Chapter 7's distinct 20-bit control-store computer; ideal synchronous model.
//! F1/F2/F3, CD, BR and AD follow the chapter's field organization.
//! All data and branch conditions sample pre-edge state. Single-port data memory.
pub const FIELDS: [[&str;8];3] = [
 ["NOP","ADD","CLRAC","INCAC","DRTAC","DRTAR","PCTAR","WRITE"],
 ["NOP","SUB","OR","AND","READ","ACTDR","INCDR","PCTDR"],
 ["NOP","XOR","COM","SHL","SHR","INCPC","ARTPC","RESERVED"]];
pub const CONDITIONS:[&str;4]=["U","I","S","Z"];
pub const BRANCHES:[&str;4]=["JMP","CALL","RET","MAP"];
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Word {pub f1:u8,pub f2:u8,pub f3:u8,pub cd:u8,pub br:u8,pub ad:u8}
impl Word {
 pub fn encode(self)->Result<u32,&'static str>{
  if self.f1>7||self.f2>7||self.f3>7||self.cd>3||self.br>3||self.ad>127{return Err("MICRO_FIELD");}
  Ok((u32::from(self.f1)<<17)|(u32::from(self.f2)<<14)|(u32::from(self.f3)<<11)|(u32::from(self.cd)<<9)|(u32::from(self.br)<<7)|u32::from(self.ad))
 }
 pub fn decode(w:u32)->Result<Self,&'static str>{
  if w>=1<<20{return Err("MICRO_WORD");}
  Ok(Self{f1:(w>>17)as u8,f2:((w>>14)&7)as u8,f3:((w>>11)&7)as u8,cd:((w>>9)&3)as u8,br:((w>>7)&3)as u8,ad:(w&127)as u8})
 }
 // 0=AC, 1=DR, 2=AR, 3=PC, 4=memory; one driver per destination.
 pub fn validate(self)->Result<(),&'static str>{
  self.encode()?;
  if self.f3==7{return Err("MICRO_RESERVED");}
  let destinations=[[None,Some(0),Some(0),Some(0),Some(0),Some(2),Some(2),Some(4)],
   [None,Some(0),Some(0),Some(0),Some(1),Some(1),Some(1),Some(1)],
   [None,Some(0),Some(0),Some(0),Some(0),Some(3),Some(3),None]];
  let mut seen=[false;5];
  for (g,v) in [self.f1,self.f2,self.f3].into_iter().enumerate(){
   if let Some(d)=destinations[g][usize::from(v)]{if seen[d]{return Err("MICRO_CONFLICT");}seen[d]=true;}
  }
  if self.f1==7&&self.f2==4{return Err("MICRO_MEMORY_CONFLICT");}
  Ok(())
 }
}
#[derive(Clone,Copy,Debug,Default,PartialEq,Eq)]
pub struct Registers{pub car:u8,pub sbr:u8,pub ac:u16,pub dr:u16,pub ar:u16,pub pc:u16}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Next {Sequential,Address,Return,Map}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{pub word:u32,pub fields:Word,pub before:Registers,pub after:Registers,pub condition:bool,pub next:Next,pub candidates:[u8;4],pub read:Option<(u16,u16)>,pub write:Option<(u16,u16,u16)>}
#[derive(Clone,Debug)]
pub struct Trace{pub frames:Vec<Frame>,pub final_registers:Registers,pub watched:Vec<(u16,u16)>,pub stop:&'static str}
pub fn trace(control:&[(u8,u32)],memory:&[(u16,u16)],initial:Registers,steps:u16,watch:&[u16])->Result<Trace,&'static str>{
 if control.is_empty()||control.len()>128||memory.len()>2048||steps==0||steps>256||watch.len()>32{return Err("MICRO_LIMIT");}
 if initial.car>127||initial.sbr>127||initial.ar>2047||initial.pc>2047{return Err("MICRO_REGISTER");}
 let mut store=[None;128];let mut ram=[0u16;2048];let mut used=[false;2048];
 for &(a,w) in control{let cell=store.get_mut(usize::from(a)).ok_or("MICRO_ADDRESS")?;if cell.is_some(){return Err("MICRO_DUPLICATE");}Word::decode(w)?.validate()?;*cell=Some(w);}
 for &(a,w) in memory{let i=usize::from(a);if i>=2048{return Err("MICRO_ADDRESS");}if used[i]{return Err("MICRO_DUPLICATE");}used[i]=true;ram[i]=w;}
 let mut watch_used=[false;2048];for &a in watch{let i=usize::from(a);if i>=2048||watch_used[i]{return Err("MICRO_WATCH");}watch_used[i]=true;}
 let mut regs=initial;let mut frames=Vec::with_capacity(usize::from(steps));let mut stop="STEP_LIMIT";
 for _ in 0..steps{
  let Some(word)=store[usize::from(regs.car)]else{stop="UNINITIALIZED_CONTROL";break;};
  let f=Word::decode(word)?;let old=regs;let mut n=old;let mut read=None;let mut write=None;
  match f.f1 {0=>{},1=>n.ac=old.ac.wrapping_add(old.dr),2=>n.ac=0,3=>n.ac=old.ac.wrapping_add(1),4=>n.ac=old.dr,5=>n.ar=old.dr&2047,6=>n.ar=old.pc,7=>write=Some((old.ar,ram[usize::from(old.ar)],old.dr)),_=>unreachable!()}
  match f.f2 {0=>{},1=>n.ac=old.ac.wrapping_sub(old.dr),2=>n.ac=old.ac|old.dr,3=>n.ac=old.ac&old.dr,4=>{let v=ram[usize::from(old.ar)];read=Some((old.ar,v));n.dr=v;},5=>n.dr=old.ac,6=>n.dr=old.dr.wrapping_add(1),7=>n.dr=(old.dr&0xf800)|old.pc,_=>unreachable!()}
  match f.f3 {0=>{},1=>n.ac=old.ac^old.dr,2=>n.ac=!old.ac,3=>n.ac=old.ac<<1,4=>n.ac=old.ac>>1,5=>n.pc=(old.pc+1)&2047,6=>n.pc=old.ar,_=>unreachable!()}
  let condition=match f.cd{0=>true,1=>old.dr&0x8000!=0,2=>old.ac&0x8000!=0,3=>old.ac==0,_=>unreachable!()};
  let candidates=[(old.car+1)&127,f.ad,old.sbr,(((old.dr>>11)&15)<<2)as u8];
  let next=match f.br{2=>Next::Return,3=>Next::Map,0|1 if condition=>{if f.br==1{n.sbr=candidates[0];}Next::Address},0|1=>Next::Sequential,_=>unreachable!()};
  n.car=candidates[match next{Next::Sequential=>0,Next::Address=>1,Next::Return=>2,Next::Map=>3}];
  if let Some((a,_,v))=write{ram[usize::from(a)]=v;}
  frames.push(Frame{word,fields:f,before:old,after:n,condition,next,candidates,read,write});regs=n;
 }
 Ok(Trace{frames,final_registers:regs,watched:watch.iter().map(|&a|(a,ram[usize::from(a)])).collect(),stop})
}
#[cfg(test)]
mod tests{
 use super::*;
 fn word(f1:u8,f2:u8,f3:u8,cd:u8,br:u8,ad:u8)->u32{Word{f1,f2,f3,cd,br,ad}.encode().unwrap()}
 #[test]fn every_control_word_roundtrips(){for w in 0..1<<20{assert_eq!(Word::decode(w).unwrap().encode(),Ok(w));}assert!(Word::decode(1<<20).is_err());}
 #[test]fn old_state_swap_and_memory(){
  let t=trace(&[(0,word(4,5,0,0,0,1)),(1,word(7,6,5,0,0,2))],&[(9,3)],Registers{ac:7,dr:5,ar:9,pc:2047,..Default::default()},3,&[9]).unwrap();
  assert_eq!((t.frames[0].after.ac,t.frames[0].after.dr),(5,7));
  assert_eq!(t.frames[1].write,Some((9,3,7)));assert_eq!(t.frames[1].after.dr,8);assert_eq!(t.frames[1].after.pc,0);
  assert_eq!(t.watched,vec![(9,7)]);assert_eq!(t.stop,"UNINITIALIZED_CONTROL");
 }
 #[test]fn sequencer_oracle(){
  for car in [0,63,127]{for ac in [0,1,0x8000,0xffff]{for dr in [0,0x0800,0x7800,0x8000,0xffff]{for cd in 0..4{for br in 0..4{
   let t=trace(&[(car,word(0,0,0,cd,br,22))],&[],Registers{car,sbr:31,ac,dr,..Default::default()},1,&[]).unwrap();
   let yes=[true,dr>=32768,ac>=32768,ac==0][usize::from(cd)];
   let seq=if car==127{0}else{car+1};
   let expected=match br{2=>31,3=>((dr/2048)%16*4)as u8,_ if yes=>22,_=>seq};
   let f=&t.frames[0];assert_eq!(f.after.car,expected);assert_eq!(f.condition,yes);assert_eq!(f.after.sbr,if br==1&&yes{seq}else{31});
  }}}}}
 }
 #[test]fn literal_direct_indirect_demo(){
  let c=[(64,word(6,0,0,0,0,65)),(65,word(0,4,5,0,0,66)),(66,word(5,0,0,0,3,0)),(0,word(0,0,0,1,1,80)),(1,word(0,4,0,0,0,2)),(2,word(1,0,0,0,0,64)),(80,word(0,4,0,0,0,81)),(81,word(5,0,0,0,2,0))];
  let t=trace(&c,&[(0,0x0100),(1,0x8101),(0x100,5),(0x101,0x102),(0x102,7)],Registers{car:64,..Default::default()},14,&[]).unwrap();
  assert_eq!(t.frames.iter().map(|f|f.before.car).collect::<Vec<_>>(),[64,65,66,0,1,2,64,65,66,0,80,81,1,2]);
  assert_eq!(t.final_registers.ac,12);assert_eq!(t.final_registers.pc,2);assert_eq!(t.final_registers.car,64);
 }
 #[test]fn reject_invalid_even_unreached(){
  for (w,code) in [(word(1,1,0,0,0,0),"MICRO_CONFLICT"),(word(7,4,0,0,0,0),"MICRO_MEMORY_CONFLICT"),(word(0,0,7,0,0,0),"MICRO_RESERVED")]{
   assert_eq!(trace(&[(1,w)],&[],Registers::default(),1,&[]).unwrap_err(),code);
  }
  assert!(trace(&[(0,0),(0,0)],&[],Registers::default(),1,&[]).is_err());
  assert!(trace(&[(0,0)],&[(2048,0)],Registers::default(),1,&[]).is_err());
  assert!(trace(&[(0,0)],&[],Registers{ar:2048,..Default::default()},1,&[]).is_err());
  assert!(trace(&[(0,0)],&[],Registers::default(),257,&[]).is_err());
 }
}
