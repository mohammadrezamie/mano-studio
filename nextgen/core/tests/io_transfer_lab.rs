use mano_core::io_transfer::{dma,fifo,Mode,Direction,Edge,Error};
#[test]
fn every_dma_range_both_modes_and_directions(){
 for start in 0..64u8{for count in 1..=64usize-usize::from(start){for mode in [Mode::Burst,Mode::Steal]{for direction in [Direction::ToMemory,Direction::FromMemory]{
 let words:Vec<_>=(0..count).map(|i|((i as u16)*997)^0xa55a).collect();
 let t=dma(mode,direction,start,&words).unwrap();
 assert_eq!(t.frames.len(),if mode==Mode::Burst{count+3}else{count*5-1});
 let transfers:Vec<_>=t.frames.iter().filter(|f|f.action=="transfer").collect();assert_eq!(transfers.len(),count);
 for (i,f) in transfers.iter().enumerate(){assert_eq!(f.address,Some(start+i as u8));assert_eq!(f.value,Some(words[i]));assert_eq!(f.owner,"DMA");assert!(f.grant&&f.request);assert_eq!(f.remaining,(count-i-1) as u8);}
 for (i,f) in t.frames.iter().enumerate(){assert_eq!(f.cycle,i as u16+1);assert_eq!(f.grant,f.owner=="DMA");assert_eq!(f.irq,i+1==t.frames.len());}
 assert_eq!(t.frames.last().unwrap().owner,"CPU");assert_eq!(t.memory[usize::from(start)..usize::from(start)+count],words);
 assert_eq!(t.device,if direction==Direction::FromMemory{words}else{vec![]});
 }}}}
 assert_eq!(dma(Mode::Burst,Direction::ToMemory,63,&[1,2]),Err(Error::Range));
 assert_eq!(dma(Mode::Burst,Direction::ToMemory,0,&[]),Err(Error::Range));
}
#[test]
fn fifo_all_capacities_against_queue_oracle(){
 use std::collections::VecDeque;
 for capacity in [4,8,16]{for seed in 1..=128u32{
 let mut state=seed;let edges:Vec<_>=(0..256).map(|_|{state=state.wrapping_mul(1664525).wrapping_add(1013904223);Edge{read:state&256!=0,write:(state&512!=0).then_some((state>>16) as u16)}}).collect();
 let t=fifo(capacity,&edges).unwrap();let mut q=VecDeque::new();let (mut rp,mut wp)=(0,0);let mut cells=vec![0;capacity];
 for (&e,f) in edges.iter().zip(t){
 let error=if e.read&&q.is_empty(){Some("underflow")}else if !e.read&&e.write.is_some()&&q.len()==capacity{Some("overflow")}else{None};
 let mut value=None;if error.is_none(){if e.read{value=q.pop_front();rp=(rp+1)%capacity;}if let Some(v)=e.write{q.push_back(v);cells[wp]=v;wp=(wp+1)%capacity;}}
 assert_eq!(f.error,error);assert_eq!(f.read_value,value);assert_eq!(f.contents,q.iter().copied().collect::<Vec<_>>());assert_eq!(f.cells,cells);assert_eq!((f.read_pointer,f.write_pointer),(rp,wp));
 }
 }}
}
#[test]
fn full_exchange_empty_rejection_and_limits(){
 let mut e:Vec<_>=(0..4).map(|v|Edge{read:false,write:Some(v)}).collect();
 e.push(Edge{read:false,write:Some(99)});e.push(Edge{read:true,write:Some(100)});
 let t=fifo(4,&e).unwrap();assert_eq!(t[4].error,Some("overflow"));assert_eq!(t[4].contents,vec![0,1,2,3]);assert_eq!(t[5].read_value,Some(0));assert_eq!(t[5].contents,vec![1,2,3,100]);
 assert_eq!(fifo(4,&[Edge{read:true,write:Some(1)}]).unwrap()[0].contents,vec![]);
 assert_eq!(fifo(3,&[]),Err(Error::Capacity));assert_eq!(fifo(4,&[Edge{read:false,write:None};257]),Err(Error::Limit));
}
