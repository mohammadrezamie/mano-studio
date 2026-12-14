use mano_core::rtl::{audit::verify,assembly_to_rtl,assembly_to_program_rtl,ReverseMode};
#[test]
fn literal_all_named_instructions_and_both_address_forms(){
 let cases=[("AND 123",0x0123),("ADD I ABC",0x9abc),("LDA FFF",0x2fff),("STA I 000",0xb000),("BUN 111",0x4111),("BSA I 222",0xd222),("ISZ 333",0x6333),("CLA",0x7800),("CLE",0x7400),("CMA",0x7200),("CME",0x7100),("CIR",0x7080),("CIL",0x7040),("INC",0x7020),("SPA",0x7010),("SNA",0x7008),("SZA",0x7004),("SZE",0x7002),("HLT",0x7001),("INP",0xf800),("OUT",0xf400),("SKI",0xf200),("SKO",0xf100),("ION",0xf080),("IOF",0xf040)];
 let assembly=cases.iter().map(|(s,_)|*s).collect::<Vec<_>>().join("\n");
 let a=verify(&assembly,None,false).unwrap();
 assert!(a.matches());assert!(!a.provided_rtl);
 for (row,(_,word)) in a.rows.iter().zip(cases){assert_eq!(row.expected.unwrap().word,word);assert_eq!(row.actual.unwrap().word,word);}
 for mode in [ReverseMode::Compact,ReverseMode::Addressed]{
  let rt=assembly_to_rtl(&assembly,mode).unwrap();
  let a=verify(&assembly,Some(&rt.rtl),false).unwrap();assert!(a.matches());assert!(a.provided_rtl);
 }
}
#[test]
fn comparison_rejects_mismatch_and_unresolved_operand_without_guessing(){
 let a=verify("CLA\nINC",Some("AC ← 0\nS ← 0"),false).unwrap();
 assert!(!a.matches());assert_eq!(a.rows[1].expected.unwrap().word,0x7020);assert_eq!(a.rows[1].actual.unwrap().word,0x7001);
 let a=verify("CLA\nINC",Some("AC ← 0"),false).unwrap();assert!(!a.matches());assert!(a.rows[1].actual.is_none());
 assert_eq!(verify("LDA X",None,false).unwrap_err().diagnostic.code,"ASM_UNRESOLVED");
 for mode in [ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed]{
  let rt=assembly_to_rtl("LDA 200",mode).unwrap();
  let err=verify("LDA 200",Some(&rt.rtl),false).unwrap_err();
  assert_eq!(err.stage,"encode");assert_eq!(err.diagnostic.code,"ASM_UNRESOLVED");
 }
}
#[test]
fn complete_program_preserves_entry_address_words_and_data_kind(){
 let asm="ORG 100\nLDA A\nHLT\nORG 300\nA, DEC 5\nEND";
 let rt=assembly_to_program_rtl(asm).unwrap();
 let a=verify(asm,Some(&rt.rtl),true).unwrap();assert!(a.matches());assert_eq!(a.expected_entry,Some(0x100));assert_eq!(a.rows.len(),3);
 assert_eq!(a.rows[0].expected.unwrap().word,0x2300);assert_eq!(a.rows[2].key,0x300);assert!(a.rows[2].expected.unwrap().data);
 assert!(verify(asm,None,true).unwrap().matches());
 let changed=rt.rtl.replace("DATA 300 0005","DATA 300 0006");
 let a=verify(asm,Some(&changed),true).unwrap();assert!(!a.matches());assert_eq!(a.rows[2].actual.unwrap().word,6);
 let compact=assembly_to_rtl(asm,ReverseMode::Compact).unwrap();
 let a=verify(asm,Some(&compact.rtl),false).unwrap();assert!(a.matches());assert_eq!(a.omitted_data,1);assert!(a.omitted_layout);assert_eq!(a.expected_entry,None);
}
#[test]
fn full_image_reports_entry_and_missing_addresses_separately(){
 let b=assembly_to_program_rtl("ORG 200\nCLA\nHLT\nEND").unwrap();
 let a=verify("ORG 100\nCLA\nHLT\nEND",Some(&b.rtl),true).unwrap();
 assert!(!a.matches());assert_ne!(a.expected_entry,a.actual_entry);assert_eq!(a.rows.len(),4);assert!(a.rows[0].actual.is_none());assert!(a.rows[3].expected.is_none());
}

