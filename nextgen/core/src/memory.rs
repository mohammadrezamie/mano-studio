//! Chapter 12 word-addressed RAM organization and content-addressable memory.
//! Ideal functional model, no electrical timing or virtual address translation.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Config{pub address_bits:u8,pub chip_bits:u8,pub banks:u8,pub lanes:u8,pub interleaved:bool}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Request{Read{address:u16,enabled:bool},Write{address:u16,value:u32,enabled:bool}}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Config,Address,Word,Limit}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Selection{pub bank:u8,pub local:u16,pub cs_n:Vec<u8>}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{pub selection:Selection,pub pieces:Vec<u8>,pub value:Option<u32>,pub before:u32,pub after:u32}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Trace{pub depth:u16,pub width:u8,pub size:u16,pub frames:Vec<Frame>}
fn valid(c:Config)->bool{matches!(c.address_bits,4|8)&&matches!(c.chip_bits,4|8)&&matches!(c.banks,1|2|4)&&matches!(c.lanes,1|2|4)}
fn dims(c:Config)->Result<(u16,u8,u16),Error>{
 if !valid(c){return Err(Error::Config);}
 let depth=1u16<<c.address_bits;Ok((depth,c.chip_bits*c.lanes,depth*u16::from(c.banks)))
}
pub fn decode(c:Config,address:u16,enabled:bool)->Result<Selection,Error>{
 let (depth,_,size)=dims(c)?;if address>=size{return Err(Error::Address);}
 let (bank,local)=if c.interleaved{((address%u16::from(c.banks)) as u8,address/u16::from(c.banks))}else{((address/depth) as u8,address%depth)};
 Ok(Selection{bank,local,cs_n:(0..c.banks).map(|i|u8::from(!enabled||i!=bank)).collect()})
}
pub fn slices(c:Config,value:u32)->Result<Vec<u8>,Error>{
 let (_,width,_)=dims(c)?;
 if u64::from(value)>=(1u64<<width){return Err(Error::Word);}
 let mask=(1u32<<c.chip_bits)-1;
 Ok((0..c.lanes).map(|i|((value>>(i*c.chip_bits))&mask) as u8).collect())
}
pub fn trace(c:Config,requests:&[Request])->Result<Trace,Error>{
 let (depth,width,size)=dims(c)?;
 if requests.len()>256{return Err(Error::Limit);}
 for &r in requests{match r{Request::Read{address,enabled}=>{decode(c,address,enabled)?;},Request::Write{address,value,enabled}=>{decode(c,address,enabled)?;slices(c,value)?;}}}
 // Separate physical chip storage, indexed by bank, lane, local word.
 let mut chips=vec![vec![vec![0u8;usize::from(depth)];usize::from(c.lanes)];usize::from(c.banks)];
 let mut frames=Vec::with_capacity(requests.len());
 for &r in requests{
  let (address,enabled,write)=match r{Request::Read{address,enabled}=>(address,enabled,None),Request::Write{address,value,enabled}=>(address,enabled,Some(value))};
  let selection=decode(c,address,enabled)?;let local=usize::from(selection.local);let bank=&mut chips[usize::from(selection.bank)];
  let read=|bank:&[Vec<u8>]|bank.iter().enumerate().fold(0u32,|word,(i,chip)|word|(u32::from(chip[local])<<(i*usize::from(c.chip_bits))));
  let before=read(bank);
  let pieces=if let Some(value)=write{slices(c,value)?}else{slices(c,before)?};
  if enabled&&write.is_some(){for (chip,&piece) in bank.iter_mut().zip(&pieces){chip[local]=piece;}}
  let after=read(bank);
  frames.push(Frame{selection,pieces,value:if enabled&&write.is_none(){Some(after)}else{None},before,after});
 }
 Ok(Trace{depth,width,size,frames})
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct CamResult{pub comparisons:[Option<u8>;8],pub matches:Vec<u8>,pub first:Option<u8>}
/// A one mask bit participates in comparison. Invalid rows never match.
pub fn cam(words:[Option<u8>;8],key:u8,mask:u8)->CamResult{
 let comparisons=words.map(|word|word.map(|v|(v^key)&mask));
 let matches:Vec<u8>=comparisons.iter().enumerate().filter_map(|(i,&v)|(v==Some(0)).then_some(i as u8)).collect();
 CamResult{first:matches.first().copied(),comparisons,matches}
}
