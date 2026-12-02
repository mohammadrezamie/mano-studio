//! Independent literal cases: not generated from the production recognizer tables.
use mano_core::rtl::{translate_auto,translate_shorthand,translate_timed,translate_untimed};
const COMPACT:&[(&str,&str)]=&[
 ("AC ← AC ∧ M[ABC]","AND ABC"),("AC ← AC + M[123]","ADD 123"),("AC ← M[007]","LDA 007"),("M[FFF] ← AC","STA FFF"),("PC ← 123","BUN 123"),
 ("M[123] ← PC, PC ← 123 + 1","BSA 123"),("M[123] ← M[123] + 1, IF M[123] = 0 THEN PC ← PC + 1","ISZ 123"),
 ("AC ← AC ∧ M[M[ABC]]","AND I ABC"),("AC ← AC + M[M[123]]","ADD I 123"),("AC ← M[M[007]]","LDA I 007"),("M[M[FFF]] ← AC","STA I FFF"),("PC ← M[123]","BUN I 123"),
 ("M[M[123]] ← PC, PC ← M[123] + 1","BSA I 123"),("M[M[123]] ← M[M[123]] + 1, IF M[M[123]] = 0 THEN PC ← PC + 1","ISZ I 123"),
 ("AC ← 0","CLA"),("E ← 0","CLE"),("AC ← AC'","CMA"),("E ← E'","CME"),("E:AC ← CIR(E:AC)","CIR"),("E:AC ← CIL(E:AC)","CIL"),("AC ← AC + 1","INC"),
 ("IF AC(15) = 0 THEN PC ← PC + 1","SPA"),("IF AC(15) = 1 THEN PC ← PC + 1","SNA"),("IF AC = 0 THEN PC ← PC + 1","SZA"),("IF E = 0 THEN PC ← PC + 1","SZE"),
 ("S ← 0","HLT"),("AC(0-7) ← INPR, FGI ← 0","INP"),("OUTR ← AC(0-7), FGO ← 0","OUT"),("IF FGI = 1 THEN PC ← PC + 1","SKI"),("IF FGO = 1 THEN PC ← PC + 1","SKO"),("IEN ← 1","ION"),("IEN ← 0","IOF"),
];
const TIMED:&[(&str,&str)]=&[
 ("D0T4: DR ← M[AR]\nD0T5: AC ← AC ∧ DR, SC ← 0","AND X"),
 ("D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, E ← Cout, SC ← 0","ADD X"),
 ("D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0","LDA X"),
 ("D3T4: M[AR] ← AC, SC ← 0","STA X"),
 ("D4T4: PC ← AR, SC ← 0","BUN X"),
 ("D5T4: M[AR] ← PC, AR ← AR + 1\nD5T5: PC ← AR, SC ← 0","BSA X"),
 ("D6T4: DR ← M[AR]\nD6T5: DR ← DR + 1\nD6T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0","ISZ X"),
 ("D7 I' T3: AC ← 0, SC ← 0","CLA"),("D7 I' T3: E ← 0, SC ← 0","CLE"),("D7 I' T3: AC ← AC', SC ← 0","CMA"),("D7 I' T3: E ← E', SC ← 0","CME"),
 ("D7 I' T3: AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0","CIR"),("D7 I' T3: AC ← SHL AC, AC(0) ← E, E ← AC(15), SC ← 0","CIL"),("D7 I' T3: AC ← AC + 1, SC ← 0","INC"),
 ("D7 I' T3: IF AC(15) = 0 THEN PC ← PC + 1, SC ← 0","SPA"),("D7 I' T3: IF AC(15) = 1 THEN PC ← PC + 1, SC ← 0","SNA"),("D7 I' T3: IF AC = 0 THEN PC ← PC + 1, SC ← 0","SZA"),("D7 I' T3: IF E = 0 THEN PC ← PC + 1, SC ← 0","SZE"),("D7 I' T3: S ← 0, SC ← 0","HLT"),
 ("D7 I T3: AC(0-7) ← INPR, FGI ← 0, SC ← 0","INP"),("D7 I T3: OUTR ← AC(0-7), FGO ← 0, SC ← 0","OUT"),("D7 I T3: IF FGI = 1 THEN PC ← PC + 1, SC ← 0","SKI"),("D7 I T3: IF FGO = 1 THEN PC ← PC + 1, SC ← 0","SKO"),("D7 I T3: IEN ← 1, SC ← 0","ION"),("D7 I T3: IEN ← 0, SC ← 0","IOF"),
];
fn style(s:&str,n:usize)->String{
 let arrow=["←","<-",":=","<=","⟵","⇐","⟸","≔"][n%8];
 let and=["∧","&"," AND "][n/8%3];
 let mut v=s.replace('←',arrow).replace('∧',and);
 if n/24%2==1{v=v.to_ascii_lowercase();}
 if n/48%2==1{v=v.replace(' ',"\t\u{00a0}");}
 if n/96%2==1{v=v.replace('\'',"′").replace('-', "−");if arrow=="<-"{v=v.replace("<−","<-");}}
 if n/192%2==1{v=v.replace('['," ( ").replace(']'," ) ");}
 v
}
#[test]
fn long_compact_documents_all_32_forms(){
 for n in 0..384 {
  let mut source=String::from("\u{feff}# long mixed program\r\n");let mut expected=Vec::new();
  for i in 0..512{let (input,asm)=COMPACT[(i*13+n)%COMPACT.len()];source.push_str(&format!("\t{}  // line {i}\r\n",style(input,n)));expected.push(asm.to_owned());}
  assert_eq!(translate_auto(&source).unwrap().into_iter().map(|x|x.assembly).collect::<Vec<_>>(),expected,"style {n}");
  assert_eq!(translate_shorthand(&source).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>(),expected,"shorthand style {n}");
 }
}
#[test]
fn long_timed_and_untimed_documents(){
 for n in 0..96{
  let mut timed=String::from("\u{feff}");let mut untimed=String::new();let mut expected=Vec::new();
  for i in 0..320 {
   let k=(i*7+n)%TIMED.len();let (input,asm)=TIMED[k];let indirect=k<7&&i%2==1;
   if indirect{timed.push_str("D7' I T3: AR ← M[AR]\r\n");untimed.push_str("IF I = 1 THEN AR ← M[AR]\n");}
   for row in input.lines(){let (label,body)=row.split_once(':').unwrap();timed.push_str(&format!(" {} : {} # note\r\n",label,style(body,n)));untimed.push_str(&format!("{}\n",style(body,n)));}
   expected.push(if indirect{asm.replace(" X"," I X")}else{asm.to_owned()});
  }
  assert_eq!(translate_timed(&timed).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>(),expected,"timed style {n}");
  assert_eq!(translate_auto(&timed).unwrap().into_iter().map(|x|x.assembly).collect::<Vec<_>>(),expected);
  assert_eq!(translate_untimed(&untimed).unwrap().into_iter().map(|x|x.assembly).collect::<Vec<_>>(),expected);
 }
}
#[test]
fn balanced_conditions_and_split_reset_first(){
 for input in ["IF (E = 0) THEN PC := PC + 1","IF (AC(15) = 1) THEN PC ⇐ PC + 1"]{
  let expected=if input.contains("AC"){"SNA"}else{"SZE"};
  assert_eq!(translate_shorthand(input).unwrap()[0].assembly(),expected);
 }
 assert_eq!(translate_auto("M[123] ← M[123] + 1, IF (M[123] = 0) THEN PC ← PC + 1").unwrap()[0].assembly,"ISZ 123");
 let source="D1T4: DR ← M[AR]\nD1T5: SC ← 0\nD1T5: E ← Cout\nD1T5: AC ← AC + DR\nD7 I' T3: SC ← 0\nD7 I' T3: AC ← 0\nD7 I' T3: AC ← AC + 1, SC ← 0";
 assert_eq!(translate_timed(source).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>(),["ADD X","CLA","INC"]);
 assert!(translate_timed("D1T4: DR ← M[AR]\nD1T5: SC ← 0\nD2T5: AC ← AC + DR, E ← Cout").is_err());
}
#[test]
fn long_invalid_documents_fail_atomically(){
 let prefix="AC ← 0\n".repeat(700);
 for (bad,code) in [("AC ← M[1000]","ADDRESS_RANGE"),("AC ← M[12Z]","RTL_ADDRESS"),("A C ← 0","RTL_UNTIMED_NO_EQUIVALENT"),("IF (E = 0 THEN PC ← PC + 1","RTL_UNTIMED_NO_EQUIVALENT"),("AC ← 0; ; E ← 0","RTL_SYNTAX")]{
  let e=translate_auto(&(prefix.clone()+bad+"\nE ← 0")).unwrap_err();assert_eq!((e.line,e.code),(701,code),"{bad}");
 }
 assert_eq!(translate_auto(&"AC ← 0\n".repeat(150_000)).unwrap_err().code,"RTL_LIMIT");
}
