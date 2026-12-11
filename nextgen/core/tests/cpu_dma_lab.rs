use mano_core::{assembly::assemble_program,basic::Computer,cpu_dma::*};
fn machine()->Computer{
 let mut m=Computer::default();m.load_program(&assemble_program("ORG 100\nLDA 200\nADD 201\nSTA 202\nHLT\nORG 200\nDEC 2\nDEC 3\nDEC 0\nEND").unwrap()).unwrap();m
}
use Action::{Cpu as C,Dma as D};
#[test]
fn literal_shared_memory_and_timing(){
 let schedule=[D,C,C,D,C,C];
 let mut desc=Descriptor{start:0x200,direction:Direction::ToMemory(vec![7,9]),mode:Mode::Burst};
 let b=trace(machine(),&desc,&schedule,&[0x200,0x201,0x202]).unwrap();
 assert_eq!(b.watched,[7,9,16]);assert_eq!(b.frames[0].transfers.len(),2);assert!(b.frames[0].completion);assert!(b.frames[3].idle);
 desc.mode=Mode::Interleaved;
 let i=trace(machine(),&desc,&schedule,&[0x200,0x201,0x202]).unwrap();
 assert_eq!(i.watched,[7,9,10]);assert_eq!(i.frames[2].after.ac,10);assert_eq!(i.frames[3].before,i.frames[3].after);
 assert_eq!(i.frames[2].ticks[4].memory_read,Some((0x201,3)));assert_eq!(i.frames[4].ticks[4].memory_write,Some((0x202,10)));
 assert!(i.frames[3].completion);assert!(!i.registers.running);
}
#[test]
fn device_reads_live_cpu_output(){
 let d=Descriptor{start:0x202,direction:Direction::FromMemory(1),mode:Mode::Interleaved};
 let t=trace(machine(),&d,&[C,C,C,D,C,D],&[0x202]).unwrap();
 assert_eq!(t.output,[5]);assert_eq!(t.watched,[5]);assert!(t.frames[3].completion);assert!(t.frames[5].idle);
 let old=trace(machine(),&d,&[D,C,C,C,C],&[0x202]).unwrap();assert_eq!(old.output,[0]);assert_eq!(old.watched,[5]);
}
#[test]
fn exhaustive_order_against_literal_instruction_reference(){
 // Every 6-action schedule, both modes, 16 input pairs. Oracle executes only
 // four known instruction effects; it does not call either CPU engine.
 for mask in 0..64u32{let schedule:Vec<_>=(0..6).map(|i|if mask&(1<<i)==0{C}else{D}).collect();
 for mode in [Mode::Burst,Mode::Interleaved]{for a in 0..4u16{for b in 0..4u16{
  let d=Descriptor{start:0x200,direction:Direction::ToMemory(vec![a,b]),mode};
  let t=trace(machine(),&d,&schedule,&[0x200,0x201,0x202]).unwrap();
  let(mut mem,mut ac,mut pc,mut cursor)=([2u16,3,0],0u16,0usize,0usize);let mut completed=0;
  for (&event,f) in schedule.iter().zip(&t.frames){
   if event==C{match pc{0=>ac=mem[0],1=>ac=ac.wrapping_add(mem[1]),2=>mem[2]=ac,_=>{}}if pc<4{pc+=1;}}
   else if cursor<2{let end=if mode==Mode::Burst{2}else{cursor+1};while cursor<end{mem[cursor]=[a,b][cursor];cursor+=1;}if cursor==2{completed+=1;}}
   assert_eq!(f.watched,mem);assert_eq!(f.after.ac,ac);assert_eq!(f.remaining,2-cursor);assert_eq!(f.after.sc,0);
   if event==D{assert_eq!(f.before,f.after);assert!(f.ticks.is_empty());}else{assert!(f.transfers.is_empty());}
  }
  assert_eq!(t.frames.iter().filter(|f|f.completion).count(),completed);assert_eq!(t.complete,cursor==2);assert_eq!(t.registers.running,pc<4);
 }}}
 }
}
#[test]
fn bounds_and_unsupported_word_fail_closed(){
 let mut d=Descriptor{start:4095,direction:Direction::FromMemory(2),mode:Mode::Burst};
 assert_eq!(trace(machine(),&d,&[D],&[]),Err("DMA_RANGE"));
 d.direction=Direction::FromMemory(1);assert_eq!(trace(machine(),&d,&[D],&[4096]),Err("DMA_WATCH"));
 assert_eq!(trace(machine(),&d,&vec![C;129],&[]),Err("DMA_LIMIT"));
 assert_eq!(trace(machine(),&d,&[D],&[]).unwrap().output,[0]);
 let mut m=machine();m.memory[0x100]=0x7000;assert_eq!(trace(m,&d,&[C],&[]),Err("DMA_CPU_REJECTED"));
 let t=trace(machine(),&d,&[],&[]).unwrap();assert!(!t.complete);assert_eq!(t.remaining,1);
}

#[test]
fn dma_instruction_image_and_indirect_pointer_are_live(){
 // DMA patches the instruction before fetch, not a detached copy.
 let mut m=machine();
 let d=Descriptor{start:0x100,direction:Direction::ToMemory(vec![0x7200]),mode:Mode::Burst};
 let t=trace(m.clone(),&d,&[D,C],&[0x100]).unwrap();
 assert_eq!(t.frames[1].ticks[1].memory_read,Some((0x100,0x7200)));
 assert_eq!(t.registers.ac,0xffff);
 m.memory[0x100]=0xa200;m.memory[0x200]=0x201;m.memory[0x201]=3;m.memory[0x203]=12;
 let d=Descriptor{start:0x200,direction:Direction::ToMemory(vec![0x203]),mode:Mode::Burst};
 let t=trace(m,&d,&[D,C],&[0x200]).unwrap();
 assert_eq!(t.frames[1].ticks[3].memory_read,Some((0x200,0x203)));
 assert_eq!(t.frames[1].ticks[4].memory_read,Some((0x203,12)));
 assert_eq!(t.registers.ac,12);
}
#[test]
fn dma_after_cpu_halt_and_exact_last_address(){
 let mut m=machine();m.memory[0x100]=0x7001;
 let d=Descriptor{start:4095,direction:Direction::ToMemory(vec![0x55aa]),mode:Mode::Interleaved};
 let t=trace(m,&d,&[C,D,C,D],&[4095]).unwrap();
 assert!(!t.registers.running);assert_eq!(t.watched,[0x55aa]);
 assert!(t.frames[1].completion);assert!(t.frames[2].idle);assert!(t.frames[3].idle);
 assert_eq!(t.frames[1].before,t.frames[1].after);
}
