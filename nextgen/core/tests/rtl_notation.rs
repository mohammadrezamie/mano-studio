use mano_core::rtl::{translate_auto,translate_timed,translate_shorthand};
fn asm(s:&str)->String{translate_auto(s).unwrap().iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>().join("\n")}
#[test]
fn equivalent_notation_and_explicit_addresses(){
 for (input,expected) in [
  ("ac ⟵ m(0xAC)","LDA 0AC"),
  ("AC <- M(M(0x123))","LDA I 123"),
  ("M(0xABC) := AC","STA ABC"),
  ("AC ← AC’","CMA"),
  ("D2T4: DR ← M(AR)\nD2T5: AC ← DR, SC ← 0","LDA X"),
  ("D7I’T3: AC[0:14] ← AC[15:1], AC[15] ← E, E ← AC[0], SC ← 0","CIR"),
  ("D7IT3: OUTR ← AC(7:0), FGO ← 0, SC ← 0","OUT"),
  ("T0: AR ← PC\nT1: IR ← M(AR), PC ← PC + 1\nT2: D0-D7 ← Decode IR[14:12], AR ← IR[11:0], I ← IR[15]\nD2T4: DR ← M(AR)\nD2T5: AC ← DR, SC ← 0","LDA X"),
 ]{assert_eq!(asm(input),expected,"{input}");}
 assert_eq!(translate_shorthand("AC ← M(0xAC)").unwrap()[0].assembly(),"LDA 0AC");
}
#[test]
fn no_unsafe_normalization(){
 for s in ["AC ← M(123]","AC ← M[123)","AC ← M(M(123])","AC ← M(AR)","AC ← M(0x1000)","AC ← M(0xG)","AC[0:8] ← INPR, FGI ← 0","D7IT3: OUTR ← AC[7:1], FGO ← 0, SC ← 0","D7I'T3: AC[0:14] ← AC[1:14], AC[15] ← E, E ← AC[0], SC ← 0"]{assert!(translate_auto(s).is_err(),"unexpected acceptance {s}");}
 assert_eq!(translate_auto("AC ← M(0x1000)").unwrap_err().code,"ADDRESS_RANGE");
 assert_eq!(translate_auto("AC ← M(0xG)").unwrap_err().code,"RTL_ADDRESS");
}
#[test]
fn diagnostics_point_to_actual_problem(){
 for (s,code,line) in [
  ("D2T4: DR ← M[AR]\nD2T5: AC ← AC + DR, E ← Cout, SC ← 0","RTL_DECODER_MISMATCH",1),
  ("D2T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0","RTL_CONTROL_MIXED",2),
  ("D2T4: DR ← M[AR]\nD2T6: AC ← DR, SC ← 0","RTL_STEP_TIMING",2),
  ("D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0","RTL_MISSING_CARRY",2),
  ("DR ← M[AR]\nAC ← AC + DR","RTL_MISSING_CARRY",2),
 ]{let e=translate_auto(s).unwrap_err();assert_eq!((e.code,e.line),(code,line),"{s}");}
 let raw="  D2T4: DR ← M[?]";
 let e=translate_timed(raw).unwrap_err();
 assert_eq!(e.code,"RTL_SYNTAX");
 assert_eq!(e.column,raw.chars().position(|c|c=='?').unwrap()+1);
}