#[test]
fn seven_memory_operations_both_address_forms_and_boundary_addresses(){
 let mnemonics=["AND","ADD","LDA","STA","BUN","BSA","ISZ"];
 let mut cases=Vec::new();
 for (op,name) in mnemonics.iter().enumerate(){
  for indirect in [false,true]{
   for address in [0u16,1,0x7ff,0xfff]{
    cases.push((format!("{name} {}{address:03X}",if indirect{"I "}else{""}),((op as u16)<<12)|address|if indirect{0x8000}else{0}));
   }
  }
 }
 let asm=cases.iter().map(|(s,_)|s.as_str()).collect::<Vec<_>>().join("\n");
 let a=verify(&asm,None,false).unwrap();assert!(a.matches());
 assert_eq!(a.rows.len(),56);
 for (row,(_,word)) in a.rows.iter().zip(cases){assert_eq!(row.expected.unwrap().word,word);assert_eq!(row.actual.unwrap().word,word);}
}
#[test]
fn matching_allocated_words_can_still_have_data_kind_or_entry_difference(){
 let asm="ORG 100\nHLT\nORG 300\nHEX 7800\nEND";
 let rt=assembly_to_program_rtl("ORG 100\nHLT\nORG 300\nCLA\nEND").unwrap();
 let a=verify(asm,Some(&rt.rtl),true).unwrap();
 assert!(!a.matches());assert_eq!(a.expected_entry,a.actual_entry);
 assert_eq!(a.rows[1].expected.unwrap().word,a.rows[1].actual.unwrap().word);
 assert!(a.rows[1].expected.unwrap().data);assert!(!a.rows[1].actual.unwrap().data);
 let rt=assembly_to_program_rtl("ORG 300\nCLA\nORG 100\nHLT\nEND").unwrap();
 let a=verify("ORG 100\nHLT\nORG 300\nCLA\nEND",Some(&rt.rtl),true).unwrap();
 assert!(!a.matches());assert!(a.rows.iter().all(|r|r.expected==r.actual));
 assert_eq!(a.expected_entry,Some(0x100));assert_eq!(a.actual_entry,Some(0x300));
}

#[test]
fn listing_audit_checks_the_word_bound_before_rendering_rtl() {
 for count in [4097, 100000] {
  let asm = "CLA\n".repeat(count);
  for supplied in [None, Some("AC ← 0")] {
   let err = verify(&asm, supplied, false).unwrap_err();
   assert_eq!((err.stage, err.diagnostic.code), ("reference", "AUDIT_LIMIT"), "{count} words");
  }
  // The audit bound does not become a new limit on the general converter.
  let conversion = assembly_to_rtl(&asm, ReverseMode::Compact);
  if count == 4097 { assert_eq!(conversion.unwrap().blocks.len(), 4097); }
  else { assert_eq!(conversion.unwrap_err().code, "ASM_RTL_LIMIT"); }

 }
}

#[test]
fn listing_audit_preserves_at_limit_words_metadata_and_failure_stages() {
 let assembly = "CLA\n".repeat(4096);
 let source = "AC ← 0\n".repeat(4096);
 let words = verify(&assembly, Some(&source), false).unwrap();
 assert!(words.matches());
 assert_eq!(words.rows.len(), 4096);
 assert_eq!((words.rows[0].key, words.rows[4095].key), (1, 4096));
 assert!(words.rows.iter().all(|row| row.expected.unwrap().word == 0x7800));
 let err = verify("CLA", Some(&(source + "AC ← 0")), false).unwrap_err();
 assert_eq!((err.stage, err.diagnostic.code), ("recompile", "AUDIT_LIMIT"));
 let invalid = "CLA\r".repeat(4096) + "\u{2003}BAD";
 let err = verify(&invalid, Some("AC ← 0"), false).unwrap_err();
 assert_eq!((err.stage, err.diagnostic.code, err.diagnostic.line, err.diagnostic.column), ("reference", "ASM_OPCODE", 4097, 2));
 let asm = format!("ORG 100\rHLT\rORG 200\r{}", "HEX 7800\r".repeat(512));
 let selected = verify(&asm, Some("S ← 0"), false).unwrap();
 assert!(selected.matches());
 assert_eq!(selected.rows.len(), 1);
 assert_eq!(selected.omitted_data, 512);
 assert!(selected.omitted_layout);
}
