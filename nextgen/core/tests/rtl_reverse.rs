use mano_core::{assembly::encode_listing,rtl::{assembly_to_rtl,translate_auto,ReverseMode}};
#[test]
fn literal_reverse_microoperations(){
 let r=assembly_to_rtl("ADD 100\nSTA 101\nCIR\nOUT",ReverseMode::Timed).unwrap();
 assert_eq!(r.blocks[0].rtl,"# ADD 100\nT0: AR ← PC\nT1: IR ← M[AR], PC ← PC + 1\nT2: D0-D7 ← Decode IR(12-14), AR ← IR(0-11), I ← IR(15)\nD1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, E ← COUT, SC ← 0");
 assert!(r.blocks[1].rtl.ends_with("D3T4: M[AR] ← AC, SC ← 0"));
 assert!(r.blocks[2].rtl.ends_with("D7 I' T3: AC ← SHR AC, AC(15) ← E, E ← AC(0), SC ← 0"));
 assert!(r.blocks[3].rtl.ends_with("D7 I T3: OUTR ← AC(0-7), FGO ← 0, SC ← 0"));
 let r=assembly_to_rtl("LDA 0ABC I",ReverseMode::Execution).unwrap();
 assert_eq!(r.blocks[0].rtl,"# LDA I ABC\nD7' I T3: AR ← M[AR]\nD2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0");
}
#[test]
fn independent_32_forms_all_modes(){
 let source=include_str!("fixtures/rtl-shorthand.tsv").lines().map(|r|r.split_once('\t').unwrap().1).collect::<Vec<_>>().join("\n");
 let expected=source.lines().map(|s|if s.split_whitespace().count()>1{format!("{} {}X",s.split_whitespace().next().unwrap(),if s.contains(" I "){"I "}else{""})}else{s.to_owned()}).collect::<Vec<_>>();
 for mode in [ReverseMode::Compact,ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed,ReverseMode::Addressed]{
  let r=assembly_to_rtl(&source,mode).unwrap();assert_eq!(r.blocks.len(),32);
  let forward=translate_auto(&r.rtl).unwrap().into_iter().map(|x|x.assembly).collect::<Vec<_>>();
  assert_eq!(forward,if matches!(mode,ReverseMode::Compact|ReverseMode::Addressed){source.lines().map(str::to_owned).collect::<Vec<_>>()}else{expected.clone()});
 }
}
#[test]
fn all_57344_memory_words_exact_compact_round_trip(){
 for op in ["AND","ADD","LDA","STA","BUN","BSA","ISZ"]{
  for indirect in [false,true]{
   for start in (0..4096u16).step_by(256){
    let source=(start..start+256).map(|a|format!("{op} {}{a:03X}",if indirect{"I "}else{""})).collect::<Vec<_>>().join("\n");
    let r=assembly_to_rtl(&source,ReverseMode::Compact).unwrap();
    let asm=translate_auto(&r.rtl).unwrap().into_iter().map(|x|x.assembly).collect::<Vec<_>>().join("\n");
    assert_eq!(asm,source);
    let words=encode_listing(&source).unwrap();
    assert_eq!(r.blocks.iter().map(|b|b.word).collect::<Vec<_>>(),words.iter().map(|w|w.word).collect::<Vec<_>>());
   }
  }
 }
}
#[test]
fn symbolic_program_resolves_labels_without_executing_data(){
 let r=assembly_to_rtl("ORG 100\nLDA A\nADD B\nSTA SUM\nHLT\nORG 300\nA, HEX 7800\nB, DEC 2\nSUM, DEC 0\nEND",ReverseMode::Compact).unwrap();
 assert!(r.symbolic);assert_eq!(r.data_words,3);
 assert_eq!(r.blocks.iter().map(|b|(b.line,b.address,b.assembly.as_str())).collect::<Vec<_>>(),[(2,Some(0x100),"LDA 300"),(3,Some(0x101),"ADD 301"),(4,Some(0x102),"STA 302"),(5,Some(0x103),"HLT")]);
 assert_eq!(translate_auto(&r.rtl).unwrap().iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>(),["LDA 300","ADD 301","STA 302","HLT"]);
}
#[test]
fn comments_lines_and_errors_are_atomic(){
 let hex=assembly_to_rtl("ORG 100\nLDA A\nEND",ReverseMode::Compact).unwrap();
 assert_eq!(hex.blocks[0].assembly,"LDA 00A"); // Undeclared all-hex operands are numeric by documented assembler policy.
 let r=assembly_to_rtl("\u{feff}/ comment\r\n\r\nlda 10 / traditional\r\ncla ; note\r\nhlt # last",ReverseMode::Compact).unwrap();
 assert_eq!(r.blocks.iter().map(|b|b.line).collect::<Vec<_>>(),[3,4,5]);
 for source in ["","ADD X","ADD 1000","CLA 1","NOP","LDA 100\nBAD","ORG 100\nLDA MISSING\nEND","ORG 100\nHEX 7800\nEND","ORG 100\nCLA\nEND\nHLT","LDA I I"]{
  assert!(assembly_to_rtl(source,ReverseMode::Compact).is_err(),"{source}");
 }
 assert_eq!(assembly_to_rtl("CLA\n".repeat(262145).as_str(),ReverseMode::Compact).unwrap_err().code,"ASM_LIMIT");
 assert_eq!(assembly_to_rtl("CLA\n".repeat(20000).as_str(),ReverseMode::Timed).unwrap_err().code,"ASM_RTL_LIMIT");
}

