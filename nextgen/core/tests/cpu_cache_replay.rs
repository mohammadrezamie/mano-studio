use mano_core::{cache::{self,Config,Replacement,WritePolicy,Request},cpu_cache::{self,Event,Kind,Error}};
fn config(ways:u8,policy:WritePolicy)->Config{Config{ways,replacement:Replacement::Lru,policy}}
fn e(clock:u16,kind:Kind,address:u16,word:u16)->Event{Event{clock,kind,address,word}}
#[test]
fn full_cpu_address_space_and_dirty_eviction_preserve_recorded_words(){
 let image=[(0xfff,0x7001),(0x7ff,0xabcd),(0x3ff,0x1234)];
 let events=[e(2,Kind::Fetch,0xfff,0x7001),e(5,Kind::Read,0x7ff,0xabcd),e(6,Kind::Write,0xfff,0xcafe),e(8,Kind::Read,0x3ff,0x1234),e(11,Kind::Fetch,0xfff,0xcafe)];
 for policy in [WritePolicy::Back,WritePolicy::Through]{for ways in [1,2,4,8]{
  let t=cpu_cache::replay(config(ways,policy),&image,&events).unwrap();
  assert_eq!(t.frames.last().unwrap().value,Some(0xcafe));
  assert_eq!(t.ram.len(),4096);
  assert_eq!(t.frames[0].tag,Some(1023/(8/u16::from(ways))));
  if ways==1{assert_eq!(t.frames[4].totals.hits,0);assert_eq!(t.ram[4095],0xcafe);}
  if ways>=4{assert_eq!(t.frames[4].totals.hits,2);}
  if policy==WritePolicy::Through{assert_eq!(t.ram[4095],0xcafe);}
 }}
 assert_eq!(cache::decode(config(1,WritePolicy::Back),1024),Err(cache::Error::Address));
 assert_eq!(cache::trace(config(1,WritePolicy::Back),&[Request::Read(4095)]).unwrap_err(),cache::Error::Address);
}
#[test]
fn rejects_duplicate_image_order_address_and_inconsistent_reads(){
 let c=config(1,WritePolicy::Back);
 assert_eq!(cpu_cache::replay(c,&[(0,1),(0,2)],&[]).unwrap_err(),Error::Image);
 assert_eq!(cpu_cache::replay(c,&[(4096,1)],&[]).unwrap_err(),Error::Image);
 assert_eq!(cpu_cache::replay(c,&[],&[e(0,Kind::Read,0,0)]).unwrap_err(),Error::Event);
 assert_eq!(cpu_cache::replay(c,&[],&[e(4097,Kind::Read,0,0)]).unwrap_err(),Error::Event);
 assert_eq!(cpu_cache::replay(c,&[],&[e(1,Kind::Read,4096,0)]).unwrap_err(),Error::Event);
 assert_eq!(cpu_cache::replay(c,&[],&[e(2,Kind::Read,0,0),e(1,Kind::Read,0,0)]).unwrap_err(),Error::Event);
 assert_eq!(cpu_cache::replay(c,&[],&[e(1,Kind::Write,0,1),e(1,Kind::Read,0,1)]).unwrap_err(),Error::Event);
 assert_eq!(cpu_cache::replay(c,&[],&[e(1,Kind::Fetch,0,1)]).unwrap_err(),Error::Value);
 assert!(cpu_cache::replay(c,&[],&[e(1,Kind::Read,0,0),e(1,Kind::Write,0,1)]).is_ok());
 assert_eq!(cpu_cache::replay(c,&[],&vec![e(1,Kind::Read,0,0);8193]).unwrap_err(),Error::Event);
}
#[test]
fn seeded_full_capacity_streams_match_independent_word_oracle(){
 for seed in 0..8u32{
  let image:Vec<_>=(0..4096u16).map(|a|(a,a^0xace1)).collect();
  let mut ram:Vec<_>=image.iter().map(|&(_,w)|w).collect();
  let mut rng=seed+1;
  let mut events=Vec::new();
  for clock in 1..=4096u16{
   rng=rng.wrapping_mul(1664525).wrapping_add(1013904223);
   let a=((rng>>12)&4095) as u16;
   events.push(e(clock,if clock%3==0{Kind::Fetch}else{Kind::Read},a,ram[usize::from(a)]));
   if clock%2==0{let w=(rng>>16) as u16;ram[usize::from(a)]=w;events.push(e(clock,Kind::Write,a,w));}
  }
  for replacement in [Replacement::Lru,Replacement::Fifo]{for policy in [WritePolicy::Back,WritePolicy::Through]{for ways in [1,2,4,8]{
   let t=cpu_cache::replay(Config{ways,replacement,policy},&image,&events).unwrap();
   let last=t.frames.last().unwrap();
   assert_eq!(usize::from(last.totals.hits+last.totals.misses),events.len());
   let mut effective=t.ram.clone();let sets=8/usize::from(ways);
   for (i,line) in last.lines.iter().enumerate(){if let Some(tag)=line.tag{
    let base=(usize::from(tag)*sets+i/usize::from(ways))*4;
    effective[base..base+4].copy_from_slice(&line.data);
   }}
   assert_eq!(effective,ram);
  }}}
 }
}

