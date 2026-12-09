use mano_core::rtl::translate_timed;
fn assembly(source:&str)->Result<String,mano_core::rtl::Diagnostic>{
    Ok(translate_timed(source)?.iter().map(|x|x.assembly()).collect::<Vec<_>>().join("\n"))
}
#[test]
fn full_independent_textbook_fixture(){
    let source=include_str!("../../../examples/textbook_decoder_qualified.rtl");
    let expected=include_str!("../../../examples/textbook_decoder_qualified.asm").lines().collect::<Vec<_>>().join("\n");
    assert_eq!(assembly(source).unwrap(),expected);
    let ascii=format!("\u{feff}{}",source.lines().collect::<Vec<_>>().join("\r\n").to_ascii_lowercase().replace("←","<-").replace("∧","&"));
    assert_eq!(assembly(&ascii).unwrap(),expected);
}
#[test]
fn qualified_and_bare_fragments(){
    for (src,out) in [
        ("D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0","LDA X"),
        ("T4: DR ← M[AR]\nT5: SC ← 0, AC ← DR","LDA X"),
        ("D₁ T₄: DR <- M[AR]\nD₁T₅: E <- Cout, AC <- AC + DR, SC <- 0","ADD X"),
        ("D3T4: M[AR] ← AC, SC ← 0","STA X"),
        ("D7 I′ T3: AC(15) ← E\nD7 I' T3: E ← AC(0), AC ← SHR AC, SC ← 0","CIR"),
        ("D7 I T3: OUTR <- AC[7:0], FGO <- 0, SC <- 0","OUT"),
    ]{assert_eq!(assembly(src).unwrap(),out);}
}
#[test]
fn reject_incomplete_or_conflicting_traces(){
    for source in [
        "D2T4: DR ← M[AR]\nD2T5: AC ← DR",
        "D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, SC ← 0",
        "D2T4: DR ← M[AR]\nD1T5: AC ← DR, SC ← 0",
        "D7 I T3: AC ← 0, SC ← 0",
        "T4: DR ← M[AR], AC ← DR, SC ← 0",
        "T0: AR ← PC\nT3: AC ← 0, SC ← 0",
        "T3: AR ← M[AR]\nD3T4: M[AR] ← AC, SC ← 0",
        "D7'I T3: AR ← M[AR]\nT4: PC ← AR",
        "D7'I T3: AR ← M[AR]\nD7I'T4: AC ← 0, SC ← 0",
        "D7'I T4: AR ← M[AR]\nD3T5: M[AR] ← AC, SC ← 0",
        "D7'I T3: AR ← M[AR], E ← 0\nD3T4: M[AR] ← AC, SC ← 0",
        "T3: IF I = 0 THEN AR ← M[AR]\nD3T4: M[AR] ← AC, SC ← 0",
        "D3T4: M[AR] ← AC, SC ← 0, E ← 0",
        "D2T4: DR ← M[AR]\nT5: AC ← DR, SC ← 0",
        "T16: AC ← 0, SC ← 0",
        "D3T4: M[AR] ← AC, SC ← 0\nT2: AR ← IR(0-11)",
    ]{assert!(assembly(source).is_err(),"unexpected acceptance: {source}");}
}

#[test]
fn explicit_indirect_execution_without_fetch(){
    for (body,expected) in [
        ("D0T4: DR ← M[AR]\nD0T5: AC ← AC ∧ DR, SC ← 0","AND I X"),
        ("D1T4: DR ← M[AR]\nD1T5: AC ← AC + DR, E ← Cout, SC ← 0","ADD I X"),
        ("D2T4: DR ← M[AR]\nD2T5: AC ← DR, SC ← 0","LDA I X"),
        ("D3T4: M[AR] ← AC, SC ← 0","STA I X"),
        ("D4T4: PC ← AR, SC ← 0","BUN I X"),
        ("D5T4: M[AR] ← PC, AR ← AR + 1\nD5T5: PC ← AR, SC ← 0","BSA I X"),
        ("D6T4: DR ← M[AR]\nD6T5: DR ← DR + 1\nD6T6: M[AR] ← DR, IF DR = 0 THEN PC ← PC + 1, SC ← 0","ISZ I X"),
    ]{
        for pointer in ["D7'I T3: AR ← M[AR]","D7′ I T₃: AR <- M[AR]","T3: IF I = 1 THEN AR ← M[AR]", "T3: IF (I = 1) THEN (AR ← M[AR])"]{
            let source=format!("{pointer}\n{body}");
            assert_eq!(assembly(&source).unwrap(),expected);
            let result=mano_core::rtl::translate_auto(&source).unwrap();
            assert_eq!(result.len(),1);
            assert_eq!(result[0].assembly,expected);
            assert_eq!(result[0].line,2);
        }
    }
    assert!(assembly("D7'I T3: AR ← M[AR]\nD3T4: M[AR] ← AC, SC ← 0\nD7I'T3: AC ← 0, SC ← 0").is_ok());
}
