use mano_core::rtl::{translate_auto,translate_timed,translate_shorthand,translate_untimed};
#[test]
fn all_addresses_commuted_add_and_and(){
 for indirect in [false,true]{
  for start in (0..4096u16).step_by(256){
   let mut source=Vec::new();let mut expected=Vec::new();
   for a in start..start+256{
    let h=format!("{a:03X}");
    let m=if indirect{format!("M[M[{h}]]")}else{format!("M[{h}]")};
    source.push(format!("AC ← {m} + AC; AC ← {m} ∧ AC"));
    expected.extend([format!("ADD {}{h}",if indirect{"I "}else{""}),format!("AND {}{h}",if indirect{"I "}else{""})]);
   }
   let source=source.join("\n");
   let strict=translate_shorthand(&source).unwrap();
   let auto=translate_auto(&source).unwrap();
   assert_eq!(strict.len(),expected.len());assert_eq!(auto.len(),expected.len());
   for (i,want) in expected.iter().enumerate(){assert_eq!(strict[i].assembly(),*want);assert_eq!(auto[i].assembly,*want);assert_eq!(auto[i].line,i/2+1);}
  }
 }
}
#[test]
fn exact_timed_carry_and_untimed_sequential_groups(){
 let add="D1T4: DR ← M[AR]\nD1T5: AC ← DR + AC, E ← Cout, SC ← 0";
 let and="D0T4: DR ← M[AR]\nD0T5: AC ← DR AND AC, SC ← 0";
 assert_eq!(translate_timed(add).unwrap()[0].assembly(),"ADD X");
 assert_eq!(translate_auto(and).unwrap()[0].assembly,"AND X");
 let result=translate_untimed("AC ← 0; DR ← M[AR]; AC ← DR + AC, E ← Cout; E ← 0 # ; ignored\nS ← 0").unwrap();
 assert_eq!(result.iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>(),["CLA","ADD X","CLE","HLT"]);
 assert_eq!(result.iter().map(|x|x.line).collect::<Vec<_>>(),[1,1,1,2]);
 assert_eq!(translate_auto("AC ← 0; AC ← M[1000]").unwrap_err().column,16);
 for invalid in ["AC ← 0;; E ← 0","; AC ← 0","AC ← 0;","AC ← 0; DR ← 8","AC ← M[100] - AC","AC ← M[100] + DR","AC ← M[AR] + AC","D1T4: DR ← M[AR]\nD1T5: AC ← DR + AC, SC ← 0","D0T4: DR ← M[AR]\nD0T5: AC ← DR + AC, E ← Cout, SC ← 0","T3: AC ← 0; E ← 0, SC ← 0"]{
  assert!(translate_auto(invalid).is_err(),"{invalid}");
 }
}
