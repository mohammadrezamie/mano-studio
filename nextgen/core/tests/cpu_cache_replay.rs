use mano_core::{basic::{Computer,MicroComputer},cache::{self,Config,Replacement as R,WritePolicy as W,Request},cpu_cache::{replay,Access,Kind,Error}};
fn config(ways:u8,r:R,w:W)->Config{Config{ways,replacement:r,policy:w}}
fn event(clock:u16,kind:Kind,address:u16,word:u16)->Access{Access{clock,kind,address,word}}
fn recorded(machine:Computer,interrupts:bool,limit:u16)->(Vec<(u16,u16)>,Vec<Access>,u16){
 let image=machine.memory.iter().enumerate().filter(|(_,w)|**w!=0).map(|(a,w)|(a as u16,*w)).collect();
 let mut m=if interrupts{MicroComputer::with_interrupts(machine)}else{MicroComputer::new(machine)};
 let mut events=Vec::new();let mut clocks=0;
 for clock in 1..=limit{
  let t=m.tick().unwrap();clocks=clock;
  assert!(!(t.memory_read.is_some()&&t.memory_write.is_some()));
  if let Some((a,w))=t.memory_read{events.push(event(clock,if t.timing==1&&!t.interrupt{Kind::Fetch}else{Kind::Read},a,w));}
  if let Some((a,w))=t.memory_write{events.push(event(clock,Kind::Write,a,w));}
  if !t.after.running{break;}
 }
 (image,events,clocks)
}
#[test]
fn actual_cpu_trace_full_address_indirect_fetch_and_store(){
 let mut m=Computer::default();m.set_pc(0x100).unwrap();
 // LDA I 0xFFE; STA 0xFFD; LDA 0xFFD; HLT. Pointer uses full 12-bit address.
 m.memory[0x100]=0xaffe;m.memory[0x101]=0x3ffd;m.memory[0x102]=0x2ffd;m.memory[0x103]=0x7001;
 m.memory[0xffe]=0x0fff;m.memory[0xfff]=0xcafe;
 let (image,events,clocks)=recorded(m,false,32);
 assert_eq!(events.iter().map(|e|(e.kind,e.address,e.word)).collect::<Vec<_>>(),[
  (Kind::Fetch,0x100,0xaffe),(Kind::Read,0xffe,0x0fff),(Kind::Read,0xfff,0xcafe),
  (Kind::Fetch,0x101,0x3ffd),(Kind::Write,0xffd,0xcafe),
  (Kind::Fetch,0x102,0x2ffd),(Kind::Read,0xffd,0xcafe),(Kind::Fetch,0x103,0x7001)
 ]);
 for ways in [1,2,4,8]{for r in [R::Lru,R::Fifo]{for w in [W::Back,W::Through]{
  let trace=replay(config(ways,r,w),&image,&events,clocks).unwrap();
  assert_eq!(trace.ram.len(),4096);
  assert_eq!(trace.frames.iter().map(|f|f.value.unwrap()).collect::<Vec<_>>(),events.iter().map(|e|e.word).collect::<Vec<_>>());
  for prefix in 1..=events.len(){let t=replay(config(ways,r,w),&image,&events[..prefix],events[prefix-1].clock).unwrap();assert_eq!(t.frames,trace.frames[..prefix]);}
 }}}
}
#[test]
fn actual_self_modifying_and_interrupt_writes_are_not_lost(){
 let mut m=Computer::default();m.set_pc(0x100).unwrap();m.ac=0x7001;
 m.memory[0x100]=0x3102;m.memory[0x101]=0x4102;m.memory[0x102]=0x7800;
 let (image,events,clocks)=recorded(m,false,32);
 assert!(events.iter().any(|e|e.kind==Kind::Write&&e.address==0x102&&e.word==0x7001));
 assert_eq!(events.last().unwrap().word,0x7001);
 replay(config(1,R::Lru,W::Back),&image,&events,clocks).unwrap();
 let mut m=Computer::default();m.set_pc(0x100).unwrap();m.fgi=true;m.fgo=false;
 m.memory[0x100]=0xf080;m.memory[0x101]=0x7800;m.memory[0x102]=0x7001;m.memory[1]=0x7001;
 let (image,events,clocks)=recorded(m,true,32);
 assert!(events.iter().any(|e|e.kind==Kind::Write&&e.address==0));
 replay(config(4,R::Fifo,W::Through),&image,&events,clocks).unwrap();
}
#[test]
fn seeded_high_address_dirty_eviction_and_legacy_domain_are_distinct(){
 let image=[(0xfff,0xbeef),(0xfdf,0x1234)];
 let q=[event(2,Kind::Read,0xfff,0xbeef),event(4,Kind::Write,0xfff,0xcafe),event(6,Kind::Read,0xfdf,0x1234),event(9,Kind::Read,0xfff,0xcafe)];
 let t=replay(config(1,R::Lru,W::Back),&image,&q,9).unwrap();
 assert_eq!(t.frames[2].ram_writes,4);assert_eq!(t.frames[2].evicted_block,Some(1023));assert_eq!(t.frames[3].value,Some(0xcafe));assert_eq!(t.ram[4095],0xcafe);
 let old=config(1,R::Lru,W::Back);
 assert_eq!(cache::trace(old,&[Request::Read(4095)]),Err(cache::Error::Address));
 assert_eq!(cache::trace(old,&[Request::Read(0);257]),Err(cache::Error::Limit));
 assert_eq!(cache::trace(old,&[Request::Read(0)]).unwrap().ram.len(),1024);
}
#[test]
fn malformed_recordings_and_capacity_fail_closed(){
 let c=config(8,R::Lru,W::Back);let q=[event(1,Kind::Read,0,0)];
 assert_eq!(replay(c,&[(0,1),(0,1)],&q,1),Err(Error::Image));
 assert_eq!(replay(c,&[(4096,1)],&q,1),Err(Error::Image));
 assert_eq!(replay(c,&[(0,1)],&q,1),Err(Error::WordMismatch(1)));
 assert_eq!(replay(c,&[],&[event(2,Kind::Read,0,0),event(2,Kind::Write,0,1)],3),Err(Error::Event));
 assert_eq!(replay(c,&[],&[event(0,Kind::Read,0,0)],1),Err(Error::Event));
 assert_eq!(replay(c,&[],&[event(2,Kind::Read,0,0)],1),Err(Error::Event));
 assert_eq!(replay(c,&[],&[event(1,Kind::Read,4096,0)],1),Err(Error::Event));
 assert_eq!(replay(c,&[],&[],1),Err(Error::Limit));
 assert_eq!(replay(c,&[],&q,4097),Err(Error::Limit));
 assert_eq!(replay(config(3,R::Lru,W::Back),&[],&q,1),Err(Error::Cache(cache::Error::Config)));
 let q:Vec<_>=(0..4096u16).map(|a|event(a+1,Kind::Write,a,a^0xaaaa)).collect();
 let trace=replay(c,&[],&q,4096).unwrap();assert_eq!(trace.frames.len(),4096);
 assert_eq!(trace.frames.last().unwrap().totals.hits+trace.frames.last().unwrap().totals.misses,4096);
}