#[test]
fn addressed_timed_roundtrip_all_memory_words(){
 use mano_core::rtl::translate_timed;
 for op in ["AND","ADD","LDA","STA","BUN","BSA","ISZ"]{
  for indirect in [false,true]{
   for start in (0..4096u16).step_by(256){
    let source=(start..start+256).map(|a|format!("{op} {}{a:03X}",if indirect{"I "}else{""})).collect::<Vec<_>>().join("\n");
    let r=assembly_to_rtl(&source,ReverseMode::Addressed).unwrap();
    let result=translate_timed(&r.rtl).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>().join("\n");
    assert_eq!(result,source);
   }
  }
 }
}
#[test]
fn word_annotations_are_explicit_and_never_override_rtl(){
 let r=assembly_to_rtl("ADD 123 I\nCLA",ReverseMode::Addressed).unwrap();
 assert!(r.rtl.starts_with("#@mano-word 9123\n"));
 let forward=translate_auto(&r.rtl).unwrap();
 assert_eq!(forward.iter().map(|x|x.assembly.as_str()).collect::<Vec<_>>(),["ADD I 123","CLA"]);
 assert_eq!(forward[0].line,7);
 assert_eq!(translate_auto(&r.rtl.replace("9123","1123")).unwrap_err().code,"RTL_WORD_MISMATCH");
 assert_eq!(translate_auto(&r.rtl.replace("9123","A123")).unwrap_err().code,"RTL_WORD_MISMATCH");
 assert_eq!(translate_auto(&r.rtl.replace("7800","7801")).unwrap_err().code,"RTL_WORD_MISMATCH");
 assert_eq!(translate_auto(&r.rtl.replace("9123","XYZ")).unwrap_err().code,"RTL_WORD_METADATA");
 assert_eq!(translate_auto(&r.rtl.replace("#@mano-word 7800","")).unwrap_err().code,"RTL_WORD_METADATA");
 assert_eq!(translate_auto("#@mano-word 7800\n").unwrap_err().code,"RTL_NO_INSTRUCTION");
 assert_eq!(translate_auto("T3: AC ← 0, SC ← 0\n#@mano-word 7800\nT3: AC ← 0, SC ← 0").unwrap_err().code,"RTL_WORD_METADATA");
 let changed=r.rtl.replace("9123","9124");
 assert_eq!(translate_auto(&changed).unwrap()[0].assembly,"ADD I 124");
 let plain=assembly_to_rtl("ADD 123 I",ReverseMode::Timed).unwrap();
 assert_eq!(translate_auto(&plain.rtl).unwrap()[0].assembly,"ADD I X");
}

