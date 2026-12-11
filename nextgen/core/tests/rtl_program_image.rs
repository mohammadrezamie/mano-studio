//! Full-image interchange checks independent of textual label spelling.
use mano_core::{assembly::assemble_program,basic::Computer,rtl::{assembly_to_program_rtl,rtl_program_to_assembly,translate_auto}};
fn image(s:&str)->(u16,Vec<(u16,u16)>){
 let p=assemble_program(s).unwrap();
 (p.entry,p.words.iter().map(|w|(w.address,w.word)).collect())
}
#[test]
fn full_image_preserves_sparse_layout_data_order_and_entry(){
 let source="ORG 300\nDATA, HEX FFFF\nORG 100\nLDA DATA\nADD B\nSTA SUM\nHLT\nORG 301\nB, DEC 2\nSUM, DEC 0\nORG FFF\nHEX 7000\nEND";
 let rtl=assembly_to_program_rtl(source).unwrap();
 assert_eq!((rtl.entry,rtl.words,rtl.data_words),(0x100,8,4));
 assert!(rtl.rtl.starts_with("MANO-PROGRAM 1\nENTRY 100"));
 assert!(rtl.rtl.contains("DATA 300 FFFF"));assert!(rtl.rtl.contains("DATA FFF 7000"));
 assert!(!rtl.rtl.contains("Incomplete program listing"));
 let reconstructed=rtl_program_to_assembly(&rtl.rtl).unwrap();
 assert_eq!(image(source),image(&reconstructed.assembly));
 assert_eq!((reconstructed.entry,reconstructed.words,reconstructed.data_words),(0x100,8,4));
 let mut before=Computer::default();before.load_program(&assemble_program(source).unwrap()).unwrap();
 let mut after=Computer::default();after.load_program(&assemble_program(&reconstructed.assembly).unwrap()).unwrap();
 assert!(before==after);
 for _ in 0..4{before.step().unwrap();after.step().unwrap();assert!(before==after);}
 assert_eq!(after.memory[0x302],1);
}
#[test]
fn all_4096_entry_addresses_preserve_explicit_data_and_machine_image(){
 for entry in 0..4096u16{
  let data=(entry+1)&0xfff;
  let source=format!("ORG {data:03X}\nHEX 7000\nORG {entry:03X}\nLDA {data:03X}\nEND");
  let rtl=assembly_to_program_rtl(&source).unwrap();
  let rebuilt=rtl_program_to_assembly(&rtl.rtl).unwrap();
  assert_eq!(image(&source),image(&rebuilt.assembly));
  assert_eq!((rebuilt.entry,rebuilt.words,rebuilt.data_words),(entry,2,1));
 }
}
#[test]
fn all_named_instructions_and_indirect_variants_rebuild_exact_words(){
 let mut rows=Vec::new();
 for name in ["AND","ADD","LDA","STA","BUN","BSA","ISZ"]{rows.push(format!("{name} FFF"));rows.push(format!("{name} I ABC"));}
 for name in ["CLA","CLE","CMA","CME","CIR","CIL","INC","SPA","SNA","SZA","SZE","HLT","INP","OUT","SKI","SKO","ION","IOF"]{rows.push(name.into());}
 // The maximum-capacity regression fills memory with this longest rendered
 // full-program word; keep that assumption tied to the complete named set.
 let worst=assembly_to_program_rtl("ISZ I FFF").unwrap().rtl.len();
 for named in &rows{assert!(assembly_to_program_rtl(named).unwrap().rtl.len()<=worst,"{named}");}
 let source=rows.join("\n");
 let rtl=assembly_to_program_rtl(&source).unwrap();
 assert_eq!(rtl.words,32);
 assert_eq!(image(&source),image(&rtl_program_to_assembly(&rtl.rtl).unwrap().assembly));
}
#[test]
fn malformed_metadata_and_contradictory_body_fail_closed(){
 let rtl=assembly_to_program_rtl("ORG 100\nLDA 300\nHLT\nORG 300\nHEX 1234\nEND").unwrap().rtl;
 for bad in [
  rtl.replace("MANO-PROGRAM 1","MANO-PROGRAM 2"),
  rtl.replace("ENTRY 100","ENTRY 101"),
  rtl.replace("WORD 100 2300","WORD 100 9300"),
  rtl.replace("DATA 300 1234","DATA 100 1234"),
  rtl.replace("DATA 300 1234","DATA 300 12345"),
  rtl.replace("END-PROGRAM",""),
  rtl.replace("WORD 100 2300","WORD 100 2300\n#@mano-word 2300"),
  format!("{rtl}\nHLT"),
 ]{assert!(rtl_program_to_assembly(&bad).is_err(),"{bad}");}
 assert_eq!(translate_auto(&rtl).unwrap_err().code,"RTL_PROGRAM_MODE");
 for code in [mano_core::rtl::translate_timed(&rtl).unwrap_err().code,mano_core::rtl::translate_untimed(&rtl).unwrap_err().code,mano_core::rtl::translate_shorthand(&rtl).unwrap_err().code,mano_core::rtl::translate_guided(&rtl).unwrap_err().code]{assert_eq!(code,"RTL_PROGRAM_MODE");}
 assert_eq!(rtl_program_to_assembly(&format!("\u{feff}\u{feff}{rtl}")).unwrap_err().code,"RTL_BOM");
 assert_eq!(image(&rtl_program_to_assembly(&rtl.replace("\n","\r\n")).unwrap().assembly),image(&rtl_program_to_assembly(&rtl).unwrap().assembly));
}
#[test]
fn inherited_warning_is_preserved_and_physical_error_line_is_retained(){
 let source="HLT\n# Round-trip notice: original data words are not reproduced. Keep the original assembly.";
 let rtl=assembly_to_program_rtl(source).unwrap().rtl;
 assert!(rtl.contains("original data words are not reproduced"));
 assert!(rtl_program_to_assembly(&rtl).unwrap().assembly.contains("original data words are not reproduced"));
 let mut rows=rtl.lines().map(str::to_owned).collect::<Vec<_>>();
 let i=rows.iter().position(|l|l.contains("S ← 0")).unwrap();
 rows[i]="\n\nT3: AC ← ?".into();
 let bad=rows.join("\n");let err=rtl_program_to_assembly(&bad).unwrap_err();
 assert!(err.line>=i+3,"physical line {}",err.line);
}

