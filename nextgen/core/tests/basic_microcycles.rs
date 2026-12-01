use mano_core::basic::{Computer,MicroComputer,StepError,Tick};

fn machine(word:u16)->Computer{
 let mut c=Computer::default();c.set_pc(0x100).unwrap();c.memory[0x100]=word;c.fgo=false;c
}
fn instruction(m:&mut MicroComputer)->Vec<Tick>{
 let mut trace=Vec::new();
 for _ in 0..7{
  let t=m.tick().unwrap();trace.push(t);
  if t.after.sc==0{return trace;}
 }
 panic!("instruction failed to complete within T0-T6");
}
#[test]
fn literal_indirect_add_fetch_decode_and_execute(){
 let mut c=machine(0x9123);c.ac=0xffff;c.memory[0x123]=0xa234;c.memory[0x234]=1;
 let mut m=MicroComputer::new(c);let t=instruction(&mut m);
 assert_eq!(t.iter().map(|t|t.timing).collect::<Vec<_>>(),[0,1,2,3,4,5]);
 assert_eq!(t[0].after.ar,0x100);assert_eq!(t[0].after.pc,0x100);
 assert_eq!(t[1].after.ir,0x9123);assert_eq!(t[1].after.pc,0x101);
 assert_eq!(t[2].after.ar,0x123);assert!(t[2].after.i);
 assert_eq!(t[3].after.ar,0x234);assert_eq!(t[4].after.dr,1);
 assert_eq!(t[4].after.ac,0xffff);assert_eq!(t[5].after.ac,0);assert!(t[5].after.e);
 assert_eq!(t[5].after.sc,0);assert!(t.iter().all(|t|t.memory_write.is_none()));
 for pair in t.windows(2){assert_eq!(pair[0].after,pair[1].before);}
}
#[test]
fn literal_bsa_and_isz_wrap_and_parallel_writes(){
 let mut m=MicroComputer::new(machine(0x5fff));let t=instruction(&mut m);
 assert_eq!(t[4].memory_write,Some((0xfff,0x101)));assert_eq!(t[4].after.ar,0);
 assert_eq!(t[4].after.pc,0x101);assert_eq!(t[5].after.pc,0);assert_eq!(m.machine().memory[4095],0x101);
 let mut c=machine(0x6123);c.memory[0x123]=0xffff;
 let mut m=MicroComputer::new(c);let t=instruction(&mut m);
 assert_eq!(t.len(),7);assert_eq!(t[4].after.dr,0xffff);
 assert_eq!(t[5].after.dr,0);assert_eq!(t[5].memory_write,None);
 assert_eq!(t[6].memory_write,Some((0x123,0)));assert_eq!(t[6].after.pc,0x102);
 assert_eq!(t[6].after.sc,0);
}
#[test]
fn all_32_forms_match_independently_implemented_instruction_boundary_model(){
 let forms=[0x0123,0x1123,0x2123,0x3123,0x4123,0x5123,0x6123,
 0x8123,0x9123,0xa123,0xb123,0xc123,0xd123,0xe123,
 0x7800,0x7400,0x7200,0x7100,0x7080,0x7040,0x7020,0x7010,
 0x7008,0x7004,0x7002,0x7001,0xf800,0xf400,0xf200,0xf100,0xf080,0xf040];
 let lengths=[6,6,6,5,5,6,7,6,6,6,5,5,6,7,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4];
 let mut cases=0;
 for (word,length) in forms.into_iter().zip(lengths){
  for n in 0..128u16{
   let mut c=machine(word);
   c.ac=match n%8{0=>0,1=>0xffff,2=>0x8000,3=>1,_=>n.wrapping_mul(503)};
   c.e=n&1!=0;c.fgi=n&2!=0;c.fgo=n&4!=0;c.input=n as u8;
   if word&0x8000!=0&&(word>>12)&7<7{c.memory[0x123]=0xa234;c.memory[0x234]=n.wrapping_mul(997);}
   else{c.memory[0x123]=n.wrapping_mul(997);}
   let mut reference=c.clone();reference.step().unwrap();
   let mut m=MicroComputer::new(c);let trace=instruction(&mut m);
   assert_eq!(trace.len(),length,"word {word:04X}, n={n}");
   assert_eq!(m.machine(),&reference,"word {word:04X}, n={n}");
   assert_eq!(trace.last().unwrap().after.sc,0);
   for (i,t) in trace.iter().enumerate(){assert_eq!(usize::from(t.timing),i);}
   for pair in trace.windows(2){assert_eq!(pair[0].after,pair[1].before);}
   cases+=1;
  }
 }
 assert_eq!(cases,4096);
}
#[test]
fn invalid_halted_and_pending_interrupt_are_atomic_at_boundary(){
 for word in [0x7000,0x7c00,0xffff]{
  let mut m=MicroComputer::new(machine(word));let before=m.clone();
  assert_eq!(m.tick(),Err(StepError::UnsupportedWord(word)));assert_eq!(m,before);
 }
 let mut c=machine(0x7800);c.ien=true;c.fgi=true;
 let mut m=MicroComputer::new(c);let before=m.clone();
 assert_eq!(m.tick(),Err(StepError::InterruptPending));assert_eq!(m,before);
 let mut m=MicroComputer::new(machine(0x7001));assert_eq!(instruction(&mut m).len(),4);
 let before=m.clone();assert_eq!(m.tick(),Err(StepError::Halted));assert_eq!(m,before);
}
#[test]
fn multi_instruction_microcycles_preserve_architectural_effects(){
 let mut c=Computer::default();c.load_words(0x100,&[0x2300,0x1301,0x3302,0x7001]).unwrap();c.set_pc(0x100).unwrap();
 c.memory[0x300]=0xffff;c.memory[0x301]=2;
 let mut m=MicroComputer::new(c);
 let count=(0..4).map(|_|instruction(&mut m).len()).sum::<usize>();
 assert_eq!(count,21);assert_eq!(m.machine().ac,1);assert!(m.machine().e);
 assert_eq!(m.machine().memory[0x302],1);assert_eq!(m.machine().pc(),0x104);assert!(!m.machine().running);
}

#[test]
fn actual_reads_include_unmodified_values_and_full_indirect_pointer(){
 let mut c=machine(0x9123);c.ac=0;c.memory[0x123]=0xa234;c.memory[0x234]=0;
 let mut m=MicroComputer::new(c);let t=instruction(&mut m);
 assert_eq!(t.iter().map(|t|t.memory_read).collect::<Vec<_>>(),[None,Some((0x100,0x9123)),None,Some((0x123,0xa234)),Some((0x234,0)),None]);
 assert_eq!(t[4].before.dr,t[4].after.dr);
 assert_eq!(t[4].rtl(),"DR ← M[AR]");
 assert_eq!(t[5].rtl(),"AC ← AC + DR, E ← Cout");
 assert_eq!(t[5].after.sc,0);
}
#[test]
fn direct_idle_and_store_do_not_invent_memory_reads(){
 let mut c=machine(0x3123);c.ac=0xabcd;
 let mut m=MicroComputer::new(c);let t=instruction(&mut m);
 assert_eq!(t[3].rtl(),"—");assert_eq!(t[3].memory_read,None);
 assert_eq!(t[4].rtl(),"M[AR] ← AC");assert_eq!(t[4].memory_read,None);
 assert_eq!(t[4].memory_write,Some((0x123,0xabcd)));
}