#[test]
fn reverse_preserves_source_order_across_nonmonotonic_origins(){
 let source="ORG 300\nFIRST, LDA VALUE / read\nBUN NEXT ; jump\nORG 100\nNEXT: HLT # stop\nORG 400\nVALUE, HEX 7800 // data, not CLA\nEND";
 for mode in [ReverseMode::Compact,ReverseMode::Addressed]{
  let result=assembly_to_rtl(source,mode).unwrap();
  assert!(result.symbolic);
  assert_eq!(result.data_words,1);
  assert_eq!(result.blocks.iter().map(|b|(b.line,b.address,b.word)).collect::<Vec<_>>(),[(2,Some(0x300),0x2400),(3,Some(0x301),0x4100),(5,Some(0x100),0x7001)]);
  assert_eq!(translate_auto(&result.rtl).unwrap().iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),["LDA 400","BUN 100","HLT"]);
 }
}

#[test]
fn metadata_cannot_be_bypassed_by_explicit_modes_or_guided_lowering(){
 use mano_core::{assembly::assemble_program,rtl::{translate_guided,translate_shorthand,translate_shorthand_with_symbols,translate_timed,translate_untimed,translate_untimed_with_symbols}};
 let program=assemble_program("ORG 100\nA, HLT").unwrap();
 for body in ["AC ← 0","AC ← 1","AC ← M[123]","T3: AC ← 0, SC ← 0"]{
  let source=format!("\u{feff}# ordinary comment\r\n  #@mano-word 7001\r\n{body}");
  for error in [
   translate_shorthand(&source).unwrap_err(),
   translate_untimed(&source).unwrap_err(),
   translate_shorthand_with_symbols(&source,&program).unwrap_err(),
   translate_untimed_with_symbols(&source,&program).unwrap_err(),
  ]{assert_eq!((error.code,error.line),("RTL_WORD_MODE",2),"{body}");}
  let strict=translate_auto(&source).unwrap_err();
  assert_eq!(translate_guided(&source).unwrap_err(),strict,"{body}");
 }
 let valid=assembly_to_rtl("LDA 123\nHLT",ReverseMode::Addressed).unwrap();
 let strict=translate_auto(&valid.rtl).unwrap();
 assert_eq!(translate_guided(&valid.rtl).unwrap().lines,strict);
 assert_eq!(translate_timed(&valid.rtl).unwrap().iter().map(|x|x.assembly()).collect::<Vec<_>>(),["LDA 123","HLT"]);
 assert_eq!(translate_shorthand("# ordinary comment\nAC ← 0").unwrap()[0].assembly(),"CLA");
 assert_eq!(translate_untimed("# ordinary comment\nAC ← 0").unwrap()[0].assembly,"CLA");
}

#[test]
fn only_incomplete_symbolic_programs_carry_the_listing_warning(){
 let source="ORG 100\nLDA VALUE\nHLT\nORG 300\nVALUE, DEC 42\nEND";
 for mode in [ReverseMode::Compact,ReverseMode::Addressed,ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed]{
  let result=assembly_to_rtl(source,mode).unwrap();
  assert!(result.rtl.lines().last().unwrap().starts_with("# Incomplete program listing:"));
  assert!(result.rtl.lines().last().unwrap().contains("1 data word"));
  assert_eq!((result.data_words,result.layout_omitted),(1,true));
  assert_eq!(result.blocks.iter().map(|b|(b.word,b.address)).collect::<Vec<_>>(),[(0x2300,Some(0x100)),(0x7001,Some(0x101))]);
  let expected=if matches!(mode,ReverseMode::Compact|ReverseMode::Addressed){"LDA 300"}else{"LDA X"};
  assert_eq!(translate_auto(&result.rtl).unwrap().iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),[expected,"HLT"]);
 }
 let layout=assembly_to_rtl("ORG 000\nCLA\nORG 002\nHLT\nEND",ReverseMode::Addressed).unwrap();
 assert!(layout.rtl.lines().last().unwrap().starts_with("# Incomplete program listing:"));
 assert!(layout.rtl.lines().last().unwrap().contains("non-default program layout"));
 assert_eq!((layout.data_words,layout.layout_omitted),(0,true));
 let data_only=assembly_to_rtl("ORG 000\nCLA\nHLT\nDATA, DEC 42\nEND",ReverseMode::Compact).unwrap();
 assert_eq!((data_only.data_words,data_only.layout_omitted),(1,false));
 assert_eq!(translate_auto(&layout.rtl).unwrap().iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),["CLA","HLT"]);
 for source in ["CLA\nHLT","ORG 000\nFIRST, CLA\nHLT\nEND"] {
  let exact=assembly_to_rtl(source,ReverseMode::Compact).unwrap();
  assert!(!exact.rtl.contains("Incomplete program listing"));
  assert_eq!((exact.data_words,exact.layout_omitted),(0,false));
  assert_eq!(translate_auto(&exact.rtl).unwrap().iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),["CLA","HLT"]);
 }
}

