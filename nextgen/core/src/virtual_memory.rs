//! Single-process, word-addressed demand paging. No actual OS or CPU timing.
use crate::memory::cam;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Policy{Fifo,Lru}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Request{Read(u16),Write(u16,u16)}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Config,Address,Limit}
#[derive(Clone,Copy,Debug,Default,PartialEq,Eq)]
pub struct Page{pub frame:Option<u8>,pub dirty:bool,pub loaded:u16,pub used:u16}
#[derive(Clone,Copy,Debug,Default,PartialEq,Eq)]
pub struct Totals{pub accesses:u16,pub hits:u16,pub faults:u16,pub page_ins:u16,pub page_outs:u16}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{
 pub address:u16,pub vpn:u8,pub offset:u8,pub physical:u8,pub frame:u8,pub hit:bool,pub fault:bool,pub value:u16,pub write:bool,pub evicted:Option<u8>,pub written_back:bool,
 pub pages:[Page;16],pub owners:[Option<u8>;4],pub tlb:Vec<(u8,u8)>,pub ram:[[u16;16];4],pub totals:Totals,
}
pub fn trace(policy:Policy,tlb_size:u8,requests:&[Request])->Result<Vec<Frame>,Error>{
 if !matches!(tlb_size,2|4){return Err(Error::Config);}
 if requests.len()>256{return Err(Error::Limit);}
 for &r in requests{if match r{Request::Read(a)|Request::Write(a,_)=>a>=256}{return Err(Error::Address);}}
 let mut pages=[Page::default();16];let mut owners=[None;4];let mut ram=[[0u16;16];4];let mut disk=[[0u16;16];16];
 let mut tlb:Vec<(u8,u8)>=Vec::new();let mut totals=Totals::default();let mut result=Vec::with_capacity(requests.len());
 for &r in requests{
  let (address,write)=match r{Request::Read(a)=>(a,None),Request::Write(a,v)=>(a,Some(v))};
  let vpn=(address/16) as u8;let offset=(address%16) as u8;let p=usize::from(vpn);
  totals.accesses+=1;let time=totals.accesses;
  // Reuse the native masked associative search, with exact four-bit VPN comparison.
  let mut keys=[None;8];for (i,&(key,_)) in tlb.iter().enumerate(){keys[i]=Some(key);}
  let hit=cam(keys,vpn,15).first.map(usize::from);
  let fault=pages[p].frame.is_none();let mut evicted=None;let mut written_back=false;
  if let Some(i)=hit{totals.hits+=1;let entry=tlb.remove(i);tlb.push(entry);}
  if fault{
   totals.faults+=1;totals.page_ins+=1;
   let frame=if let Some(i)=owners.iter().position(Option::is_none){i}else{
    let i=(0..4).min_by_key(|&i|{let v=usize::from(owners[i].expect("all frames occupied"));match policy{Policy::Lru=>pages[v].used,Policy::Fifo=>pages[v].loaded}}).unwrap();
    let victim=owners[i].unwrap();let v=usize::from(victim);evicted=Some(victim);
    if pages[v].dirty{disk[v]=ram[i];totals.page_outs+=1;written_back=true;}
    tlb.retain(|&(key,_)|key!=victim);pages[v]=Page::default();i
   };
   ram[frame]=disk[p];owners[frame]=Some(vpn);pages[p]=Page{frame:Some(frame as u8),dirty:false,loaded:time,used:time};
  }
  let frame=pages[p].frame.unwrap();pages[p].used=time;
  if hit.is_none(){tlb.push((vpn,frame));if tlb.len()>usize::from(tlb_size){tlb.remove(0);}}
  let word=&mut ram[usize::from(frame)][usize::from(offset)];
  if let Some(v)=write{*word=v;pages[p].dirty=true;}
  result.push(Frame{address,vpn,offset,physical:frame*16+offset,frame,hit:hit.is_some(),fault,value:*word,write:write.is_some(),evicted,written_back,pages,owners,tlb:tlb.clone(),ram,totals});
 }
 Ok(result)
}
