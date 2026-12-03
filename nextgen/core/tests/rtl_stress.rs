//! Independent deterministic generated corpus: expected outputs never come from the translator.
use mano_core::rtl::{translate_auto,translate_timed,translate_shorthand,translate_untimed};
use std::collections::BTreeSet;
fn asm(s:&str)->String{translate_auto(s).unwrap_or_else(|e|panic!("{s:?}: {e:?}")).iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>().join("\n")}
#[test]
fn numeric_address_cross_product_1792_cases(){
 let mut inputs=BTreeSet::new();
 for i in 0..128u16 {
  let a=(i*31+17)&0xfff;
  let hex=format!("{a:03X}");
  let addr=if i%2==0{hex.clone()}else{format!("0x{hex}")};
  for indirect in [false,true]{
   let m=if indirect{format!("M[M[{addr}]]")}else{format!("M[{addr}]")};
   let target=if indirect{format!("M[{addr}]")}else{addr.clone()};
   for (op,body) in [
    ("AND",format!("AC ← AC & {m}")),("ADD",format!("AC ← AC + {m}")),
    ("LDA",format!("AC ← {m}")),("STA",format!("{m} ← AC")),
    ("BUN",format!("PC ← {target}")),("BSA",format!("{m} ← PC, PC ← {target} + 1")),
    ("ISZ",format!("{m} ← {m} + 1, IF {m} = 0 THEN PC ← PC + 1")),
   ]{
    let body=if i%4>=2{body.replace('[',"(").replace(']',")")}else{body};
    let body=match i%4{0=>body,1=>body.to_ascii_lowercase().replace("←","<-"),2=>body.replace("←",":="),_=>body.replace("←","⟵").replace(" ","\t")};
    let body=format!("  {body}  // numeric case {i}");
    assert!(inputs.insert(body.clone()));
    let expected=format!("{op} {}{hex}",if indirect{"I "}else{""});
    assert_eq!(asm(&body),expected);
    assert_eq!(translate_shorthand(&body).unwrap()[0].assembly(),expected);
   }
  }
 }
 assert_eq!(inputs.len(),1792);
}
#[test]
fn textbook_trace_matrix_512_cases(){
 let source=include_str!("../../../examples/textbook_decoder_qualified.rtl");
 let expected=include_str!("../../../examples/textbook_decoder_qualified.asm").lines().collect::<Vec<_>>();
 let mut blocks=Vec::<Vec<&str>>::new();
 for line in source.lines().filter(|l|!l.trim().is_empty()){
  if line.starts_with("T0:"){blocks.push(Vec::new());}
  blocks.last_mut().unwrap().push(line);
 }
 assert_eq!(blocks.len(),32);assert_eq!(expected.len(),32);
 let mut unique=BTreeSet::new();
 for (block,out) in blocks.iter().zip(expected){
  for variant in 0..16{
   let mut lines=Vec::new();
   for line in block{
    let mut line=line.to_string();
    if variant&1!=0{line=line.to_ascii_lowercase().replace("←","<-");}
    if variant&2!=0{line=line.replace('[',"(").replace(']',")");}
    if variant&4!=0{line=line.replace(" ","\t");}
    if variant&8!=0{line=line.replace("←",":=").replace("<-",":=").replace("'", "′");}
    lines.push(line);
   }
   let text=lines.join(if variant&4!=0{"\r\n"}else{"\n"});
   // Variants may coincide for a specific block; case identity includes the transformation.
   unique.insert((out,variant,text.clone()));
   assert_eq!(asm(&text),out,"{text}");
   assert_eq!(translate_timed(&text).unwrap()[0].assembly(),out);
  }
  let untimed=block.iter().map(|l|l.split_once(':').unwrap().1.trim()).collect::<Vec<_>>().join("\n");
  assert_eq!(translate_untimed(&untimed).unwrap()[0].assembly,out);
 }
 assert_eq!(unique.len(),512);
}
#[test]
fn adversarial_address_and_partial_programs_384_cases(){
 let mut cases=BTreeSet::new();
 for i in 0..128u16{
  let a=0x1000+i;
  for body in [format!("AC ← M[0x{a:X}]"),format!("AC ← M[0x{a:X})"),format!("AC ← 0\nM[0x{a:X}] ← AC\nS ← 0")]{
   assert!(cases.insert(body.clone()));
   assert!(translate_auto(&body).is_err(),"unexpected acceptance {body}");
  }
 }
 assert_eq!(cases.len(),384);
}