#[test]
fn reverse_removes_only_one_initial_bom_in_every_mode(){
 let modes=[ReverseMode::Compact,ReverseMode::Addressed,ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed];
 for source in ["CLA\r\nHLT", "ORG 100\r\nCLA\r\nHLT\r\nEND", "A, DEC 2\r\nLDA A\r\nHLT", "/ comment\r\nCLA\r\nHLT"] {
  for mode in modes {
   let plain=assembly_to_rtl(source,mode).unwrap();
   let with_bom=format!("\u{feff}{source}");
   assert_eq!(assembly_to_rtl(&with_bom,mode).unwrap(),plain,"{source}");
   for count in [2,3,4] {
    let repeated=format!("{}{source}","\u{feff}".repeat(count));
    let err=assembly_to_rtl(&repeated,mode).unwrap_err();
    assert_eq!(err.line,1,"{source}, {count}");
    assert_eq!(err.code,"ASM_BOM","{err:?}");
   }
  }
 }
 for mode in modes {
  for source in ["CLA\n\u{feff}HLT","ORG 100\n\u{feff}CLA\nHLT","CLA\n \u{feff}HLT"] {
   let err=assembly_to_rtl(source,mode).unwrap_err();
   assert_eq!((err.code,err.line),("ASM_BOM",2),"{source}");
  }
 }
}

#[test]
fn generic_memory_exports_disclose_lost_operands_without_changing_the_trace(){
 const WARNING:&str="# Operand addresses are comments only: generic RTL reconverts memory operands to X. Choose Compact or Addressed output to retain exact addresses.";
 let source="LDA 123\nADD I ABC\nHLT";
 for mode in [ReverseMode::Timed,ReverseMode::Execution,ReverseMode::Untimed]{
  let result=assembly_to_rtl(source,mode).unwrap();
  let trace=result.blocks.iter().map(|b|b.rtl.as_str()).collect::<Vec<_>>().join("\n\n");
  assert_eq!(result.rtl,format!("{trace}\n\n{WARNING}"));
  let forward=translate_auto(&result.rtl).unwrap();
  assert_eq!(forward,translate_auto(&trace).unwrap());
  assert_eq!(forward.iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),["LDA X","ADD I X","HLT"]);
  assert_eq!(result.blocks.iter().map(|b|(b.line,b.word)).collect::<Vec<_>>(),[(1,0x2123),(2,0x9ABC),(3,0x7001)]);
  assert!(!assembly_to_rtl("CLA\nHLT",mode).unwrap().rtl.contains(WARNING));
  let symbolic=assembly_to_rtl("ORG 100\nLDA VALUE\nHLT\nORG 300\nVALUE, DEC 42\nEND",mode).unwrap();
  let mut tail=symbolic.rtl.lines().rev();
  assert!(tail.next().unwrap().starts_with("# Incomplete program listing:"));
  assert_eq!(tail.next(),Some(""));
  assert_eq!(tail.next(),Some(WARNING));
 }
 for mode in [ReverseMode::Compact,ReverseMode::Addressed]{
  let exact=assembly_to_rtl(source,mode).unwrap();
  assert!(!exact.rtl.contains(WARNING));
  assert_eq!(translate_auto(&exact.rtl).unwrap().iter().map(|b|b.assembly.as_str()).collect::<Vec<_>>(),["LDA 123","ADD I ABC","HLT"]);
 }
}