#[test]
fn actual_basic_computer_program_replays_its_fetch_read_and_write_values(){
 use mano_core::{assembly::assemble_program,basic::{Computer,MicroComputer}};
 let program=assemble_program("ORG F00\nLDA FFF\nSTA 7FF\nBUN F00\nORG FFF\nHEX CAFE\nORG 7FF\nHEX 0000\nEND").unwrap();
 let image:Vec<_>=program.words.iter().map(|w|(w.address,w.word)).collect();
 let mut machine=Computer::default();machine.load_program(&program).unwrap();
 let mut cpu=MicroComputer::new(machine);let mut events=Vec::new();
 for clock in 1..=48u16{
  let t=cpu.tick().unwrap();
  if let Some((a,w))=t.memory_read{events.push(e(clock,if t.timing==1&&!t.interrupt{Kind::Fetch}else{Kind::Read},a,w));}
  if let Some((a,w))=t.memory_write{events.push(e(clock,Kind::Write,a,w));}
 }
 assert!(events.iter().any(|e|e.kind==Kind::Fetch&&e.address==0xf00));
 assert!(events.iter().any(|e|e.kind==Kind::Read&&e.address==0xfff&&e.word==0xcafe));
 assert!(events.iter().any(|e|e.kind==Kind::Write&&e.address==0x7ff&&e.word==0xcafe));
 for ways in [1,2,4,8]{for policy in [WritePolicy::Back,WritePolicy::Through]{
  let trace=cpu_cache::replay(config(ways,policy),&image,&events).unwrap();
  assert_eq!(trace.frames.len(),events.len());
  assert!(trace.frames.iter().zip(&events).all(|(f,e)|f.value==Some(e.word)));
 }}
}

#[test]
fn full_event_capacity_and_same_clock_order_are_admitted(){
 let mut events=Vec::new();
 for clock in 1..=4096u16{
  events.push(e(clock,Kind::Read,4095,clock-1));
  events.push(e(clock,Kind::Write,4095,clock));
 }
 let result=cpu_cache::replay(config(1,WritePolicy::Back),&[],&events).unwrap();
 assert_eq!(result.frames.len(),8192);
 assert_eq!(result.frames.last().unwrap().totals.hits,8191);
 assert_eq!(result.frames.last().unwrap().value,Some(4096));
}

#[test]
fn literal_policy_experiment_distinguishes_recency_insertion_and_pending_writes(){
 // Two ways, one set. A write hit makes A recently used but does not change FIFO age.
 let image=[(0,1),(16,2),(32,3)];
 let events=[e(1,Kind::Read,0,1),e(2,Kind::Read,16,2),e(3,Kind::Write,0,9),e(4,Kind::Read,32,3),e(5,Kind::Read,0,9)];
 for replacement in [Replacement::Lru,Replacement::Fifo]{
  for policy in [WritePolicy::Back,WritePolicy::Through]{
   let t=cpu_cache::replay(Config{ways:2,replacement,policy},&image,&events).unwrap();
   let victim=&t.frames[3];let last=&t.frames[4];let lru=replacement==Replacement::Lru;let back=policy==WritePolicy::Back;
   assert_eq!(victim.evicted_block,Some(if lru{4}else{0}));
   assert_eq!(victim.written_back,!lru&&back);
   assert_eq!(last.hit,Some(lru));assert_eq!(last.value,Some(9));
   assert_eq!(last.totals.hits,if lru{2}else{1});
   assert_eq!(last.totals.misses,if lru{3}else{4});
   assert_eq!(last.totals.reads,if lru{12}else{16});
   assert_eq!(last.totals.writes,if !back{1}else if lru{0}else{4});
   assert_eq!(last.lines.iter().filter(|l|l.dirty).count(),if back&&lru{1}else{0});
   assert_eq!(t.ram[0],if back&&lru{1}else{9});
  }
 }
}

#[test]
fn literal_four_word_block_data_and_dirty_eviction_are_independent_of_ui(){
 let image=[(0xffc,1),(0xffd,2),(0xffe,3),(0xfff,4),(0x7ff,5)];
 let events=[e(1,Kind::Read,0xfff,4),e(2,Kind::Write,0xffe,9),e(3,Kind::Read,0x7ff,5),e(4,Kind::Read,0xffe,9)];
 for policy in [WritePolicy::Back,WritePolicy::Through]{
  let t=cpu_cache::replay(config(1,policy),&image,&events).unwrap();
  assert_eq!(t.frames[0].lines[7].data,[1,2,3,4]);
  assert_eq!(t.frames[1].lines[7].data,[1,2,9,4]);
  assert_eq!(t.frames[1].lines[7].dirty,policy==WritePolicy::Back);
  assert_eq!(t.frames[2].lines[7].data,[0,0,0,5]);
  assert_eq!(t.frames[2].written_back,policy==WritePolicy::Back);
  assert_eq!(t.frames[3].lines[7].data,[1,2,9,4]);
  assert_eq!(&t.ram[4092..4096],&[1,2,9,4]);
 }
}
