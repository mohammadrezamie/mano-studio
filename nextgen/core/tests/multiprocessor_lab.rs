use mano_core::multiprocessor::*;
fn r(master:u8,address:u16,write:Option<u16>)->Request{Request{master,address,write}}
#[test]
fn all_head_bank_destinations(){
 for code in 0..256u16{
  let req:Vec<_>=(0..4u8).map(|m|r(m,16*((code>>(2*m))&3),Some(u16::from(m)+1))).collect();
  for policy in [Policy::Fixed,Policy::Rotating]{
   let t=fabric(Fabric::Crossbar,policy,&req).unwrap();
   let mut seen=[false;4];let mut count=0;
   for (m,q) in req.iter().enumerate(){let bank=usize::from(q.address/16);if !seen[bank]{seen[bank]=true;count+=1;assert!(t.cycles[0].transfers.iter().any(|x|x.request.master==m as u8));}}
   assert_eq!(t.cycles[0].transfers.len(),count);
   assert_eq!(t.served,[1;4]);
   for q in &req{let last=req.iter().rev().find(|x|x.address==q.address).unwrap();assert_eq!(t.ram[usize::from(q.address)],last.write.unwrap());}
   assert_eq!(fabric(Fabric::Bus,policy,&req).unwrap().cycles.len(),4);
  }
 }
}
#[test]
fn ordering_visibility_and_bounds(){
 let req=[r(0,0,Some(0xabcd)),r(0,16,Some(8)),r(1,0,None),r(2,32,Some(4))];
 let t=fabric(Fabric::Crossbar,Policy::Rotating,&req).unwrap();
 assert_eq!(t.cycles[0].transfers.iter().map(|t|t.request.master).collect::<Vec<_>>(),[0,2]);
 assert_eq!(t.cycles[1].transfers[0].value,0xabcd);assert_eq!(t.cycles[1].transfers[1].bank,1);
 let full:Vec<_>=(0..4u8).flat_map(|m|(0..32).map(move |_|r(m,0,None))).collect();
 let round=fabric(Fabric::Bus,Policy::Rotating,&full).unwrap();
 for (i,c) in round.cycles.iter().enumerate(){assert_eq!(c.transfers[0].request.master,(i%4) as u8);}
 assert_eq!(fabric(Fabric::Bus,Policy::Fixed,&full).unwrap().cycles[31].transfers[0].request.master,0);
 assert_eq!(fabric(Fabric::Bus,Policy::Fixed,&[r(4,0,None)]),Err("MP_RANGE"));
 assert_eq!(fabric(Fabric::Bus,Policy::Fixed,&[r(0,64,None)]),Err("MP_RANGE"));
 assert_eq!(fabric(Fabric::Bus,Policy::Fixed,&vec![r(0,0,None);33]),Err("MP_QUEUE"));
}
#[test]
fn all_twenty_unlocked_interleavings(){
 let mut outcomes=[0;3];for mask in 0..64u32{if mask.count_ones()!=3{continue;}
  let s:Vec<u8>=(0..6).map(|i|((mask>>i)&1) as u8).collect();
  let t=synchronize(false,1,0,&s).unwrap();assert!(t.complete);outcomes[usize::from(t.final_value)]+=1;
 }
 assert_eq!(outcomes,[0,18,2]);
}
#[test]
fn locked_contention_and_wrap(){
 let lost=synchronize(false,1,65535,&[0,1,0,1,0,1]).unwrap();assert_eq!(lost.final_value,0);assert_eq!(lost.expected,1);
 for repeats in 1..=8{for seed in 0..128u32{
  let mut x=seed+1;let mut s=Vec::new();
  for _ in 0..64{x=x.wrapping_mul(1664525).wrapping_add(1013904223);s.push((x>>24) as u8&1);}
  s.extend((0..160).map(|i|(i%2) as u8));
  let t=synchronize(true,repeats,65535,&s).unwrap();assert!(t.complete);assert_eq!(t.final_value,t.expected);
  for f in t.frames{if matches!(f.event,SyncEvent::Read|SyncEvent::Increment|SyncEvent::Write){assert_eq!(f.owner,Some(f.processor));}}
 }}
 assert_eq!(synchronize(true,0,0,&[]),Err("MP_RANGE"));assert_eq!(synchronize(true,1,0,&[2]),Err("MP_RANGE"));
 assert!(!synchronize(true,1,0,&[0,1]).unwrap().complete);
}
#[test]
fn msi_literal_trace(){
 let t=coherence(&[Access::Read{cpu:0,address:0},Access::Read{cpu:1,address:0},Access::Write{cpu:0,address:0,value:7},Access::Read{cpu:1,address:0},Access::Write{cpu:1,address:0,value:9},Access::Evict{cpu:1}]).unwrap();
 assert_eq!(t[2].bus,BusEvent::Upgrade);assert!(t[2].invalidated);assert_eq!(t[2].ram[0],0);
 assert_eq!(t[3].writebacks,[0]);assert_eq!(t[3].value,Some(7));assert_eq!(t[3].lines[0].state,State::Shared);
 assert_eq!(t[4].lines[0].state,State::Invalid);assert_eq!(t[5].ram[0],9);
}
#[test]
fn msi_matches_independent_sequential_memory_oracle(){
 let choices=[Access::Read{cpu:0,address:0},Access::Read{cpu:1,address:0},Access::Write{cpu:0,address:0,value:7},Access::Write{cpu:1,address:0,value:9},Access::Read{cpu:0,address:1},Access::Write{cpu:1,address:1,value:11},Access::Evict{cpu:0},Access::Evict{cpu:1}];
 for mut n in 0..4096{let seq:Vec<_>=(0..4).map(|_|{let a=choices[n%8];n/=8;a}).collect();
  let frames=coherence(&seq).unwrap();let mut expected=[0u16;16];
  for (a,f) in seq.iter().zip(frames){
   match *a{Access::Read{address,..}=>assert_eq!(f.value,Some(expected[usize::from(address)])),Access::Write{address,value,..}=>{expected[usize::from(address)]=value;assert_eq!(f.value,Some(value));},Access::Evict{..}=>assert_eq!(f.value,None)}
   for addr in 0..16{let valid:Vec<_>=f.lines.iter().filter(|l|l.address==Some(addr as u8)&&l.state!=State::Invalid).collect();
    if valid.iter().any(|l|l.state==State::Modified){assert_eq!(valid.len(),1);}else{assert_eq!(f.ram[addr],expected[addr]);}
    for l in valid{assert_eq!(l.value,expected[addr]);}
   }
  }
 }
 assert_eq!(coherence(&[Access::Read{cpu:2,address:0}]),Err("MP_RANGE"));assert_eq!(coherence(&[Access::Read{cpu:0,address:16}]),Err("MP_RANGE"));
}