#[test]
fn generic_operand_warning_counts_toward_the_output_byte_limit(){
 const LIMIT:usize=1_048_576;
 let block_len=assembly_to_rtl("LDA 123",ReverseMode::Execution).unwrap().blocks[0].rtl.len();
 let max_bare_count=LIMIT/(block_len+2);
 let too_long=assembly_to_rtl(&"LDA 123\n".repeat(max_bare_count),ReverseMode::Execution).err().expect("the warning must also fit");
 assert_eq!((too_long.code,too_long.line),("ASM_RTL_LIMIT",max_bare_count));
 let shorter=assembly_to_rtl(&"LDA 123\n".repeat(max_bare_count-4),ReverseMode::Execution).unwrap();
 assert!(shorter.rtl.len()<=LIMIT);
 assert!(shorter.rtl.lines().last().unwrap().starts_with("# Operand addresses are comments only:"));
}

#[test]
fn exact_mebibyte_compact_reverse_document_round_trips() {
    // The UTF-8 output is exactly one MiB, before any optional file newline.
    let source = "CLA\n".repeat(65_523) + &"HLT\n".repeat(14);
    let result = assembly_to_rtl(&source, ReverseMode::Compact).unwrap();
    assert_eq!(result.rtl.len(), 1_048_576);
    let forward = translate_auto(&result.rtl).unwrap();
    assert_eq!(forward.len(), 65_537);
    assert!(forward[..65_523].iter().all(|row| row.assembly == "CLA"));
    assert!(forward[65_523..].iter().all(|row| row.assembly == "HLT"));
}

#[test]
fn addressed_rtl_does_not_treat_each_instruction_as_a_new_file() {
 use mano_core::rtl::{translate_guided,translate_timed};
 let valid = "#@mano-word 7800\nT3: AC ← 0, SC ← 0\n#@mano-word 7001\nT3: S ← 0, SC ← 0";
 for newline in ["\n", "\r\n", "\r"] {
  let document = valid.replace('\n', newline);
  let with_file_bom = format!("\u{feff}{document}");
  assert_eq!(translate_auto(&with_file_bom).unwrap().iter().map(|line|line.assembly.as_str()).collect::<Vec<_>>(), ["CLA", "HLT"]);
  for (body, line) in [("T3: AC", 2), ("T3: S", 4)] {
   let malformed = document.replace(body, &format!("\u{feff}{body}"));
   let error = translate_auto(&malformed).expect_err("an embedded BOM cannot start a second file");
   assert_eq!((error.code, error.line, error.column), ("RTL_BOM", line, 1));
   assert_eq!(translate_timed(&malformed).unwrap_err(), error);
   assert_eq!(translate_guided(&malformed).unwrap_err(), error);
  }
  let comment = valid.replace("T3: S", "# classroom comment \u{feff}\nT3: S").replace('\n', newline);
  assert_eq!(translate_auto(&comment).unwrap().len(), 2);
 }
}

#[test]
fn addressed_word_diagnostics_point_to_the_original_declaration() {
    use mano_core::rtl::{translate_guided, translate_timed};
    let cases = [
        ("#@mano-word\u{2003}78Ｆ0", "Ｆ", "RTL_WORD_METADATA"),
        ("#@mano-word 7800F", "F", "RTL_WORD_METADATA"),
        ("#@mano-word 7800\t trailing", "trailing", "RTL_WORD_METADATA"),
        ("#@mano-word 78", "78", "RTL_WORD_METADATA"),
        ("#@mano-word", "d", "RTL_WORD_METADATA"),
        ("#@mano-wordish 7800", "ish", "RTL_WORD_METADATA"),
        ("#@mano-word 7001", "7001", "RTL_WORD_MISMATCH"),
    ];
    for newline in ["\n", "\r\n", "\r"] {
        for (declaration, marker, code) in cases {
            let prefix = format!("\u{feff}# valid first{newline}#@mano-word 7400{newline}T3: E ← 0, SC ← 0{newline}");
            let row = format!("\t \u{2003}{declaration}");
            let start = if marker == "d" { row.rfind(marker) } else { row.find(marker) }.unwrap();
            let column = row[..start].chars().count() + 1;
            let source = format!("{prefix}{row}{newline}T3: AC ← 0, SC ← 0");
            for error in [
                translate_auto(&source).unwrap_err(),
                translate_timed(&source).unwrap_err(),
                translate_guided(&source).unwrap_err(),
            ] {
                assert_eq!((error.code, error.line, error.column), (code, 4, column), "{source:?}");
            }
        }
        let source = format!("#@mano-word \u{2003}780a{newline}T3: AC ← 0, SC ← 0");
        assert_eq!(translate_timed(&source).unwrap_err().code, "RTL_WORD_MISMATCH");
        let source = format!("\t#@mano-word \u{2003}200a{newline}D2T4: DR ← M[AR]{newline}D2T5: AC ← DR, SC ← 0");
        assert_eq!(translate_auto(&source).unwrap()[0].assembly, "LDA 00A");
    }
}

