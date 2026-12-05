use mano_core::rtl::translate_shorthand;
const FIXTURE:&str=include_str!("fixtures/rtl-shorthand.tsv");
#[test]
fn literal_32_forms_unicode_ascii_and_multiline(){
    let mut lines=Vec::new();let mut expected=Vec::new();
    for row in FIXTURE.lines(){
        let (rtl,asm)=row.split_once('\t').unwrap();lines.push(rtl);expected.push(asm.to_string());
        for source in [rtl.to_string(),rtl.to_ascii_lowercase().replace("←","<-").replace("∧","&").replace("¬","~")]{
            let input=format!("# literal\n\n  {source} # comment");
            let result=translate_shorthand(&input).unwrap_or_else(|e|panic!("{source}: {e:?}"));
            assert_eq!(result[0].assembly(),asm);assert_eq!(result[0].line,3);
        }
    }
    assert_eq!(expected.len(),32);
    let source=format!("\u{feff}{}\r\n",lines.join("\r\n"));
    let actual=translate_shorthand(&source).unwrap().iter().map(|i|i.assembly()).collect::<Vec<_>>();
    assert_eq!(actual,expected);
}
#[test]
fn variants_and_addresses(){
    for (rtl,asm) in [
        (" aC  := M [ a ] ","LDA 00A"),
        ("AC <= AC AND M [ 10 ]","AND 010"),
        ("AC = AC′","CMA"),("E ← E'","CME"),
        ("IF AC ( 15 ) = 1 THEN PC <- PC + 1","SNA"),
        ("AC [0:7] <- INPR , FGI <- 0","INP"),
        ("M[1] <- PC, PC <- 001 + 1","BSA 001"),
    ]{assert_eq!(translate_shorthand(rtl).unwrap()[0].assembly(),asm);}
}
#[test]
fn rejects_partial_invalid_and_ambiguous_without_output(){
    for source in [""," # only comment\n// another","AC ← M[1000]","AC ← M[AR]","PC ← AC","A C ← 0","AC ← AC +","DR ← AC","AR ← PC","T4: DR ← M[AR]","M[100] ← PC, PC ← 101 + 1","IF AC[16] = 0 THEN PC ← PC + 1","AC ← 0, E ← 0","AC ← 0\nAR ← PC\nS ← 0","AC ← M[10 0]","AC ← 0 ;; S ← 0"]{
        assert!(translate_shorthand(source).is_err(),"unexpected acceptance: {source}");
    }
    assert_eq!(translate_shorthand("AC ← 0 ; S ← 0").unwrap().iter().map(|i|i.assembly()).collect::<Vec<_>>(),["CLA","HLT"]);
    assert_eq!(translate_shorthand("AC ← 0\nAR ← PC").unwrap_err().line,2);
    assert_eq!(translate_shorthand("AC ← M[1000]").unwrap_err().code,"ADDRESS_RANGE");
    assert_eq!(translate_shorthand("M[100] ← PC, PC ← 101 + 1").unwrap_err().code,"RTL_ADDRESS_MISMATCH");
}