#[test]
fn source_lines_survive_bom_crlf_comments_and_sequential_groups(){
 let shorthand_source="\\u{FEFF}# header\\r\\n\\r\\n  AC ← M[020] ; AC ← AC + M[021]  // pair\\r\\n\\tAC ← 0\\r\\n";
 let shorthand=translate_shorthand(shorthand_source).unwrap().into_iter()
  .map(|instruction|(instruction.line,instruction.assembly())).collect::<Vec<_>>();
 assert_eq!(shorthand,vec![
  (3,"LDA 020".to_owned()),(3,"ADD 021".to_owned()),(4,"CLA".to_owned())
 ]);

 let untimed_source="\\u{FEFF}# header\\r\\n\\r\\n  AC ← M[020] ; AC ← AC + M[021]  // pair\\r\\nDR ← M[AR]\\r\\nAC ← DR, SC ← 0\\r\\n";
 let untimed=translate_untimed(untimed_source).unwrap().into_iter()
  .map(|line|(line.line,line.assembly)).collect::<Vec<_>>();
 assert_eq!(untimed,vec![
  (3,"LDA 020".to_owned()),(3,"ADD 021".to_owned()),(4,"LDA X".to_owned())
 ]);

 let timed_source=concat!(
  "\\u{FEFF}# header\\r\\n",
  "\\r\\n",
  "T0: AR ← PC\\r\\n",
  "T1: IR ← M[AR], PC ← PC + 1\\r\\n",
  "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\\r\\n",
  "D2T4: DR ← M[AR]\\r\\n",
  "D2T5: AC ← DR, SC ← 0\\r\\n",
  "# next instruction\\r\\n",
  "T0: AR ← PC\\r\\n",
  "T1: IR ← M[AR], PC ← PC + 1\\r\\n",
  "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\\r\\n",
  "D1T4: DR ← M[AR]\\r\\n",
  "D1T5: AC ← AC + DR, E ← Cout, SC ← 0\\r\\n"
 );
 let timed=translate_timed(timed_source).unwrap().into_iter()
  .map(|instruction|(instruction.line,instruction.assembly())).collect::<Vec<_>>();
 assert_eq!(timed,vec![(6,"LDA X".to_owned()),(12,"ADD X".to_owned())]);
}

#[test]
fn diagnostics_keep_physical_lines_and_unicode_columns(){
 let address_source="\\u{FEFF}# header\\r\\n\\r\\n\\tAC ← M[1000] // bad address\\r\\n";
 let address=translate_auto(address_source).unwrap_err();
 assert_eq!((address.line,address.column,address.code),(3,9,"ADDRESS_RANGE"));

 let timed_source=concat!(
  "\\u{FEFF}# header\\r\\n",
  "T0: AR ← PC\\r\\n",
  "T1: IR ← M[AR], PC ← PC + 1\\r\\n",
  "T2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\\r\\n",
  "\\tD₂T₄: DR ← M[AR]\\r\\n",
  "\\tD₂T₅: AC ← DR, ? SC ← 0\\r\\n"
 );
 let error=translate_auto(timed_source).unwrap_err();
 let bad_line=timed_source.lines().nth(5).unwrap();
 let expected_column=bad_line.chars().position(|c|c=='?').unwrap()+1;
 assert_eq!((error.line,error.column,error.code),(6,expected_column,"RTL_SYNTAX"));

 let bad_control=translate_timed("   D9T4: M[AR] ← AC, SC ← 0").unwrap_err();
 assert_eq!((bad_control.line,bad_control.column,bad_control.code),(1,4,"RTL_CONTROL"));
 let bad_time=translate_timed("   D2T16: M[AR] ← AC, SC ← 0").unwrap_err();
 assert_eq!((bad_time.line,bad_time.column,bad_time.code),(1,6,"RTL_TIMING"));
}

#[test]
fn decoder_qualifiers_are_checked_for_all_32_textbook_forms(){
 let fixture=include_str!("../../../examples/textbook_decoder_qualified.rtl");
 let mut blocks=Vec::<Vec<&str>>::new();
 for line in fixture.lines().filter(|line|!line.trim().is_empty()){
  if line.starts_with("T0:"){blocks.push(Vec::new());}
  blocks.last_mut().expect("every fixture instruction begins with fetch").push(line);
 }
 assert_eq!(blocks.len(),32);
 let mut mutated_cases=0;
 for (block_index,block) in blocks.iter().enumerate(){
  let execution_index=block.iter().position(|line|{
   let (head,_)=line.split_once(':').unwrap();
   let normalized=head.chars().filter(|c|!c.is_whitespace()).collect::<String>().to_ascii_uppercase();
   normalized.starts_with('D')&&!normalized.starts_with("D0-D7")&&normalized!="D7'IT3"
  }).unwrap_or_else(||panic!("missing execution qualifier in fixture block {block_index}"));
  let (_,body)=block[execution_index].split_once(':').unwrap();
  let head=block[execution_index].split_once(':').unwrap().0;
  let normalized=head.chars().filter(|c|!c.is_whitespace()).collect::<String>().to_ascii_uppercase();
  let (qualifier,time)=normalized.rsplit_once('T').unwrap();
  let wrong=match qualifier{
   "D0"=>"D1","D1"=>"D0","D2"=>"D0","D3"=>"D0","D4"=>"D0","D5"=>"D0","D6"=>"D0",
   "D7I'"=>"D7I","D7I"=>"D7I'",
   other=>panic!("unexpected execution qualifier {other} in fixture block {block_index}"),
  };
  let mut lines=block.iter().map(|line|line.to_string()).collect::<Vec<_>>();
  lines[execution_index]=format!("{wrong}T{time}:{body}");
  let mutated=lines.join("\\n");
  let error=translate_timed(&mutated).expect_err("a valid but contradictory decoder must not be accepted");
  assert_eq!(error.code,"RTL_DECODER_MISMATCH","fixture block {block_index}: {mutated}");
  assert_eq!(error.line,execution_index+1,"fixture block {block_index}: {mutated}");
  mutated_cases+=1;
 }
 assert_eq!(mutated_cases,32);
}