#[test]
fn addressed_rtl_reports_missing_instruction_on_its_physical_declaration() {
    use mano_core::rtl::{translate_guided, translate_timed};
    let cases = [
        ("\t#@mano-word 7800", 1, 14),
        ("# introductory comment\n  #@mano-word 7800\n# another comment\n// still no instruction", 2, 15),
        ("#@mano-word 7400\nT3: E ← 0, SC ← 0\n\t#@mano-word 7800", 3, 14),
        ("#@mano-word 7800\n#@mano-word 7001\nT3: S ← 0, SC ← 0", 1, 13),
        ("#@mano-word 7800\n#@mano-word ???", 1, 13),
    ];
    for newline in ["\n", "\r\n", "\r"] {
        for (text, line, column) in cases {
            let input = format!("\u{feff}{}", text.replace('\n', newline));
            for error in [
                translate_auto(&input).unwrap_err(),
                translate_timed(&input).unwrap_err(),
                translate_guided(&input).unwrap_err(),
            ] {
                assert_eq!((error.code, error.line, error.column), ("RTL_NO_INSTRUCTION", line, column), "{input:?}");
            }
        }
        let source = "#@mano-word 7800\nT3: AC ← 0, SC ← 0\n#@mano-word 7001\nT3: S ← 0, SC ← 0".replace('\n', newline);
        assert_eq!(
            translate_auto(&source).unwrap().iter().map(|row| row.assembly.as_str()).collect::<Vec<_>>(),
            ["CLA", "HLT"],
        );
    }
}

#[test]
fn single_word_metadata_selects_the_start_of_the_extra_instruction() {
    use mano_core::rtl::{rtl_program_to_assembly, translate_guided, translate_timed};
    let first = "T3: AC ← 0, SC ← 0";
    let second = "T3: S ← 0, SC ← 0";
    for newline in ["\n", "\r\n", "\r"] {
        for inline in [false, true] {
            let (body, row_offset, column) = if inline {
                let lead = format!("{first} ؛ \u{2003}");
                (format!("{lead}{second}"), 0, lead.chars().count() + 1)
            } else {
                (format!("{first}{newline}// classroom notes{newline}\t \u{2003}{second}"), 2, 4)
            };
            let addressed = format!("\u{feff}# notes{newline}#@mano-word 7800{newline}{body}");
            for error in [
                translate_auto(&addressed).unwrap_err(),
                translate_timed(&addressed).unwrap_err(),
                translate_guided(&addressed).unwrap_err(),
            ] {
                assert_eq!(
                    (error.code, error.line, error.column),
                    ("RTL_WORD_METADATA", 3 + row_offset, column),
                    "{addressed:?}",
                );
            }
            let program = format!("\u{feff}MANO-PROGRAM 1{newline}ENTRY 100{newline}WORD 100 7800{newline}{body}{newline}END-PROGRAM");
            let error = rtl_program_to_assembly(&program).unwrap_err();
            assert_eq!(
                (error.code, error.line, error.column),
                ("RTL_WORD_METADATA", 4 + row_offset, column),
                "{program:?}",
            );
        }
    }
}
