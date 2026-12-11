//! Chapter 11 ideal DMA bus and synchronous FIFO, separate from Basic Computer.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Mode{Burst,Steal}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Direction{ToMemory,FromMemory}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Range,Capacity,Limit}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct DmaFrame{pub cycle:u16,pub action:&'static str,pub owner:&'static str,pub request:bool,pub grant:bool,pub address:Option<u8>,pub value:Option<u16>,pub remaining:u8,pub irq:bool}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct DmaTrace{pub frames:Vec<DmaFrame>,pub memory:[u16;64],pub device:Vec<u16>}
pub fn dma(mode:Mode,direction:Direction,start:u8,words:&[u16])->Result<DmaTrace,Error>{
 if words.is_empty()||words.len()>64||usize::from(start)+words.len()>64{return Err(Error::Range);}
 let mut memory=[0u16;64];let mut device=Vec::new();
 if direction==Direction::FromMemory{memory[usize::from(start)..usize::from(start)+words.len()].copy_from_slice(words);}
 let mut frames=Vec::new();let mut remaining=words.len() as u8;
 fn emit(frames:&mut Vec<DmaFrame>,action:&'static str,owner:&'static str,request:bool,address:Option<u8>,value:Option<u16>,remaining:u8,irq:bool){
  frames.push(DmaFrame{cycle:frames.len() as u16+1,action,owner,request,grant:owner=="DMA",address,value,remaining,irq});
 }
 for (i,&word) in words.iter().enumerate(){
  if i==0||mode==Mode::Steal{
   emit(&mut frames,"request","CPU",true,None,None,remaining,false);
   emit(&mut frames,"grant","DMA",true,None,None,remaining,false);
  }
  let address=start+i as u8;let value=match direction{Direction::ToMemory=>{memory[usize::from(address)]=word;word},Direction::FromMemory=>{let v=memory[usize::from(address)];device.push(v);v}};
  remaining-=1;
  emit(&mut frames,"transfer","DMA",true,Some(address),Some(value),remaining,false);
  if remaining==0||mode==Mode::Steal{
   emit(&mut frames,"release","CPU",false,None,None,remaining,remaining==0);
   if remaining!=0{emit(&mut frames,"cpu_cycle","CPU",false,None,None,remaining,false);}
  }
 }
 Ok(DmaTrace{frames,memory,device})
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Edge{pub read:bool,pub write:Option<u16>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct FifoFrame{pub read_value:Option<u16>,pub error:Option<&'static str>,pub read_pointer:usize,pub write_pointer:usize,pub contents:Vec<u16>,pub cells:Vec<u16>}
/// Failed edges are recorded without mutating storage or pointers. Full exchange
/// reads the old word before writing the new word; no empty bypass.
pub fn fifo(capacity:usize,edges:&[Edge])->Result<Vec<FifoFrame>,Error>{
 if !matches!(capacity,4|8|16){return Err(Error::Capacity);}
 if edges.len()>256{return Err(Error::Limit);}
 let (mut rp,mut wp,mut depth)=(0,0,0);let mut cells=vec![0u16;capacity];let mut frames=Vec::with_capacity(edges.len());
 for &edge in edges{
  let error=if edge.read&&depth==0{Some("underflow")}else if edge.write.is_some()&&depth==capacity&&!edge.read{Some("overflow")}else{None};
  let mut read_value=None;
  if error.is_none(){
   if edge.read{read_value=Some(cells[rp]);rp=(rp+1)%capacity;depth-=1;}
   if let Some(word)=edge.write{cells[wp]=word;wp=(wp+1)%capacity;depth+=1;}
  }
  let contents=(0..depth).map(|i|cells[(rp+i)%capacity]).collect();
  frames.push(FifoFrame{read_value,error,read_pointer:rp,write_pointer:wp,contents,cells:cells.clone()});
 }
 Ok(frames)
}
