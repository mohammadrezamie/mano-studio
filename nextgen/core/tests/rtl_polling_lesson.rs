//! Native execution of the shared polling lesson plus the complete byte domain.
use mano_core::{assembly::assemble_program,basic::{Computer,MicroComputer,StepError},rtl::{assembly_to_program_rtl,rtl_program_to_assembly}};
const SOURCE:&str=include_str!("../../../examples/polling_echo.asm");
const IMAGE:[(u16,u16);12]=[(0x100,0x2300),(0x101,0xf200),(0x102,0x4101),(0x103,0xf800),(0x104,0xf100),(0x105,0x4104),(0x106,0xf400),(0x107,0x6301),(0x108,0x4101),(0x109,0x7001),(0x300,0xa5c3),(0x301,0xfffe)];

#[test]
fn polling_program_round_trip_and_device_handshake(){
 let program=assemble_program(SOURCE).unwrap();
 let emitted=assembly_to_program_rtl(SOURCE).unwrap();
 let rebuilt=assemble_program(&rtl_program_to_assembly(&emitted.rtl).unwrap().assembly).unwrap();
 for p in [&program,&rebuilt]{assert_eq!(p.entry,0x100);let mut words=p.words.iter().map(|w|(w.address,w.word)).collect::<Vec<_>>();words.sort_unstable();assert_eq!(words,IMAGE);}
 // Replace the two demonstration bytes independently of the parser and the CPU.
 // Each possible first and second byte is visited, including zero and FF.
 for n in 0..=256u16{
  let (first,second)=if n==256{(0x42,0xa5)}else{(n as u8,!(n as u8))};
  for p in [&program,&rebuilt]{
   let mut initial=Computer::default();initial.load_program(p).unwrap();initial.e=true;initial.fgo=false;
   let mut direct=initial.clone();let mut micro=MicroComputer::new(initial);
   let mut clocks=0usize;let mut completed=0;let mut outputs=Vec::new();
   for line in include_str!("fixtures/polling_lesson.tsv").lines().filter(|l|!l.is_empty()&&!l.starts_with('#')){
    let f=line.split('\t').collect::<Vec<_>>();
    let num=|i:usize|f[i].parse::<u16>().unwrap();
    let target=usize::from(num(0));let kind=f[1];let pc=num(2);let ir=num(3);
    let convert=|v:u8|match v{0x42=>first,0xa5=>second,_=>v};
    let expected_ac=match num(4){0xa542=>0xa500|u16::from(first),0xa5a5=>0xa500|u16::from(second),v=>v};
    let expected_output=convert(num(7) as u8);
    let expected_write=if f[9]=="-"{None}else{Some((0x301,num(9)))};
    if kind=="step"{
     let executed=direct.step().unwrap();assert_eq!(executed.word,ir);
     let mut observed_write=None;
     while clocks<target{
      let tick=micro.tick().unwrap();clocks+=1;
      assert!(!tick.interrupt);
      if tick.memory_write.is_some(){assert!(observed_write.is_none());observed_write=tick.memory_write;}
      if tick.after.sc!=0{
       let before=micro.clone();assert!(!micro.offer_input(0x99));assert_eq!(micro.acknowledge_output(),None);assert!(micro==before);
      }
     }
     assert_eq!(observed_write,expected_write);
    }else if kind=="input"{
     assert_eq!(clocks,target);let byte=convert(num(8) as u8);assert!(!direct.fgi);direct.input=byte;direct.fgi=true;
     assert!(micro.offer_input(byte));let before=micro.clone();assert!(!micro.offer_input(byte^0xff));assert!(micro==before);
    }else{
     assert_eq!(kind,"output_ack");assert_eq!(clocks,target);let byte=convert(num(8) as u8);assert!(!direct.fgo);assert_eq!(direct.output,byte);direct.fgo=true;
     assert_eq!(micro.acknowledge_output(),Some(byte));let before=micro.clone();assert_eq!(micro.acknowledge_output(),None);assert!(micro==before);outputs.push(byte);
    }
    let regs=micro.registers();
    assert_eq!((regs.pc,regs.ir,regs.ac,regs.sc),(pc,ir,expected_ac,0));
    assert_eq!((regs.fgi,regs.fgo,regs.output,regs.running),(num(5)==1,num(6)==1,expected_output,num(10)==1));
    assert!(regs.e&&!regs.ien&&!regs.r);assert!(micro.machine()==&direct);
    completed+=1;
   }
   assert_eq!((clocks,completed),(97,26));assert_eq!(outputs,[0,first,second]);assert_eq!(micro.machine().memory[0x301],0);
   let before=micro.clone();assert_eq!(micro.tick(),Err(StepError::Halted));assert!(!micro.offer_input(1));assert_eq!(micro.acknowledge_output(),None);assert!(micro==before);
  }
 }
}
