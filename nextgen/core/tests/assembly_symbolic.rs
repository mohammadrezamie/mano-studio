use mano_core::{assembly::assemble_program,basic::{Computer,LoadError}};
#[test]
fn forward_labels_and_sparse_sections(){
 let source="ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, DEC -1\nB: HEX 0002\nSUM, DEC 0\nEND";
 let p=assemble_program(source).unwrap();
 assert_eq!(p.entry,0x100);
 assert_eq!(p.symbols["A"],0x300);assert_eq!(p.symbols["B"],0x301);assert_eq!(p.symbols["SUM"],0x302);
 assert_eq!(p.words.iter().map(|w|(w.address,w.word,w.line)).collect::<Vec<_>>(),
 [(0x100,0x2300,2),(0x101,0x1301,3),(0x102,0x3302,4),(0x103,0x7001,5),(0x300,0xffff,7),(0x301,2,8),(0x302,0,9)]);
 let mut c=Computer::default();c.memory[0x200]=0xbeef;c.load_program(&p).unwrap();
 for _ in 0..4{c.step().unwrap();}
 assert_eq!(c.ac,1);assert!(c.e);assert_eq!(c.memory[0x302],1);
 assert_eq!(c.memory[0x200],0xbeef);assert!(!c.running);
}
#[test]
fn subroutine_and_indirect_return(){
 let source="ORG 100\nLDA NUM\nBSA SUB\nSTA RESULT\nHLT\nSUB, HEX 0\nINC\nBUN SUB I\nNUM, DEC 41\nRESULT, DEC 0\nEND";
 let p=assemble_program(source).unwrap();
 assert_eq!(p.words.iter().map(|w|w.word).collect::<Vec<_>>(),[0x2107,0x5104,0x3108,0x7001,0,0x7020,0xc104,41,0]);
 let mut c=Computer::default();c.load_program(&p).unwrap();
 for _ in 0..6{c.step().unwrap();}
 assert!(!c.running);assert_eq!(c.ac,42);assert_eq!(c.memory[0x104],0x102);assert_eq!(c.memory[0x108],42);
}
#[test]
fn label_priority_numeric_escape_and_comments(){
 let p=assemble_program("org 010\nlda abc / label\nlda 0xabc ; numeric\nlda i abc\nhlt\nabc, dec +17\nend # done").unwrap();
 assert_eq!(p.words.iter().map(|w|w.word).collect::<Vec<_>>(),[0x2014,0x2abc,0xa014,0x7001,17]);
}
#[test]
fn malformed_programs_are_rejected(){
 for (s,code,line) in [
  ("ORG 100\nA, CLA\na: HLT","ASM_DUPLICATE_LABEL",3),
  ("ORG 100\nCLA\nORG 100\nHLT","ASM_OVERLAP",4),
  ("ORG FFF\nCLA\nHLT","ASM_RANGE",3),
  ("LDA MISSING\nHLT","ASM_UNDEFINED_LABEL",1),
  ("LDA X","ASM_UNRESOLVED",1),
  ("X, HLT","ASM_LABEL",1),
  ("ORG 1000\nHLT","ASM_RANGE",1),
  ("ORG\nHLT","ASM_DIRECTIVE",1),
  ("CLA\nEND\nHLT","ASM_AFTER_END",3),
  ("DEC -32769\nHLT","ASM_DATA",1),
  ("HEX 10000\nHLT","ASM_RANGE",1),
  ("DEC 65536\nHLT","ASM_DATA",1),
  ("DEC 2","ASM_EMPTY",1),
 ]{let e=assemble_program(s).unwrap_err();assert_eq!((e.code,e.line),(code,line),"{s}");}
}
#[test]
fn sparse_loader_is_atomic_even_for_untrusted_program_objects(){
 let mut p=assemble_program("ORG FFF\nHLT").unwrap();
 let mut c=Computer::default();c.memory[4095]=42;let before=c.clone();
 p.words.push(p.words[0].clone());assert_eq!(c.load_program(&p),Err(LoadError::Overlap));assert_eq!(c,before);
 p.words.pop();p.entry=0;assert_eq!(c.load_program(&p),Err(LoadError::InvalidEntry));assert_eq!(c,before);
 p.entry=4095;p.words[0].address=4096;assert_eq!(c.load_program(&p),Err(LoadError::OutOfRange));assert_eq!(c,before);
}
#[test]
fn full_memory_image_and_256_label_programs(){
 let full="CLA\n".repeat(4095)+"HLT";
 let p=assemble_program(&full).unwrap();assert_eq!(p.words.len(),4096);
 let mut c=Computer::default();c.load_program(&p).unwrap();
 for _ in 0..4096{c.step().unwrap();}assert!(!c.running);assert_eq!(c.pc(),0);
 for n in 0..256u16{
  let origin=0x100+n;
  let source=format!("ORG {origin:03X}\nLDA VALUE\nINC\nSTA RESULT\nHLT\nVALUE, DEC {n}\nRESULT, DEC 0\nEND");
  let p=assemble_program(&source).unwrap();let mut c=Computer::default();c.load_program(&p).unwrap();
  for _ in 0..4{c.step().unwrap();}
  assert_eq!(c.memory[usize::from(origin+5)],n+1);assert!(!c.running);
 }
}

#[test]
fn directive_shape_errors_locate_the_opcode_or_first_extra_token() {
 use mano_core::rtl::{assembly_to_program_rtl,assembly_to_rtl,ReverseMode};
 let malformed=[
  ("  |ORG  / add an address","ASM_DIRECTIVE"),
  ("\tORG 010  |020 # extra","ASM_DIRECTIVE"),
  ("\tEND  |010 ; extra","ASM_DIRECTIVE"),
  ("\u{2003}VALUE, \t|DEC ; missing","ASM_DIRECTIVE"),
  ("VALUE:\tHEX FF  |AB / extra","ASM_DIRECTIVE"),
  ("VALUE:\t|HEX # missing","ASM_DIRECTIVE"),
  ("\tVALUE, DEC -1\u{2003}|2 # extra","ASM_DIRECTIVE"),
  ("  |AFTER, HLT / follows END","ASM_AFTER_END"),
 ];
 for separator in ["\n","\r\n","\r"]{
  for (marked,code) in malformed{
   let (left,right)=marked.split_once('|').unwrap();
   let column=left.chars().count()+1;
   let prefix=if code=="ASM_AFTER_END" {"HLT\nEND"} else {"HLT\n/ Persian comments do not change positions: مانو"};
   let source=format!("{}{}{}{}",prefix.replace('\n',separator),separator,left,right);
   let want=(code,3,Some(column));
   let assembled=assemble_program(&source).unwrap_err();
   assert_eq!((assembled.code,assembled.line,assembled.column),want,"{marked:?}");
   let reverse=assembly_to_rtl(&source,ReverseMode::Compact).unwrap_err();
   let program=assembly_to_program_rtl(&source).unwrap_err();
   assert_eq!((reverse.code,reverse.line,reverse.column),(code,3,column),"{marked:?}");
   assert_eq!((program.code,program.line,program.column),(code,3,column),"{marked:?}");
  }
 }
}
