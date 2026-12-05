use mano_core::{basic::{Computer,StepError},rtl::translate_auto};
// Literal encoding fixture independent of recognition and execution.
const WORDS:[u16;32]=[0x0abc,0x1001,0x2000,0x3fff,0x4120,0x5120,0x6123,
0x8abc,0x9001,0xa000,0xbfff,0xc120,0xd120,0xe123,
0x7800,0x7400,0x7200,0x7100,0x7080,0x7040,0x7020,0x7010,0x7008,0x7004,0x7002,0x7001,
0xf800,0xf400,0xf200,0xf100,0xf080,0xf040];
fn machine(word:u16,ac:u16,e:bool)->Computer{
 let mut c=Computer::default();c.memory[0x100]=word;c.set_pc(0x100).unwrap();
 c.ac=ac;c.e=e;c.fgo=false;c
}
#[test]
fn literal_memory_semantics_for_both_addressing_modes(){
 for indirect in [false,true]{
  let ea=if indirect{0x234}else{0x123};
  for (op,ac,operand,e,expected_ac,expected_e,expected_pc,expected_mem) in [
   (0,0xaaaa,0x0ff0,true,0x0aa0,true,0x101,0x0ff0),
   (1,0xffff,1,false,0,true,0x101,1),
   (1,1,1,true,2,false,0x101,1),
   (2,0,0xbeef,true,0xbeef,true,0x101,0xbeef),
   (3,0xbeef,0,false,0xbeef,false,0x101,0xbeef),
   (4,0x3456,0,false,0x3456,false,ea,0),
   (5,0xabcd,0,false,0xabcd,false,ea+1,0x101),
   (6,0x5555,0xffff,true,0x5555,true,0x102,0),
   (6,0x5555,0,true,0x5555,true,0x101,1),
  ]{
   let word=(op<<12)|0x123|if indirect{0x8000}else{0};
   let mut c=machine(word,ac,e);
   if indirect{c.memory[0x123]=0xa234;}
   c.memory[usize::from(ea)]=operand;
   let executed=c.step().unwrap();
   assert_eq!(executed.effective_address,Some(ea));
   assert_eq!((c.ac,c.e,c.pc(),c.memory[usize::from(ea)]),(expected_ac,expected_e,expected_pc,expected_mem),"word {word:04X}");
   if indirect{assert_eq!(c.memory[0x123],0xa234);}
  }
 }
}
#[test]
fn literal_register_and_io_cases(){
 for (word,ac,e,expected_ac,expected_e,skip) in [
  (0x7800,0xffff,true,0,true,false),(0x7400,0x1234,true,0x1234,false,false),
  (0x7200,0x1234,false,0xedcb,false,false),(0x7100,0x1234,false,0x1234,true,false),
  (0x7080,0x0001,true,0x8000,true,false),(0x7040,0x8000,true,1,true,false),
  (0x7020,0xffff,true,0,true,false),
  (0x7010,0x7fff,false,0x7fff,false,true),(0x7010,0x8000,false,0x8000,false,false),
  (0x7008,0x8000,false,0x8000,false,true),(0x7008,0,false,0,false,false),
  (0x7004,0,true,0,true,true),(0x7004,1,true,1,true,false),
  (0x7002,1,false,1,false,true),(0x7002,1,true,1,true,false),
 ]{
  let mut c=machine(word,ac,e);assert_eq!(c.step().unwrap().effective_address,None);
  assert_eq!((c.ac,c.e,c.pc()),(expected_ac,expected_e,if skip{0x102}else{0x101}),"{word:04X}");
 }
 let mut halt=machine(0x7001,0,false);halt.step().unwrap();assert!(!halt.running);
 let old=halt.clone();assert_eq!(halt.step(),Err(StepError::Halted));assert_eq!(halt,old);
 let mut inp=machine(0xf800,0xab00,true);inp.input=0x5a;inp.fgi=true;inp.step().unwrap();
 assert_eq!(inp.ac,0xab5a);assert!(!inp.fgi);assert!(inp.e);
 let mut out=machine(0xf400,0xab5a,false);out.fgo=true;out.step().unwrap();
 assert_eq!(out.output,0x5a);assert!(!out.fgo);assert_eq!(out.ac,0xab5a);
 for flag in [false,true]{
  let mut ski=machine(0xf200,0,false);ski.fgi=flag;ski.step().unwrap();assert_eq!(ski.pc(),if flag{0x102}else{0x101});
  let mut sko=machine(0xf100,0,false);sko.fgo=flag;sko.step().unwrap();assert_eq!(sko.pc(),if flag{0x102}else{0x101});
 }
 let mut ion=machine(0xf080,0,false);ion.memory[0x101]=0xf040;ion.step().unwrap();assert!(ion.ien);
 ion.step().unwrap();assert!(!ion.ien);
}
#[test]
fn boundaries_and_rejected_words_preserve_state(){
 let mut c=Computer::default();c.set_pc(0xfff).unwrap();c.memory[0xfff]=0x7004;c.step().unwrap();assert_eq!(c.pc(),1);
 let mut c=machine(0x5fff,0,false);c.step().unwrap();assert_eq!(c.memory[0xfff],0x101);assert_eq!(c.pc(),0);
 for word in [0x7000,0x7c00,0xf000,0xf001,0xffff]{
  let mut c=machine(word,0x1357,true);let before=c.clone();assert_eq!(c.step(),Err(StepError::UnsupportedWord(word)));assert_eq!(c,before);
 }
 let mut c=machine(0x7800,0x1234,true);c.ien=true;c.fgi=true;
 let before=c.clone();assert_eq!(c.step(),Err(StepError::InterruptPending));assert_eq!(c,before);
 assert_eq!(c.set_pc(4096),Err(StepError::InvalidPc));assert_eq!(c,before);
}
#[test]
fn translator_fixture_agrees_with_independent_encoding_and_execution(){
 let rows=include_str!("fixtures/rtl-shorthand.tsv").lines().collect::<Vec<_>>();
 assert_eq!(rows.len(),32);
 let codebook=[("AND",0),("ADD",1),("LDA",2),("STA",3),("BUN",4),("BSA",5),("ISZ",6)];
 let reg=[("CLA",0x7800),("CLE",0x7400),("CMA",0x7200),("CME",0x7100),("CIR",0x7080),("CIL",0x7040),("INC",0x7020),("SPA",0x7010),("SNA",0x7008),("SZA",0x7004),("SZE",0x7002),("HLT",0x7001),("INP",0xf800),("OUT",0xf400),("SKI",0xf200),("SKO",0xf100),("ION",0xf080),("IOF",0xf040)];
 for (i,row) in rows.iter().enumerate(){
  let (rtl,answer)=row.split_once('\t').unwrap();
  let assembly=translate_auto(rtl).unwrap();assert_eq!(assembly.len(),1);assert_eq!(assembly[0].assembly,answer);
  let tokens=assembly[0].assembly.split_whitespace().collect::<Vec<_>>();
  let encoded=if let Some((_,op))=codebook.iter().find(|(n,_)|*n==tokens[0]){
   let indirect=tokens.len()==3;assert!(tokens.len()==2||(indirect&&tokens[1]=="I"));
   let operand=u16::from_str_radix(tokens[tokens.len()-1],16).unwrap();
   assert!(operand<=0xfff);
   (op<<12)|operand|if indirect{0x8000}else{0}
  }else{assert_eq!(tokens.len(),1);reg.iter().find(|(n,_)|*n==tokens[0]).unwrap().1};
  assert_eq!(encoded,WORDS[i]);
  let mut c=machine(encoded,0x1234,false);
  if i<14{let field=usize::from(encoded&0xfff);if i>=7{c.memory[field]=0x234;c.memory[0x234]=0x42;}else{c.memory[field]=0x42;}}
  let outcome=c.step().unwrap();assert_eq!(outcome.word,WORDS[i]);
  assert_eq!(outcome.address,0x100);
 }
}

#[test]
fn short_translated_program_runs_to_halt(){
 let source="AC ← M[200]\nAC ← AC + M[201]\nM[202] ← AC\nS ← 0";
 let translated=translate_auto(source).unwrap().into_iter().map(|l|l.assembly).collect::<Vec<_>>();
 assert_eq!(translated,["LDA 200","ADD 201","STA 202","HLT"]);
 // Independently encoded literal program; intentionally not a production assembler.
 let mut c=Computer::default();c.memory[..4].copy_from_slice(&[0x2200,0x1201,0x3202,0x7001]);
 c.memory[0x200]=0xffff;c.memory[0x201]=2;
 for _ in 0..4{c.step().unwrap();}
 assert_eq!(c.ac,1);assert!(c.e);assert_eq!(c.memory[0x202],1);assert_eq!(c.pc(),4);assert!(!c.running);
}