#[test]
fn full_memory_image_fits_without_an_intermediate_listing_limit(){
 // A worst-case instruction for text length occupies all 4,096 addresses.
 // Its repeated indirect setup and full ISZ execution must survive unchanged.
 let source="ISZ I FFF\n".repeat(4096)+"END";
 let full=assembly_to_program_rtl(&source).expect("a legal full memory image fits in the interchange format");
 assert_eq!((full.entry,full.words,full.data_words),(0,4096,0));
 assert!(full.rtl.len()<=1_048_576);
 eprintln!("Verified full image: {} UTF-8 bytes for {} exact words",full.rtl.len(),full.words);
 assert_eq!(full.rtl.matches("\nWORD ").count(),4096);
 let rebuilt=rtl_program_to_assembly(&full.rtl).unwrap();
 let p=assemble_program(&rebuilt.assembly).unwrap();
 assert_eq!(p.entry,0);
 assert_eq!(p.words.len(),4096);
 for (address,w) in p.words.iter().enumerate(){
  assert_eq!((w.address,w.word),(address as u16,0xEFFF));
 }
 // Instruction-only modes retain their own bound and output contract.
 let separate=mano_core::rtl::assembly_to_rtl(&source,mano_core::rtl::ReverseMode::Addressed).unwrap_err();
 assert_eq!(separate.code,"ASM_RTL_LIMIT");
}

