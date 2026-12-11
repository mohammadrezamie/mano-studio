//! Typed ideal word datapath, with explicit simultaneous register edges.
//! No electrical timing, multi-clock domains, or CPU/IO protocol emulation.
use std::collections::{BTreeMap,VecDeque};
use crate::{Fault,fault};
pub const MAX_PARTS:usize=64;
pub const MAX_LINKS:usize=192;
pub const MAX_STEPS:u16=128;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Kind{Constant,Register,Add,And,Xor,Not,Mux,Zero,Probe,Alu,Counter,ShiftRegister,Decoder,Ram}
impl Kind{
 pub fn parse(s:&str)->Option<Self>{Some(match s{"constant"=>Self::Constant,"register"=>Self::Register,"add"=>Self::Add,"and"=>Self::And,"xor"=>Self::Xor,"not"=>Self::Not,"mux"=>Self::Mux,"zero"=>Self::Zero,"probe"=>Self::Probe,"alu"=>Self::Alu,"counter"=>Self::Counter,"shift_register"=>Self::ShiftRegister,"decoder"=>Self::Decoder,"ram"=>Self::Ram,_=>return None})}
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Part{pub id:String,pub kind:Kind,pub width:u8,pub initial:Option<u16>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Link{pub from:String,pub output:u8,pub to:String,pub input:u8}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{pub edge:u16,pub outputs:BTreeMap<String,Vec<u16>>}
fn mask(w:u8)->u16{if w==16{65535}else{(1u16<<w)-1}}
fn ins(p:&Part)->Vec<u8>{use Kind::*;match p.kind{Constant=>vec![],Register=>vec![p.width,1],Add|And|Xor=>vec![p.width,p.width],Not|Zero|Probe=>vec![p.width],Mux=>vec![p.width,p.width,1],Alu=>vec![p.width,p.width,4],Counter=>vec![1,1],ShiftRegister=>vec![1,1,1],Decoder=>vec![4],Ram=>vec![4,p.width,1]}}
fn outs(p:&Part)->Vec<u8>{use Kind::*;match p.kind{Add=>vec![p.width,1],Alu=>vec![p.width,1,1],Decoder=>vec![16],Zero=>vec![1],Probe=>vec![],_=>vec![p.width]}}
fn stateful(k:Kind)->bool{matches!(k,Kind::Register|Kind::Counter|Kind::ShiftRegister)}
// ALU selector: add, subtract (carry means no borrow), AND, OR, XOR,
// NOT A, logical left/right, arithmetic right, rotate left/right,
// pass A/B, increment/decrement A, NAND. Non-arithmetic/shift carry is zero.
fn alu(a:u16,b:u16,op:u16,width:u8)->Vec<u16>{
 let m=mask(width);let top=width-1;
 let (v,c)=match op{
  0=>{let sum=u32::from(a)+u32::from(b);((sum as u16)&m,(sum>>width)as u16)},
  1=>(a.wrapping_sub(b)&m,u16::from(a>=b)),
  2=>(a&b,0),3=>(a|b,0),4=>(a^b,0),5=>(a^m,0),
  6=>((a<<1)&m,a>>top),7=>(a>>1,a&1),
  8=>((a>>1)|(a&(1<<top)),a&1),
  9=>(((a<<1)|(a>>top))&m,a>>top),
  10=>((a>>1)|((a&1)<<top),a&1),
  11=>(a,0),12=>(b,0),13=>(a.wrapping_add(1)&m,u16::from(a==m)),
  14=>(a.wrapping_sub(1)&m,u16::from(a!=0)),15=>((a&b)^m,0),
  _=>unreachable!("validated four-bit opcode")
 };
 vec![v,c,u16::from(v==0)]
}
fn valid_id(id:&str)->bool{let mut b=id.bytes();b.next().is_some_and(|c|c.is_ascii_alphabetic())&&id.len()<=24&&b.all(|c|c.is_ascii_alphanumeric()||c==b'_')}
pub fn trace(parts:&[Part],links:&[Link],steps:u16)->Result<Vec<Frame>,Fault>{
 if parts.is_empty()||parts.len()>MAX_PARTS||links.len()>MAX_LINKS||steps>MAX_STEPS{return Err(fault("ARCH_LIMIT","Bounded nonempty graph, 64 parts, 192 links, 128 edges"));}
 let mut ids=BTreeMap::new();let mut registers=vec![0;parts.len()];let mut memories=vec![[0u16;16];parts.len()];
 for(i,p)in parts.iter().enumerate(){
  if !valid_id(&p.id)||ids.insert(p.id.as_str(),i).is_some(){return Err(fault("ARCH_ID",&p.id));}
  if !matches!(p.width,1|4|8|16)||(p.kind==Kind::Decoder&&p.width!=4){return Err(fault("ARCH_WIDTH",&p.id));}
  if p.kind==Kind::Constant||stateful(p.kind){let v=p.initial.ok_or_else(||fault("ARCH_INITIAL",&p.id))?;if v>mask(p.width){return Err(fault("ARCH_INITIAL",&p.id));}registers[i]=v;}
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
  if !stateful(parts[b].kind)&&(parts[b].kind!=Kind::Ram||i==0){next[a].push(b);indegree[b]+=1;}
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
    Kind::Constant|Kind::Register|Kind::Counter|Kind::ShiftRegister=>vec![registers[i]],
    Kind::Alu=>alu(a(),b(),read(&values,i,2),p.width),Kind::Decoder=>vec![1u16<<a()],Kind::Ram=>vec![memories[i][usize::from(a())]],
    Kind::Add=>{let sum=u32::from(a())+u32::from(b());vec![(sum as u16)&mask(p.width),(sum>>p.width)as u16]},
    Kind::And=>vec![a()&b()],Kind::Xor=>vec![a()^b()],Kind::Not=>vec![a()^mask(p.width)],
    Kind::Mux=>vec![if read(&values,i,2)==0{a()}else{b()}],
    Kind::Zero=>vec![u16::from(a()==0)],Kind::Probe=>vec![a()],
   };
  }
  frames.push(Frame{edge,outputs:parts.iter().zip(&values).map(|(p,v)|(p.id.clone(),v.clone())).collect()});
  if edge!=steps{
   // Values are frozen for all registers, so ordering cannot affect an edge.
   for(i,p)in parts.iter().enumerate(){
    match p.kind{
     Kind::Register if read(&values,i,1)==1=>registers[i]=read(&values,i,0),
     Kind::Counter=>{if read(&values,i,1)==1{registers[i]=0;}else if read(&values,i,0)==1{registers[i]=registers[i].wrapping_add(1)&mask(p.width);}},
     Kind::ShiftRegister if read(&values,i,1)==1=>{let q=registers[i];let serial=read(&values,i,0);registers[i]=if read(&values,i,2)==0{((q<<1)|serial)&mask(p.width)}else{(q>>1)|(serial<<(p.width-1))};},
     Kind::Ram if read(&values,i,2)==1=>memories[i][usize::from(read(&values,i,0))]=read(&values,i,1),
     _=>{}
    }
   }
  }
 }
 Ok(frames)
}
