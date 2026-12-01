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