#[test]
fn full_image_comments_do_not_change_words_or_validate_invisible_note_characters() {
 let rtl=assembly_to_program_rtl("ORG 100\nLDA 300\nHLT\nORG 300\nHEX 1234\nEND").unwrap().rtl;
 let annotated=rtl.lines().map(|row|{
  if row.starts_with('#'){format!("{row} \u{feff}annotation")}
  else if row.starts_with("T0:"){format!("{row} // \u{feff}timing annotation")}
  else if row.starts_with("ENTRY"){format!("{row} # entry annotation \u{feff}")}
  else{row.to_owned()}
 }).collect::<Vec<_>>().join("\n");
 let annotation=format!("\u{feff}# saved \u{feff}note\n// copied \u{feff}note\n{annotated}\n# final \u{feff}note");
 for sep in ["\n","\r\n","\r"]{
  let rebuilt=rtl_program_to_assembly(&annotation.replace("\n",sep)).unwrap();
  assert_eq!(image(&rebuilt.assembly),image("ORG 100\nLDA 300\nHLT\nORG 300\nHEX 1234\nEND"));
  assert_eq!((rebuilt.words,rebuilt.data_words),(3,1));
 }
}

#[test]
fn full_image_rejects_an_invisible_marker_in_code_at_its_physical_position() {
 let rtl=assembly_to_program_rtl("HLT").unwrap().rtl;
 for (expected,replacement) in [
  ("ENTRY 000","ENTRY \u{feff}000 # \u{feff}ignored"),
  ("T0: AR","T0: \u{2003}AR \u{feff}"),
 ]{
  let bad=rtl.replacen(expected,replacement,1);
  assert_ne!(bad,rtl);
  for sep in ["\n","\r\n","\r"]{
   let (i,row)=bad.lines().enumerate().find(|(_,l)|l.contains('\u{feff}')).unwrap();
   let scalar=row.chars().position(|c|c=='\u{feff}').unwrap()+1;
   let source=format!("\u{feff}{}",bad.replace("\n",sep));
   let diagnostic=rtl_program_to_assembly(&source).unwrap_err();
   assert_eq!((diagnostic.code,diagnostic.line,diagnostic.column),("RTL_BOM",i+1,scalar));
  }
 }
}

#[test]
fn full_image_reports_the_physical_column_of_invalid_metadata() {
 let rtl=assembly_to_program_rtl("ORG 100\nLDA 300\nHLT\nORG 300\nHEX 1234\nEND").unwrap().rtl;
 for (original,replacement,mark) in [
  ("ENTRY 100","\u{2003}ENTRY\t1Ｇ0 # pasted fullwidth character","Ｇ"),
  ("WORD 100 2300","\tWORD 100 23G0 // pasted bad word","G"),
  ("DATA 300 1234","DATA 300 12345","5"),
  ("DATA 300 1234","DATA 300 123 # short word"," #"),
  ("WORD 100 2300","WORD 100 2300 EXTRA // annotation","EXTRA"),
  ("DATA 300 1234","DATA 300 # missing word"," #"),
  ("END-PROGRAM","\u{2003}END-PROGRAM EXTRA","EXTRA"),
 ]{
  let row=rtl.lines().position(|line|line==original).unwrap()+1;
  let byte=replacement.find(mark).unwrap();
  let column=replacement[..byte].chars().count()+1;
  let bad=rtl.replacen(original,replacement,1);
  for separator in ["\n","\r\n","\r"] {
   let d=rtl_program_to_assembly(&bad.replace('\n',separator)).unwrap_err();
   assert_eq!((d.code,d.line,d.column),("RTL_PROGRAM_METADATA",row,column),"{replacement}");
  }
 }
}

