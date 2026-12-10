use mano_core::cache::{trace,decode,Config,Replacement as R,WritePolicy as W,Request as Q,Error};
fn config(ways:u8,replacement:R,policy:W)->Config{Config{ways,replacement,policy}}
#[test]
fn all_addresses_reconstruct_for_all_associativities(){
 for ways in [1,2,4,8]{for address in 0..1024{let (t,s,o)=decode(config(ways,R::Lru,W::Back),address).unwrap();assert_eq!((t*u16::from(8/ways)+u16::from(s))*4+u16::from(o),address);assert!(s<8/ways&&o<4);}}
}
#[test]
fn conflict_fifo_lru_and_dirty_writeback_literal_cases(){
 let requests=[Q::Read(0),Q::Read(32),Q::Read(0),Q::Read(32),Q::Read(1),Q::Read(33)];
 for (ways,hits) in [(1,0),(2,4),(4,4),(8,4)]{let t=trace(config(ways,R::Lru,W::Back),&requests).unwrap();let last=t.frames.last().unwrap();assert_eq!(last.totals.hits,hits);assert_eq!(last.totals.reads,4*u32::from(6-hits));}
 for (r,eviction) in [(R::Lru,8),(R::Fifo,0)]{let t=trace(config(2,r,W::Back),&[Q::Read(0),Q::Read(32),Q::Read(0),Q::Read(64)]).unwrap();assert_eq!(t.frames[3].evicted_block,Some(eviction));}
 let t=trace(config(1,R::Lru,W::Back),&[Q::Write(0,0x1234),Q::Read(32),Q::Write(33,0xabcd),Q::Flush,Q::Flush,Q::Read(33)]).unwrap();
 assert_eq!(t.frames[0].ram_writes,0);assert!(t.frames[0].lines[0].dirty);
 assert_eq!(t.frames[1].ram_writes,4);assert_eq!(t.frames[3].ram_writes,4);assert_eq!(t.frames[4].ram_writes,0);assert_eq!(t.frames[5].hit,Some(true));assert_eq!(t.ram[0],0x1234);assert_eq!(t.ram[33],0xabcd);
}
#[test]
fn all_policies_match_flat_memory_and_independent_ordered_set_oracle(){
 for ways in [1,2,4,8]{for replacement in [R::Lru,R::Fifo]{for policy in [W::Back,W::Through]{for seed in 1..=64u32{
  let c=config(ways,replacement,policy);let mut rng=seed;let mut requests=Vec::new();let mut flat=vec![0u16;1024];
  for i in 0..255{rng=rng.wrapping_mul(1664525).wrapping_add(1013904223);let address=((rng>>12)%1024) as u16;let value=(rng>>16) as u16;requests.push(if i%29==0{Q::Flush}else if rng&1==0{Q::Write(address,value)}else{Q::Read(address)});}
  requests.push(Q::Flush);let t=trace(c,&requests).unwrap();
  let sets=usize::from(8/ways);let mut order=vec![Vec::<u16>::new();sets];let mut dirty=vec![false;256];let mut backing=vec![0u16;1024];let mut h=0;let mut m=0;let mut reads=0;let mut writes=0;
  for (&request,f) in requests.iter().zip(&t.frames){
   let mut expected_reads=0;let mut expected_writes=0;
   if request==Q::Flush{
    for block in 0..256{if dirty[block]{expected_writes+=4;dirty[block]=false;backing[block*4..block*4+4].copy_from_slice(&flat[block*4..block*4+4]);}}
    assert_eq!(f.hit,None);assert_eq!(f.value,None);
   }else{
    let (a,value)=match request{Q::Read(a)=>(a,None),Q::Write(a,v)=>(a,Some(v)),_=>unreachable!()};let block=a/4;let b=usize::from(block);let s=b%sets;let q=&mut order[s];let position=q.iter().position(|&x|x==block);let hit=position.is_some();
    let mut evicted=None;
    if let Some(i)=position{h+=1;if replacement==R::Lru{q.remove(i);q.push(block);}}else{m+=1;expected_reads=4;if q.len()==usize::from(ways){let old=q.remove(0);evicted=Some(old);let old=usize::from(old);if dirty[old]{dirty[old]=false;expected_writes+=4;backing[old*4..old*4+4].copy_from_slice(&flat[old*4..old*4+4]);}}q.push(block);}
    if let Some(v)=value{flat[usize::from(a)]=v;if policy==W::Back{dirty[b]=true;}else{expected_writes+=1;backing[usize::from(a)]=v;}}
    assert_eq!((f.hit,f.value,f.evicted_block),(Some(hit),Some(flat[usize::from(a)]),evicted));
   }
   assert_eq!((f.ram_reads,f.ram_writes),(expected_reads,expected_writes));
   reads+=u32::from(expected_reads);writes+=u32::from(expected_writes);
   assert_eq!((f.totals.hits,f.totals.misses,f.totals.reads,f.totals.writes),(h,m,reads,writes));
   for (i,line) in f.lines.iter().enumerate(){if let Some(tag)=line.tag{let s=i/usize::from(ways);let b=usize::from(tag)*sets+s;assert!(order[s].contains(&(b as u16)));assert_eq!(line.dirty,dirty[b]);assert_eq!(line.data.as_slice(),&flat[b*4..b*4+4]);}}
  }
  assert_eq!(t.ram,flat);assert_eq!(t.ram,backing);
 }}}}
}
#[test]
fn invalid_inputs_are_rejected_before_any_trace(){
 assert_eq!(trace(config(3,R::Lru,W::Back),&[]),Err(Error::Config));
 assert_eq!(trace(config(1,R::Lru,W::Back),&[Q::Write(0,1),Q::Read(1024)]),Err(Error::Address));
 assert_eq!(trace(config(1,R::Lru,W::Back),&[Q::Flush;257]),Err(Error::Limit));
}
