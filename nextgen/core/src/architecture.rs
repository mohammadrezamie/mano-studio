//! Typed ideal word datapath, with explicit simultaneous register edges.
//! No electrical timing, multi-clock domains, or CPU/IO protocol emulation.
use std::collections::{BTreeMap,VecDeque};
use crate::{Fault,fault};
pub const MAX_PARTS:usize=64;
pub const MAX_LINKS:usize=192;
pub const MAX_STEPS:u16=128;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Kind{Constant,Register,Add,And,Xor,Not,Mux,Zero,Probe}
impl Kind{
 pub fn parse(s:&str)->Option<Self>{Some(match s{"constant"=>Self::Constant,"register"=>Self::Register,"add"=>Self::Add,"and"=>Self::And,"xor"=>Self::Xor,"not"=>Self::Not,"mux"=>Self::Mux,"zero"=>Self::Zero,"probe"=>Self::Probe,_=>return None})}
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Part{pub id:String,pub kind:Kind,pub width:u8,pub initial:Option<u16>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Link{pub from:String,pub output:u8,pub to:String,pub input:u8}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{pub edge:u16,pub outputs:BTreeMap<String,Vec<u16>>}
fn mask(w:u8)->u16{if w==16{65535}else{(1u16<<w)-1}}
fn ins(p:&Part)->Vec<u8>{use Kind::*;match p.kind{Constant=>vec![],Register=>vec![p.width,1],Add|And|Xor=>vec![p.width,p.width],Not|Zero|Probe=>vec![p.width],Mux=>vec![p.width,p.width,1]}}
fn outs(p:&Part)->Vec<u8>{use Kind::*;match p.kind{Add=>vec![p.width,1],Zero=>vec![1],Probe=>vec![],_=>vec![p.width]}}
fn valid_id(id:&str)->bool{let mut b=id.bytes();b.next().is_some_and(|c|c.is_ascii_alphabetic())&&id.len()<=24&&b.all(|c|c.is_ascii_alphanumeric()||c==b'_')}
pub fn trace(parts:&[Part],links:&[Link],steps:u16)->Result<Vec<Frame>,Fault>{
 if parts.is_empty()||parts.len()>MAX_PARTS||links.len()>MAX_LINKS||steps>MAX_STEPS{return Err(fault("ARCH_LIMIT","Bounded nonempty graph, 64 parts, 192 links, 128 edges"));}
 let mut ids=BTreeMap::new();let mut registers=vec![0;parts.len()];
 for(i,p)in parts.iter().enumerate(){
  if !valid_id(&p.id)||ids.insert(p.id.as_str(),i).is_some(){return Err(fault("ARCH_ID",&p.id));}
  if !matches!(p.width,1|4|8|16){return Err(fault("ARCH_WIDTH",&p.id));}
  if matches!(p.kind,Kind::Constant|Kind::Register){let v=p.initial.ok_or_else(||fault("ARCH_INITIAL",&p.id))?;if v>mask(p.width){return Err(fault("ARCH_INITIAL",&p.id));}registers[i]=v;}
  else if p.initial.is_some(){return Err(fault("ARCH_INITIAL",&p.id));}
 }
 let mut drivers:Vec<Vec<Option<(usize,usize)>>>=parts.iter().map(|p|vec![None;ins(p).len()]).collect();
 let mut next=vec![Vec::new();parts.len()];let mut indegree=vec![0usize;parts.len()];
 for l in links{
  let a=*ids.get(l.from.as_str()).ok_or_else(||fault("ARCH_ENDPOINT",&l.from))?;
  let b=*ids.get(l.to.as_str()).ok_or_else(||fault("ARCH_ENDPOINT",&l.to))?;
  let o=usize::from(l.output);let i=usize::from(l.input);
  let ow=*outs(&parts[a]).get(o).ok_or_else(||fault("ARCH_PORT",&l.from))?;
  let iw=*ins(&parts[b]).get(i).ok_or_else(||fault("ARCH_PORT",&l.to))?;
  if ow!=iw{return Err(fault("ARCH_WIDTH",&l.to));}
  if drivers[b][i].replace((a,o)).is_some(){return Err(fault("ARCH_DRIVER",&l.to));}
  // A register's output depends only on its old state, never on this edge's input.
  if parts[b].kind!=Kind::Register{next[a].push(b);indegree[b]+=1;}
 }
 for(i,d)in drivers.iter().enumerate(){if d.iter().any(Option::is_none){return Err(fault("ARCH_UNCONNECTED",&parts[i].id));}}
 let mut queue:VecDeque<_>=indegree.iter().enumerate().filter_map(|(i,&n)|(n==0).then_some(i)).collect();
 let mut order=Vec::new();
 while let Some(i)=queue.pop_front(){order.push(i);for &j in &next[i]{indegree[j]-=1;if indegree[j]==0{queue.push_back(j);}}}
 if order.len()!=parts.len(){return Err(fault("ARCH_CYCLE","Combinational cycle; insert a register to break feedback"));}
 let mut frames=Vec::with_capacity(usize::from(steps)+1);
 for edge in 0..=steps{
  let mut values=vec![Vec::new();parts.len()];
  let read=|values:&[Vec<u16>],i:usize,j:usize|{let(a,o)=drivers[i][j].expect("validated port");values[a][o]};
  for &i in &order{
   let p=&parts[i];let a=||read(&values,i,0);let b=||read(&values,i,1);
   values[i]=match p.kind{
    Kind::Constant|Kind::Register=>vec![registers[i]],
    Kind::Add=>{let sum=u32::from(a())+u32::from(b());vec![(sum as u16)&mask(p.width),(sum>>p.width)as u16]},
    Kind::And=>vec![a()&b()],Kind::Xor=>vec![a()^b()],Kind::Not=>vec![a()^mask(p.width)],
    Kind::Mux=>vec![if read(&values,i,2)==0{a()}else{b()}],
    Kind::Zero=>vec![u16::from(a()==0)],Kind::Probe=>vec![a()],
   };
  }
  frames.push(Frame{edge,outputs:parts.iter().zip(&values).map(|(p,v)|(p.id.clone(),v.clone())).collect()});
  if edge!=steps{
   // Values are frozen for all registers, so ordering cannot affect an edge.
   for(i,p)in parts.iter().enumerate(){if p.kind==Kind::Register&&read(&values,i,1)==1{registers[i]=read(&values,i,0);}}
  }
 }
 Ok(frames)
}
