//! Ideal single-level word-addressed cache for Chapter 12.
//! Eight four-word lines; write allocate. Standalone RAM: 1024 zero words.
//! CPU replay may seed a separate 4096-word image; it never changes the CPU.
//! Traffic counts words, not processor clocks or physical latency.
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Replacement{Lru,Fifo}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum WritePolicy{Back,Through}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Config{pub ways:u8,pub replacement:Replacement,pub policy:WritePolicy}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Request{Read(u16),Write(u16,u16),Flush}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Error{Config,Address,Limit}
#[derive(Clone,Copy,Debug,Default,PartialEq,Eq)]
pub struct Line{pub tag:Option<u16>,pub data:[u16;4],pub dirty:bool,pub inserted:u16,pub used:u16}
#[derive(Clone,Copy,Debug,Default,PartialEq,Eq)]
pub struct Totals{pub hits:u16,pub misses:u16,pub reads:u32,pub writes:u32}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Frame{
 pub request:Request,pub address:Option<u16>,pub tag:Option<u16>,pub set:Option<u8>,pub offset:Option<u8>,pub way:Option<u8>,
 pub hit:Option<bool>,pub value:Option<u16>,pub evicted_block:Option<u16>,pub written_back:bool,
 pub ram_reads:u8,pub ram_writes:u8,pub lines:[Line;8],pub totals:Totals,
}
#[derive(Clone,Debug,PartialEq,Eq)]
pub struct Trace{pub config:Config,pub frames:Vec<Frame>,pub ram:Vec<u16>}
pub const MAX_REQUESTS:usize=256;
fn valid(c:Config)->bool{matches!(c.ways,1|2|4|8)}
pub fn decode(c:Config,address:u16)->Result<(u16,u8,u8),Error>{
 if !valid(c){return Err(Error::Config);}
 if address>=1024{return Err(Error::Address);}
 Ok(decode_word(c,address))
}
fn decode_word(c:Config,address:u16)->(u16,u8,u8){
 let sets=8/u16::from(c.ways);let block=address/4;
 (block/sets,(block%sets) as u8,(address%4) as u8)
}
fn writeback(line:&mut Line,set:usize,sets:usize,ram:&mut [u16])->u8{
 if !line.dirty{return 0;}
 let base=(usize::from(line.tag.expect("dirty line is valid"))*sets+set)*4;
 ram[base..base+4].copy_from_slice(&line.data);line.dirty=false;4
}
pub fn trace(c:Config,requests:&[Request])->Result<Trace,Error>{
 run(c,requests,vec![0;1024],MAX_REQUESTS)
}
/// Full 12-bit Basic Computer word-address space, with a bounded recorded stream.
/// The original standalone API retains its 1024-word/256-request contract.
pub(crate) fn trace_cpu_image(c:Config,requests:&[Request],ram:Vec<u16>)->Result<Trace,Error>{
 if ram.len()!=4096{return Err(Error::Config);}
 run(c,requests,ram,crate::cpu_cache::MAX_EVENTS)
}
fn run(c:Config,requests:&[Request],mut ram:Vec<u16>,limit:usize)->Result<Trace,Error>{
 if !valid(c){return Err(Error::Config);}
 if requests.len()>limit{return Err(Error::Limit);}
 for &request in requests{match request{Request::Read(a)|Request::Write(a,_) if usize::from(a)>=ram.len()=>return Err(Error::Address),_=>{}}}
 let ways=usize::from(c.ways);let sets=8/ways;
 let mut lines=[Line::default();8];let mut totals=Totals::default();
 let mut frames=Vec::with_capacity(requests.len());
 for (i,&request) in requests.iter().enumerate(){
  let time=(i+1) as u16;
  let mut f=Frame{request,address:None,tag:None,set:None,offset:None,way:None,hit:None,value:None,evicted_block:None,written_back:false,ram_reads:0,ram_writes:0,lines,totals};
  if request==Request::Flush{
   for (index,line) in lines.iter_mut().enumerate(){f.ram_writes+=writeback(line,index/ways,sets,&mut ram);}
   f.written_back=f.ram_writes>0;
  }else{
   let (address,write)=match request{Request::Read(a)=>(a,None),Request::Write(a,v)=>(a,Some(v)),Request::Flush=>unreachable!()};
   let (tag,set,offset)=decode_word(c,address);
   let set_i=usize::from(set);let start=set_i*ways;
   let group=&mut lines[start..start+ways];
   let hit=group.iter().position(|line|line.tag==Some(tag));
   let way=if let Some(way)=hit{totals.hits+=1;way}else{
    totals.misses+=1;
    let way=group.iter().position(|line|line.tag.is_none()).unwrap_or_else(||{
     (0..ways).min_by_key(|&j|match c.replacement{Replacement::Lru=>group[j].used,Replacement::Fifo=>group[j].inserted}).unwrap()
    });
    let line=&mut group[way];f.evicted_block=line.tag.map(|t|t*sets as u16+u16::from(set));
    f.ram_writes=writeback(line,set_i,sets,&mut ram);f.written_back=f.ram_writes>0;
    let base=usize::from(address-u16::from(offset));
    let mut data=[0;4];data.copy_from_slice(&ram[base..base+4]);
    *line=Line{tag:Some(tag),data,dirty:false,inserted:time,used:time};f.ram_reads=4;way
   };
   let line=&mut group[way];line.used=time;
   if let Some(value)=write{
    line.data[usize::from(offset)]=value;
    match c.policy{WritePolicy::Back=>line.dirty=true,WritePolicy::Through=>{ram[usize::from(address)]=value;f.ram_writes+=1;}}
   }
   f.address=Some(address);f.tag=Some(tag);f.set=Some(set);f.offset=Some(offset);f.way=Some(way as u8);
   f.hit=Some(hit.is_some());f.value=Some(line.data[usize::from(offset)]);
  }
  totals.reads+=u32::from(f.ram_reads);totals.writes+=u32::from(f.ram_writes);f.lines=lines;f.totals=totals;frames.push(f);
 }
 Ok(Trace{config:c,frames,ram})
}
