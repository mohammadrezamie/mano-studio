//! Two byte polling protocol, exercised through original and rebuilt sparse
//! images. The expected program words and device protocol are independent.
use mano_core::{assembly::assemble_program,basic::{Computer,MicroComputer,StepError},rtl::{assembly_to_program_rtl,rtl_program_to_assembly}};
const SOURCE:&str=include_str!("../../../examples/cpu_polling_echo.asm");
const WORDS:[u16;15]=[0xf200,0x4100,0xf800,0xf100,0x4103,0xf400,0xf200,0x4106,0xf800,0xf100,0x4109,0xf400,0xf100,0x410c,0x7001];
fn boot(source:&str)->MicroComputer{
 let p=assemble_program(source).unwrap();
 assert_eq!(p.entry,0x100);
 let mut words=p.words.iter().map(|w|(w.address,w.word)).collect::<Vec<_>>();words.sort_unstable();assert_eq!(words,WORDS.iter().enumerate().map(|(i,w)|(0x100+i as u16,*w)).collect::<Vec<_>>());
 let mut c=Computer::default();c.ac=0xa500;c.e=true;c.load_program(&p).unwrap();MicroComputer::new(c)
}
fn input(c:&mut [MicroComputer;2],byte:u8,accepted:bool){
 for cpu in c.iter_mut(){let before=cpu.clone();assert_eq!(cpu.offer_input(byte),accepted);if !accepted{assert!(*cpu==before);}else{assert_eq!(cpu.registers().input,byte);assert!(cpu.registers().fgi);}}
 assert!(c[0]==c[1]);
}
fn ack(c:&mut [MicroComputer;2],expected:Option<u8>){
 for cpu in c.iter_mut(){let before=cpu.clone();assert_eq!(cpu.acknowledge_output(),expected);if expected.is_none(){assert!(*cpu==before);}else{assert!(cpu.registers().fgo);}}
 assert!(c[0]==c[1]);
}
fn instruction(c:&mut [MicroComputer;2],pc:u16,next:u16){
 assert_eq!((c[0].registers().pc,c[0].registers().sc),(pc,0));
 let word=WORDS[usize::from(pc-0x100)];
 let clocks=if word&0x7000==0x4000{5}else{4};
 for t in 0..clocks{
  let tick=c[0].tick().unwrap();assert_eq!(c[1].tick().unwrap(),tick);
  assert_eq!(tick.timing,t);assert!(!tick.interrupt);assert_eq!(tick.memory_write,None);
  assert_eq!(tick.memory_read,if t==1{Some((pc,word))}else{None});
  if t+1<clocks{
   assert_eq!(tick.after.sc,t+1);
   // Both actions must refuse during a partially completed instruction.
   input(c,0xee,false);ack(c,None);
  }else{assert_eq!(tick.after.sc,0);}
 }
 assert_eq!(c[0].registers().pc,next);assert!(c[0]==c[1]);
}
#[test]
fn two_byte_polling_with_backpressure_and_round_trip(){
 let rebuilt=rtl_program_to_assembly(&assembly_to_program_rtl(SOURCE).unwrap().rtl).unwrap().assembly;
 let mut cases=0;
 for first in 0..=u8::MAX{
  for second in [0,255,first,!first]{
   let mut c=[boot(SOURCE),boot(&rebuilt)];
   let memory=c[0].machine().memory.clone();
   assert!(c[0]==c[1]);ack(&mut c,None);
   // No input: SKI falls through to the polling branch.
   instruction(&mut c,0x100,0x101);instruction(&mut c,0x101,0x100);
   input(&mut c,first,true);input(&mut c,!first,false);
   instruction(&mut c,0x100,0x102);instruction(&mut c,0x102,0x103);
   assert_eq!(c[0].registers().ac,0xa500|u16::from(first));assert!(!c[0].registers().fgi);
   instruction(&mut c,0x103,0x105);instruction(&mut c,0x105,0x106);
   assert_eq!(c[0].registers().output,first);assert!(!c[0].registers().fgo);
   // Queue next input, but leave the first output unacknowledged.
   input(&mut c,second,true);input(&mut c,!second,false);
   instruction(&mut c,0x106,0x108);instruction(&mut c,0x108,0x109);
   assert_eq!(c[0].registers().ac,0xa500|u16::from(second));
   instruction(&mut c,0x109,0x10a);instruction(&mut c,0x10a,0x109);
   assert_eq!(c[0].registers().output,first);assert!(!c[0].registers().fgo);
   ack(&mut c,Some(first));ack(&mut c,None);
   instruction(&mut c,0x109,0x10b);instruction(&mut c,0x10b,0x10c);
   assert_eq!(c[0].registers().output,second);assert!(!c[0].registers().fgo);
   // Final drain loop prevents halting with an unacknowledged output.
   instruction(&mut c,0x10c,0x10d);instruction(&mut c,0x10d,0x10c);
   ack(&mut c,Some(second));instruction(&mut c,0x10c,0x10e);instruction(&mut c,0x10e,0x10f);
   let state=c[0].registers();assert!(!state.running&&state.fgo&&!state.fgi&&state.e&&!state.ien);
   assert_eq!(state.ac,0xa500|u16::from(second));assert!(c[0].machine().memory==memory);
   input(&mut c,0,false);ack(&mut c,None);
   for cpu in &mut c{let before=cpu.clone();assert_eq!(cpu.tick(),Err(StepError::Halted));assert!(*cpu==before);}
   cases+=1;
  }
 }
 assert_eq!(cases,1024); // 256 first bytes x four second-byte choices; duplicates intentional.
}