#[test]
fn full_image_structural_diagnostics_select_the_conflicting_declaration() {
    let source = assembly_to_program_rtl("ORG 100\nLDA 300\nHLT\nORG 300\nHEX 1234\nEND").unwrap().rtl;
    for (old, new, marker, code) in [
        ("MANO-PROGRAM 1", "\u{2003}MANO-PROGRAM\t2 # wrong version", "2", "RTL_PROGRAM_METADATA"),
        ("MANO-PROGRAM 1", "  MANO-PROGRAM 1 EXTRA", "EXTRA", "RTL_PROGRAM_METADATA"),
        ("ENTRY 100", "\tENTRY 101 # declared entry", "101", "RTL_PROGRAM_ENTRY"),
        ("WORD 100 2300", "  WORD\t100 9300 # declared machine word", "9300", "RTL_WORD_MISMATCH"),
        ("DATA 300 1234", "\u{2003}DATA\t100 1234 # duplicate address", "100", "RTL_PROGRAM_OVERLAP"),
        ("END-PROGRAM", "END-PROGRAM\n\tWORD 400 1234", "WORD", "RTL_PROGRAM_METADATA"),
    ] {
        let changed = source.replacen(old, new, 1);
        let (row, line) = changed.lines().enumerate().find(|(_, line)| {
            if new.contains('\n') { line.contains("WORD 400") } else { *line == new }
        }).unwrap();
        let column = line[..line.find(marker).unwrap()].chars().count() + 1;
        for sep in ["\n", "\r\n", "\r"] {
            let error = rtl_program_to_assembly(&changed.replace('\n', sep)).unwrap_err();
            assert_eq!((error.code, error.line, error.column), (code, row + 1, column), "{new}");
        }
    }
}

#[test]
fn full_image_missing_body_selects_word_and_bad_body_selects_the_body() {
    let source = "MANO-PROGRAM 1\nENTRY 100\n\u{2003}WORD\t100 7001\n# no microoperations\nEND-PROGRAM";
    for sep in ["\n", "\r\n", "\r"] {
        let absent = rtl_program_to_assembly(&source.replace('\n', sep)).unwrap_err();
        assert_eq!((absent.code, absent.line, absent.column), ("RTL_NO_INSTRUCTION", 3, 11));
        let malformed = source.replace("# no microoperations", "# preceding note\n\n\tT0: AR ← ?");
        let invalid = rtl_program_to_assembly(&malformed.replace('\n', sep)).unwrap_err();
        assert_eq!(invalid.line, 6);
        assert!(invalid.column > 1, "{invalid:?}");
    }
}

#[test]
fn full_image_header_accepts_copy_paste_spacing_without_changing_the_image() {
    let source = "ORG 310\nHEX 1234\nORG 100\nLDA 310\nHLT\nEND";
    let canonical = assembly_to_program_rtl(source).unwrap().rtl;
    for spacing in [" ", "   ", "\t", "\u{00a0}", "\u{2003}", " \t\u{202f} "] {
        let header = format!("\tMANO-PROGRAM{spacing}1 # copied header");
        for eol in ["\n", "\r\n", "\r"] {
            let from_file = format!("\u{feff}# notes\n{}", canonical.replacen("MANO-PROGRAM 1", &header, 1))
              .replace('\n', eol);
            assert!(mano_core::rtl::is_program_rtl(&from_file));
            let translated = rtl_program_to_assembly(&from_file).unwrap();
            assert_eq!(image(&translated.assembly), image(source));
        }
    }
}

#[test]
fn full_image_header_does_not_infer_or_ignore_the_version() {
    let canonical = assembly_to_program_rtl("HLT\nEND").unwrap().rtl;
    for (header, expected_column) in [
        ("MANO-PROGRAM\t", 13),
        ("MANO-PROGRAM\t１", 14),
        ("MANO-PROGRAM\u{202f}01", 14),
        ("MANO-PROGRAM\u{2003}1\tEXTRA", 16),
    ] {
        let source = canonical.replacen("MANO-PROGRAM 1", header, 1);
        let error = rtl_program_to_assembly(&source).unwrap_err();
        assert_eq!((error.code, error.line, error.column), ("RTL_PROGRAM_METADATA",1,expected_column), "{header:?}");
    }
}
