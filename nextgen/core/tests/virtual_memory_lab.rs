use mano_core::virtual_memory::{trace,Policy as P,Request as Q,Error};
#[test]
fn dirty_reload_and_fifo_lru_diverge(){
 for (p,victim) in [(P::Fifo,0),(P::Lru,1)]{
 let t=trace(p,4,&[Q::Write(0,0xcafe),Q::Read(16),Q::Read(32),Q::Read(48),Q::Read(0),Q::Read(64),Q::Read(0)]).unwrap();
 assert!(t[4].hit);assert_eq!(t[5].evicted,Some(victim));assert_eq!(t[5].written_back,victim==0);assert_eq!(t[6].value,0xcafe);
 assert!(!t[5].tlb.iter().any(|&(v,_)|v==victim));assert_eq!(t[6].fault,victim==0);
 }
}
#[test]
fn all_policies_match_independent_page_queue_and_flat_word_oracle(){
 for p in [P::Fifo,P::Lru]{for size in [2,4]{for seed in 1..=64u32{
 let mut state=seed;let requests:Vec<_>=(0..256).map(|i|{state=state.wrapping_mul(1664525).wrapping_add(1013904223);let a=((state>>12)&255) as u16;if i%3==0{Q::Write(a,(state>>16) as u16)}else{Q::Read(a)}}).collect();
 let frames=trace(p,size,&requests).unwrap();let mut flat=[0u16;256];let mut resident=Vec::<u8>::new();let mut tlb=Vec::<u8>::new();let mut dirty=[false;16];let mut hits=0;let mut faults=0;let mut outs=0;
 for (&r,f) in requests.iter().zip(frames){
 let (a,w)=match r{Q::Read(a)=>(a,None),Q::Write(a,v)=>(a,Some(v))};let vpn=(a/16) as u8;let page=usize::from(vpn);let hit=tlb.contains(&vpn);let fault=!resident.contains(&vpn);let mut evicted=None;let mut wb=false;
 if hit{hits+=1;}
 if fault{faults+=1;if resident.len()==4{let v=resident.remove(0);evicted=Some(v);tlb.retain(|&x|x!=v);wb=dirty[usize::from(v)];if wb{outs+=1;}dirty[usize::from(v)]=false;}resident.push(vpn);}
 else if p==P::Lru{resident.retain(|&x|x!=vpn);resident.push(vpn);}
 tlb.retain(|&x|x!=vpn);tlb.push(vpn);if tlb.len()>usize::from(size){tlb.remove(0);}
 if let Some(v)=w{flat[usize::from(a)]=v;dirty[page]=true;}
 assert_eq!((f.hit,f.fault,f.evicted,f.written_back,f.value),(hit,fault,evicted,wb,flat[usize::from(a)]));
 assert_eq!((f.totals.hits,f.totals.faults,f.totals.page_ins,f.totals.page_outs),(hits,faults,faults,outs));
 assert_eq!(f.physical,f.frame*16+(a%16) as u8);assert_eq!(f.tlb.iter().map(|&(v,_)|v).collect::<Vec<_>>(),tlb);
 for (v,page) in f.pages.iter().enumerate(){assert_eq!(page.frame.is_some(),resident.contains(&(v as u8)));assert_eq!(page.dirty,dirty[v]);if let Some(frame)=page.frame{assert_eq!(f.owners[usize::from(frame)],Some(v as u8));assert_eq!(f.ram[usize::from(frame)].as_slice(),&flat[v*16..v*16+16]);}}
 for &(v,frame) in &f.tlb{assert_eq!(f.pages[usize::from(v)].frame,Some(frame));}
 }
 }}}
}
#[test]
fn bounds_and_all_virtual_addresses(){
 assert_eq!(trace(P::Lru,1,&[]),Err(Error::Config));assert_eq!(trace(P::Lru,2,&[Q::Read(256)]),Err(Error::Address));assert_eq!(trace(P::Lru,2,&[Q::Read(0);257]),Err(Error::Limit));
 let r:Vec<_>=(0..256).map(Q::Read).collect();let t=trace(P::Lru,2,&r).unwrap();
 for (i,f) in t.iter().enumerate(){assert_eq!(usize::from(f.vpn)*16+usize::from(f.offset),i);assert_eq!(f.value,0);}
 assert_eq!(t[255].totals.faults,16);assert_eq!(t[255].totals.hits,240);
}
