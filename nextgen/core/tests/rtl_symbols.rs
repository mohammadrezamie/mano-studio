use mano_core::{assembly::{assemble_program,encode_listing},basic::Computer,rtl::{translate_auto,translate_auto_with_symbols,translate_shorthand_with_symbols,translate_untimed_with_symbols}};

#[test]
fn explicit_symbol_context_resolves_all_memory_forms(){
 let p=assemble_program("ORG 100\nHLT\nORG 300\nDATA, HEX 1\nPTR, HEX 0300\nABC, HEX 2\nEND").unwrap();
 for (source,want) in [
  ("AC ← M[DATA]","LDA 300"),("AC ← AC + M[DATA]","ADD 300"),
  ("AC ← AC AND M[DATA]","AND 300"),("M[DATA] ← AC","STA 300"),
  ("PC ← DATA","BUN 300"),("M[DATA] ← PC, PC ← DATA + 1","BSA 300"),
  ("M[DATA] ← M[300] + 1, IF M[data] = 0 THEN PC ← PC + 1","ISZ 300"),
  ("AC ← M[M[PTR]]","LDA I 301"),("AC ← AC + M[M[PTR]]","ADD I 301"),
  ("AC ← AC & M[M[PTR]]","AND I 301"),("M[M[PTR]] ← AC","STA I 301"),
  ("PC ← M[PTR]","BUN I 301"),("M[M[PTR]] ← PC, PC ← M[PTR] + 1","BSA I 301"),
  ("M[M[PTR]] ← M[M[PTR]] + 1, IF M[M[301]] = 0 THEN PC ← PC + 1","ISZ I 301"),
  ("ac := m(abc)","LDA 302"),("AC ← M[0xABC]","LDA ABC"),
 ]{
  let a=translate_auto_with_symbols(source,&p).unwrap();assert_eq!(a[0].assembly,want,"{source}");
  assert_eq!(translate_shorthand_with_symbols(source,&p).unwrap()[0].assembly(),want);
  assert_eq!(translate_untimed_with_symbols(source,&p).unwrap()[0].assembly,want);
 }
 assert!(translate_auto("AC ← M[DATA]").is_err());
 assert_eq!(translate_auto("AC ← M[ABC]").unwrap()[0].assembly,"LDA ABC");
}

#[test]
fn resolve_only_declared_operands_and_preserve_diagnostics(){
 let mut p=assemble_program("HLT\nORG 300\nDATA, DEC 0\nOTHER, DEC 0\nEND").unwrap();
 for (source,code) in [
  ("AC ← M[MISSING]","RTL_UNDEFINED_SYMBOL"),
  ("M[DATA] ← PC, PC ← OTHER + 1","RTL_ADDRESS_MISMATCH"),
  ("AC ← M[AR]","RTL_ADDRESS"),("PC ← X","RTL_ADDRESS"),
  ("AC ← M[0x1000]","ADDRESS_RANGE"),
 ]{let e=translate_auto_with_symbols(source,&p).unwrap_err();assert_eq!(e.code,code,"{source}");}
 p.symbols.insert("BAD".into(),4096);
 assert_eq!(translate_auto_with_symbols("AC ← M[BAD]",&p).unwrap_err().code,"ADDRESS_RANGE");
 p.symbols.insert("X".into(),1);
 assert!(translate_auto_with_symbols("AC ← M[X]",&p).is_err());
 let timed=translate_auto_with_symbols("T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0",&p).unwrap();
 assert_eq!(timed[0].assembly,"LDA X");
 assert!(encode_listing(&timed[0].assembly).is_err());
}

#[test]
fn symbolic_rtl_runs_against_explicit_memory_image(){
 for n in 0..256u16{
  let source=format!("ORG 100\nHLT\nORG 300\nLEFT, DEC {n}\nRIGHT, DEC {}\nSUM, DEC 0\nEND",65535-n);
  let p=assemble_program(&source).unwrap();
  let rtl="AC ← M[LEFT]\nAC ← AC + M[RIGHT]\nM[SUM] ← AC\nS ← 0";
  let translated=translate_auto_with_symbols(rtl,&p).unwrap();
  let listing=translated.iter().map(|l|l.assembly.as_str()).collect::<Vec<_>>().join("\n");
  let words=encode_listing(&listing).unwrap().iter().map(|w|w.word).collect::<Vec<_>>();
  assert_eq!(words,[0x2300,0x1301,0x3302,0x7001]);
  let mut c=Computer::default();c.load_program(&p).unwrap();c.load_words(0x100,&words).unwrap();
  for _ in 0..4{c.step().unwrap();}
  assert_eq!(c.memory[0x302],65535);assert!(!c.e);assert!(!c.running);
 }
}
