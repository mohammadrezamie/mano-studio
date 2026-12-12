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

#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Diagnostic{pub line:usize,pub code:&'static str}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Assembly{pub words:Vec<(u8,u32)>,pub source_lines:Vec<(u8,usize)>}
fn address(token:&str)->Option<u8>{
 let n=if let Some(h)=token.strip_prefix("0X"){if h.is_empty()||!h.bytes().all(|b|b.is_ascii_hexdigit()){return None;}u16::from_str_radix(h,16).ok()?}
 else{if token.is_empty()||!token.bytes().all(|b|b.is_ascii_digit()){return None;}token.parse::<u16>().ok()?};
 (n<128).then_some(n as u8)
}
fn label_valid(s:&str)->bool{
 let mut b=s.bytes();s.len()<=64&&b.next().is_some_and(|c|c.is_ascii_uppercase()||c==b'_')&&b.all(|c|c.is_ascii_uppercase()||c.is_ascii_digit()||c==b'_')&&!matches!(s,"ORG"|"NEXT")
}
/// Two-pass, bounded assembler for the distinct Chapter 7 control store.
/// ORG and numeric targets are decimal, or explicitly 0x-prefixed hex.
/// Returns no image on any error; never modifies a caller's store.
pub fn assemble(source:&str)->Result<Assembly,Diagnostic>{
 use std::collections::BTreeMap;
 if source.len()>65536{return Err(Diagnostic{line:0,code:"MICRO_SOURCE_LIMIT"});}
 let mut labels=BTreeMap::<String,u8>::new();let mut rows=BTreeMap::<u8,(usize,String)>::new();let mut location=0u16;
 for (i,raw) in source.lines().enumerate(){
  let line=i+1;let err=|code|Diagnostic{line,code};
  if line>4096{return Err(err("MICRO_SOURCE_LIMIT"));}
  let text=raw.split(['#',';']).next().unwrap_or("").trim().to_ascii_uppercase();
  if text.is_empty(){continue;}
  let mut body=text.as_str();
  if let Some((name,rest))=body.split_once(':'){
   let name=name.trim();body=rest.trim();
   if !label_valid(name)||location>=128||body.split_whitespace().next()==Some("ORG")||labels.contains_key(name){return Err(err("MICRO_LABEL"));}
   labels.insert(name.to_owned(),location as u8);
  }
  if body.is_empty(){continue;}
  if let Some(rest)=body.strip_prefix("ORG").filter(|s|s.starts_with(char::is_whitespace)){
   location=u16::from(address(rest.trim()).ok_or_else(||err("MICRO_ADDRESS"))?);continue;
  }
  if location>=128||rows.contains_key(&(location as u8)){return Err(err("MICRO_OVERLAP"));}
  rows.insert(location as u8,(line,body.to_owned()));location+=1;
 }
 if rows.is_empty(){return Err(Diagnostic{line:0,code:"MICRO_EMPTY"});}
 let mut words=Vec::new();let mut source_lines=Vec::new();
 for (loc,(line,body)) in rows{
  let err=|code|Diagnostic{line,code};
  let tokens:Vec<_>=body.split_whitespace().collect();
  let cd_index=tokens.iter().position(|t|CONDITIONS.contains(t)).ok_or_else(||err("MICRO_SYNTAX"))?;
  if cd_index==0||tokens.len()<cd_index+2||tokens.len()>cd_index+3{return Err(err("MICRO_SYNTAX"));}
  let cd=CONDITIONS.iter().position(|&s|s==tokens[cd_index]).unwrap()as u8;
  let br=BRANCHES.iter().position(|&s|s==tokens[cd_index+1]).ok_or_else(||err("MICRO_BRANCH"))?as u8;
  let target=tokens.get(cd_index+2).copied();
  let ad=if br>=2{
   if target.is_some_and(|t|address(t)!=Some(0)){return Err(err("MICRO_TARGET"));}
   0
  }else{match target{
   Some("NEXT")=>(loc+1)&127,
   Some(t)=>labels.get(t).copied().or_else(||address(t)).ok_or_else(||err("MICRO_TARGET"))?,
   None=>return Err(err("MICRO_TARGET")),
  }};
  let ops=tokens[..cd_index].join(" ");let mut f=[0u8;3];
  if ops!="NOP"{for name in ops.split(',').map(str::trim){
   let (group,code)=FIELDS.iter().enumerate().find_map(|(g,field)|field.iter().position(|&n|n==name).filter(|&c|c!=0&&name!="RESERVED").map(|c|(g,c))).ok_or_else(||err("MICRO_OPERATION"))?;
   if f[group]!=0{return Err(err("MICRO_CONFLICT"));}f[group]=code as u8;
  }}
  let w=Word{f1:f[0],f2:f[1],f3:f[2],cd,br,ad};
  w.validate().map_err(err)?;words.push((loc,w.encode().map_err(err)?));source_lines.push((loc,line));
 }
 Ok(Assembly{words,source_lines})
}
#[cfg(test)]
mod assembly_tests{
 use super::*;
 #[test]fn exact_forward_labels_and_parallel_fields(){
  let a=assemble("ORG 0x40\nFETCH: PCTAR U JMP NEXT\nREAD, INCPC U JMP DECODE\nDECODE: DRTAR U MAP\nORG 0\nADD U JMP FETCH").unwrap();
  assert_eq!(a.words,[(0,0x20040),(64,0xc0041),(65,0x12842),(66,0xa0180)]);
  assert_eq!(a.source_lines,[(0,6),(64,2),(65,3),(66,4)]);
 }
 #[test]fn assembler_rejects_bad_sources_atomically(){
  for (s,code) in [("", "MICRO_EMPTY"),("ORG 128\nNOP U JMP 0","MICRO_ADDRESS"),("A: NOP U JMP A\nA: NOP U JMP A","MICRO_LABEL"),("NOP U JMP MISSING","MICRO_TARGET"),("ORG 127\nNOP U JMP 0\nNOP U JMP 0","MICRO_OVERLAP"),("ADD, SUB U JMP 0","MICRO_CONFLICT"),("WRITE, READ U JMP 0","MICRO_MEMORY_CONFLICT"),("NOP, ADD U JMP 0","MICRO_OPERATION"),("RESERVED U JMP 0","MICRO_OPERATION"),("NOP U RET 1","MICRO_TARGET"),("NOP U XXX 0","MICRO_BRANCH"),("NOP JMP 0","MICRO_SYNTAX"),("ORG 0\nNOP U JMP 0\nORG 0\nNOP U JMP 0","MICRO_OVERLAP")]{
   assert_eq!(assemble(s).unwrap_err().code,code,"{s}");
  }
  assert_eq!(assemble("ORG 127\nNOP U JMP NEXT").unwrap().words,[(127,0)]);
  assert_eq!(assemble("NOP U JMP 0\nNOP U JMP BAD").unwrap_err().line,2);
 }
 #[test]fn all_single_fields_and_targets(){
  for (g,field) in FIELDS.iter().enumerate(){for (code,&name) in field.iter().enumerate().skip(1){if name=="RESERVED"{continue;}
   for ad in 0..128{let mut f=[0;3];f[g]=code as u8;let actual=assemble(&format!("{name} U JMP {ad}")).unwrap().words[0].1;
   assert_eq!(actual,Word{f1:f[0],f2:f[1],f3:f[2],cd:0,br:0,ad}.encode().unwrap());}
  }}
 }
}
